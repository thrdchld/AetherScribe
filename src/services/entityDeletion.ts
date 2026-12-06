import { db } from '@/src/db';
import { assertWriteId } from './writeIntegrity';
import { PROJECT_DELETE_TABLES, TABLE_CATALOG } from '@/src/lib/tableCatalog';
import { detachWorkshopEntry, parseWorkshopEntryKey } from '@/src/lib/workshopReference';
import { routePoints } from '@/src/lib/atlasRoutePoints';
import { mapChatChapterReferences } from '@/src/lib/chatChapterReferences';
import { isNovaConversation } from '@/src/services/chatSessionOperations';
import { removeMoodboardForEntries } from './moodboardOperations';

export const domainTables = () => PROJECT_DELETE_TABLES.map(name => db[name]);

async function removeChapterReferences(chapterIds: number[], deletedChapter?: { projectId: number; title: string }) {
  if (!chapterIds.length) return;
  const targets = new Set(chapterIds);
  const pointsToTarget = (id?: number) => id !== undefined && targets.has(id);
  await db.snapshots.where('chapterId').anyOf(chapterIds).filter(row => row.orphaned !== true).delete();
  await db.sceneEmbeddings.where('chapterId').anyOf(chapterIds).delete();
  await db.timeline.filter(r => pointsToTarget(r.chapterId)).modify(r => { delete r.chapterId; });
  await db.chatSessions.filter(r => pointsToTarget(r.chapterId) || pointsToTarget(r.activeChapterId) ||
    r.messages.some(message => message.requestSnapshot?.chapterReferences?.some(ref => pointsToTarget(ref.chapterId))) ||
    r.draft?.attachedChapterIds?.some(pointsToTarget) === true ||
    r.draft?.workshopReferences?.some(ref => ref.kind !== 'codex' && pointsToTarget(ref.kind === 'quote' ? ref.chapterId : ref.id)) === true).modify(r => {
    if (pointsToTarget(r.chapterId)) {
      if (isNovaConversation(r)) {
        r.kind = 'scribble';
        r.archivedChapterTitle = (deletedChapter?.projectId === r.projectId && deletedChapter.title.trim()) || 'Bab tanpa judul';
      }
      delete r.chapterId;
    }
    if (pointsToTarget(r.activeChapterId)) delete r.activeChapterId;
    r.messages = mapChatChapterReferences(r.messages, id => targets.has(id) ? undefined : id);
    if (r.draft?.attachedChapterIds?.some(pointsToTarget)) {
      r.draft.attachedChapterIds = r.draft.attachedChapterIds.filter(id => !targets.has(id));
    }
    if (r.draft?.workshopReferences) r.draft.workshopReferences = r.draft.workshopReferences.filter(ref =>
      ref.kind === 'codex' || !pointsToTarget(ref.kind === 'quote' ? ref.chapterId : ref.id));
  });
  await db.plotPromises.filter(r => pointsToTarget(r.plantedChapterId)).modify(r => { delete r.plantedChapterId; });
}

/** Dipanggil di transaksi penghapusan bab. */
export async function removeChapterRelations(projectId: number, chapterId: number) {
  const chapter = await db.chapters.get(chapterId);
  await removeChapterReferences([chapterId], chapter);
  await db.novelNotes.where('projectId').equals(projectId)
    .filter(note => note.chapterIds.includes(chapterId))
    .modify(note => { note.chapterIds = note.chapterIds.filter(id => id !== chapterId); });
  await db.codex.where('projectId').equals(projectId)
    .filter(entry => entry.details?.some(detail => detail.revisions?.some(revision => revision.chapterId === chapterId)) === true)
    .modify(entry => {
      for (const detail of entry.details ?? []) for (const revision of detail.revisions ?? []) {
        if (revision.chapterId !== chapterId) continue;
        delete revision.chapterId;
        revision.detachedChapterTitle = chapter?.title || 'Bab terhapus';
      }
    });
  await db.continuityTriage.where('projectId').equals(projectId).delete();
}

export function notifyDeletedChapters(ids: number[]) {
  if (typeof window === 'undefined') return;
  for (const id of ids) {
    try { localStorage.removeItem(`ai_inline_consistency_cache_${id}`); } catch { /* DB tetap sumber utama */ }
  }
  window.dispatchEvent(new CustomEvent('aetherscribe-chapters-deleted', { detail: ids }));
}

export async function deleteAtlasMap(projectId: number, id: number) {
  assertWriteId(projectId, 'ID proyek');
  assertWriteId(id, 'ID peta');
  await db.transaction('rw', db.maps, db.mapMarkers, async () => {
    const map = await db.maps.get(id);
    if (!map || map.projectId !== projectId) throw new Error('Peta tidak ditemukan dalam proyek ini.');
    await removeMapReferences([id]);
    await db.maps.delete(id);
  });
}

async function removeMapReferences(mapIds: number[]) {
  if (!mapIds.length) return;
  const targets = new Set(mapIds);
  await db.mapMarkers.where('mapId').anyOf(mapIds).delete();
  await db.mapMarkers.filter(r => r.linkedMapId !== undefined && targets.has(r.linkedMapId)).modify(r => { delete r.linkedMapId; });
}

async function removeCodexReferences(codexIds: number[]) {
  if (!codexIds.length) return;
  await db.codexCovers.where('codexId').anyOf(codexIds).delete();
  await removeMoodboardForEntries(codexIds);
  const targets = new Set(codexIds);
  const embeddingKeys = new Set(codexIds.map(String));
  const pointsToTarget = (id?: number) => id !== undefined && targets.has(id);
  await db.relationships.filter(r => targets.has(r.sourceId) || targets.has(r.targetId)).delete();
  await db.embeddings.filter(r => embeddingKeys.has(String(r.codexId))).delete();
  await db.timeline.filter(r => Array.isArray(r.characterIds) && r.characterIds.some(pointsToTarget)).modify(r => {
    r.characterIds = r.characterIds?.filter(id => !targets.has(id));
  });
  await db.mapMarkers.where('codexId').anyOf(codexIds).modify(r => { delete r.codexId; });
  await db.mapMarkers.filter(route => routePoints(route).some(point => pointsToTarget(point.codexId)))
    .modify(route => {
      for (const point of routePoints(route)) if (pointsToTarget(point.codexId)) delete point.codexId;
    });
  await db.plotPromises.filter(r => pointsToTarget(r.codexId) || pointsToTarget(r.payoffCodexId)).modify(r => {
    if (pointsToTarget(r.codexId)) delete r.codexId;
    if (pointsToTarget(r.payoffCodexId)) delete r.payoffCodexId;
  });
  await db.chatSessions.filter(row => {
    const entryId = parseWorkshopEntryKey(row.workshopKey);
    return typeof entryId === 'number' && targets.has(entryId);
  }).modify(detachWorkshopEntry);
  await db.chatSessions.filter(row => !!row.draft && (row.draft.attachedCodexIds.some(pointsToTarget) ||
    row.draft.workshopReferences?.some(ref => ref.kind === 'codex' && pointsToTarget(ref.id)) === true)).modify(row => {
    if (row.draft) {
      row.draft.attachedCodexIds = row.draft.attachedCodexIds.filter(id => !targets.has(id));
      if (row.draft.workshopReferences) row.draft.workshopReferences = row.draft.workshopReferences.filter(ref =>
        ref.kind !== 'codex' || !pointsToTarget(ref.id));
    }
  });
}

export async function deleteCodexEntry(id: number) {
  assertWriteId(id, 'ID entri Codex');
  await db.transaction('rw', [...domainTables(), db.moodboardAssets, db.moodboardBackupAssets], async () => {
    const entry = await db.codex.get(id);
    if (!entry) throw new Error('Entri tidak ditemukan.');
    await removeCodexReferences([id]);
    await db.continuityTriage.where('projectId').equals(entry.projectId).delete();
    await db.codex.delete(id);
  });
}

export async function deleteProjectData(id: number) {
  assertWriteId(id, 'ID proyek');
  const deleted = await db.transaction('rw', [...domainTables(), db.moodboardAssets, db.moodboardBackupAssets], async () => {
    if (!await db.projects.get(id)) throw new Error('Proyek tidak ditemukan.');
    const chapters = await db.chapters.where('projectId').equals(id).primaryKeys() as number[];
    const maps = await db.maps.where('projectId').equals(id).primaryKeys() as number[];
    const codex = await db.codex.where('projectId').equals(id).primaryKeys() as number[];
    await removeChapterReferences(chapters);
    await removeMapReferences(maps);
    await removeCodexReferences(codex);
    for (const name of PROJECT_DELETE_TABLES) {
      if (TABLE_CATALOG[name].scope === 'project') {
        await db[name].where('projectId').equals(id).delete();
      }
    }
    await db.projects.delete(id);
    return chapters;
  });
  notifyDeletedChapters(deleted);
}
