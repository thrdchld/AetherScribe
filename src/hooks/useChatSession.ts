import { useState, useCallback, useEffect, useId, useRef } from 'react';
import { ChatMessage, ChatRequestSnapshot, CodexEntry, StoryBibleRule } from '@/src/types';
import { processChat, cancelAI } from '@/src/services/ai';
import type { StreamFinishStatus } from '@/src/services/ai/types';
import { resolveLoreTags, stripLoreTags } from '@/src/lib/loreUtils';

import { SessionMode } from '@/src/types';

type SessionId = number | null | undefined;

interface TurnProgress {
  messages: ChatMessage[];
  assistantId: string;
  retryStatus: string | null;
}

interface RunningTurn {
  abortKey: string;
  stopped: boolean;
  discarded: boolean;
}

interface UseChatSessionProps {
  projectId: number;
  chapterId?: number;
  codexEntries: CodexEntry[];
  bibleRules: StoryBibleRule[];
  relationships?: import('@/src/types').Relationship[];
  contextText?: string;
  sessionMode?: SessionMode;
  provider?: string;
  /** Instruksi system tambahan untuk tiap pesan (mis. protokol codex-draft Lokakarya). */
  extraSystem?: string;
  sourceQuote?: string;
  initialMessages?: ChatMessage[];
  /** Session ID (opsional). Digunakan untuk mencegah kebocoran state/persisten saat ganti sesi. */
  sessionId?: number | null;
  /** Studio menggunakan riwayat sesi aktif dari live query dan membiarkan giliran lain selesai. */
  keepRunningOnSessionChange?: boolean;
  onMessageAdded?: (messages: ChatMessage[], targetSessionId?: number | null) => void | Promise<void>;
  onResponseReceived?: (response: string, sessionId?: number | null) => void;
  maxTokens?: number;
  showInlineErrors?: boolean;
  onError?: (error: string) => void;
}

export function useChatSession({
  projectId,
  chapterId,
  codexEntries,
  bibleRules,
  relationships = [],
  contextText = '',
  sessionMode,
  provider = 'google',
  extraSystem,
  sourceQuote,
  initialMessages = [],
  sessionId,
  keepRunningOnSessionChange = false,
  onMessageAdded,
  onResponseReceived,
  onError,
  maxTokens,
  showInlineErrors = false
}: UseChatSessionProps) {
  const abortKeyPrefix = 'chat-' + useId();
  const [localMessages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [progress, setProgress] = useState(() => new Map<SessionId, TurnProgress>());
  const runningTurns = useRef(new Map<SessionId, RunningTurn>());
  const activeTurn = progress.get(sessionId);
  const messages = keepRunningOnSessionChange ? activeTurn?.messages ?? initialMessages : localMessages;
  const messagesRef = useRef(messages);
  
  // Track sesi aktif untuk mencegah update silang antar-sesi
  const sessionIdRef = useRef(sessionId);

  // Keep refs in sync for sendMessage accessibility
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const cancelTurn = useCallback((id: SessionId, discard = false) => {
    const turn = runningTurns.current.get(id);
    if (!turn) return;
    turn.stopped = true;
    turn.discarded ||= discard;
    cancelAI(turn.abortKey);
  }, []);

  useEffect(() => {
    if (!keepRunningOnSessionChange && sessionIdRef.current !== sessionId) {
      cancelTurn(sessionIdRef.current);
    }
    sessionIdRef.current = sessionId;
  }, [cancelTurn, keepRunningOnSessionChange, sessionId]);

  useEffect(() => {
    const turns = runningTurns.current;
    return () => { for (const id of turns.keys()) cancelTurn(id); };
  }, [cancelTurn]);

  const runTurn = useCallback(async (
    text: string,
    customContext?: string,
    retryMessages?: ChatMessage[],
    continuationIndex?: number,
    requestSnapshot?: ChatRequestSnapshot,
  ) => {
    const snapshot = retryMessages?.at(-1)?.requestSnapshot ?? requestSnapshot;
    const targetSessionId = keepRunningOnSessionChange ? sessionId : sessionIdRef.current;
    if ((!text.trim() && !snapshot?.message) || runningTurns.current.has(targetSessionId)) return;
    const previous = keepRunningOnSessionChange ? initialMessages : messagesRef.current;
    const original = continuationIndex === undefined ? undefined : previous[continuationIndex];
    if (continuationIndex !== undefined && (original?.role !== 'model' || original.finishStatus !== 'length')) return;
    const userMsg: ChatMessage = {
      id: Date.now().toString(), role: 'user', content: text, timestamp: Date.now(),
      ...(requestSnapshot && { requestSnapshot }),
    };
    const turn = original ? previous.slice(0, continuationIndex! + 1) : retryMessages ?? [...previous, userMsg];
    const assistantId = Date.now().toString() + '_assistant';
    const keepPreviousAnswer = !!retryMessages && previous.slice(turn.length).some(m => m.role === 'model' && !m.isError && m.content);
    let buffer = '';
    let lastPartial = '';
    let finishStatus: StreamFinishStatus = 'complete';
    let flushTimer: ReturnType<typeof setTimeout> | undefined;
    const running: RunningTurn = { abortKey: `${abortKeyPrefix}:${targetSessionId ?? 'pending'}`, stopped: false, discarded: false };
    const state: TurnProgress = { messages: previous, assistantId, retryStatus: null };
    const publish = (change: Partial<TurnProgress>) => {
      Object.assign(state, change);
      const next = { ...state };
      setProgress(current => new Map(current).set(targetSessionId, next));
    };
    const display = (updated: ChatMessage[], retryStatus = state.retryStatus) => {
      if (keepRunningOnSessionChange) {
        publish({ messages: updated, retryStatus });
        return;
      }
      if (sessionIdRef.current !== targetSessionId) return;
      messagesRef.current = updated;
      setMessages(updated);
      if (retryStatus !== state.retryStatus) publish({ retryStatus });
    };
    const withReply = (content: string, metadata: Partial<ChatMessage> = {}): ChatMessage[] => [
      ...turn, { id: assistantId, role: 'model', content, timestamp: Date.now(), ...metadata },
    ];

    runningTurns.current.set(targetSessionId, running);
    publish({});
    try {
      if (!retryMessages && !original) {
        display(turn);
        const pendingSave = onMessageAdded?.(turn, targetSessionId);
        if (pendingSave) await pendingSave;
      }
      if (running.stopped) return;
      const history = (original ? turn : turn.slice(0, -1)).filter(m => !m.isError).slice(-10).map(m => ({
        role: m.role, parts: [{ text: [stripLoreTags(m.content), ...(m.requestSnapshot?.loreNames ?? [])].filter(Boolean).join('\n') }],
      }));
      let reply: string;
      try {
        reply = await processChat({
          message: snapshot?.message ?? resolveLoreTags(text, codexEntries, bibleRules),
          abortKey: running.abortKey,
          history, bibleRules, codexEntries, relationships, chapterId, provider, sessionMode, extraSystem,
          sourceQuote,
          contextText: snapshot?.chapterContext ?? (customContext || contextText),
          stream: true, maxTokens,
          onFinish: status => { finishStatus = status; },
          onRetry: (attempt, _error, currentProvider) => {
            if (buffer) lastPartial = buffer;
            buffer = '';
            if (running.stopped) return;
            display(retryMessages || original ? previous : turn,
              `Koneksi melambat (${currentProvider}). Percobaan ulang ke-${attempt}...`);
          },
          onChunk: chunk => {
            if (!chunk || running.stopped) return;
            buffer += chunk;
            if (flushTimer !== undefined) return;
            flushTimer = setTimeout(() => {
              flushTimer = undefined;
              if (!buffer || running.stopped) return;
              if (!retryMessages && !original) display(withReply(buffer), null);
              else if (state.retryStatus) publish({ retryStatus: null });
            }, 50);
          },
        });
      } catch (error) {
        clearTimeout(flushTimer);
        const partial = buffer || lastPartial;
        const message = error instanceof Error ? error.message : 'Gagal mengirim pesan ke AI.';
        if (running.discarded) return;
        if (!original && !keepPreviousAnswer && (running.stopped || showInlineErrors)) {
          const updated = partial
            ? withReply(partial, { finishStatus: running.stopped ? 'stopped' : 'interrupted' })
            : running.stopped ? (retryMessages ? previous : turn) : withReply(message, { isError: true });
          display(updated);
          await onMessageAdded?.(updated, targetSessionId);
        }
        if (running.stopped) return partial;
        onError?.(message);
        throw error;
      }

      clearTimeout(flushTimer);
      if (running.discarded) return;
      // Pengganti yang terpotong tidak boleh menghapus jawaban yang masih dapat dibaca.
      if (keepPreviousAnswer && finishStatus !== 'complete') {
        throw new Error('Jawaban pengganti belum selesai. Jawaban sebelumnya tetap tersimpan.');
      }
      let finalMessages: ChatMessage[];
      if (original) {
        const separator = /\s$/.test(original.content) || /^[\s.,;:!?)]/.test(reply) ? '' : ' ';
        finalMessages = previous.map((m, i) => i === continuationIndex
          ? { ...m, content: original.content + separator + reply, finishStatus }
          : m);
      } else {
        finalMessages = withReply(reply, { finishStatus });
      }
      await onMessageAdded?.(finalMessages, targetSessionId);
      display(finalMessages);
      if (!running.discarded) onResponseReceived?.(reply, targetSessionId);
      return reply;
    } finally {
      clearTimeout(flushTimer);
      runningTurns.current.delete(targetSessionId);
      setProgress(current => {
        const next = new Map(current);
        next.delete(targetSessionId);
        return next;
      });
    }
  }, [abortKeyPrefix, bibleRules, chapterId, codexEntries, contextText, extraSystem, initialMessages,
    keepRunningOnSessionChange, onError, onMessageAdded, onResponseReceived, maxTokens, provider,
    relationships, sessionId, sessionMode, showInlineErrors, sourceQuote]);

  const sendMessage = useCallback((text: string, customContext?: string, requestSnapshot?: ChatRequestSnapshot) =>
    runTurn(text, customContext, undefined, undefined, requestSnapshot), [runTurn]);

  const continueReply = useCallback((index: number, context?: string) =>
    runTurn('Lanjutkan persis dari akhir jawaban sebelumnya. Tulis hanya sambungannya tanpa mengulang pembukaan atau isi sebelumnya.',
      context, undefined, index), [runTurn]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    messagesRef.current = [];
    onMessageAdded?.([]);
  }, [onMessageAdded]);

  /** Menghentikan generasi yang sedang berjalan; teks yang sudah ter-stream dipertahankan. */
  const stop = useCallback(() => cancelTurn(keepRunningOnSessionChange ? sessionId : sessionIdRef.current),
    [cancelTurn, keepRunningOnSessionChange, sessionId]);
  const discardSession = useCallback((id: number) => cancelTurn(id, true), [cancelTurn]);

  /** Kirim ulang giliran terakhir dan terapkan pengganti setelah selesai. */
  const regenerate = useCallback(async (customContext?: string) => {
    const msgs = keepRunningOnSessionChange ? initialMessages : messagesRef.current;
    let lastUserIdx = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') { lastUserIdx = i; break; }
    }
    if (lastUserIdx === -1) return;
    await runTurn(msgs[lastUserIdx].content, customContext, msgs.slice(0, lastUserIdx + 1));
  }, [initialMessages, keepRunningOnSessionChange, runTurn]);

  return {
    messages,
    setMessages,
    isLoading: !!activeTurn,
    retryStatus: activeTurn?.retryStatus ?? null,
    waitingForReply: !!activeTurn && messages.at(-1)?.id !== activeTurn.assistantId,
    pendingSessionIds: [...progress.keys()].filter((id): id is number => id != null),
    sendMessage,
    continueReply,
    clearMessages,
    stop,
    discardSession,
    regenerate
  };
}
