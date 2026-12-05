import { useState, useRef, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { sessionOutput } from '@/src/lib/chatOutputLimit';
import { readChapterList } from '@/src/services/chapterQueries';
import { NOVA_CODEX_WELCOME } from '@/src/services/chatSessionOperations';
import { prepareChapterReferences } from '@/src/features/assistant/hooks/useAssistantChunkEngine';
import { getActiveWindowText } from '@/src/lib/editorUtils';
import { useAvailableProviders } from '@/src/hooks/useAvailableProviders';
import { useChatSession } from '@/src/hooks/useChatSession';
import { useToast } from '@/src/hooks/useToast';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { Editor } from '@tiptap/core';
import { CodexEntry, StoryBibleRule } from '@/src/types';
import { useMentionAutocomplete } from '@/src/hooks/useMentionAutocomplete';
import { useNovaConversations } from '@/src/features/assistant/hooks/useNovaConversations';

interface UseScribbleAssistantPanelProps {
  projectId: number;
  chapterId?: number;
  currentText: string;
  viewMode?: string;
  codexEntries?: CodexEntry[];
  bibleRules?: StoryBibleRule[];
  relationships?: import('@/src/types').Relationship[];
  editor?: Editor | null;
}

export function useScribbleAssistantPanel({
  projectId,
  chapterId,
  currentText,
  viewMode = 'write',
  codexEntries = [],
  bibleRules = [],
  relationships = [],
  editor
}: UseScribbleAssistantPanelProps) {
  const { 
    availableProviders, 
    selectedProvider, 
    setSelectedProvider,
    providerNotice,
    providerReady,
    canUseSelectedProvider
  } = useAvailableProviders();

  const { session, messages: savedMessages, saveMessages, runConversationTurn, createConversation, selectConversation, deleteConversation } =
    useNovaConversations(projectId, chapterId);
  const initialMessages = useMemo(() => viewMode === 'codex'
    ? savedMessages?.map(message => message.isWelcome ? { ...message, content: NOVA_CODEX_WELCOME } : message)
    : savedMessages, [savedMessages, viewMode]);
  const sessionId = session?.id ?? null;
  const supportsChapterReferences = viewMode === 'codex' || (viewMode === 'write' && chapterId !== undefined);

  const chapters = useLiveQuery(
    () => supportsChapterReferences ? readChapterList(projectId) : [],
    [projectId, supportsChapterReferences],
  );
  const [references, setReferences] = useState<Partial<Record<number, { chapterId: number }>>>({});
  const reference = sessionId === null ? undefined : references[sessionId];
  const referenceChapterId = reference?.chapterId;
  const referenceChapters = chapters?.filter(chapter => chapter.id !== chapterId) ?? [];

  const outputLimit = session?.maxOutputTokens;

  const {
    messages,
    isLoading,
    pendingSessionIds,
    discardSession,
    sendMessage,
    continueReply,
    stop,
    regenerate
  } = useChatSession({
    projectId,
    chapterId,
    codexEntries,
    bibleRules,
    relationships,
    provider: selectedProvider,
    sessionId,
    initialMessages,
    keepRunningOnSessionChange: true,
    captureRequestContext: false,
    preservePartialOnError: false,
    showInlineErrors: true,
    captureSentContext: viewMode === 'write' || viewMode === 'codex',
    maxTokens: sessionOutput(outputLimit),
    onMessageAdded: (newMessages, activeId) => activeId ? saveMessages(activeId, newMessages) : undefined,
  });

  const [drafts, setDrafts] = useState<Partial<Record<number, string>>>({});
  const input = sessionId === null ? '' : drafts[sessionId] ?? '';
  const setInput = (text: string) => {
    if (sessionId !== null) setDrafts(current => ({ ...current, [sessionId]: text }));
  };

  const mentionState = useMentionAutocomplete(codexEntries, bibleRules);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const hasReceivedReply = messages.some(m => m.role === 'model' && !m.isWelcome);

  const lastMessage = messages.at(-1);
  const failedReply = lastMessage?.isError || lastMessage?.finishStatus === 'interrupted';
  const canRetry = !isLoading && lastMessage?.role === 'model' && failedReply && messages.at(-2)?.role === 'user';
  const canRegenerate = !isLoading && lastMessage?.role === 'model' && !lastMessage.isWelcome && !failedReply;

  const suggestedPrompts = useMemo(() => {
    switch (viewMode) {
      case 'codex':
        return [
          'Apa hubungan [tokoh pertama] dengan [tokoh kedua]?',
          'Apa yang diketahui tentang [nama lokasi]?',
          'Apa tujuan [nama faksi]?'
        ];
      case 'outline':
        return [
          "Berikan ide plot twist yang mengejutkan",
          "Bantu menyusun klimaks cerita",
          "Apakah ada masalah pacing di bab ini?"
        ];
      case 'bible':
        return [
          "Saran tema cerita yang lebih kuat",
          "Bantu memperhalus premis cerita",
          "Buat aturan naratif dunia (worldbuilding)"
        ];
      case 'write':
      default:
        return [
          "Evaluasi alur cerita sejauh ini",
          "Berikan ide untuk adegan selanjutnya",
          "Bagaimana cara membuat cerita lebih emosional?"
        ];
    }
  }, [viewMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const { toast } = useToast();
  const { setViewMode } = useNavigation();

  const handleDelete = async (id: number) => {
    discardSession(id);
    await deleteConversation(id);
    setDrafts(current => ({ ...current, [id]: undefined }));
    setReferences(current => ({ ...current, [id]: undefined }));
  };

  // Jendela teks di sekitar kursor (atau awal draf) sebagai konteks dinamis untuk AI.
  const computeFocusedContext = () => {
    const cursorPosition = editor
      ? editor.state.doc.textBetween(0, editor.state.selection.from, ' ').length
      : 0;
    return editor
      ? getActiveWindowText(currentText, cursorPosition, 1500)
      : currentText.substring(0, 1500);
  };

  const reportError = (err: any) => {
    const errorMessage = err.message || 'Maaf, saya mengalami kesalahan saat memerinci lore Anda.';

    if (err.code === 'INVALID_KEY' || err.code === 'QUOTA_EXCEEDED') {
      toast.error(errorMessage, {
        action: {
          label: 'Buka Pengaturan',
          onClick: () => setViewMode('settings')
        }
      });
    } else {
      toast.error(errorMessage);
    }


  };

  const handleSend = async (textToProcess?: string) => {
    const textToSend = textToProcess || input;
    if (!sessionId || !textToSend.trim() || isLoading || !canUseSelectedProvider()) return;

    const focusedContext = computeFocusedContext();
    try {
      await runConversationTurn(() => sendMessage(textToSend, focusedContext, referenceChapterId === undefined ? undefined : {
        prepare: async signal => {
          const excerpts = await prepareChapterReferences(textToSend, projectId, [referenceChapterId], codexEntries, signal);
          return {
            chapterId,
            snapshot: {
              chapterContext: focusedContext,
              ...(chapterId !== undefined && {
                chapterTitle: chapters?.find(chapter => chapter.id === chapterId)?.title.trim() || 'Bab aktif',
              }),
              chapterReferences: viewMode === 'codex' ? excerpts.map(excerpt =>
                excerpt.text ? { ...excerpt, chapterId: referenceChapterId } : excerpt) : excerpts,
            },
          };
        },
        saveQuestion: messages => saveMessages(sessionId, messages),
      }), () => {
        if (reference) setReferences(current => current[sessionId] === reference ? { ...current, [sessionId]: undefined } : current);
        if (!textToProcess) setDrafts(current => current[sessionId] === textToSend
          ? { ...current, [sessionId]: undefined } : current);
      });
    } catch (err: any) {
      reportError(err);
    }
  };

  const handleContinue = async (index: number) => {
    if (!sessionId || isLoading || !canUseSelectedProvider()) return;
    try {
      const focusedContext = computeFocusedContext();
      await runConversationTurn(() => continueReply(index, focusedContext));
    } catch (error) {
      reportError(error);
    }
  };

  const handleRegenerate = async () => {
    if (!sessionId || isLoading || !canUseSelectedProvider()) return;
    try {
      const focusedContext = computeFocusedContext();
      await runConversationTurn(() => regenerate(focusedContext));
    } catch (err: any) {
      reportError(err);
    }
  };

  const handleStop = () => stop();

  return {
    sessionId,
    createConversation,
    selectConversation,
    pendingSessionIds,
    handleDelete,
    outputLimit,
    availableProviders,
    selectedProvider,
    setSelectedProvider,
    providerNotice,
    providerReady,
    messages: sessionId ? messages : [],
    isLoading,
    input,
    setInput,
    referenceChapters,
    referenceChapterId,
    setReferenceChapterId: (id?: number) => {
      if (sessionId !== null) setReferences(current => ({ ...current, [sessionId]: id === undefined ? undefined : { chapterId: id } }));
    },
    mentionState,
    messagesEndRef,
    inputRef,
    hasReceivedReply,
    canRetry,
    canRegenerate,
    suggestedPrompts,
    handleSend,
    handleContinue,
    handleRegenerate,
    handleStop,
  };
}
