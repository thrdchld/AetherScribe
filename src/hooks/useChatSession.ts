import { useState, useCallback, useEffect, useId, useRef } from 'react';
import { ChatMessage, ChatRequestSnapshot, ChatSentContext, CodexEntry, StoryBibleRule } from '@/src/types';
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
  preparation?: AbortController;
  stopped: boolean;
  discarded: boolean;
}

interface SendTurnOptions {
  prepare: (signal: AbortSignal) => Promise<{ snapshot: ChatRequestSnapshot; chapterId?: number }>;
  saveQuestion: (messages: ChatMessage[]) => Promise<void>;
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
  /** Bersihkan teks balasan yang dikirim sebagai riwayat tanpa mengubah pesan tersimpan. */
  transformModelHistory?: (content: string) => string;
  /** Bersihkan akhiran internal sebelum meminta dan menempelkan sambungan. */
  transformContinuationPrefix?: (content: string) => string;
  sourceQuote?: string;
  captureSentContext?: boolean;
  /** Catat sumber tanpa mengubah cara cuplikan dikirim atau menggandakan riwayat. */
  recordRequestSources?: boolean;
  initialMessages?: ChatMessage[];
  /** Session ID (opsional). Digunakan untuk mencegah kebocoran state/persisten saat ganti sesi. */
  sessionId?: number | null;
  /** Studio menggunakan riwayat sesi aktif dari live query dan membiarkan giliran lain selesai. */
  keepRunningOnSessionChange?: boolean;
  captureRequestContext?: boolean;
  preservePartialOnError?: boolean;
  onMessageAdded?: (messages: ChatMessage[], targetSessionId?: number | null) => void | Promise<void>;
  onResponseReceived?: (response: string, sessionId: SessionId, finishStatus: StreamFinishStatus) => void;
  maxTokens?: number;
  showInlineErrors?: boolean;
  onError?: (message: string, error: unknown) => void;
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
  transformModelHistory,
  transformContinuationPrefix,
  sourceQuote,
  captureSentContext = false,
  recordRequestSources = false,
  initialMessages = [],
  sessionId,
  keepRunningOnSessionChange = false,
  captureRequestContext = keepRunningOnSessionChange,
  preservePartialOnError = keepRunningOnSessionChange,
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
    turn.preparation?.abort();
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
    options?: SendTurnOptions,
  ) => {
    const targetSessionId = keepRunningOnSessionChange ? sessionId : sessionIdRef.current;
    if ((!text.trim() && !options && !retryMessages?.at(-1)?.requestSnapshot?.message) || runningTurns.current.has(targetSessionId)) return;
    const previous = keepRunningOnSessionChange ? initialMessages : messagesRef.current;
    const original = continuationIndex === undefined ? undefined : previous[continuationIndex];
    if (continuationIndex !== undefined && (original?.role !== 'model' ||
      (original.finishStatus !== 'length' && !(preservePartialOnError && original.finishStatus === 'interrupted' && original.content)))) return;
    const userMsg: ChatMessage = {
      id: Date.now().toString(), role: 'user', content: text, timestamp: Date.now(),
    };
    const turn = original ? previous.slice(0, continuationIndex! + 1) : retryMessages ?? [...previous, userMsg];
    const assistantId = Date.now().toString() + '_assistant';
    const keepPreviousAnswer = !!retryMessages && previous.slice(turn.length).some(m => m.role === 'model' && !m.isError && m.content);
    let buffer = '';
    let lastPartial = '';
    let finishStatus: StreamFinishStatus = 'complete';
    let sentContext: ChatSentContext | undefined;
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
      ...turn, { id: assistantId, role: 'model', content, timestamp: Date.now(), ...sentContext && { sentContext }, ...metadata },
    ];

    runningTurns.current.set(targetSessionId, running);
    publish({});
    try {
      let prepared: Awaited<ReturnType<SendTurnOptions['prepare']>> | undefined;
      if (options) {
        const controller = new AbortController();
        running.preparation = controller;
        try {
          prepared = await options.prepare(controller.signal);
        } catch (error) {
          if (running.stopped) return;
          throw error;
        } finally {
          running.preparation = undefined;
        }
        if (running.stopped) return;
        userMsg.requestSnapshot = prepared.snapshot;
      }
      const snapshot = retryMessages?.at(-1)?.requestSnapshot ?? prepared?.snapshot;
      const originalQuestion = original && (preservePartialOnError || captureSentContext)
        ? turn.slice(0, -1).findLast(message => message.role === 'user') : undefined;
      const chapterSnapshot = originalQuestion?.requestSnapshot ?? snapshot;
      const referenceTexts = chapterSnapshot?.chapterReferences?.flatMap(reference => reference.text
        ? [chapterSnapshot.workshopEvidenceStatus ? `[Bab: ${reference.title}]\n${reference.text}` : reference.text]
        : []) ?? [];
      const recorded = chapterSnapshot?.workshopRecordedRelations;
      const requestManuscript = [
        chapterSnapshot?.chapterContext ?? (customContext || contextText),
        recorded !== undefined && `[Relasi langsung tercatat]\n${recorded || 'Belum ada relasi langsung yang tercatat.'}`,
        ...(captureSentContext ? [] : referenceTexts),
      ].filter(Boolean).join('\n\n');
      if (!retryMessages && !original) {
        if (options) {
          await options.saveQuestion(turn);
          if (!running.discarded) display(turn);
        } else {
          display(turn);
          const pendingSave = onMessageAdded?.(turn, targetSessionId);
          if (pendingSave) await pendingSave;
        }
      }
      if (running.stopped) return;
      const history = (original ? turn : turn.slice(0, -1)).filter(m => !m.isError).slice(-10).flatMap(m => {
        const transform = m === original ? transformContinuationPrefix ?? transformModelHistory : transformModelHistory;
        const content = m.role === 'model' && transform ? transform(m.content) : m.content;
        if (m.role === 'model' && transform && !content.trim()) return [];
        const savedQuestion = m === originalQuestion ? m.requestSnapshot?.message : undefined;
        return [{
          role: m.role, parts: [{ text: savedQuestion ?? [stripLoreTags(content), ...(m.requestSnapshot?.loreNames ?? [])].filter(Boolean).join('\n') }],
        }];
      });
      const requestMessage = snapshot?.message ?? resolveLoreTags(text, codexEntries, bibleRules);
      let reply: string;
      try {
        reply = await processChat({
          message: requestMessage,
          abortKey: running.abortKey,
          history, bibleRules, codexEntries, relationships, provider, sessionMode, extraSystem,
          chapterId: prepared ? prepared.chapterId : chapterId,
          sourceQuote,
          timelineContext: chapterSnapshot?.timelineContext,
          contextText: requestManuscript,
          preparedChapterContext: !captureSentContext && (chapterSnapshot?.chapterTitle !== undefined ||
            chapterSnapshot?.workshopEvidenceStatus !== undefined || referenceTexts.length > 0),
          chapterReferenceTexts: captureSentContext ? referenceTexts : undefined,
          stream: true, maxTokens, preservePartialOnError,
          onContextSent: captureRequestContext || captureSentContext || recordRequestSources ? context => {
            sentContext = {
              ...context,
              ...(recordRequestSources && { history: [] }),
              ...((captureSentContext || recordRequestSources) && context.manuscript === undefined && requestManuscript ? { manuscript: requestManuscript } : {}),
              ...(!original && !snapshot?.message && requestMessage !== text ? { message: requestMessage } : {}),
            };
          } : undefined,
          onFinish: status => { finishStatus = status; },
          onRetry: (attempt, _error, currentProvider) => {
            if (buffer.trim()) lastPartial = buffer;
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
        const partial = buffer.trim() ? buffer : lastPartial;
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
        onError?.(message, error);
        throw error;
      }

      clearTimeout(flushTimer);
      if (running.discarded) return;
      // Pengganti yang terpotong tidak boleh menghapus jawaban yang masih dapat dibaca.
      if (keepPreviousAnswer && finishStatus !== 'complete') {
        const error = new Error('Jawaban pengganti belum selesai. Jawaban sebelumnya tetap tersimpan.');
        onError?.(error.message, error);
        throw error;
      }
      let finalMessages: ChatMessage[];
      if (original) {
        const prefix = transformContinuationPrefix?.(original.content) ?? original.content;
        const separator = !prefix || /\s$/.test(prefix) || /^[\s.,;:!?)]/.test(reply) ? '' : ' ';
        finalMessages = previous.map((m, i) => i === continuationIndex
          ? { ...m, content: prefix + separator + reply, finishStatus, ...sentContext && { continuationContext: sentContext } }
          : m);
      } else {
        finalMessages = withReply(reply, { finishStatus });
      }
      await onMessageAdded?.(finalMessages, targetSessionId);
      display(finalMessages);
      if (!running.discarded) onResponseReceived?.(reply, targetSessionId, finishStatus);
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
  }, [abortKeyPrefix, bibleRules, captureRequestContext, captureSentContext, chapterId, codexEntries, contextText, extraSystem, initialMessages,
    keepRunningOnSessionChange, preservePartialOnError, recordRequestSources, onError, onMessageAdded, onResponseReceived, maxTokens, provider,
    relationships, sessionId, sessionMode, showInlineErrors, sourceQuote, transformContinuationPrefix, transformModelHistory]);

  const sendMessage = useCallback((text: string, customContext?: string, options?: SendTurnOptions) =>
    runTurn(text, customContext, undefined, undefined, options), [runTurn]);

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
