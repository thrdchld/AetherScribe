import { db } from '@/src/db';
import { readChaptersById } from '@/src/services/chapterQueries';
import { flushActiveEditor } from '@/src/features/editor/editorBridge';

export async function readManuscriptExport(projectId: number, selectedIds: readonly number[]) {
  const ids = [...new Set(selectedIds)];
  if (!ids.length) throw new Error('Pilih setidaknya satu bab untuk diekspor.');

  await flushActiveEditor();

  return db.transaction('r', [db.projects, db.chapters], async () => {
    const project = await db.projects.get(projectId);
    if (!project) throw new Error('Proyek tidak ditemukan.');
    const chapters = (await readChaptersById(ids)).map(chapter => {
      if (!chapter || chapter.projectId !== projectId) {
        throw new Error('Pilihan bab berubah. Periksa kembali daftar bab lalu coba lagi.');
      }
      return chapter;
    });
    chapters.sort((a, b) => a.order - b.order || a.id! - b.id!);
    return { project, chapters };
  });
}
