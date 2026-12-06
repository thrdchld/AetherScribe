import { db } from '@/src/db';
import { BACKUP_TABLES, TABLE_CATALOG } from '@/src/lib/tableCatalog';
import { flushActiveEditor } from '@/src/features/editor/editorBridge';
import { detachWorkshopEntry, parseWorkshopEntryKey } from '@/src/lib/workshopReference';
import { chapterFromRecord } from '@/src/lib/chapterRecord';
import type { ChapterExportRecord } from '@/src/lib/chapterContracts';
import type { ChatSession, CodexCoverImage } from '@/src/types';
import type { MoodboardBundle } from '@/src/lib/moodboard';
import { resolveMoodboardAssets } from './moodboardOperations';

type BackupSnapshot = Record<string, any[]> & { chapters: ChapterExportRecord[]; codexCovers: CodexCoverImage[] };

async function preserveLegacyWorkshopMessages(data: Record<string, any[]>, projectId?: number) {
  const sessions: ChatSession[] = data.chatSessions;
  if (!sessions.length) return;
  const exportedEntries = new Set(data.codex.map(row => row.id));
  const unresolved = sessions.flatMap(session => {
    const id = parseWorkshopEntryKey(session.workshopKey);
    return typeof id === 'number' && !exportedEntries.has(id) ? [{ session, id }] : [];
  });
  if (!unresolved.length) return;

  // A scoped export must distinguish deleted entries from invalid cross-project links.
  const remainingEntries = projectId === undefined ? [] : await db.codex.bulkGet([...new Set(unresolved.map(row => row.id))]);
  const existingIds = new Set(remainingEntries.map(row => row?.id));
  for (const { session, id } of unresolved) {
    if (!existingIds.has(id)) detachWorkshopEntry(session);
  }
}

/** Hanya operasi IndexedDB di transaksi; Blob dibaca sebagai Blob, belum diserialisasi. */
export async function readBackupSnapshot(projectId?: number): Promise<{ rows: BackupSnapshot; moodboard?: MoodboardBundle }> {
  await flushActiveEditor();
  const tables = projectId === undefined ? BACKUP_TABLES : BACKUP_TABLES.filter(name => TABLE_CATALOG[name].projectImport === 'remap');
  return db.transaction('r', [...tables.map(name => db[name]), db.moodboardImages, db.moodboardAssets], async () => {
    const data = {} as BackupSnapshot;
    for (const name of tables) {
      const table = db[name];
      const { scope } = TABLE_CATALOG[name];
      if (name === 'chapters') {
        const rows = await (projectId === undefined ? db.chapters.toArray() : db.chapters.where('projectId').equals(projectId).toArray());
        data.chapters = rows.map(chapterFromRecord);
      } else if (name === 'codexCovers') {
        data.codexCovers = await (projectId === undefined ? db.codexCovers.toArray() : db.codexCovers.where('projectId').equals(projectId).toArray());
      } else if (projectId === undefined) data[name] = await table.toArray();
      else if (scope === 'project-root') data[name] = await table.where('id').equals(projectId).toArray();
      else if (scope === 'chapter') {
        const ids = data.chapters.map(row => row.id);
        data[name] = ids.length ? await table.where('chapterId').anyOf(ids).toArray() : [];
        if (name === 'snapshots') data[name] = data[name].filter(row => row.orphaned !== true);
      } else data[name] = await table.where('projectId').equals(projectId).toArray();
    }
    if (projectId !== undefined && !data.projects.length) throw new Error('Proyek tidak ditemukan.');
    await preserveLegacyWorkshopMessages(data, projectId);
    const images = await (projectId === undefined ? db.moodboardImages.toArray() : db.moodboardImages.where('projectId').equals(projectId).toArray());
    return { rows: data, ...(images.length ? { moodboard: await resolveMoodboardAssets(images) } : {}) };
  });
}
