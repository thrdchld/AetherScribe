import { useChapter, useChapterList } from '@/src/hooks/useChapterQueries';
import React, { useEffect, useMemo, useState } from 'react';
import { Plus, BrainCircuit } from 'lucide-react';
import { db } from '@/src/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { cn } from '@/src/lib/utils';
import { useProject } from '@/src/contexts/ProjectContext';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { SessionModeSelector } from '@/src/components/common/SessionModeSelector';
import { useAssistantChunkEngine } from '@/src/features/assistant/hooks/useAssistantChunkEngine';
import { useAssistantDraft } from '@/src/features/assistant/hooks/useAssistantDraft';
import { useAssistantSession } from '@/src/features/assistant/hooks/useAssistantSession';
import { useMentionAutocomplete } from '@/src/hooks/useMentionAutocomplete';
import { useAvailableProviders } from '@/src/hooks/useAvailableProviders';

// New Sub-components
import { AssistantSidebar } from '@/src/features/assistant/components/AssistantSidebar';
import { AssistantHeader } from '@/src/features/assistant/components/AssistantHeader';
import { AssistantMessageList } from '@/src/features/assistant/components/AssistantMessageList';
import { AssistantInputArea } from '@/src/features/assistant/components/AssistantInputArea';

export function AIAssistantPanel({ isVisible }: { isVisible: boolean }) {
  const { projectId } = useProject();
  const { activeChapterId } = useNavigation();
  const { availableProviders, selectedProvider, setSelectedProvider, providerNotice, providerReady, canUseSelectedProvider } = useAvailableProviders();

  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const loadedSession = useLiveQuery(() =>
    activeSessionId ? db.chatSessions.get(activeSessionId) : undefined
  , [activeSessionId]);
  const activeSession = loadedSession?.id === activeSessionId && loadedSession.projectId === projectId
    ? loadedSession : undefined;
  const { draft, input, attachedCodexIds, attachedChapterIds, setInput, setAttachedCodexIds, setAttachedChapterIds, markSent } = useAssistantDraft(activeSession);

  const codexEntries = useOptimizedLiveQuery(() => 
    projectId ? db.codex.where('projectId').equals(projectId).toArray() : []
  , [projectId]);
  const attachedCodexEntries = useMemo(() => attachedCodexIds.flatMap(id =>
    codexEntries?.find(entry => entry.id === id && entry.projectId === projectId) ?? []),
  [attachedCodexIds, codexEntries, projectId]);

  const bibleRules = useOptimizedLiveQuery(() => 
    projectId ? db.bible.where('projectId').equals(projectId).toArray() : []
  , [projectId]);

  const relationships = useOptimizedLiveQuery(() => 
    projectId ? db.relationships.where('projectId').equals(projectId).toArray() : []
  , [projectId]);

  const chapters = useChapterList(projectId);

  const {
    isOpen: isMentionOpen,
    setIsOpen: setIsMentionOpen,
    suggestions: mentionSuggestions,
    selectedIndex: mentionSelectedIndex,
    handleInputChange: handleMentionInputChange,
    handleKeyDown: handleMentionKeyDown,
    selectMention
  } = useMentionAutocomplete(codexEntries || [], bibleRules || []);

  useEffect(() => setIsMentionOpen(false), [activeSessionId, setIsMentionOpen]);

  const isSmartAuto = activeSession?.smartAutoEnabled ?? false;
  const sessionChapterId = activeSession?.activeChapterId;
  const chapter = useChapter(sessionChapterId);
  const sessionChapter = chapter?.projectId === projectId ? chapter : undefined;

  const contextPreview = useAssistantChunkEngine(input,
    isVisible && isSmartAuto && (sessionChapterId === undefined || !attachedChapterIds.includes(sessionChapterId)),
    isVisible ? sessionChapter : undefined, codexEntries);

  const {
    showModeSelector,
    setShowModeSelector,
    createSession,
    executeCreateSession,
    handleSend,
    handleDeleteSession,
    pendingSessionIds,
    unreadSessionIds,
    messages,
    isLoading,
    retryStatus,
    waitingForReply,
    stop,
    handleContinue,
    handleRegenerate
  } = useAssistantSession({
    projectId,
    isVisible,
    activeChapterId,
    sessionChapterId,
    activeSessionId,
    setActiveSessionId,
    activeSession,
    codexEntries: codexEntries || [],
    bibleRules: bibleRules || [],
    relationships: relationships || [],
    draft,
    markDraftSent: markSent,
    attachedCodexEntries,
    provider: selectedProvider
  });

  return (
    <div className="flex h-full bg-slate-50 dark:bg-slate-900 overflow-hidden text-slate-900 dark:text-slate-100">
      <AssistantSidebar
        projectId={projectId}
        activeSessionId={activeSessionId}
        pendingSessionIds={pendingSessionIds}
        unreadSessionIds={unreadSessionIds}
        onSelectSession={setActiveSessionId}
        onCreateSession={createSession}
        onDeleteSession={handleDeleteSession}
      />

      <div className={cn(
        "relative flex min-w-0 flex-1 flex-col",
        !activeSessionId ? "hidden lg:flex" : "flex"
      )}>
        {!activeSessionId ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
            <div className="w-20 h-20 bg-indigo-100 dark:bg-indigo-900/30 rounded-3xl flex items-center justify-center text-indigo-600 mb-6 motion-safe:animate-pulse">
              <BrainCircuit size={40} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">Studio Asisten</h1>
            <p className="max-w-md text-slate-500 dark:text-slate-400 mb-8 leading-relaxed">
              Ruang kerja khusus untuk menyusun plot, mendalami lore, atau sekadar bertukar pikiran dengan asisten cerdas Anda yang terintegrasi dengan Story Bible & Codex.
            </p>
            <button 
              onClick={createSession}
              className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 transition-all flex items-center gap-2"
            >
              <Plus size={20} /> Mulai Diskusi Baru
            </button>
          </div>
        ) : (
          <React.Fragment key={activeSessionId}>
            <AssistantHeader
              activeSessionId={activeSessionId}
              activeSession={activeSession}
              onBack={() => setActiveSessionId(null)}
              onDeleteSession={handleDeleteSession}
              availableProviders={availableProviders}
              selectedProvider={selectedProvider}
              onSelectProvider={setSelectedProvider}
            />

            {providerNotice && <p role="status" className="bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{providerNotice}</p>}

            <AssistantMessageList
              messages={messages}
              isLoading={isLoading}
              retryStatus={retryStatus}
              waitingForReply={waitingForReply}
              onSelectPrompt={(prompt) => setInput(prompt)}
              onContinue={index => { if (canUseSelectedProvider()) void handleContinue(index); }}
              onRegenerate={() => { if (canUseSelectedProvider()) void handleRegenerate(); }}
              onRetry={() => { if (canUseSelectedProvider()) void handleRegenerate(); }}
            />

            <AssistantInputArea
              canAttachTimeline={activeSession?.mode === 'plot-check'}
              isVisible={isVisible}
              activeSessionId={activeSessionId}
              isReady={!!activeSession && (!attachedCodexIds.length || codexEntries !== undefined)}
              providerReady={providerReady}
              input={input}
              setInput={setInput}
              isLoading={isLoading}
              handleSend={() => { if (canUseSelectedProvider()) void handleSend(); }}
              onStop={stop}
              provider={selectedProvider}
              messages={messages}
              sessionChapterId={sessionChapterId}
              smartAutoEnabled={isSmartAuto}
              chapters={chapters}
              attachedChapterIds={attachedChapterIds}
              onToggleChapter={id => setAttachedChapterIds(ids => ids.includes(id) ? ids.filter(current => current !== id) : [...ids, id])}
              contextPreview={contextPreview}
              codexEntries={codexEntries}
              bibleRules={bibleRules}
              attachedCodexEntries={attachedCodexEntries}
              onAttachCodex={id => setAttachedCodexIds(ids => ids.includes(id) ? ids : [...ids, id])}
              onRemoveCodex={id => setAttachedCodexIds(ids => ids.filter(current => current !== id))}
              sessionChapter={sessionChapter}
              isMentionOpen={isMentionOpen}
              setIsMentionOpen={setIsMentionOpen}
              mentionSuggestions={mentionSuggestions}
              mentionSelectedIndex={mentionSelectedIndex}
              handleMentionInputChange={handleMentionInputChange}
              handleMentionKeyDown={handleMentionKeyDown}
              selectMention={selectMention}
            />
          </React.Fragment>
        )}
      </div>
      
      {showModeSelector && (
         <SessionModeSelector 
           onSelect={(mode, smartAuto) => executeCreateSession(mode, smartAuto)} 
           onCancel={() => setShowModeSelector(false)} 
         />
      )}
    </div>
  );
}
