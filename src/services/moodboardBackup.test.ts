import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { moodboardHash, type MoodboardDraft } from '@/src/lib/moodboard';
import { readBackupFile, readBackupResponse } from '@/src/lib/backupIO';
import { backupExtension, backupService } from './backupService';
import { addCodexEntry } from './codexOperations';
import { deleteCodexEntry } from './entityDeletion';
import { addMoodboardImages, deleteMoodboardImage, editMoodboardImage } from './moodboardOperations';
import { restoreFromDrive, syncProjectToDrive } from './driveBackupService';

vi.mock('./googleAuth', () => ({ getAccessToken: async () => 'synthetic-token' }));

const entry = { projectId: 1, name: 'Mira', category: 'character', description: 'Penjaga gerbang', aliases: [], tags: [] };
const red = 'UklGRjwAAABXRUJQVlA4IDAAAADQAQCdASoIAAgAAUAmJaACdLoB+AADsAD+8ut//NgVzXPv9//S4P0uD9Lg/9KQAAA=';
const blue = 'UklGRjoAAABXRUJQVlA4IC4AAACQAQCdASoIAAgAAUAmJaACdLoAA5gA/vtV4/+lwf/S4P/pcH/pcH8bss4bpAAA';

async function asset(base64: string) {
  const blob = new Blob([Uint8Array.from(atob(base64), char => char.charCodeAt(0))], { type: 'image/webp' });
  return { hash: await moodboardHash(blob), blob };
}

async function draft(caption = 'Seragam Mira.\n\nDipakai sampai Bab 8.'): Promise<MoodboardDraft> {
  return { caption, image: await asset(red), thumbnail: await asset(blue) };
}

beforeEach(async () => {
  await db.projects.add({ id: 1, name: 'Uji lokal', description: '', createdAt: 1, lastOpened: 1 });
  await db.chapters.add({ id: 1, projectId: 1, title: 'Bab 1', content: '<p>Naskah uji.</p>', order: 0, lastModified: 1 });
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const table of db.tables) await table.clear();
});
afterAll(async () => { await db.delete(); });

it('commits the new entry and images together and rolls back a failed write', async () => {
  const image = await draft();
  vi.spyOn(db.moodboardImages, 'bulkAdd').mockRejectedValueOnce(new DOMException('Kuota penuh', 'QuotaExceededError'));
  await expect(addCodexEntry(entry, undefined, [image])).rejects.toThrow('Kuota');
  expect(await db.codex.count()).toBe(0);
  expect(await db.moodboardAssets.count()).toBe(0);
  expect((await db.chapters.get(1))?.content).toBe('<p>Naskah uji.</p>');
  const id = await addCodexEntry(entry, undefined, [image]);
  await Promise.all([addMoodboardImages(id, [image]), addMoodboardImages(id, [image])]);
  expect((await db.moodboardImages.toArray()).map(row => row.position)).toEqual([0, 1, 2]);
  expect(await db.moodboardAssets.count()).toBe(2);
});

it('round-trips archive files, remaps the owners, and rejects corrupt asset bytes before overwriting the workspace', async () => {
  const legacy = await backupService.collectAllData();
  const first = await draft();
  const id = await addCodexEntry(entry, undefined, [first, await draft('')]);
  const full = await backupService.prepareBackupDownload(await backupService.collectAllData());
  const project = await backupService.prepareBackupDownload(await backupService.collectProjectData(1));
  expect(backupExtension(full)).toBe('.aetherscribe');
  const { projectId } = await backupService.importProjectData(await readBackupFile(project.blob));
  const copy = await db.moodboardImages.where('projectId').equals(projectId).toArray();
  expect(copy).toHaveLength(2);
  expect(copy.every(image => image.codexId !== id)).toBe(true);
  expect((await db.codex.get(copy[0].codexId))?.projectId).toBe(projectId);
  expect(copy.map(image => image.caption)).toEqual([first.caption, '']);
  const broken = new Blob([full.blob.slice(0, -1), new Uint8Array([0xff])]);
  await expect(backupService.restoreData(await readBackupFile(broken))).rejects.toThrow(/rusak|hash/);
  expect(await db.backups.count()).toBe(0);
  expect(await db.projects.count()).toBe(2);
  await backupService.restoreData(legacy);
  expect(await db.moodboardImages.count()).toBe(0);
  await backupService.restoreData(await readBackupResponse(new Response(full.blob)));
  expect(await db.projects.count()).toBe(1);
  expect((await db.moodboardImages.where('codexId').equals(id).toArray()).map(image => image.caption)).toEqual([first.caption, '']);
  expect((await db.moodboardAssets.get(first.image.hash))?.blob.size).toBe(first.image.blob.size);
  expect((await db.chapters.get(1))?.content).toBe('<p>Naskah uji.</p>');
});

it('keeps assets referenced by a snapshot through edits and deletion and releases them when that snapshot is evicted', async () => {
  const old = await draft();
  const codexId = await addCodexEntry(entry, undefined, [old]);
  const original = (await db.moodboardImages.toArray())[0];
  const source = await backupService.collectAllData('references');
  await backupService.saveToInternalDB({ ...source, timestamp: 1 });
  const saved = (await db.backups.toArray())[0];
  await editMoodboardImage(original.id, 'Keterangan baru', { caption: '', image: old.thumbnail, thumbnail: old.thumbnail });
  await deleteCodexEntry(codexId);
  expect(await db.moodboardImages.count()).toBe(0);
  expect(await db.moodboardAssets.count()).toBe(2);
  await backupService.restoreFromBackup(saved.id!);
  expect((await db.moodboardImages.get(original.id))?.caption).toBe(old.caption);
  expect((await db.moodboardImages.get(original.id))?.imageHash).toBe(old.image.hash);
  await deleteMoodboardImage(original.id);
  await backupService.saveToInternalDB({ ...await backupService.collectAllData('references'), timestamp: Date.now() });
  expect(await backupService.evictOldestAutoBackup()).toBe(true);
  expect(await db.moodboardAssets.count()).toBe(0);
  expect(await db.moodboardBackupAssets.count()).toBe(0);
});

it('writes folder archives and uses the Drive binary upload and restore paths', async () => {
  const image = await draft();
  await addCodexEntry(entry, undefined, [image]);
  const write = vi.fn();
  const getFileHandle = vi.fn().mockResolvedValue({ createWritable: async () => ({ write, close: vi.fn() }) });
  await backupService.saveToDirectory(await backupService.collectAllData(), {
    getFileHandle, async *values() { yield* []; },
  } as unknown as FileSystemDirectoryHandle);
  expect(getFileHandle.mock.calls[0][0]).toMatch(/\.aetherscribe$/);
  const file = write.mock.calls[0][0] as Blob;
  expect(await readBackupFile(file)).toMatchObject({ moodboard: { images: [{ caption: image.caption }] } });
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
  let uploaded: Blob | undefined;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    if (url.searchParams.get('uploadType') === 'resumable') {
      expect(JSON.parse(String(init?.body)).name).toMatch(/\.aetherscribe$/);
      return new Response(null, { headers: { Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=test' } });
    }
    if (init?.method === 'PUT') {
      expect(init.body).toBeInstanceOf(Blob);
      uploaded = init.body as Blob;
      return Response.json({ id: 'uploaded' });
    }
    if (url.searchParams.get('alt') === 'media') return new Response(uploaded);
    if (url.searchParams.has('orderBy')) return Response.json({ files: [] });
    return Response.json({ files: [{ id: 'folder' }] });
  });
  expect(await syncProjectToDrive(true)).toBe(true);
  await deleteMoodboardImage((await db.moodboardImages.toArray())[0].id);
  await restoreFromDrive('uploaded');
  expect((await db.moodboardImages.toArray())[0].caption).toBe(image.caption);
});
