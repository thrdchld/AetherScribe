/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useId, useState } from 'react';
import { Send, Bot, User, Loader2, Sparkles, X, CircleHelp, Hash, History, Plus, Square, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { ChatOutputControl } from '@/src/features/assistant/components/ChatOutputControl';
import { getModelForProvider } from '@/src/services/ai/proxy';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/src/lib/utils';
import { Editor } from '@tiptap/core';
import { CodexEntry, StoryBibleRule, Relationship } from '@/src/types';
import { parseMentionTags } from '@/src/lib/loreUtils';
import { MentionDropdown } from '@/src/components/common/MentionDropdown';
import { useScribbleAssistantPanel } from '@/src/features/assistant/hooks/useScribbleAssistantPanel';
import { NovaChapterPicker } from '@/src/features/assistant/components/NovaChapterPicker';
import { AssistantRequestContext } from '@/src/features/assistant/components/AssistantRequestContext';
import { useNovaManuscriptHighlight } from '@/src/features/assistant/hooks/useNovaManuscriptHighlight';
import { useToast } from '@/src/hooks/useToast';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { NovaConversationHistory } from '@/src/features/assistant/components/NovaConversationHistory';

interface ScribbleAssistantPanelProps {
  projectId: number;
  chapterId?: number;
  currentText: string;
  onClose: () => void;
  viewMode?: string;
  codexEntries?: CodexEntry[];
  bibleRules?: StoryBibleRule[];
  relationships?: Relationship[];
  editor?: Editor | null;
}

export function ScribbleAssistantPanel({ 
  projectId, 
  chapterId,
  currentText, 
  onClose, 
  viewMode = 'write',
  codexEntries = [],
  bibleRules = [],
  relationships,
  editor
}: ScribbleAssistantPanelProps) {
  const showManuscript = useNovaManuscriptHighlight(editor, chapterId);
  const manuscriptAction = editor && chapterId !== undefined ? (text: string) => (
    <button type="button" onClick={() => showManuscript(text)}
      className="mt-2 rounded-md border px-2 py-1 font-medium text-indigo-700 dark:text-indigo-300">
      Sorot di editor
    </button>
  ) : undefined;
  const [showOutputSettings, setShowOutputSettings] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [openingConversation, setOpeningConversation] = useState(false);
  const [focusConversationId, setFocusConversationId] = useState<number>();
  const historyId = useId();
  const helpId = useId();
  const mentionHintId = useId();
  const {
    sessionId,
    createConversation,
    selectConversation,
    pendingSessionIds,
    outputLimit,
    availableProviders,
    selectedProvider,
    setSelectedProvider,
    providerNotice,
    providerReady,
    messages,
    isLoading,
    input,
    setInput,
    referenceChapters,
    referenceChapterId,
    setReferenceChapterId,
    mentionState,
    messagesEndRef,
    inputRef,
    hasReceivedReply,
    canRetry,
    canRegenerate,
    suggestedPrompts,
    handleDelete,
    handleSend,
    handleContinue,
    handleRegenerate,
    handleStop,
  } = useScribbleAssistantPanel({
    projectId,
    chapterId,
    currentText,
    viewMode,
    codexEntries,
    bibleRules,
    relationships,
    editor
  });

  const {
    isOpen: isMentionOpen,
    setIsOpen: setIsMentionOpen,
    suggestions: mentionSuggestions,
    selectedIndex: mentionSelectedIndex,
    handleInputChange: handleMentionInputChange,
    handleKeyDown: handleMentionKeyDown,
    selectMention
  } = mentionState;

  const { toast } = useToast();
  const { openNovaExcerpt } = useNavigation();
  useEffect(() => {
    if (focusConversationId === undefined || focusConversationId !== sessionId || showHistory) return;
    inputRef.current?.focus();
    setFocusConversationId(undefined);
  }, [focusConversationId, inputRef, sessionId, showHistory]);

  const openConversation = async (open: () => Promise<number | false>) => {
    if (openingConversation) return;
    setOpeningConversation(true);
    try {
      const id = await open();
      if (id === false) throw new Error('Percakapan tidak tersedia.');
      setShowHistory(false);
      setFocusConversationId(id);
    } catch {
      toast.error('Percakapan Nova gagal dibuka.');
    } finally {
      setOpeningConversation(false);
    }
  };
  const isCodex = viewMode === 'codex';
  const isEditor = viewMode === 'write';
  const hasHelp = isCodex || isEditor;
  const chapterReferenceAction = isCodex ? (sourceChapterId: number, text: string) => (
    <button type="button" onClick={async () => {
      try {
        if (!await openNovaExcerpt(sourceChapterId, text)) toast.info('Bab sumber tidak dapat dibuka. Cuplikannya masih tersedia di sini.');
      } catch {
        toast.error('Bab sumber gagal dibuka.');
      }
    }} className="mt-2 rounded-md border px-2 py-1 font-medium text-indigo-700 dark:text-indigo-300">
      Sorot di editor
    </button>
  ) : undefined;
  const choosePrompt = (prompt: string) => {
    if (!isCodex) {
      void handleSend(prompt);
      return;
    }
    setIsMentionOpen(false);
    setInput(prompt);
    const placeholder = /\[[^\]]+\]/.exec(prompt);
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      if (placeholder) inputRef.current?.setSelectionRange(placeholder.index, placeholder.index + placeholder[0].length);
    });
  };

  return (
    <div className="relative z-30 flex h-full w-full min-w-0 flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
      <header className="shrink-0 border-b border-slate-100 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-indigo-600 shadow-sm">
              <Sparkles size={14} />
            </div>
            <h3 className="truncate text-sm font-bold tracking-tight text-slate-800 dark:text-slate-200">Nova Assistant</h3>
            {hasHelp && (
              <button type="button" aria-label="Cara kerja Nova" title="Cara kerja Nova"
                aria-expanded={showHelp} aria-controls={helpId}
                onClick={() => setShowHelp(open => !open)}
                onKeyDown={event => {
                  if (event.key === 'Escape' && showHelp) setShowHelp(false);
                }}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-slate-700">
                <CircleHelp size={16} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" disabled={!sessionId} aria-label="Atur panjang jawaban" aria-expanded={showOutputSettings && !showHistory}
              onClick={() => {
                setShowOutputSettings(open => showHistory || !open);
                setShowHistory(false);
              }}
              className="grid h-8 w-8 place-items-center rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700">
              <SlidersHorizontal size={16} />
            </button>
            <button type="button" onClick={onClose} aria-label="Tutup asisten" title="Tutup asisten"
              className="grid h-8 w-8 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="mt-1 flex flex-wrap gap-1">
          <button type="button" disabled={!sessionId || openingConversation}
            onClick={() => void openConversation(createConversation)}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:text-indigo-300 dark:hover:bg-indigo-950">
            <Plus size={14} aria-hidden="true" /> Percakapan baru
          </button>
          <button type="button" aria-expanded={showHistory} aria-controls={showHistory ? historyId : undefined}
            onClick={() => setShowHistory(value => !value)}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-slate-700 hover:bg-slate-200 aria-expanded:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-700 dark:aria-expanded:bg-slate-700">
            <History size={14} aria-hidden="true" /> Riwayat
          </button>
        </div>

        {(availableProviders.length > 1 || (!providerReady && availableProviders.length > 0)) && (
          <div role="group" aria-label="Penyedia AI" className="mt-1 flex w-fit max-w-full flex-wrap gap-0.5 rounded-lg bg-slate-200/50 p-0.5 dark:bg-slate-700/50">
            {availableProviders.map(p => (
              <button
                key={p}
                type="button"
                aria-pressed={selectedProvider === p}
                onClick={() => setSelectedProvider(p)}
                className={cn(
                  'rounded-md px-2 py-1 text-[10px] font-bold uppercase transition-colors',
                  selectedProvider === p
                    ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-800 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white'
                )}
              >
                {p === 'google' ? 'Gemini' : p}
              </button>
            ))}
          </div>
        )}
        {hasHelp && (
          <div id={helpId} hidden={!showHelp} className="mt-2 max-h-[35dvh] space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <h4 className="font-semibold">Cara kerja Nova</h4>
            <ul className="list-disc space-y-1 pl-4">
              {isCodex
                ? <li>Sebut nama tokoh, lokasi, atau faksi dalam pertanyaan. Pilih <strong>Tambah bab rujukan</strong> jika jawaban perlu merujuk naskah.</li>
                : <li>Nova memakai cuplikan di sekitar kursor pada bab aktif. Pilih <strong>Tambah bab rujukan</strong> untuk menyertakan satu bab lain.</li>}
              <li>Ketik <kbd>@</kbd>, lalu pilih entri Codex atau aturan Buku Cerita untuk menyertakannya sebagai rujukan di pesan.</li>
              <li>Buka <strong>Konteks permintaan</strong> di bawah balasan untuk memeriksa sumber yang dikirim.
                {isEditor && ' Pilih Sorot di editor untuk menemukan cuplikan bab aktif.'}
              </li>
            </ul>
            <p><kbd>Shift+Enter</kbd> untuk membuat baris baru.</p>
          </div>
        )}
      </header>

      {providerNotice && <p role="status" className="bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">{providerNotice}</p>}

      {showOutputSettings && sessionId && !showHistory && (
        <ChatOutputControl key={sessionId} id={sessionId} value={outputLimit} provider={selectedProvider}
          model={localStorage.getItem(`ai_model_${selectedProvider}`) || getModelForProvider(selectedProvider)} />
      )}

      {showHistory && (
        <NovaConversationHistory key={JSON.stringify([projectId, chapterId])} id={historyId}
          projectId={projectId} chapterId={chapterId} activeId={sessionId} pendingIds={pendingSessionIds}
          opening={openingConversation} onSelect={id => void openConversation(async () => await selectConversation(id) && id)}
          onDelete={handleDelete} />
      )}

      <div hidden={showHistory} className="min-h-0 flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50 dark:bg-slate-800/50 custom-scrollbar">
        {messages.map((m, index) => (
          <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
             <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm ${m.role === 'user' ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400' : 'bg-indigo-600 text-white'}`}>
               {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
             </div>
             <div className={`text-[13px] p-3.5 rounded-2xl max-w-[85%] leading-relaxed shadow-sm ${
               m.role === 'user' 
                 ? 'bg-indigo-600 text-white rounded-tr-none' 
                 : m.isError
                   ? 'bg-red-50 border border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400 rounded-tl-none font-serif'
                   : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-tl-none font-serif [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:text-slate-900 dark:[&_strong]:text-slate-100 [&_strong]:font-bold'
               }`}>
               {m.role === 'user' ? (
                 <div className="whitespace-pre-wrap">
                   {parseMentionTags(m.content).map((segment, i) => (
                     segment.isMention ? (
                       <span 
                         key={i} 
                         className={cn(
                           "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold mx-0.5 shadow-sm border whitespace-nowrap",
                           segment.type === 'rule' 
                             ? "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/40 dark:text-amber-400 dark:border-amber-800" 
                             : "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-400 dark:border-indigo-800"
                         )}
                       >
                         {segment.type === 'rule' ? <Hash size={10} /> : <Sparkles size={10} />}
                         {segment.text}
                       </span>
                     ) : (
                       <span key={i}>{segment.text}</span>
                     )
                   ))}
                 </div>
               ) : (
                 <div className="relative">
                   <div className="markdown-body">
                     <ReactMarkdown>{m.content}</ReactMarkdown>
                   </div>
                   {(m.sentContext || m.continuationContext) && <div className="font-sans">
                     {m.sentContext && <AssistantRequestContext sent={m.sentContext} snapshot={messages[index - 1]?.requestSnapshot}
                       manuscriptAction={manuscriptAction} chapterReferenceAction={chapterReferenceAction} />}
                     {m.continuationContext && <AssistantRequestContext sent={m.continuationContext} snapshot={messages[index - 1]?.requestSnapshot}
                       continuation manuscriptAction={manuscriptAction} chapterReferenceAction={chapterReferenceAction} />}
                   </div>}
                   {m.finishStatus === 'length' && (
                     <div className="mt-2 space-y-1 text-xs">
                       <p>Jawaban mencapai batas panjang.</p>
                       <button type="button" disabled={isLoading} onClick={() => void handleContinue(index)}
                         className="rounded-md border px-2 py-1 font-semibold text-indigo-600 disabled:opacity-50 dark:text-indigo-300">
                         Lanjutkan jawaban
                       </button>
                     </div>
                   )}
                    {canRetry && index === messages.length - 1 && (
                      <button
                        type="button"
                        onClick={handleRegenerate}
                        className="mt-2 text-[10px] font-bold uppercase tracking-widest text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 underline"
                      >
                        Coba Lagi
                      </button>
                    )}
                 </div>
               )}
             </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-3">
             <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
               <Bot size={14} />
             </div>
             <div className="text-[13px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-500 rounded-tl-none flex items-center gap-2 shadow-sm italic font-serif">
               <Loader2 size={14} className="animate-spin" /> Menghubungkan ke story bible...
             </div>
          </div>
        )}
        {canRegenerate && (
          <div className="flex justify-start pl-10">
            <button
              onClick={handleRegenerate}
              title="Buat ulang respons terakhir"
              className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-lg px-2.5 py-1 transition-all bg-white dark:bg-slate-900"
            >
              <RefreshCw size={12} /> Regenerasi
            </button>
          </div>
        )}
        <div ref={messagesEndRef} className="h-2" />
      </div>

      <div hidden={showHistory} className={cn('p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.05)]', isCodex && 'shrink-0')}>
        {!hasReceivedReply && !isLoading && (!isCodex || (!showHelp && !input.trim())) && (
          <div className="mb-3 flex flex-wrap gap-2">
            {suggestedPrompts.map((prompt, i) => (
              <button
                key={i}
                type="button"
                disabled={!sessionId}
                onClick={() => choosePrompt(prompt)}
                className="text-left text-[10px] px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-900/40 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-200 dark:hover:border-indigo-800 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}
        {(!isCodex || !showHelp) && (referenceChapters.length > 0 || referenceChapterId !== undefined) && (
          <NovaChapterPicker key={sessionId} chapters={referenceChapters} selectedId={referenceChapterId}
            onSelect={setReferenceChapterId} disabled={!sessionId || isLoading} inCodex={isCodex} />
        )}
        <div className="relative">
          {isMentionOpen && mentionSuggestions.length > 0 && (
            <MentionDropdown 
              suggestions={mentionSuggestions}
              selectedIndex={mentionSelectedIndex}
              onSelect={(item) => {
                const newValue = selectMention(item, input);
                setInput(newValue);
                setIsMentionOpen(false);
                inputRef.current?.focus();
              }}
              onClose={() => setIsMentionOpen(false)}
            />
          )}
          <textarea
            ref={inputRef}
            aria-describedby={mentionHintId}
            disabled={!sessionId}
            value={input}
            onChange={e => {
              const val = e.target.value;
              setInput(val);
              handleMentionInputChange(val, e.target.selectionStart ?? val.length);
            }}
            onKeyDown={e => {
              if (handleMentionKeyDown(e, input, (val) => setInput(val))) {
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Tanyakan apa saja tentang lore-mu..."
            className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 rounded-xl pl-4 pr-12 py-3 text-sm focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 resize-none h-24 placeholder:text-slate-400 dark:text-slate-500 text-slate-800 dark:text-slate-200"
          />
          {isLoading ? (
            <button
              onClick={handleStop}
              title="Hentikan generasi"
              className="absolute right-2 bottom-2 p-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all shadow-sm active:scale-95"
            >
              <Square size={16} fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={() => handleSend()}
              disabled={!sessionId || !input.trim() || !providerReady}
              aria-label="Kirim pesan"
              className="absolute right-2 bottom-2 p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:bg-slate-400 transition-all shadow-sm active:scale-95"
            >
              <Send size={16} />
            </button>
          )}
        </div>
        <p id={mentionHintId} className="mt-1.5 px-1 text-xs text-slate-600 dark:text-slate-300">
          Ketik <kbd className="font-semibold">@</kbd> untuk merujuk Codex atau Buku Cerita.
        </p>
      </div>
    </div>
  );
}
