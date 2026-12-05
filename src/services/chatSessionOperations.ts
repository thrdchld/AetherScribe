import { db } from '@/src/db';
import { addOwned, patchOwned, requireProjectReference, requireRow } from './writeIntegrity';
import type { ChatMessage, ChatSession, ChatSessionDraft } from '@/src/types';
import { parseWorkshopEntryKey, workshopEntryKey } from '@/src/lib/workshopReference';
import { stripLoreTags } from '@/src/lib/loreUtils';
import { mapChatChapterReferences } from '@/src/lib/chatChapterReferences';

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

export type NovaConversationScope = Pick<ChatSession, 'projectId' | 'chapterId'>;

export function isNovaConversation(session: ChatSession) {
  return session.kind === 'scribble' || (session.kind === undefined && /Scribble$/.test(session.title));
}

function belongsToNovaScope(session: ChatSession, { projectId, chapterId }: NovaConversationScope) {
  return session.projectId === projectId && session.chapterId === chapterId &&
    session.archivedChapterTitle === undefined && isNovaConversation(session);
}

function newestNovaFirst(a: ChatSession, b: ChatSession) {
  return b.lastMessageAt - a.lastMessageAt || (b.id ?? 0) - (a.id ?? 0);
}

export async function readNovaConversations(scope: NovaConversationScope) {
  const byScope = scope.chapterId === undefined
    ? db.chatSessions.where('projectId').equals(scope.projectId)
    : db.chatSessions.where('chapterId').equals(scope.chapterId);
  const sessions = await byScope.and(session => belongsToNovaScope(session, scope)).toArray();
  return sessions.sort(newestNovaFirst);
}

export async function readNovaChapterConversations(projectId: number) {
  const sessions = await db.chatSessions.where('projectId').equals(projectId)
    .and(session => isNovaConversation(session) &&
      (session.chapterId !== undefined || session.archivedChapterTitle !== undefined)).toArray();
  return sessions.sort(newestNovaFirst);
}

export async function readNovaConversation(scope: NovaConversationScope, id: number) {
  const session = await db.chatSessions.get(id);
  return session && belongsToNovaScope(session, scope) ? session : undefined;
}

function firstNovaQuestion(messages: ChatMessage[]) {
  const question = messages.find(message => message.role === 'user' && message.content.trim());
  return question && stripLoreTags(question.content).trim().replace(/\s+/g, ' ');
}

function novaQuestionTitle(question: string) {
  return question.length > 56 ? `${question.slice(0, 56).trimEnd()}…` : question;
}

export function novaConversationTitle(session: ChatSession) {
  if (!/Scribble$/.test(session.title)) return session.title;
  const question = firstNovaQuestion(session.messages);
  return question ? novaQuestionTitle(question) : 'Percakapan baru';
}

export const NOVA_CODEX_WELCOME = 'Halo! Saya Nova. Kamu bisa bertanya tentang tokoh, lokasi, faksi, atau relasi di Codex proyek ini. Sebut nama dalam pertanyaan atau ketik @ untuk memilih rujukan.';

function novaWelcomeMessage(chapterId?: number): ChatMessage {
  const timestamp = Date.now();
  return {
    id: `welcome-${timestamp}`,
    role: 'model',
    content: chapterId === undefined ? NOVA_CODEX_WELCOME
      : 'Halo! Saya Scribble Assistant. Saya memantau draf Anda secara real-time untuk membantu detail lore atau brainstorming cepat di sini.',
    isWelcome: true,
    timestamp,
  };
}

export function createNovaConversation(scope: NovaConversationScope) {
  const welcome = novaWelcomeMessage(scope.chapterId);
  return addChatSession({
    ...scope,
    kind: 'scribble',
    title: 'Percakapan baru',
    messages: [welcome],
    lastMessageAt: welcome.timestamp,
  });
}

export function ensureNovaConversation(scope: NovaConversationScope) {
  return db.transaction('rw', [db.chatSessions, db.projects, db.chapters, db.codex], async () => {
    const [latest] = await readNovaConversations(scope);
    return latest?.id ?? createNovaConversation(scope);
  });
}

export async function requireNovaConversationRevision(scope: NovaConversationScope, id: number, expectedLastMessageAt: number) {
  const session = await readNovaConversation(scope, id);
  if (!session) throw new Error('Percakapan Nova ini sudah tidak tersedia.');
  if (session.lastMessageAt !== expectedLastMessageAt) {
    throw new Error('Percakapan Nova berubah di tab lain. Periksa pesan terbaru sebelum mencoba lagi.');
  }
  return session;
}

export function saveNovaMessages(scope: NovaConversationScope, id: number, messages: ChatMessage[], expectedLastMessageAt: number) {
  return db.transaction('rw', [db.chatSessions, db.chapters, db.codex], async () => {
    const session = await requireNovaConversationRevision(scope, id, expectedLastMessageAt);
    const chapterIds = new Set(messages.flatMap(message =>
      message.requestSnapshot?.chapterReferences?.flatMap(reference =>
        reference.chapterId === undefined ? [] : [reference.chapterId]) ?? []));
    const ownedIds = new Set(chapterIds.size
      ? await db.chapters.where('projectId').equals(scope.projectId).primaryKeys()
      : []);
    // A chapter can be deleted between sending the question and saving the streamed reply.
    const savedMessages = chapterIds.size ? mapChatChapterReferences(messages, id => ownedIds.has(id) ? id : undefined) : messages;
    const lastMessageAt = Math.max(Date.now(), session.lastMessageAt + 1);
    const firstQuestion = !firstNovaQuestion(session.messages) && firstNovaQuestion(messages);
    await updateChatSession(id, {
      messages: savedMessages, lastMessageAt,
      ...(firstQuestion && { kind: 'scribble', title: novaQuestionTitle(firstQuestion) }),
    });
    return { lastMessageAt, messages: savedMessages };
  });
}

export function deleteNovaConversation(scope: NovaConversationScope, id: number) {
  return db.transaction('rw', db.chatSessions, async () => {
    if (!await readNovaConversation(scope, id)) throw new Error('Percakapan Nova ini sudah tidak tersedia.');
    await deleteChatSession(id);
  });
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
