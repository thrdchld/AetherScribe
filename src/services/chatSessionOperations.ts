import { db } from '@/src/db';
import { addOwned, patchOwned, requireProjectReference, requireRow } from './writeIntegrity';
import type { ChatSession, ChatSessionDraft } from '@/src/types';
import { parseWorkshopEntryKey, workshopEntryKey } from '@/src/lib/workshopReference';

function canonicalizeWorkshopKey<T extends Pick<ChatSession, 'workshopKey'>>(input: T): T {
  const entryId = parseWorkshopEntryKey(input.workshopKey);
  if (entryId === null) throw new Error('Referensi entri Workshop tidak valid.');
  return entryId === undefined ? input : { ...input, workshopKey: workshopEntryKey(entryId) };
}

async function validateSessionRefs(patch: Partial<ChatSession>, projectId: number) {
  await requireProjectReference(db.chapters, patch.chapterId, projectId);
  await requireProjectReference(db.chapters, patch.activeChapterId, projectId);
  for (const id of patch.draft?.attachedChapterIds ?? []) {
    await requireProjectReference(db.chapters, id, projectId);
  }
  await requireProjectReference(db.codex, parseWorkshopEntryKey(patch.workshopKey) ?? undefined, projectId);
  for (const id of patch.draft?.attachedCodexIds ?? []) {
    await requireProjectReference(db.codex, id, projectId);
  }
}

export async function addChatSession(session: Omit<ChatSession, 'id'>) {
  return addOwned(db.chatSessions, canonicalizeWorkshopKey(session), [db.chapters, db.codex], validateSessionRefs);
}

export async function updateChatSession(id: number, changes: Partial<Omit<ChatSession, 'id' | 'projectId'>>) {
  return patchOwned(db.chatSessions, id, canonicalizeWorkshopKey(changes), [db.chapters, db.codex], validateSessionRefs);
}

export function saveStudioQuestion(
  id: number, changes: Pick<ChatSession, 'messages' | 'lastMessageAt'> & { title?: string }, draft: ChatSessionDraft | undefined,
) {
  return db.transaction('rw', [db.chatSessions, db.chapters, db.codex], async () => {
    const session = await requireRow(db.chatSessions, id);
    const clearDraft = draft !== undefined && session.draft?.revision === draft.revision;
    await updateChatSession(id, { ...changes, ...(clearDraft && { draft: undefined }) });
    return clearDraft;
  });
}

export async function findWorkshopSession(projectId: number, key: string) {
  const entryId = parseWorkshopEntryKey(key);
  const matches = await db.chatSessions.where('projectId').equals(projectId)
    .and(session => session.kind === 'workshop' && (session.workshopKey === key ||
      (typeof entryId === 'number' && parseWorkshopEntryKey(session.workshopKey) === entryId)))
    .toArray();
  return matches.find(session => session.workshopKey === key) ?? matches[0];
}

export function deleteChatSession(id: number) {
  return db.chatSessions.delete(id);
}
