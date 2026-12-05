// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { ensureNovaConversation, readNovaConversations, saveNovaMessages } from '@/src/services/chatSessionOperations';
import { useScribbleAssistantPanel } from './useScribbleAssistantPanel';

const { processChat, cancelAI } = vi.hoisted(() => ({ processChat: vi.fn(), cancelAI: vi.fn() }));
vi.mock('@/src/services/ai', () => ({ processChat, cancelAI }));
vi.mock('@/src/contexts/NavigationContext', () => ({ useNavigation: () => ({ setViewMode: vi.fn() }) }));
vi.mock('@/src/hooks/useToast', () => ({ useToast: () => ({ toast: { error: vi.fn() } }) }));
vi.mock('@/src/hooks/useAvailableProviders', () => ({
  useAvailableProviders: () => ({
    selectedProvider: 'ollama', providerReady: true, canUseSelectedProvider: () => true,
  }),
}));

beforeEach(async () => {
  await db.projects.bulkAdd([1, 2].map(id => ({ id, name: `Novel ${id}`, description: '', createdAt: 1, lastOpened: 1 })));
  await db.chapters.bulkAdd([1, 2, 3].map(id => ({
    id, projectId: id === 3 ? 2 : 1, title: `Bab ${id}`, content: '', order: id, lastModified: 1,
  })));
});
afterEach(async () => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
  await Promise.all([db.chatSessions.clear(), db.chapters.clear(), db.projects.clear()]);
});
afterAll(async () => { await db.delete(); });

it('creates only one initial conversation for concurrent opens and rejects foreign chapters', async () => {
  const scope = { projectId: 1, chapterId: 1 };
  const [first, second] = await Promise.all([ensureNovaConversation(scope), ensureNovaConversation(scope)]);
  expect(second).toBe(first);
  expect(await readNovaConversations(scope)).toHaveLength(1);
  await expect(ensureNovaConversation({ projectId: 1, chapterId: 3 })).rejects.toThrow('proyek lain');
  await expect(saveNovaMessages({ projectId: 1 }, first, [], 0)).rejects.toThrow('tidak tersedia');
});

it('reopens the remaining session after deleting the active one and creates a blank session after deleting the last one', async () => {
  const scope = { projectId: 1 };
  const first = await ensureNovaConversation(scope);
  const { result } = renderHook(() => useScribbleAssistantPanel({ ...scope, viewMode: 'codex', currentText: '' }));
  await waitFor(() => expect(result.current.sessionId).toBe(first));
  const second = await act(() => result.current.createConversation());
  await waitFor(() => expect(result.current.sessionId).toBe(second));
  await act(() => result.current.handleDelete(second));
  await waitFor(() => expect(result.current.sessionId).toBe(first));
  await act(() => result.current.handleDelete(first));
  await waitFor(() => expect(result.current.messages).toEqual([expect.objectContaining({ isWelcome: true })]));
  expect(result.current.sessionId).not.toBe(first);
  expect((await readNovaConversations(scope)).map(session => session.id)).toEqual([result.current.sessionId]);
});

it('keeps the sent excerpt when a reply finishes after the source chapter disappears', async () => {
  const scope = { projectId: 1 };
  const id = await ensureNovaConversation(scope);
  const session = (await db.chatSessions.get(id))!;
  const question = { role: 'user' as const, content: 'Pertanyaan', timestamp: 1, requestSnapshot: {
    chapterReferences: [{ chapterId: 2, title: 'Bab sumber', text: 'Cuplikan tersimpan' }],
  } };
  const { lastMessageAt } = await saveNovaMessages(scope, id, [question], session.lastMessageAt);
  await db.chapters.delete(2);
  await saveNovaMessages(scope, id, [question, { role: 'model', content: 'Balasan', timestamp: 2 }], lastMessageAt);
  const saved = await db.chatSessions.get(id);
  expect(saved?.messages[0].requestSnapshot?.chapterReferences).toEqual([{ title: 'Bab sumber', text: 'Cuplikan tersimpan' }]);
});

it('rejects a stale Nova reply after another tab updates the same conversation', async () => {
  const scope = { projectId: 1 };
  const id = await ensureNovaConversation(scope);
  const session = (await db.chatSessions.get(id))!;
  const firstQuestion = { role: 'user' as const, content: 'Pertanyaan A', timestamp: 1 };
  const turnA = await saveNovaMessages(scope, id, [firstQuestion], session.lastMessageAt);
  const secondMessages = [...turnA.messages, { role: 'user' as const, content: 'Pertanyaan B', timestamp: 2 }];
  const turnB = await saveNovaMessages(scope, id, secondMessages, turnA.lastMessageAt);
  const replyB = [...secondMessages, { role: 'model' as const, content: 'Balasan B', timestamp: 3 }];
  await saveNovaMessages(scope, id, replyB, turnB.lastMessageAt);
  await expect(saveNovaMessages(scope, id, [
    firstQuestion, { role: 'model', content: 'Balasan A yang terlambat', timestamp: 4 },
  ], turnA.lastMessageAt)).rejects.toThrow('berubah di tab lain');
  expect((await db.chatSessions.get(id))?.messages).toEqual(replyB);
});

it.each([
  { viewMode: 'write', chapterId: 1 },
  { viewMode: 'codex', chapterId: undefined },
])('keeps legacy messages and saves concurrent answers to their origin in $viewMode', async ({ viewMode, chapterId }) => {
  const scope = { projectId: 1, chapterId };
  const legacyMessages = [
    { role: 'user' as const, content: 'Pertanyaan lama', timestamp: 1 },
    { role: 'model' as const, content: 'Balasan lama', timestamp: 2 },
  ];
  const legacyId = await db.chatSessions.add({ ...scope, title: 'Legacy Scribble', messages: legacyMessages, lastMessageAt: 2 });
  const studioId = await db.chatSessions.add({
    ...scope, kind: 'studio', title: 'Diskusi Scribble', messages: [], lastMessageAt: 3,
  });
  const otherChapter = await ensureNovaConversation({ projectId: 1, chapterId: 2 });
  const otherProject = await ensureNovaConversation({ projectId: 2, chapterId: chapterId === undefined ? undefined : 3 });

  const replies = new Map<string, (text: string) => void>();
  processChat.mockImplementation(({ message }: { message: string }) =>
    new Promise<string>(resolve => replies.set(message, resolve)));
  const { result } = renderHook(() => useScribbleAssistantPanel({ ...scope, viewMode, currentText: '' }));
  await waitFor(() => expect(result.current.sessionId).toBe(legacyId));
  expect(result.current.messages).toEqual(legacyMessages);
  await act(async () => {
    for (const id of [studioId, otherChapter, otherProject]) {
      expect(await result.current.selectConversation(id)).toBe(false);
    }
  });

  let firstTurn: Promise<void> | undefined;
  act(() => { firstTurn = result.current.handleSend('Pertanyaan pertama'); });
  await waitFor(() => expect(replies.has('Pertanyaan pertama')).toBe(true));
  const secondId = await act(() => result.current.createConversation());
  await waitFor(() => expect(result.current.sessionId).toBe(secondId));
  expect(result.current.messages).toEqual([expect.objectContaining({ isWelcome: true })]);

  let secondTurn: Promise<void> | undefined;
  act(() => { secondTurn = result.current.handleSend('Pertanyaan kedua'); });
  await waitFor(() => expect(replies.has('Pertanyaan kedua')).toBe(true));
  expect(cancelAI).not.toHaveBeenCalled();
  await act(async () => {
    replies.get('Pertanyaan pertama')?.('Balasan pertama');
    await firstTurn;
  });
  expect(result.current.messages.map(message => message.content)).not.toContain('Balasan pertama');
  await act(async () => {
    replies.get('Pertanyaan kedua')?.('Balasan kedua');
    await secondTurn;
  });
  expect(result.current.messages.at(-1)?.content).toBe('Balasan kedua');
  await act(() => result.current.selectConversation(legacyId));
  await waitFor(() => expect(result.current.sessionId).toBe(legacyId));
  expect(result.current.messages.slice(0, 2)).toEqual(legacyMessages);
  expect(result.current.messages.slice(2).map(message => message.content))
    .toEqual(['Pertanyaan pertama', 'Balasan pertama']);
  expect((await readNovaConversations(scope)).map(session => session.id)).toEqual([secondId, legacyId]);
});
