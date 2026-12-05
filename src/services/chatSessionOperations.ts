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
  for (const reference of patch.draft?.workshopReferences ?? []) {
    if (reference.kind === 'codex') await requireProjectReference(db.codex, reference.id, projectId);
    else await requireProjectReference(db.chapters, reference.kind === 'quote' ? reference.chapterId : reference.id, projectId);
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

export async function readWorkshopHistory(projectId: number, forEntryId?: number) {
  const sessions = await db.chatSessions.where('projectId').equals(projectId)
    .and(session => session.kind === 'workshop' &&
      (forEntryId === undefined || parseWorkshopEntryKey(session.workshopKey) === forEntryId))
    .toArray();
  return sessions.flatMap(({ id, workshopKey, title, messages, lastMessageAt, draft, workshopDraft, workshopAutoFill, workshopSourceQuote }) => {
    const entryId = parseWorkshopEntryKey(workshopKey);
    if (id === undefined || entryId === null) return [];
    const hasMessages = messages.some(message => !message.isWelcome && !message.isError && message.content.trim());
    const isPublishedDraft = entryId !== undefined && workshopAutoFill !== undefined;
    const hasUnsentDraft = draft?.input.trim() || draft?.workshopReferences?.length;
    if (!hasMessages && !workshopDraft && !workshopSourceQuote && !isPublishedDraft && !hasUnsentDraft) return [];
    const question = (messages.find(message => message.role === 'user' && message.content.trim())?.content || draft?.input)
      ?.trim().replace(/\s+/g, ' ').slice(0, 160);
    const quotePreview = workshopSourceQuote?.trim().replace(/\s+/g, ' ').slice(0, 160);
    return [{
      id, entryId, workshopKey, title, question, lastMessageAt,
      draftName: workshopDraft?.name.trim(), draftCategory: workshopDraft?.category, quotePreview,
    }];
  }).sort((a, b) => b.lastMessageAt - a.lastMessageAt || b.id - a.id);
}

export async function readWorkshopSession(projectId: number, sessionId: number, entryId: number | undefined) {
  const session = await db.chatSessions.get(sessionId);
  if (!session || session.projectId !== projectId || session.kind !== 'workshop' ||
    parseWorkshopEntryKey(session.workshopKey) !== entryId) {
    throw new Error('Percakapan ini sudah tidak tersedia di Lokakarya.');
  }
  return { ...session, id: sessionId };
}

export function deleteChatSession(id: number) {
  return db.chatSessions.delete(id);
}

export function deleteWorkshopSession(projectId: number, sessionId: number, entryId?: number) {
  return db.transaction('rw', db.chatSessions, async () => {
    await readWorkshopSession(projectId, sessionId, entryId);
    await deleteChatSession(sessionId);
  });
}
