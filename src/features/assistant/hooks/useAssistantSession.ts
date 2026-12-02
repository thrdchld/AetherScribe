import { useState, useRef, useEffect, useLayoutEffect, type Dispatch, type SetStateAction } from 'react';
import { addChatSession, deleteChatSession, saveStudioQuestion, updateChatSession } from '@/src/services/chatSessionOperations';
import { db } from '@/src/db';
import { sessionOutput } from '@/src/lib/chatOutputLimit';
import { useToast } from '@/src/hooks/useToast';
import { useChatSession } from '@/src/hooks/useChatSession';
import { formatCodexLore, resolveLoreTags } from '@/src/lib/loreUtils';
import { chapterAttachmentType, prepareAssistantContext, prepareChapterReferences } from '@/src/features/assistant/hooks/useAssistantChunkEngine';
import { buildTimelineSummary, TIMELINE_ATTACHMENT } from '@/src/lib/timelineSummary';
import { readChapterList } from '@/src/services/chapterQueries';
import { SessionMode, CodexEntry, StoryBibleRule, ChatMessage, ChatSession, ChatSessionDraft } from '@/src/types';

export function useAssistantSession({
  projectId,
  isVisible,
  activeChapterId,
  sessionChapterId,
  activeSessionId,
  setActiveSessionId,
  activeSession,
  codexEntries,
  bibleRules,
  relationships,
  draft,
  markDraftSent,
  attachedCodexEntries,
  provider,
}: {
  projectId: number | null;
  isVisible: boolean;
  activeChapterId: number | null;
  sessionChapterId: number | null;
  activeSessionId: number | null;
  setActiveSessionId: Dispatch<SetStateAction<number | null>>;
  activeSession: ChatSession | undefined;
  codexEntries: CodexEntry[];
  bibleRules: StoryBibleRule[];
  relationships?: import('@/src/types').Relationship[];
  draft?: ChatSessionDraft;
  markDraftSent: (id: number, revision: string) => void;
  attachedCodexEntries: CodexEntry[];
  provider: string;
}) {
  const { toast } = useToast();
  
  const [showModeSelector, setShowModeSelector] = useState(false);
  const [unreadSessionIds, setUnreadSessionIds] = useState(() => new Set<number>());
  const [savedHistory, setSavedHistory] = useState<{ id: number; updatedAt: number; messages: ChatMessage[] }>();
  const writeTime = useRef(0);
  const selectedSessionRef = useRef(activeSessionId);
  const visibleSessionId = isVisible ? activeSessionId : null;
  const visibleSessionRef = useRef(visibleSessionId);
  useLayoutEffect(() => {
    selectedSessionRef.current = activeSessionId;
    visibleSessionRef.current = visibleSessionId;
  }, [activeSessionId, visibleSessionId]);
  const currentSavedHistory = savedHistory?.id === activeSessionId &&
    savedHistory.updatedAt > (activeSession?.lastMessageAt ?? 0) ? savedHistory : undefined;
  useEffect(() => {
    if (savedHistory && !currentSavedHistory) setSavedHistory(undefined);
  }, [currentSavedHistory, savedHistory]);
  useEffect(() => {
    if (visibleSessionId === null) return;
    setUnreadSessionIds(previous => {
      if (!previous.has(visibleSessionId)) return previous;
      const next = new Set(previous);
      next.delete(visibleSessionId);
      return next;
    });
  }, [visibleSessionId]);
  useEffect(() => {
    const notify = (event: Event) => {
      const { provider: source, limit } = (event as CustomEvent<{ provider: string; limit: number }>).detail;
      toast.info(`Permintaan ke ${source} disesuaikan menjadi ${limit.toLocaleString('id-ID')} token.`);
    };
    window.addEventListener('chat-output-adjusted', notify);
    return () => window.removeEventListener('chat-output-adjusted', notify);
  }, [toast]);
  const sessionReady = activeSessionId !== null && activeSession?.id === activeSessionId && activeSession.projectId === projectId;
  const nextWriteTime = () => {
    writeTime.current = Math.max(Date.now(), writeTime.current + 1, (activeSession?.lastMessageAt ?? 0) + 1);
    return writeTime.current;
  };
  const rememberHistory = (id: number, updatedAt: number, messages: ChatMessage[]) => {
    // Gunakan riwayat yang baru tersimpan sampai live query menerima versi yang sama.
    if (id === selectedSessionRef.current) setSavedHistory({ id, updatedAt, messages });
  };

  const {
    messages,
    isLoading,
    retryStatus,
    waitingForReply,
    pendingSessionIds,
    sendMessage,
    stop,
    discardSession,
    continueReply,
    regenerate
  } = useChatSession({
    projectId: projectId || 0,
    chapterId: sessionChapterId ?? undefined,
    codexEntries: codexEntries || [],
    bibleRules: bibleRules || [],
    relationships: relationships || [],
    sessionMode: activeSession?.mode ?? 'brainstorm',
    provider,
    initialMessages: sessionReady ? currentSavedHistory?.messages ?? activeSession.messages : undefined,
    sessionId: activeSessionId,
    keepRunningOnSessionChange: true,
    showInlineErrors: true,
    maxTokens: sessionOutput(activeSession?.maxOutputTokens),
    onResponseReceived: (_reply, id) => {
      if (id && id !== visibleSessionRef.current) setUnreadSessionIds(previous => new Set(previous).add(id));
    },
    onMessageAdded: async (newMessages, targetSessionId) => {
      if (targetSessionId) {
        const updatedAt = nextWriteTime();
        await updateChatSession(targetSessionId, {
          messages: newMessages,
          lastMessageAt: updatedAt,
        });
        rememberHistory(targetSessionId, updatedAt, newMessages);
      }
    }
  });

  const createSession = async () => {
    setShowModeSelector(true);
  };

  const executeCreateSession = async (mode: SessionMode, smartAuto: boolean) => {
    if (!projectId) return;
    const newId = await addChatSession({
      projectId,
      title: 'Percakapan Baru',
      lastMessageAt: Date.now(),
      messages: [],
      mode,
      smartAutoEnabled: smartAuto,
      activeChapterId: activeChapterId || undefined,
      kind: 'studio'
    });
    setActiveSessionId(newId);
    setShowModeSelector(false);
  };

  const handleDeleteSession = async (id: number) => {
    discardSession(id);
    await deleteChatSession(id);
    setActiveSessionId(current => current === id ? null : current);
    setUnreadSessionIds(previous => {
      if (!previous.has(id)) return previous;
      const next = new Set(previous);
      next.delete(id);
      return next;
    });
  };

  const handleSend = async () => {
    const textToSend = draft?.input ?? '';
    if ((!textToSend.trim() && !attachedCodexEntries.length) || isLoading || !sessionReady || !activeSessionId) return;
    const attachTimeline = activeSession?.mode === 'plot-check' && textToSend.split(/\s+/).includes(TIMELINE_ATTACHMENT);
    const question = attachTimeline ? textToSend.replace(/(^|\s)@linimasa(?=\s|$)/g, '$1').trim() : textToSend;
    if (!question.trim() && attachTimeline) {
      toast.error('Tulis pertanyaan yang ingin diperiksa dengan Linimasa.');
      return;
    }
    const resolved = resolveLoreTags(question, codexEntries, bibleRules);
    const loreNames = attachedCodexEntries.map(entry => entry.name);
    const attachedChapterIds = draft?.attachedChapterIds ?? [];
    const message = [resolved, ...attachedCodexEntries.map(formatCodexLore)].filter(Boolean).join('\n');
    try {
      const title = question.trim() || loreNames.join(', ');
      const newTitle = title.substring(0, 40) + (title.length > 40 ? '...' : '');
      await sendMessage(question, undefined, {
        prepare: async signal => {
          const session = await db.chatSessions.get(activeSessionId);
          if (!session || session.projectId !== projectId) throw new Error('Percakapan tidak ditemukan.');
          const activeId = session.activeChapterId;
          const activeIsReference = activeId !== undefined && attachedChapterIds.includes(activeId) && !chapterAttachmentType(question);
          const context = await prepareAssistantContext(question, session.projectId, activeIsReference ? undefined : activeId,
            session.smartAutoEnabled, codexEntries, signal, attachedChapterIds);
          const chapterReferences = await prepareChapterReferences(question, session.projectId, attachedChapterIds, codexEntries, signal);
          let timelineContext: string | undefined;
          if (attachTimeline) {
            const [events, chapters, project] = await Promise.all([
              db.timeline.where('projectId').equals(session.projectId).toArray(),
              readChapterList(session.projectId),
              db.projects.get(session.projectId),
            ]);
            timelineContext = buildTimelineSummary(events, chapters, codexEntries, project?.calendar);
            if (!timelineContext) throw new Error('Linimasa proyek belum berisi peristiwa. Tambahkan peristiwa atau hapus lampiran @linimasa.');
          }
          signal.throwIfAborted();
          return {
            chapterId: session.activeChapterId,
            snapshot: {
              ...(message !== question && { message }),
              chapterContext: context?.context ?? '',
              ...(context && { chapterTitle: context.chapterTitle }),
              ...(chapterReferences.length > 0 && { chapterReferences }),
              ...(loreNames.length > 0 && { loreNames }),
              ...(timelineContext && { timelineContext }),
            },
          };
        },
        saveQuestion: async newMessages => {
          const updatedAt = nextWriteTime();
          const cleared = await saveStudioQuestion(activeSessionId, {
            messages: newMessages,
            lastMessageAt: updatedAt,
            ...(messages.length === 0 && { title: newTitle }),
          }, draft);
          if (cleared && draft) markDraftSent(activeSessionId, draft.revision);
          rememberHistory(activeSessionId, updatedAt, newMessages);
        },
      });
    } catch (error) {
      console.error('Assistant operation failed; sensitive details omitted.');
      const errorMessage = error instanceof Error ? error.message : 'Gagal mengirim pesan ke AI.';
      const code = error instanceof Error && 'code' in error ? error.code : undefined;

      if (code === 'INVALID_KEY' || code === 'QUOTA_EXCEEDED') {
        toast.error(`${errorMessage} (Cek Pengaturan API)`);
      } else {
        toast.error(errorMessage);
      }

    }
  };

  const handleContinue = async (index: number) => {
    if (!sessionReady || isLoading) return;
    try {
      await continueReply(index);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal melanjutkan jawaban.');
    }
  };

  const handleRegenerate = async () => {
    if (isLoading || !sessionReady) return;
    try {
      await regenerate();
    } catch (error) {
      console.error('Assistant operation failed; sensitive details omitted.');
      toast.error(error instanceof Error ? error.message : 'Gagal meregenerasi respons.');
    }
  };

  return {
    showModeSelector,
    setShowModeSelector,
    createSession,
    executeCreateSession,
    handleSend,
    handleDeleteSession,
    pendingSessionIds,
    unreadSessionIds,
    messages: sessionReady ? messages : [],
    isLoading,
    retryStatus,
    waitingForReply,
    stop,
    handleContinue,
    handleRegenerate
  };
}
