import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, FlaskConical, Loader2, PanelLeft, SlidersHorizontal, X } from 'lucide-react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import { cn } from '@/src/lib/utils';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { ChatOutputControl } from '@/src/features/assistant/components/ChatOutputControl';
import { useAssistantDraft } from '@/src/features/assistant/hooks/useAssistantDraft';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { db } from '@/src/db';
import { useCodexWorkshop } from '@/src/features/codex-workshop/hooks/useCodexWorkshop';
import { WorkshopChangesDialog } from '@/src/features/codex-workshop/components/WorkshopChangesDialog';
import { WorkshopComposer } from '@/src/features/codex-workshop/components/WorkshopComposer';
import { WorkshopMessages } from '@/src/features/codex-workshop/components/WorkshopMessages';
import { WorkshopDiscussionHistory, type WorkshopDiscussionNavigation } from '@/src/features/codex-workshop/components/WorkshopDiscussionHistory';
import { WorkshopManuscriptUpdate } from '@/src/features/codex-workshop/components/WorkshopManuscriptUpdate';
import { WorkshopDraftPane } from '@/src/features/codex-workshop/components/WorkshopDraftPane';
import { WorkshopEvidence } from '@/src/features/codex-workshop/components/WorkshopEvidence';
import { WorkshopHome } from '@/src/features/codex-workshop/components/WorkshopHome';
import { WorkshopEntry } from '@/src/features/codex-workshop/components/WorkshopEntry';
import { WorkshopReferencePicker } from '@/src/features/codex-workshop/components/WorkshopReferencePicker';
import { workshopReferenceKey } from '@/src/features/codex-workshop/workshopReferences';
import { MAX_WORKSHOP_SOURCES } from '@/src/lib/workshopSources';
import { getModelForProvider } from '@/src/services/ai/proxy';
import { useWorkshopEvidence } from '@/src/features/codex-workshop/hooks/useWorkshopEvidence';
import type { WorkshopTarget } from '@/src/types';

interface CodexWorkshopPanelProps {
  projectId: number;
}

/**
 * Buka diskusi atau alur cuplikan naskah sesuai aksi yang dipilih dari detail Codex.
 */
export function CodexWorkshopPanel({ projectId }: CodexWorkshopPanelProps) {
  const { workshopTarget, openWorkshop, closeWorkshop } = useNavigation();
  if (!workshopTarget) return <WorkshopHome key={projectId} projectId={projectId} />;
  if (workshopTarget.mode === 'edit' && workshopTarget.entryId) {
    const { entryId } = workshopTarget;
    if (workshopTarget.updateFromManuscript) {
      return <WorkshopManuscriptUpdate key={`${projectId}:${entryId}`} projectId={projectId} entryId={entryId}
        onDiscuss={() => openWorkshop({ ...workshopTarget, updateFromManuscript: false })} />;
    }
    return <WorkshopEntry key={`${projectId}:${entryId}:${workshopTarget.sessionId ?? ''}`} projectId={projectId} entryId={entryId}
      openEntryPage={workshopTarget.openEntryPage} sessionId={workshopTarget.sessionId} onBack={closeWorkshop}
      renderDiscussion={(target, onClose, navigation) => (
        <WorkshopDiscussion key={navigation.revision} projectId={projectId} target={target} onClose={onClose} navigation={navigation} />
      )} />;
  }
  const discussionKey = workshopTarget.sessionId === undefined
    ? workshopTarget.entryId ?? workshopTarget.sourceQuote ?? workshopTarget.seedName ?? ''
    : `history:${workshopTarget.sessionId}`;
  return <WorkshopDiscussion key={`${projectId}:${workshopTarget.mode}:${discussionKey}`}
    projectId={projectId} target={workshopTarget} onClose={closeWorkshop} />;
}

function WorkshopDiscussion({ projectId, target, onClose, navigation }: CodexWorkshopPanelProps & {
  target: WorkshopTarget;
  onClose: () => void;
  navigation?: WorkshopDiscussionNavigation;
}) {
  const ws = useCodexWorkshop(projectId, target, onClose);
  const session = useOptimizedLiveQuery(async () => {
    if (ws.sessionId === null) return null;
    const row = await db.chatSessions.get(ws.sessionId);
    return row?.projectId === projectId && row.kind === 'workshop' ? { id: row.id, draft: row.draft } : null;
  }, [projectId, ws.sessionId]);
  const composerReady = session?.id !== undefined && session.id === ws.sessionId;
  const { input, setInput, draft: unsentDraft, workshopReferences: references, setWorkshopReferences: setReferences, markSent, pendingSave } =
    useAssistantDraft(composerReady ? session : undefined);
  const evidence = useWorkshopEvidence({ projectId, entryId: ws.mode === 'edit' ? ws.entryId : undefined, question: input.trim() });
  const workspaceRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<'compact' | 'split' | 'wide'>('compact');
  const split = layout !== 'compact';
  const inlineHistory = layout === 'wide' && !!navigation;
  const [mobilePane, setMobilePane] = useState<'chat' | 'draft'>('chat');
  const [rightTab, setRightTab] = useState<'profile' | 'manuscript'>('profile');
  const [manuscriptVisited, setManuscriptVisited] = useState(false);
  const [railVisible, setRailVisible] = useState(true);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<{ go: () => void; unsaved: string[] }>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [occurrencesOpen, setOccurrencesOpen] = useState(false);
  const [referencePickerOpen, setReferencePickerOpen] = useState(false);
  const [showOutputSettings, setShowOutputSettings] = useState(false);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const occurrencesTitle = useId();
  const outputSettingsId = useId();
  const rightTabId = useId();
  const historyId = useId();
  const leaveTitle = useId();
  const leaveDescription = useId();
  const cancelLeaveRef = useRef<HTMLButtonElement>(null);
  const closeHistoryRef = useRef<HTMLButtonElement>(null);
  const closeOccurrencesRef = useRef<HTMLButtonElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const topicHeadingRef = useRef<HTMLHeadingElement>(null);
  const scrollBeforeOccurrences = useRef<number | null>(null);
  const followLatest = useRef(true);

  const changedFields = new Set(ws.diff.map((d) => d.field as string));
  const pinnedReferences = evidence.previews.filter(preview => preview.manual);
  const currentId = ws.sessionId ?? target.sessionId ?? null;
  const navigatingBlocked = (ws.sessionId === null && !ws.sessionLoadError) || ws.isLoading || ws.isSaving || ws.isSavingOutputLimit || ws.isAuditing || ws.isAuditingDeep;
  const isEdit = ws.mode === 'edit';
  const question = navigation?.topics.find(topic => topic.id === currentId)?.question
    ?? ws.messages.find(message => message.role === 'user' && message.content.trim())?.content.trim().slice(0, 160);
  const showManuscript = split && isEdit && rightTab === 'manuscript';
  const chatVisible = split || mobilePane === 'chat';

  useEffect(() => {
    const deadline = ws.providerRetryAt;
    if (deadline === undefined) {
      setRetrySeconds(0);
      return;
    }
    const remaining = () => Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    setRetrySeconds(remaining());
    const interval = setInterval(() => {
      const seconds = remaining();
      setRetrySeconds(seconds);
      if (seconds === 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [ws.providerRetryAt]);

  useLayoutEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const measure = () => {
      const width = workspace.clientWidth;
      setLayout(width >= 960 ? 'wide' : width >= 720 ? 'split' : 'compact');
      if (width >= 960) setHistoryDialogOpen(false);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(workspace);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (navigation?.revision) topicHeadingRef.current?.focus({ preventScroll: true });
  }, [navigation?.revision]);

  const selectRightTab = (tab: 'profile' | 'manuscript') => {
    setRightTab(tab);
    if (tab === 'manuscript') setManuscriptVisited(true);
  };

  const requestNavigation = (go: () => void) => {
    if (navigatingBlocked) return;
    setHistoryDialogOpen(false);
    const unsaved = [];
    if (ws.hasChanges) unsaved.push('Suntingan profil yang belum disimpan');
    if (pinnedReferences.length || evidence.restriction !== undefined) unsaved.push('Pilihan dari tab Naskah');
    if (unsaved.length) setPendingNavigation({ go, unsaved });
    else go();
  };

  // Mode edit: tampilkan ringkasan diff dulu agar entri lama tak tertimpa tanpa terlihat.
  const handleSaveClick = () => {
    if (ws.mode === 'edit') setConfirmOpen(true);
    else ws.save();
  };

  const runAudit = (audit: () => void) => {
    if (!split && ws.providerReady) {
      setMobilePane('chat');
      requestAnimationFrame(() => topicHeadingRef.current?.focus({ preventScroll: true }));
    }
    audit();
  };

  useLayoutEffect(() => {
    const list = messageListRef.current;
    if (!followLatest.current || !list || !chatVisible || scrollBeforeOccurrences.current !== null) return;
    list.scrollTop = list.scrollHeight;
  }, [ws.messages, ws.isLoading, ws.retryStatus, chatVisible]);

  const openOccurrences = () => {
    const list = messageListRef.current;
    scrollBeforeOccurrences.current = list?.scrollTop ?? 0;
    list?.scrollTo({ top: scrollBeforeOccurrences.current, behavior: 'instant' });
    setOccurrencesOpen(true);
  };

  const closeOccurrences = () => {
    if (scrollBeforeOccurrences.current !== null) {
      messageListRef.current?.scrollTo({ top: scrollBeforeOccurrences.current, behavior: 'instant' });
    }
    scrollBeforeOccurrences.current = null;
    setOccurrencesOpen(false);
  };

  const canSend = ws.canSend && composerReady && ws.providerReady && !evidence.isScanning && evidence.status !== 'missing' && !!input.trim();
  const send = () => {
    if (!canSend || !unsentDraft) return;
    ws.sendMessage(input.trim(), evidence, unsentDraft, markSent, references, pendingSave);
  };
  const historyContent = navigation && (
    <WorkshopDiscussionHistory topics={navigation.topics} currentId={currentId} busy={navigatingBlocked}
      onSelect={id => {
        if (id !== currentId) requestNavigation(() => navigation.openTopic(id));
        else setHistoryDialogOpen(false);
      }}
      onEntry={() => requestNavigation(navigation.openEntry)} />
  );

  return (
    <div ref={workspaceRef} className="absolute inset-0 z-20 flex min-w-0 flex-col bg-background">
      <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={ws.close}
            disabled={ws.isSaving || ws.isSavingOutputLimit}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-sm font-medium text-slate-600 hover:bg-[var(--bg-tertiary)] dark:text-slate-300"
            title="Kembali ke panel sebelumnya"
          >
            <ArrowLeft size={16} aria-hidden="true" /> Kembali
          </button>
          {navigation && (
            <button type="button" onClick={() => inlineHistory ? setRailVisible(value => !value) : setHistoryDialogOpen(true)}
              aria-expanded={inlineHistory ? railVisible : historyDialogOpen}
              aria-controls={inlineHistory ? historyId : undefined} aria-haspopup={inlineHistory ? undefined : 'dialog'}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
              <PanelLeft size={16} aria-hidden="true" /> Riwayat
            </button>
          )}
          <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight text-foreground">
            <FlaskConical size={15} aria-hidden="true" className="hidden shrink-0 text-indigo-600 sm:block dark:text-indigo-300" />
            <span className="truncate" title={isEdit ? ws.entryName : ws.draft.name}>
              {isEdit ? ws.entryName || 'Lokakarya Codex' : `Lokakarya Codex${ws.draft.name ? ` — ${ws.draft.name}` : ''}`}
            </span>
          </h2>
        </div>

        {(ws.availableProviders.length > 1 || (!ws.providerReady && ws.availableProviders.length > 0)) && (
          <div role="group" aria-label="Penyedia AI Lokakarya" className="flex max-w-full flex-wrap rounded-lg bg-[var(--bg-tertiary)] p-0.5">
            {ws.availableProviders.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => ws.setSelectedProvider(p)}
                aria-pressed={ws.selectedProvider === p}
                className={cn(
                  'min-h-8 rounded-md px-2 text-[11px] font-semibold transition-colors',
                  ws.selectedProvider === p
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                )}
              >
              {p === 'google' ? 'Gemini' : p}
              </button>
            ))}
          </div>
        )}
      </header>

      {ws.providerNotice && <p role="status" className="bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{ws.providerNotice}</p>}
      {ws.sessionLoadError && <p role="alert" className="px-4 py-2 text-xs text-red-700 dark:text-red-300">{ws.sessionLoadError}</p>}
      {ws.draftSaveError && <p role="alert" className="px-4 py-2 text-xs text-red-700 dark:text-red-300">{ws.draftSaveError}</p>}
      {ws.isOriginalQuoteMissing && <p role="status" className="px-4 py-2 text-xs text-slate-600 dark:text-slate-300">Kutipan asal tidak tersimpan di percakapan ini. Tempel ulang kutipannya jika masih diperlukan.</p>}

      {!split && <div role="group" aria-label="Tampilan Lokakarya" className="flex shrink-0 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]">
        {(['chat', 'draft'] as const).map((pane) => (
          <button key={pane} type="button" aria-pressed={mobilePane === pane}
            onClick={() => setMobilePane(pane)}
            className={cn('min-h-11 flex-1 text-xs font-semibold', mobilePane === pane
              ? 'border-b-2 border-indigo-500 text-indigo-700 dark:text-indigo-300'
              : 'text-slate-600 dark:text-slate-300')}
          >
            {pane === 'chat' ? 'Diskusi' : 'Draf Entitas'}
          </button>
        ))}
      </div>}

      <div className="flex min-h-0 flex-1">
        <aside id={historyId} hidden={!inlineHistory || !railVisible} aria-label="Riwayat percakapan entri"
          className="w-46 shrink-0 border-r border-[var(--border-primary)] bg-[var(--bg-secondary)]">
          {inlineHistory && <div className="flex h-full min-h-0 flex-col">{historyContent}</div>}
        </aside>
        <section aria-label="Ruang obrolan" className={cn('min-w-0 flex-1 flex-col', chatVisible ? 'flex' : 'hidden')}>
          <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 sm:px-5">
            <h3 ref={topicHeadingRef} tabIndex={-1} className="min-w-0 truncate rounded-sm text-sm font-semibold" title={question}>
              {question ? `Topik · ${question}` : 'Diskusi baru'}
            </h3>
            <div className="flex shrink-0 items-center gap-1">
              {isEdit && !split && (
                <button type="button" onClick={openOccurrences} aria-haspopup="dialog"
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
                  <BookOpen size={15} aria-hidden="true" /> Lihat kemunculan
                </button>
              )}
              <button type="button" disabled={ws.sessionId === null || ws.isSavingOutputLimit}
                aria-expanded={showOutputSettings} aria-controls={outputSettingsId}
                aria-label="Atur panjang jawaban" title="Atur panjang jawaban" onClick={() => setShowOutputSettings(open => !open)}
                className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span className="hidden sm:inline">Panjang jawaban</span>
              </button>
            </div>
          </div>
          <div id={outputSettingsId} hidden={!showOutputSettings} className="shrink-0 bg-[var(--bg-secondary)]">
            {showOutputSettings && ws.sessionId !== null && (
              <ChatOutputControl key={ws.sessionId} id={ws.sessionId} value={ws.outputLimit} provider={ws.selectedProvider}
                model={localStorage.getItem(`ai_model_${ws.selectedProvider}`) || getModelForProvider(ws.selectedProvider)}
                onSave={ws.saveOutputLimit} />
            )}
          </div>
          {ws.sourceQuote && (
            <details open className="shrink-0 border-b border-slate-200 px-4 py-2 text-sm dark:border-slate-800">
              <summary className="cursor-pointer font-medium">Kutipan dari Diskusi AI</summary>
              <blockquote className="mt-2 max-h-28 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-indigo-300 pl-3 text-slate-700 dark:text-slate-200">
                {ws.sourceQuote}
              </blockquote>
            </details>
          )}
          <WorkshopMessages listRef={messageListRef} messages={ws.messages} loading={ws.isLoading}
            onScroll={({ currentTarget: box }) => {
              if (chatVisible && scrollBeforeOccurrences.current === null) {
                followLatest.current = box.scrollHeight - box.clientHeight - box.scrollTop < 32;
              }
            }}
            retryStatus={ws.retryStatus} canRespond={ws.canSend && ws.providerReady}
            regenerate={ws.regenerate} continueReply={ws.continueReply} />
          {ws.providerRetryAt !== undefined && retrySeconds > 0 && (
            <p className="shrink-0 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              Penyedia AI yang dipilih sedang dijeda. Coba lagi dalam {retrySeconds} detik.
            </p>
          )}
          {!split && (ws.isAuditing || ws.isAuditingDeep) && (
            <p role="status" className="flex shrink-0 items-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
              <Loader2 size={14} aria-hidden="true" className="animate-spin" />
              {ws.isAuditing ? 'Audit lore sedang berjalan.' : 'Audit naskah sedang berjalan.'}
            </p>
          )}

          <WorkshopComposer value={input} onChange={setInput} disabled={!composerReady} canSend={canSend} generating={ws.isLoading} onSend={send} onStop={ws.stop}
            attachment={{ count: references.length, disabled: !composerReady || ws.isLoading || ws.isSaving, open: () => setReferencePickerOpen(true) }}
            context={isEdit ? 'Konteks dari Story Bible, profil, dan cuplikan yang tersedia.' : 'Konteks dari Story Bible dan Codex.'}>
            {references.length > 0 && (
              <ul aria-label="Rujukan terlampir" className="mb-1.5 flex max-h-20 flex-wrap gap-2 overflow-y-auto px-1">
                {references.map(reference => {
                  const prefix = reference.kind === 'codex' ? 'Codex · ' : reference.kind === 'quote' ? 'Kutipan · ' : '';
                  const label = prefix + reference.title;
                  return <li key={workshopReferenceKey(reference)} title={reference.kind === 'quote' ? reference.text : label}
                    className="flex max-w-full items-center gap-1 rounded-md border border-indigo-200 pl-2 text-xs dark:border-indigo-800">
                    <span className="truncate">{label}</span>
                    <button type="button" aria-label={`Lepas rujukan ${reference.title}`} disabled={ws.isLoading || ws.isSaving}
                      onClick={() => setReferences(current => current.filter(item => item !== reference))}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-950">
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>;
                })}
              </ul>
            )}
            {pinnedReferences.length > 0 && (
              <ul aria-label="Kutipan pilihan" className="mb-1.5 flex max-h-20 flex-wrap gap-2 overflow-y-auto px-1">
                {pinnedReferences.map(({ source }) => (
                  <li key={source.id} title={source.text}
                    className="flex max-w-full items-center gap-1.5 rounded-md border border-indigo-200 pl-2 text-xs dark:border-indigo-800">
                    <BookOpen size={12} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{source.title}</span>
                    <button type="button" onClick={() => evidence.removeManual(source.chapterId)}
                      aria-label={`Lepas rujukan ${source.title}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:bg-indigo-50 dark:hover:bg-indigo-950">
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </WorkshopComposer>
        </section>

        <aside aria-label="Panel entitas" className={cn('min-h-0 min-w-0 shrink-0 flex-col bg-[var(--bg-secondary)]',
          split ? 'flex w-[min(37%,380px)] border-l border-[var(--border-primary)]' : mobilePane === 'draft' ? 'flex w-full' : 'hidden')}>
          {split && isEdit && (
            <div role="tablist" aria-label="Bagian panel entitas"
              className="flex min-h-11 shrink-0 gap-2 border-b border-[var(--border-primary)] px-3"
              onKeyDown={event => {
                if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                event.preventDefault();
                const tab = event.key === 'Home' ? 'profile' : event.key === 'End' ? 'manuscript' :
                  rightTab === 'profile' ? 'manuscript' : 'profile';
                selectRightTab(tab);
                document.getElementById(`${rightTabId}-${tab}`)?.focus();
              }}>
              {([{ id: 'profile', label: 'Profil' }, { id: 'manuscript', label: 'Naskah' }] as const).map(tab => (
                <button key={tab.id} type="button" role="tab" id={`${rightTabId}-${tab.id}`}
                  aria-selected={rightTab === tab.id} aria-controls={`${rightTabId}-${tab.id}-pane`}
                  tabIndex={rightTab === tab.id ? 0 : -1} onClick={() => selectRightTab(tab.id)}
                  className="border-b-2 border-transparent px-3 text-sm font-semibold text-slate-600 hover:text-indigo-700 aria-selected:border-indigo-500 aria-selected:text-indigo-700 dark:text-slate-300 dark:hover:text-indigo-300 dark:aria-selected:text-indigo-300">
                  {tab.label}
                </button>
              ))}
            </div>
          )}
          <div id={`${rightTabId}-profile-pane`} hidden={showManuscript} role={split && isEdit ? 'tabpanel' : undefined}
            aria-labelledby={split && isEdit ? `${rightTabId}-profile` : undefined} className="min-h-0 flex-1">
            {!ws.isDraftReady ? (
              <p role="status" className="p-5 text-sm text-slate-600 dark:text-slate-300">
                {ws.isEntryMissing ? 'Entri Codex tidak tersedia.' : 'Memuat draf entri…'}
              </p>
            ) : <WorkshopDraftPane
              draft={ws.draft}
              setDraft={ws.setDraft}
              autoFill={ws.autoFill}
              onAutoFillChange={ws.changeAutoFill}
              categories={ws.categories}
              isDuplicateName={ws.isDuplicateName}
              isHarvesting={ws.isHarvesting}
              onHarvest={ws.harvestFromDiscussion}
              isSaving={ws.isSaving}
              canSave={ws.canSave}
              onSave={handleSaveClick}
              isAuditing={ws.isAuditing}
              canAudit={ws.canAudit}
              onAudit={() => runAudit(ws.auditEntry)}
              isAuditingDeep={ws.isAuditingDeep}
              canAuditDeep={ws.canAuditDeep}
              onAuditDeep={() => runAudit(ws.auditDeep)}
              mode={ws.mode}
              changedFields={changedFields}
            />}
          </div>
          {isEdit && (
            <div id={`${rightTabId}-manuscript-pane`} role={split ? 'tabpanel' : undefined} hidden={!showManuscript}
              aria-labelledby={split ? `${rightTabId}-manuscript` : undefined} tabIndex={showManuscript ? 0 : -1}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 custom-scrollbar sm:p-4">
              {manuscriptVisited && (
                <>
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <BookOpen size={16} aria-hidden="true" className="text-indigo-600 dark:text-indigo-300" /> Kemunculan di naskah
                  </h3>
                  <WorkshopEvidence evidence={evidence} />
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {historyDialogOpen && !inlineHistory && (
        <ModalDialog titleId={`${historyId}-title`} initialFocus={closeHistoryRef} onClose={() => setHistoryDialogOpen(false)} closeOnBackdrop className="max-w-sm">
          <div className="flex max-h-[80dvh] flex-col overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-primary)] px-4 py-2">
              <h3 id={`${historyId}-title`} className="min-w-0 wrap-anywhere text-sm font-semibold">Riwayat percakapan entri</h3>
              <button ref={closeHistoryRef} type="button" onClick={() => setHistoryDialogOpen(false)}
                className="min-h-9 rounded-lg px-2 text-sm font-medium hover:bg-[var(--bg-tertiary)]">Tutup</button>
            </header>
            {historyContent}
          </div>
        </ModalDialog>
      )}
      {pendingNavigation && (
        <ModalDialog titleId={leaveTitle} descriptionId={leaveDescription} initialFocus={cancelLeaveRef}
          onClose={() => setPendingNavigation(undefined)} role="alertdialog" className="max-w-sm">
          <div className="space-y-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-5">
            <h3 id={leaveTitle} className="font-semibold">Pindah dari diskusi ini?</h3>
            <div id={leaveDescription} className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
              <p>Pekerjaan berikut akan dibuang saat berpindah.</p>
              <ul className="list-disc space-y-0.5 pl-5">{pendingNavigation.unsaved.map(item => <li key={item}>{item}</li>)}</ul>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button type="button" ref={cancelLeaveRef} onClick={() => setPendingNavigation(undefined)}
                className="min-h-10 rounded-lg px-3 text-sm font-semibold hover:bg-[var(--bg-tertiary)]">Tetap di diskusi</button>
              <button type="button" onClick={() => { setPendingNavigation(undefined); pendingNavigation.go(); }}
                className="min-h-10 rounded-lg bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700">Pindah diskusi</button>
            </div>
          </div>
        </ModalDialog>
      )}
      {referencePickerOpen && (
        <WorkshopReferencePicker projectId={projectId} references={references} onClose={() => setReferencePickerOpen(false)}
          onPick={reference => {
            setReferences(current => {
              if (current.length >= MAX_WORKSHOP_SOURCES ||
                current.some(item => workshopReferenceKey(item) === workshopReferenceKey(reference))) return current;
              return [...current, reference];
            });
            setReferencePickerOpen(false);
          }} />
      )}
      {occurrencesOpen && (
        <ModalDialog titleId={occurrencesTitle} initialFocus={closeOccurrencesRef}
          onClose={closeOccurrences} className="max-w-2xl" closeOnBackdrop>
          <div className="flex max-h-[85dvh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-background dark:border-slate-800">
            <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 id={occurrencesTitle} className="min-w-0 break-words text-base font-semibold">Kemunculan di naskah</h2>
              <button type="button" ref={closeOccurrencesRef} onClick={closeOccurrences}
                className="min-h-9 shrink-0 rounded-md px-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
                Tutup
              </button>
            </header>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-3">
              <WorkshopEvidence evidence={evidence} onPick={closeOccurrences} />
            </div>
          </div>
        </ModalDialog>
      )}
      {confirmOpen && (
        <WorkshopChangesDialog changes={ws.diff} onClose={() => setConfirmOpen(false)}
          onConfirm={() => { setConfirmOpen(false); ws.save(); }} />
      )}
    </div>
  );
}
