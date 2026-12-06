import { getAccessToken } from './googleAuth';
import { backupExtension, backupService } from './backupService';
import { selectBackupsToDelete } from '@/src/lib/backupRetention';
import { readBackupResponse } from '@/src/lib/backupIO';

const DRIVE_API_URL = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_API_URL = 'https://www.googleapis.com/upload/drive/v3/files';

const FOLDER_NAME = 'AetherScribe Backups';
const BACKUP_PROPERTY = 'aetherScribeBackup';
const BACKUP_PROPERTY_VALUE = 'workspace-v1';
const LEGACY_BACKUP_NAME = /^AetherScribe_Backup_\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.json(?:\.gz)?$/;

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string; // Ukuran byte dari Drive.
}

async function uploadDriveArchive(token: string, metadata: object, blob: Blob) {
  const session = await fetch(`${UPLOAD_API_URL}?uploadType=resumable`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(blob.size),
      'X-Upload-Content-Type': blob.type,
    },
    body: JSON.stringify(metadata),
  });
  if (!session.ok) return session;
  const location = session.headers.get('Location');
  if (!location) throw new Error('Drive tidak mengembalikan alamat unggahan.');
  const target = new URL(location, UPLOAD_API_URL);
  if (target.origin !== new URL(UPLOAD_API_URL).origin || !target.pathname.startsWith('/upload/drive/')) {
    throw new Error('Alamat unggahan Drive tidak valid.');
  }
  return fetch(target, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type },
    body: blob,
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasFileId(value: unknown): value is Record<string, unknown> & { id: string } {
  return isRecord(value) && typeof value.id === 'string' && value.id.trim().length > 0;
}

async function readDriveListing(accessToken: string, params: URLSearchParams): Promise<unknown[]> {
  const files: unknown[] = [];
  const seenTokens = new Set<string>();
  let nextPageToken: string | undefined;

  do {
    if (nextPageToken) params.set('pageToken', nextPageToken);
    const res = await fetch(`${DRIVE_API_URL}?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 401) throw new Error('TOKEN_EXPIRED');
    if (!res.ok) throw new Error(`Gagal memuat daftar cadangan Drive: ${res.status}`);

    const page: unknown = await res.json();
    if (!isRecord(page) || !Array.isArray(page.files) ||
        (page.incompleteSearch !== undefined && page.incompleteSearch !== false)) {
      throw new Error('Daftar cadangan Drive tidak valid atau tidak lengkap.');
    }

    const token = page.nextPageToken;
    if (token !== undefined) {
      if (typeof token !== 'string' || !token.trim() || seenTokens.has(token)) {
        throw new Error('Token halaman daftar cadangan Drive tidak valid.');
      }
      seenTokens.add(token);
      nextPageToken = token;
    } else {
      nextPageToken = undefined;
    }
    for (const file of page.files) files.push(file);
  } while (nextPageToken);

  return files;
}

async function getAppFolder(accessToken: string): Promise<string> {
  const folders = await readDriveListing(accessToken, new URLSearchParams({
    q: `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    spaces: 'drive',
    fields: 'nextPageToken,incompleteSearch,files(id)',
  }));
  if (!folders.every(hasFileId)) throw new Error('Daftar folder cadangan Drive tidak valid.');
  if (folders.length > 0) return folders[0].id;

  const res = await fetch(DRIVE_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  if (res.status === 401) throw new Error('TOKEN_EXPIRED');
  if (!res.ok) throw new Error(`Gagal membuat folder cadangan Drive: ${res.status}`);
  const folder: unknown = await res.json();
  if (!hasFileId(folder)) throw new Error('Drive tidak mengembalikan identitas folder cadangan.');
  return folder.id;
}

async function readDriveBackups(accessToken: string, folderId: string) {
  const parent = folderId.replace(/['\\]/g, '\\$&');
  const rows = await readDriveListing(accessToken, new URLSearchParams({
    q: `'${parent}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`,
    orderBy: 'createdTime desc',
    fields: 'nextPageToken,incompleteSearch,files(id,name,createdTime,size,appProperties)',
  }));

  const backups = new Map<string, { file: DriveBackupFile; timestamp: number; managed: boolean }>();
  for (const row of rows) {
    if (!hasFileId(row) || typeof row.name !== 'string' || typeof row.createdTime !== 'string' ||
        (row.size !== undefined && typeof row.size !== 'string') ||
        (row.appProperties !== undefined && !isRecord(row.appProperties))) {
      throw new Error('Metadata berkas dalam daftar cadangan Drive tidak valid.');
    }
    const timestamp = Date.parse(row.createdTime);
    if (!Number.isFinite(timestamp)) throw new Error('Tanggal berkas dalam daftar cadangan Drive tidak valid.');

    const managed = row.appProperties?.[BACKUP_PROPERTY] === BACKUP_PROPERTY_VALUE;
    // Nama lama membantu menemukan titik pulih. Rotasi hanya berlaku untuk arsip bertanda.
    if (managed || LEGACY_BACKUP_NAME.test(row.name)) {
      const file: DriveBackupFile = { id: row.id, name: row.name, createdTime: row.createdTime };
      if (typeof row.size === 'string') file.size = row.size;
      backups.set(file.id, { file, timestamp, managed });
    }
  }
  return [...backups.values()].sort((a, b) => b.timestamp - a.timestamp);
}

export async function syncProjectToDrive(force: boolean = false, onRetentionWarning?: (message: string) => void): Promise<boolean> {
  const accessToken = await getAccessToken();
  if (!accessToken) return false;

  const folderId = await getAppFolder(accessToken);
  const backups = await readDriveBackups(accessToken, folderId);
  if (!force && backups.length > 0) {
    const lastSyncTime = Date.parse(localStorage.getItem('last_drive_sync_time') ?? '');
    if (!Number.isFinite(lastSyncTime) || backups[0].timestamp > lastSyncTime + 1000) {
      throw new Error('CONFLICT_DETECTED');
    }
  }

  // Generate backup content and compress
  const backupObject = await backupService.collectAllData();
  const download = await backupService.prepareExternalBackup(backupObject);
  const { blob: contentBlob, compressed } = download;

  // Create new version. Ekstensi & mimeType mengikuti hasil kompresi (BK4): bila
  // kompresi gagal, simpan JSON mentah agar tetap bisa dipulihkan.
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `AetherScribe_Backup_${dateStr}${backupExtension(download)}`;
  const contentType = download.archive ? contentBlob.type : compressed ? 'application/gzip' : 'application/json';

  const metadata = {
    name: fileName,
    mimeType: contentType,
    parents: [folderId],
    appProperties: { [BACKUP_PROPERTY]: BACKUP_PROPERTY_VALUE },
  };

  const boundary = 'foo_bar_baz';

  const multipartBody = new Blob([
    `--${boundary}\r\n`,
    `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
    `${JSON.stringify(metadata)}\r\n`,
    `--${boundary}\r\n`,
    `Content-Type: ${contentType}\r\n\r\n`,
    contentBlob,
    `\r\n--${boundary}--`
  ], { type: `multipart/related; boundary=${boundary}` });

  const uploadRes = download.archive ? await uploadDriveArchive(accessToken, metadata, contentBlob) : await fetch(`${UPLOAD_API_URL}?uploadType=multipart`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: multipartBody,
  });

  if (!uploadRes.ok) {
     if (uploadRes.status === 401) throw new Error('TOKEN_EXPIRED');
     console.error('Failed to upload compressed backup', await uploadRes.text());
     return false;
  }

  const uploaded: unknown = await uploadRes.json();
  if (!hasFileId(uploaded)) throw new Error('Upload Drive tidak mengembalikan identitas file; retensi dibatalkan.');
  // Catat sukses upload sebelum retensi; kegagalan prune tidak mengubah hasil upload.
  try { localStorage.setItem('last_drive_sync_time', new Date().toISOString()); }
  catch (error) { console.warn('Upload berhasil, timestamp lokal tidak dapat disimpan:', error); }
  // Rotasi berjenjang hanya mencakup unggahan baru dan cadangan yang bertanda.
  const candidates = [
    { id: uploaded.id, ts: Date.now() },
    ...backups.filter(backup => backup.managed && backup.file.id !== uploaded.id)
      .map(backup => ({ id: backup.file.id, ts: backup.timestamp })),
  ];
  const filesToDelete = selectBackupsToDelete(candidates, c => c.ts).filter(c => c.id !== uploaded.id);
  let retentionFailed = false;
  for (const file of filesToDelete) {
    try {
      // BK9: laporkan kegagalan penghapusan agar pengguna tahu file lama masih ada.
      const delRes = await fetch(`${DRIVE_API_URL}/${encodeURIComponent(file.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!delRes.ok && delRes.status !== 404) {
        retentionFailed = true;
        console.warn(`Gagal menghapus cadangan Drive lama (${file.id}): ${delRes.status}`, await delRes.text().catch(() => ''));
      }
    } catch (error) {
      retentionFailed = true;
      console.warn('Upload berhasil, tetapi retensi Drive gagal:', error);
    }
  }
  if (retentionFailed) onRetentionWarning?.('Cadangan baru berhasil diunggah, tetapi sebagian cadangan lama gagal dibersihkan.');

  return true;
}

// Titik pulih Drive. Arsip lama yang dikenali dari nama tetap bisa dipilih.
export async function listDriveBackups(): Promise<DriveBackupFile[]> {
  const accessToken = await getAccessToken();
  if (!accessToken) throw new Error('TOKEN_EXPIRED');

  const folderId = await getAppFolder(accessToken);
  return (await readDriveBackups(accessToken, folderId)).map(backup => backup.file);
}

// Unduh satu file cadangan dari Drive lalu pulihkan. Deteksi gzip via magic bytes
// (0x1f 0x8b), bukan ekstensi — konsisten dgn jalur restore lain (BK4). Restore
// lewat sumber tunggal `backupService.restoreData` (clear+isi ulang, atomik).
export async function restoreFromDrive(fileId: string): Promise<void> {
  const accessToken = await getAccessToken();
  if (!accessToken) throw new Error('TOKEN_EXPIRED');

  const res = await fetch(`${DRIVE_API_URL}/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('TOKEN_EXPIRED');
    console.error('Failed to download drive backup', await res.text().catch(() => ''));
    throw new Error(`Gagal mengunduh cadangan Drive: ${res.status}`);
  }

  const parsed = await readBackupResponse(res);
  await backupService.restoreData(parsed);
}

