import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { registerActiveEditor, unregisterActiveEditor } from '@/src/features/editor/editorBridge';
import { readManuscriptExport } from '@/src/services/manuscriptExport';

beforeEach(async () => {
  await db.projects.bulkAdd([1, 2].map(id => ({ id, name: `Proyek ${id}`, description: '', createdAt: 1, lastOpened: 1 })));
  const row = { title: 'Bab uji', content: '<p>Isi</p>', lastModified: 1 };
  await db.chapters.bulkAdd([
    { ...row, id: 1, projectId: 1, order: 4 }, { ...row, id: 2, projectId: 1, order: 4 },
    { ...row, id: 3, projectId: 1, order: 0 }, { ...row, id: 4, projectId: 2, order: 0 },
  ]);
});
afterEach(async () => { await db.chapters.clear(); await db.projects.clear(); });
afterAll(() => db.delete());

it('uses manuscript order with ID tie-breaking and ignores duplicate selections', async () => {
  const { project, chapters } = await readManuscriptExport(1, [2, 3, 1, 2]);
  expect(project.id).toBe(1);
  expect(chapters.map(chapter => chapter.id)).toEqual([3, 1, 2]);
});

it.each([4, 999])('rejects a selection containing a foreign or missing chapter (%d)', async id => {
  await expect(readManuscriptExport(1, [1, id])).rejects.toThrow('Pilihan bab berubah');
});

it('stops before reading the manuscript if the active draft cannot be saved', async () => {
  const bridge = { getChapterId: () => 1, flush: vi.fn().mockRejectedValue(new Error('Simpan gagal')), reload: vi.fn() };
  const read = vi.spyOn(db.chapters, 'bulkGet');
  registerActiveEditor(bridge);
  try {
    await expect(readManuscriptExport(1, [1])).rejects.toThrow('Simpan gagal');
    expect(read).not.toHaveBeenCalled();
  } finally {
    unregisterActiveEditor(bridge);
    read.mockRestore();
  }
});
