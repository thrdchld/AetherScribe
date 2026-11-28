import { useState, useRef, useEffect, useLayoutEffect, type Dispatch, type SetStateAction } from 'react';
import { addChatSession, deleteChatSession, updateChatSession } from '@/src/services/chatSessionOperations';
import { sessionOutput } from '@/src/lib/chatOutputLimit';
import { useToast } from '@/src/hooks/useToast';
import { useChatSession } from '@/src/hooks/useChatSession';
import { formatCodexLore, resolveLoreTags } from '@/src/lib/loreUtils';
import { SessionMode, CodexEntry, StoryBibleRule, ChatMessage, ChatRequestSnapshot, ChatSession } from '@/src/types';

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
  input,
  setInput,
  chapterContext,
  automaticChapterContext,
  getManualChapterContext,
  attachedCodexEntries,
  clearCodexAttachments,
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
  input: string;
  setInput: (val: string) => void;
  chapterContext: string;
  automaticChapterContext: string;
  getManualChapterContext: (text: string) => string | undefined;
  attachedCodexEntries: CodexEntry[];
  clearCodexAttachments: () => void;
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
    sessionMode: activeSession?.mode,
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
        const updatedAt = Math.max(Date.now(), writeTime.current + 1, (activeSession?.lastMessageAt ?? 0) + 1);
        writeTime.current = updatedAt;
        await updateChatSession(targetSessionId, {
          messages: newMessages,
          lastMessageAt: updatedAt,
        });
        // Gunakan riwayat yang baru tersimpan sampai live query menerima versi yang sama.
        if (targetSessionId === selectedSessionRef.current) {
          setSavedHistory({ id: targetSessionId, updatedAt, messages: newMessages });
        }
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
    if ((!input.trim() && !attachedCodexEntries.length) || isLoading || !sessionReady || !activeSessionId) return;

    const textToSend = input;
    const manualChapterContext = getManualChapterContext(textToSend);
    const resolved = resolveLoreTags(textToSend, codexEntries, bibleRules);
    const loreNames = attachedCodexEntries.map(entry => entry.name);
    const message = [resolved, ...attachedCodexEntries.map(formatCodexLore)].filter(Boolean).join('\n');
    const requestSnapshot: ChatRequestSnapshot = {
      ...(message !== textToSend && { message }),
      ...(manualChapterContext !== undefined && { chapterContext: manualChapterContext }),
      ...(loreNames.length > 0 && { loreNames }),
    };
    setInput('');
    clearCodexAttachments();

    try {
      const title = textToSend.trim() || loreNames.join(', ');
      const newTitle = title.substring(0, 40) + (title.length > 40 ? '...' : '');
      // Start the turn before awaiting persistence so a session switch cannot redirect it.
      await Promise.all([
        sendMessage(textToSend, automaticChapterContext, Object.keys(requestSnapshot).length ? requestSnapshot : undefined),
        messages.length === 0 ? updateChatSession(activeSessionId, { title: newTitle }) : undefined,
      ]);
    } catch (err: any) {
      console.error('Assistant operation failed; sensitive details omitted.');
      const errorMessage = err.message || 'Gagal mengirim pesan ke AI.';

      if (err.code === 'INVALID_KEY' || err.code === 'QUOTA_EXCEEDED') {
        toast.error(`${errorMessage} (Cek Pengaturan API)`);
      } else {
        toast.error(errorMessage);
      }

    }
  };

  const handleContinue = async (index: number) => {
    if (!sessionReady || isLoading) return;
    try {
      await continueReply(index, chapterContext);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal melanjutkan jawaban.');
    }
  };

  const handleRegenerate = async () => {
    if (isLoading || !sessionReady) return;
    try {
      await regenerate(automaticChapterContext);
    } catch (err: any) {
      console.error('Assistant operation failed; sensitive details omitted.');
      toast.error(err.message || 'Gagal meregenerasi respons.');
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
