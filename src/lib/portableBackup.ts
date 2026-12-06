import { backupChecksum } from './backupEnvelope';
import {
  BACKUP_FORMAT_VERSION, type BackupData, type BackupMapRecord, type BackupScope,
  type PortableBackup, type VerifiedBackup,
  type BackupWithMoodboard,
} from './backupFormat';
import { hasMoodboardEnvelope, validateMoodboardBundle } from './moodboardArchive';
import { readBackupFile } from './backupIO';
import { BACKUP_LIMITS } from './backupLimits';
import { detachMissingWorkshopEntries, normalizeLegacyData, validateBackup } from './backupValidation';
import { chapterFromRecord } from './chapterRecord';

/** Verify the original envelope before applying any legacy normalization. */
export async function verifyBackup(input: unknown, scope?: BackupScope): Promise<BackupWithMoodboard<VerifiedBackup>> {
  const { moodboard, ...core } = hasMoodboardEnvelope(input) ? input : { moodboard: undefined };
  const envelope = hasMoodboardEnvelope(input) ? core : input;
  validateBackup(envelope, scope);
  // Snapshot JSON before awaiting crypto so the caller cannot alter verified data.
  const backup = JSON.parse(JSON.stringify(envelope)) as BackupWithMoodboard<VerifiedBackup>;
  if (backup.checksum && await backupChecksum(JSON.stringify(backup.data)) !== backup.checksum) {
    throw new Error('Verifikasi integritas gagal: cadangan rusak atau checksum tidak dapat diverifikasi.');
  }
  if (hasMoodboardEnvelope(input)) backup.moodboard = await validateMoodboardBundle(moodboard, backup.data.codex);
  return backup;
}

export async function verifyEmbeddedImage(imageDataUrl: string, imageAssetId?: string): Promise<void> {
  if (imageAssetId && await backupChecksum(imageDataUrl) !== imageAssetId) {
    throw new Error('Identitas gambar cadangan tidak cocok atau tidak dapat diverifikasi.');
  }
}

function requireEmbeddedImages(maps: BackupMapRecord[] = []) {
  for (const map of maps) {
    if (!map.imageMissing && !map.imageDataUrl) {
      throw new Error(`Gambar peta “${map.name}” tidak disertakan. Gunakan cadangan lengkap dari file/Drive.`);
    }
  }
}

function requireFullBackup(backup: VerifiedBackup) {
  if (backup.imageMode === 'references') throw new Error('Ekspor portabel membutuhkan cadangan dengan gambar lengkap.');
  requireEmbeddedImages(backup.data.maps);
}

/** Validate a standalone export, including any embedded asset hashes. */
export async function validatePortableBackup(input: unknown, scope?: BackupScope): Promise<BackupWithMoodboard<VerifiedBackup>> {
  const backup = await verifyBackup(input, scope);
  requireFullBackup(backup);
  for (const map of backup.data.maps ?? []) {
    if (map.imageDataUrl) await verifyEmbeddedImage(map.imageDataUrl, map.imageAssetId);
  }
  for (const cover of backup.data.codexCovers ?? []) {
    if (cover.imageDataUrl) await verifyEmbeddedImage(cover.imageDataUrl, cover.imageAssetId);
  }
  return backup;
}

export async function readPortableBackup(file: Blob, scope?: BackupScope): Promise<BackupWithMoodboard<VerifiedBackup>> {
  return validatePortableBackup(await readBackupFile(file), scope);
}

export function preserveOrphanedSnapshots(data: Pick<BackupData['data'], 'chapters' | 'snapshots'>) {
  const chapterIds = new Set(data.chapters.map(chapter => chapter.id));
  data.snapshots = data.snapshots.map(snapshot =>
    snapshot.orphaned || chapterIds.has(snapshot.chapterId) ? snapshot : { ...snapshot, orphaned: true });
}

export function normalizeBackupData(backup: VerifiedBackup): BackupData['data'] {
  const data = {
    ...normalizeLegacyData(backup.data),
    chapters: backup.data.chapters.map(chapterFromRecord),
  } as BackupData['data'];
  if (backup.scope !== 'project') {
    detachMissingWorkshopEntries(data);
    preserveOrphanedSnapshots(data);
  }
  return data;
}

/** Convert a self-contained legacy export to the current format without opening a database. */
export async function convertPortableBackup(input: unknown): Promise<PortableBackup> {
  if (hasMoodboardEnvelope(input)) throw new Error('Gunakan arsip biner untuk cadangan yang berisi Moodboard.');
  const backup = await verifyBackup(input);
  requireEmbeddedImages(backup.data.maps);
  for (const cover of backup.data.codexCovers ?? []) {
    if (!cover.imageDataUrl) throw new Error('Konversi portabel membutuhkan gambar sampul lengkap.');
    await verifyEmbeddedImage(cover.imageDataUrl, cover.imageAssetId);
  }
  const data = normalizeBackupData(backup);
  for (const map of data.maps ?? []) {
    if (!map.imageDataUrl) continue;
    if (map.imageAssetId) {
      await verifyEmbeddedImage(map.imageDataUrl, map.imageAssetId);
    } else {
      map.imageAssetId = await backupChecksum(map.imageDataUrl);
      if (!map.imageAssetId) throw new Error('Tidak dapat menghitung identitas gambar cadangan. Gunakan lingkungan dengan Web Crypto.');
    }
  }
  const result: PortableBackup = {
    ...backup,
    version: BACKUP_FORMAT_VERSION,
    scope: backup.scope ?? 'all',
    imageMode: 'full',
    data,
    checksum: await backupChecksum(JSON.stringify(data)),
  };
  validateBackup(result);
  return result;
}

/** Synchronous guard for output already collected and checksummed by the app. */
export function serializePortableBackup(backup: BackupData, space?: number, maxBytes = BACKUP_LIMITS.fileBytes): string {
  if (hasMoodboardEnvelope(backup)) throw new Error('Gunakan arsip biner untuk cadangan yang berisi Moodboard.');
  validateBackup(backup);
  requireFullBackup(backup);
  const text = JSON.stringify(backup, null, space);
  // A UTF-8 byte count is only needed when the upper bound crosses the limit.
  if (text.length * 3 > maxBytes && new Blob([text]).size > maxBytes) {
    throw new Error('Ukuran file cadangan melewati batas yang diizinkan.');
  }
  return text;
}
