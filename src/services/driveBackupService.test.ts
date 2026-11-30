import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { listDriveBackups, restoreFromDrive, syncProjectToDrive } from './driveBackupService';

vi.mock('./googleAuth', () => ({ getAccessToken: async () => 'synthetic-token' }));
beforeEach(async () => {
  await db.projects.put({ id: 1, name: 'Workspace aktif', description: '', createdAt: 1, lastOpened: 1 });
  vi.stubGlobal('localStorage', { getItem: vi.fn(() => null), setItem: vi.fn() });
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const table of db.tables) await table.clear();
});
afterAll(async () => { await db.delete(); });

const backupProperty = { aetherScribeBackup: 'workspace-v1' };

function driveFile(id: string, name: string, createdTime = '2026-11-01T12:00:00Z') {
  return { id, name, createdTime };
}

function mockDrivePages(page: (token: string | null) => Response) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.searchParams.has('uploadType')) return Response.json({ id: 'uploaded' });
    if (init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.searchParams.has('orderBy')) {
      expect(url.searchParams.get('fields')).toContain('nextPageToken');
      expect(url.searchParams.get('fields')).toContain('appProperties');
      return page(url.searchParams.get('pageToken'));
    }
    expect(init?.method).toBeUndefined();
    return Response.json({ files: [{ id: 'folder' }] });
  });
}

describe('A03/A05 Drive listing and retention', () => {
  it('lists identified archives across pages and deletes only marked archives after upload', async () => {
    const records = Array.from({ length: 6 }, (_, index) => ({
      ...driveFile(`managed-${index}`, `Renamed ${index}`, `2026-11-01T12:00:0${index}Z`),
      appProperties: backupProperty,
    }));
    const unrelated = driveFile('unrelated', 'Catatan.txt');
    const misleading = driveFile('similar', 'AetherScribe_Backup_2026-11-01T12-00-00-000Z.json.gz.bak');
    const legacy = { ...driveFile('legacy', 'AetherScribe_Backup_2026-11-01T12-00-00-000Z.json.gz'), size: '120' };
    const legacyJson = driveFile('legacy-json', 'AetherScribe_Backup_2026-11-01T12-00-00-000Z.json');
    const token = 'next+page=';
    const fetch = mockDrivePages(pageToken => {
      if (pageToken === null) return Response.json({ files: [unrelated, ...records.slice(2)], nextPageToken: token });
      expect(pageToken).toBe(token);
      return Response.json({ files: [misleading, legacy, legacyJson, ...records.slice(0, 2)] });
    });

    const backups = await listDriveBackups();
    expect(backups.map(file => file.id)).toEqual([
      'managed-5', 'managed-4', 'managed-3', 'managed-2', 'managed-1', 'legacy', 'legacy-json', 'managed-0',
    ]);
    expect(backups.find(file => file.id === 'legacy')).toEqual(legacy);

    fetch.mockClear();
    await expect(syncProjectToDrive(true)).resolves.toBe(true);
    const mutations = fetch.mock.calls.filter(([, init]) => init?.method);
    expect(mutations.map(([, init]) => init?.method)).toEqual(['POST', 'DELETE', 'DELETE']);
    const body = mutations[0][1]?.body;
    expect(body).toBeInstanceOf(Blob);
    if (!(body instanceof Blob)) throw new Error('Expected multipart upload');
    const metadata = JSON.parse((await body.text()).split('\r\n')[3]);
    expect(metadata.appProperties).toEqual(backupProperty);
    expect(mutations.slice(1).map(([input]) => new URL(String(input)).pathname)).toEqual([
      '/drive/v3/files/managed-1', '/drive/v3/files/managed-0',
    ]);
  });

  it('follows an empty page and detects a legacy backup conflict on the next page', async () => {
    const remote = driveFile('legacy', 'AetherScribe_Backup_2026-11-01T12-00-00-000Z.json');
    const fetch = mockDrivePages(token => token === null
      ? Response.json({ files: [], nextPageToken: 'second' })
      : Response.json({ files: [remote] }));

    await expect(syncProjectToDrive()).rejects.toThrow('CONFLICT_DETECTED');
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(fetch.mock.calls.every(([, init]) => init?.method === undefined)).toBe(true);
  });

  it('ignores unrelated and similar-looking files when checking for conflicts', async () => {
    const fetch = mockDrivePages(() => Response.json({ files: [
      driveFile('unrelated', 'Catatan.txt'),
      driveFile('similar', 'AetherScribe_Backup_salinalin.json'),
    ] }));

    await expect(syncProjectToDrive()).resolves.toBe(true);
    expect(fetch.mock.calls.map(([, init]) => init?.method)).toEqual([undefined, undefined, 'POST']);
  });

  it.each([
    ['401', () => Response.json({}, { status: 401 }), 'TOKEN_EXPIRED'],
    ['403', () => Response.json({}, { status: 403 }), '403'],
    ['429', () => Response.json({}, { status: 429 }), '429'],
    ['503', () => Response.json({}, { status: 503 }), '503'],
    ['invalid JSON', () => new Response('invalid'), /JSON|Unexpected/i],
    ['invalid envelope', () => Response.json({}), 'tidak valid'],
    ['invalid file', () => Response.json({ files: [{ id: 'missing-metadata' }] }), 'tidak valid'],
    ['incomplete search', () => Response.json({ files: [], incompleteSearch: true }), 'tidak lengkap'],
    ['repeated token', () => Response.json({ files: [], nextPageToken: 'second' }), 'Token halaman'],
    ['network error', () => { throw new Error('network'); }, 'network'],
  ] as const)('rejects %s on a later page without uploading or deleting', async (_case, failure, message) => {
    const visible = { ...driveFile('managed', 'Cadangan'), appProperties: backupProperty };
    const fetch = mockDrivePages(token => token === null
      ? Response.json({ files: [visible], nextPageToken: 'second' })
      : failure());

    await expect(syncProjectToDrive(true)).rejects.toThrow(message);
    await expect(listDriveBackups()).rejects.toThrow(message);
    expect(fetch).toHaveBeenCalledTimes(6);
    expect(fetch.mock.calls.every(([, init]) => init?.method === undefined)).toBe(true);
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });

  it('finds the existing folder on a later page before requesting backups', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(Response.json({ files: [], nextPageToken: 'folder-page' }))
      .mockResolvedValueOnce(Response.json({ files: [{ id: 'existing' }] }))
      .mockResolvedValueOnce(Response.json({ files: [] }));

    await expect(listDriveBackups()).resolves.toEqual([]);
    expect(new URL(String(fetch.mock.calls[1][0])).searchParams.get('pageToken')).toBe('folder-page');
    expect(new URL(String(fetch.mock.calls[2][0])).searchParams.get('q')).toContain("'existing' in parents");
    expect(fetch.mock.calls.every(([, init]) => init?.method === undefined)).toBe(true);
  });
});

describe('F04 Drive restore via the shared service boundary', () => {
  it.each(['project', 'future', 'malformed'])('rejects %s downloads without touching the workspace', async invalid => {
    const backup: any = {
      version: invalid === 'future' ? 9 : 7, timestamp: 1,
      scope: invalid === 'project' ? 'project' : 'all',
      data: { projects: [{ id: 2, name: 'Import', description: '', createdAt: 1, lastOpened: 1 }], chapters: [], codex: [] },
    };
    if (invalid === 'malformed') backup.data.projects = [{ id: 2 }];
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(backup)));
    await expect(restoreFromDrive('fixture')).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((await db.projects.get(1))!.name).toBe('Workspace aktif');
    expect(await db.backups.count()).toBe(0);
  });

  it('rejects a large advertised download before reading its body', async () => {
    const response = new Response('{}', { headers: { 'content-length': String(65 * 1024 * 1024) } });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
    await expect(restoreFromDrive('fixture')).rejects.toThrow(/64 MiB/);
    expect((await db.projects.get(1))!.name).toBe('Workspace aktif');
  });
});
