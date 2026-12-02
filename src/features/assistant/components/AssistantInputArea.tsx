import React, { useState, useRef, useEffect, useId } from 'react';
import { Send, Plus, X, ChevronDown, BookOpen, Check, Activity, Square, CalendarDays, Sparkles } from 'lucide-react';
import { updateChatSession } from '@/src/services/chatSessionOperations';
import { Chapter, CodexEntry, StoryBibleRule, ChatMessage } from '@/src/types';
import { cn } from '@/src/lib/utils';
import { MentionDropdown } from '@/src/components/common/MentionDropdown';
import { previewContextTokens } from '@/src/services/contextEngine';
import { isCacheSupported, getContextWindow } from '@/src/services/ai';
import { formatCodexLore, stripLoreTags } from '@/src/lib/loreUtils';
import type { ChapterListMetadata } from '@/src/lib/chapterMetadata';
import { chapterAttachmentType, MAX_CHAPTER_REFERENCE_CHARS, type AssistantContext } from '@/src/features/assistant/hooks/useAssistantChunkEngine';
import { TIMELINE_ATTACHMENT } from '@/src/lib/timelineSummary';
import { useToast } from '@/src/hooks/useToast';

const providerLabel = (p: string) => (p === 'google' ? 'Gemini' : p.charAt(0).toUpperCase() + p.slice(1));
const GENERAL_CONTEXT = 'Umum · tanpa bab terpilih';
const chapterAttachmentSuffix = /(?:^|\s)(@chapter-(?:excerpt|summary)(?:\s+@chapter-(?:excerpt|summary))*)\s*$/;
const plotAttachmentSuffix = /(?:^|\s)((?:@chapter-(?:excerpt|summary)|@linimasa)(?:\s+(?:@chapter-(?:excerpt|summary)|@linimasa))*)\s*$/;
const timelineAttachmentSuffix = /(?:^|\s)(@linimasa(?:\s+@linimasa)*)\s*$/;

function composerDraft(input: string, canAttachTimeline: boolean, hasChapter: boolean) {
  const pattern = hasChapter ? (canAttachTimeline ? plotAttachmentSuffix : chapterAttachmentSuffix)
    : canAttachTimeline ? timelineAttachmentSuffix : undefined;
  const suffix = pattern && input.match(pattern);
  return suffix
    ? { question: input.slice(0, suffix.index), attachments: suffix[1].split(/\s+/) }
    : { question: input, attachments: [] };
}

function composeDraft(question: string, attachments: string[]) {
  return attachments.length ? `${question}${question.length ? ' ' : ''}${attachments.join(' ')}` : question;
}

function AttachmentChip({ children, remove, onRemove }: { children: React.ReactNode; remove: string; onRemove: () => void }) {
  return (
    <button type="button" aria-label={remove} title={remove} onClick={onRemove}
      className="inline-flex min-h-7 min-w-0 max-w-full items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-left text-xs text-slate-700 hover:border-indigo-200 hover:text-indigo-700 sm:gap-1.5 sm:px-2 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700">
      {children}
      <X size={12} className="shrink-0 text-slate-400" />
    </button>
  );
}

interface AssistantInputAreaProps {
  canAttachTimeline: boolean;
  isVisible: boolean;
  activeSessionId: number;
  isReady: boolean;
  providerReady: boolean;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  isLoading: boolean;
  handleSend: () => void;
  onStop: () => void;
  provider: string;
  messages: ChatMessage[];
  // Context & Metadata
  sessionChapterId: number | undefined;
  smartAutoEnabled: boolean;
  chapters: ChapterListMetadata[] | undefined;
  attachedChapterIds: number[];
  onToggleChapter: (id: number) => void;
  contextPreview?: AssistantContext;
  // Lore Data
  codexEntries: CodexEntry[] | undefined;
  bibleRules: StoryBibleRule[] | undefined;
  attachedCodexEntries: CodexEntry[];
  onAttachCodex: (id: number) => void;
  onRemoveCodex: (id: number) => void;
  sessionChapter: Chapter | undefined;
  // Mention Props
  isMentionOpen: boolean;
  setIsMentionOpen: (open: boolean) => void;
  mentionSuggestions: any[];
  mentionSelectedIndex: number;
  handleMentionInputChange: (val: string, cursorPosition: number) => void;
  handleMentionKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>, val: string, setVal: (v: string) => void) => boolean;
  selectMention: (item: any, currentInput: string) => string;
}

export function AssistantInputArea({
  canAttachTimeline,
  isVisible,
  activeSessionId,
  isReady,
  providerReady,
  input,
  setInput,
  isLoading,
  handleSend,
  onStop,
  provider,
  messages,
  sessionChapterId,
  smartAutoEnabled,
  chapters,
  attachedChapterIds,
  onToggleChapter,
  contextPreview,
  codexEntries,
  bibleRules,
  attachedCodexEntries,
  onAttachCodex,
  onRemoveCodex,
  sessionChapter,
  isMentionOpen,
  setIsMentionOpen,
  mentionSuggestions,
  mentionSelectedIndex,
  handleMentionInputChange,
  handleMentionKeyDown,
  selectMention
}: AssistantInputAreaProps) {
  const manualChapterAttachment = sessionChapterId ? chapterAttachmentType(input) : undefined;
  const activeIncludedAsReference = sessionChapterId !== undefined && attachedChapterIds.includes(sessionChapterId) && !manualChapterAttachment;
  const chapterContext = activeIncludedAsReference ? undefined : contextPreview?.context;
  const timelineAttached = canAttachTimeline && input.split(/\s+/).includes(TIMELINE_ATTACHMENT);
  const hasChapter = sessionChapterId !== undefined;
  const { question } = composerDraft(input, canAttachTimeline, hasChapter);
  const [showLoreMenu, setShowLoreMenu] = useState(false);
  const [updatingChapter, setUpdatingChapter] = useState(false);
  const { toast } = useToast();
  const [loreSearchQuery, setLoreSearchQuery] = useState('');
  const loreMenuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [showChapterMenu, setShowChapterMenu] = useState(false);
  const [showChapterReferences, setShowChapterReferences] = useState(false);
  const [chapterSearch, setChapterSearch] = useState('');
  const chapterMenuRef = useRef<HTMLDivElement>(null);
  const chapterStatusId = useId();

  const [tokenStats, setTokenStats] = useState({ total: 0, text: 0, codex: 0, rules: 0 });
  const [isCalculatingTokens, setIsCalculatingTokens] = useState(false);

  // Mode caching mengirim SELURUH Bible+Codex statis (bukan RAG-filtered), jadi meter
  // harus menghitung lore penuh agar tidak menyesatkan. Cocokkan keputusan di processChat:
  // isCacheSupported(provider) && contextDepth !== 'minimal'.
  const contextDepth = localStorage.getItem('ai_context_depth') || 'balanced';
  const isCachingMode = isCacheSupported(provider) && contextDepth !== 'minimal';
  const model = localStorage.getItem(`ai_model_${provider}`) || undefined;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (loreMenuRef.current && !loreMenuRef.current.contains(event.target as Node)) {
        setShowLoreMenu(false);
      }
      if (chapterMenuRef.current && !chapterMenuRef.current.contains(event.target as Node)) {
        setShowChapterMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isVisible) {
      setIsCalculatingTokens(false);
      return;
    }
    let active = true;
    // Debounce token counting
    const timer = setTimeout(() => {
      let combinedText = [input, ...attachedCodexEntries.map(formatCodexLore)].filter(Boolean).join('\n');
      if (chapterContext) combinedText += '\n\n' + chapterContext;
      // Riwayat percakapan (10 pesan terakhir, sama seperti yang dikirim useChatSession)
      // ikut dihitung agar meter mencerminkan total konteks, bukan hanya pesan baru.
      const historyText = messages.slice(-10)
        .map(m => [stripLoreTags(m.content), ...(m.requestSnapshot?.loreNames ?? [])].join('\n')).join('\n');
      if (historyText) combinedText += '\n\n' + historyText;

      if (!combinedText.trim()) {
        setTokenStats({ total: 0, text: 0, codex: 0, rules: 0 });
        setIsCalculatingTokens(false);
        return;
      }

      setIsCalculatingTokens(true);
      const projectId = codexEntries?.[0]?.projectId || sessionChapter?.projectId || chapters?.[0]?.projectId || 0;
      previewContextTokens(combinedText, projectId, model, isCachingMode, sessionChapterId).then(stats => {
        if (!active) return;
        setTokenStats({
          total: stats.totalTokens,
          text: stats.textTokens,
          codex: stats.codexTokens,
          rules: stats.rulesTokens
        });
        setIsCalculatingTokens(false);
      }).catch(err => {
        if (!active) return;
        console.error('Failed to preview context tokens', err);
        setIsCalculatingTokens(false);
      });
    }, 500);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isVisible, input, chapterContext, attachedCodexEntries, codexEntries, bibleRules, model, isCachingMode, messages, sessionChapterId, sessionChapter?.projectId, chapters]);

  // Jendela konteks provider sebagai denominator headroom (mis. Gemini ~1jt, Claude 200rb).
  const MAX_TOKENS = getContextWindow(provider);
  const tokenPercentage = Math.min((tokenStats.total / MAX_TOKENS) * 100, 100);
  const getProgressColor = () => {
    if (tokenPercentage < 50) return 'text-emerald-500';
    if (tokenPercentage < 80) return 'text-amber-500';
    return 'text-red-500';
  };

  const filteredRules = bibleRules?.filter(rule => 
    rule.key.toLowerCase().includes(loreSearchQuery.toLowerCase()) || 
    rule.instruction.toLowerCase().includes(loreSearchQuery.toLowerCase())
  );

  const filteredCodex = codexEntries?.filter(entry => 
    entry.name.toLowerCase().includes(loreSearchQuery.toLowerCase()) || 
    entry.description.toLowerCase().includes(loreSearchQuery.toLowerCase())
  );

  const updateQuestion = (update: (question: string) => string) => {
    setInput(previous => {
      const draft = composerDraft(previous, canAttachTimeline, hasChapter);
      return composeDraft(update(draft.question), draft.attachments);
    });
  };

  const setChapterAttachment = (attachment?: 'excerpt' | 'summary') => {
    setInput(previous => {
      const draft = composerDraft(previous, canAttachTimeline, hasChapter);
      const attachments = draft.attachments.filter(token => !token.startsWith('@chapter-'));
      if (attachment) attachments.push(`@chapter-${attachment}`);
      return composeDraft(draft.question.replace(/@chapter-(?:excerpt|summary)\b/g, ''), attachments);
    });
  };

  const setTimelineAttachment = (attach: boolean) => {
    setInput(previous => {
      const draft = composerDraft(previous, canAttachTimeline, hasChapter);
      const attachments = draft.attachments.filter(token => token !== TIMELINE_ATTACHMENT);
      if (attach) attachments.push(TIMELINE_ATTACHMENT);
      return composeDraft(draft.question.replace(/(^|\s)@linimasa(?=\s|$)/g, '$1'), attachments);
    });
  };

  const chooseChapter = async (chapterId?: number) => {
    setShowChapterMenu(false);
    if (chapterId === sessionChapterId) return;
    setUpdatingChapter(true);
    try {
      await updateChatSession(activeSessionId, { activeChapterId: chapterId });
      if (chapterAttachmentType(input)) setChapterAttachment();
    } catch {
      toast.error('Bab aktif belum bisa diubah. Coba lagi.');
    } finally {
      setUpdatingChapter(false);
    }
  };

  const attachForMessage = (attachment?: 'excerpt' | 'summary') => {
    setChapterAttachment(attachment);
    setShowChapterMenu(false);
    inputRef.current?.focus();
  };

  const chapterStatus = manualChapterAttachment === 'summary' ? 'Ringkasan untuk pesan ini'
    : manualChapterAttachment ? 'Cuplikan untuk pesan ini'
    : activeIncludedAsReference ? 'Bab ini jadi rujukan'
    : smartAutoEnabled ? 'Cuplikan otomatis'
    : 'Cuplikan belum disertakan';
  const canSend = isReady && providerReady && !updatingChapter && (!!question.trim() || !!attachedCodexEntries.length);
  const showChapterStatus = sessionChapterId !== undefined && !activeIncludedAsReference;
  const showAttachments = showChapterStatus || timelineAttached || !!attachedChapterIds.length || !!attachedCodexEntries.length;
  const filteredReferences = (chapters ?? []).filter(chapter =>
    (chapter.title || 'Bab Tanpa Judul').toLowerCase().includes(chapterSearch.trim().toLowerCase()));
  return (
    <div className="shrink-0 px-3 pb-3 pt-2 sm:px-6 bg-transparent">
      <div className="relative mx-auto max-w-3xl" ref={loreMenuRef}>
        
        {isMentionOpen && mentionSuggestions.length > 0 && (
          <MentionDropdown 
            suggestions={mentionSuggestions}
            selectedIndex={mentionSelectedIndex}
            onSelect={(item) => {
              updateQuestion(current => selectMention(item, current));
              setIsMentionOpen(false);
              inputRef.current?.focus();
            }}
            onClose={() => setIsMentionOpen(false)}
          />
        )}

        {showLoreMenu && (
          <div className="absolute left-6 bottom-full mb-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-50 p-2 animate-in fade-in slide-in-from-bottom-2 duration-100">
            <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800 mb-2 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lampirkan dari Lore</p>
              </div>
              <input
                type="search"
                autoFocus
                placeholder="Cari Lore..."
                value={loreSearchQuery}
                onChange={(e) => setLoreSearchQuery(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-0.5">
              {canAttachTimeline && !loreSearchQuery && (
                <button
                  type="button"
                  disabled={timelineAttached}
                  onClick={() => {
                    setTimelineAttachment(true);
                    setShowLoreMenu(false);
                    inputRef.current?.focus();
                  }}
                  className="w-full rounded-lg px-2 py-1.5 text-left text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:text-indigo-400 dark:hover:bg-indigo-900/30"
                >
                  Lampirkan Linimasa
                </button>
              )}
              {(!filteredCodex?.length && !filteredRules?.length && (!canAttachTimeline || loreSearchQuery)) && (
                <p className="px-2 py-4 text-center text-[11px] text-slate-500 italic">Lore tidak ditemukan</p>
              )}
              {filteredRules?.map(rule => (
                <button
                  key={rule.id}
                  onClick={() => {
                    updateQuestion(current => current + (current ? ' ' : '') + `@rule:${rule.key} `);
                    setShowLoreMenu(false);
                    setLoreSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="w-full px-2 py-1.5 text-left text-xs hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors flex flex-col gap-0.5"
                >
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">#{rule.key}</span>
                  <span className="opacity-60 truncate">{rule.instruction}</span>
                </button>
              ))}
              {filteredCodex?.map(entry => (
                  <button
                  key={entry.id}
                  onClick={() => {
                    if (entry.id !== undefined) onAttachCodex(entry.id);
                    setShowLoreMenu(false);
                    setLoreSearchQuery('');
                    inputRef.current?.focus();
                  }}
                  className="w-full px-2 py-1.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors flex flex-col gap-0.5"
                >
                  <span className="font-medium text-slate-900 dark:text-slate-100">{entry.name}</span>
                  <span className="opacity-60 truncate">{entry.description.substring(0, 40)}...</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="relative flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 dark:border-slate-800 dark:bg-slate-900 dark:focus-within:border-indigo-600">
          <textarea
            ref={inputRef}
            rows={2}
            value={question}
            disabled={!isReady}
            onChange={e => {
              const val = e.target.value;
              updateQuestion(() => val);
              handleMentionInputChange(val, e.target.selectionStart ?? val.length);
            }}
            onKeyDown={e => {
              if (handleMentionKeyDown(e, question, val => updateQuestion(() => val))) {
                return;
              }
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (canSend && !isLoading) handleSend();
              }
            }}
            placeholder="Sampaikan ide liar Anda di sini..."
            className="min-h-16 max-h-40 w-full resize-none overflow-y-auto rounded-t-2xl bg-transparent px-3 py-2 text-[15px] leading-6 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [field-sizing:content] dark:text-slate-200"
          />
          {activeIncludedAsReference && <span id={chapterStatusId} className="sr-only">{chapterStatus}</span>}
          {showAttachments && (
            <div className="mx-2.5 mb-2 flex max-h-36 min-w-0 flex-wrap items-center gap-1.5 overflow-auto rounded-lg bg-slate-50 px-2 py-1.5 sm:max-h-24 dark:bg-slate-800/50" role="group" aria-label="Lampiran pesan">
              {showChapterStatus && (manualChapterAttachment || contextPreview ? (
                <AttachmentChip remove="Lepas konteks bab aktif" onRemove={() => {
                  if (manualChapterAttachment) setChapterAttachment();
                  else void updateChatSession(activeSessionId, { smartAutoEnabled: false });
                }}>
                  <BookOpen size={12} className="shrink-0 text-indigo-500" />
                  <span id={chapterStatusId} className="truncate" aria-live="polite">{chapterStatus}</span>
                  {contextPreview && <span className="truncate text-slate-500 dark:text-slate-400">· <span>{contextPreview.name}</span> · {contextPreview.wordCount} kata</span>}
                </AttachmentChip>
              ) : (
                <span id={chapterStatusId} aria-live="polite" className="px-1 text-xs text-slate-500 dark:text-slate-400">{chapterStatus}</span>
              ))}
              {!!attachedChapterIds.length && (
                <div className="contents" role="group" aria-label="Bab rujukan">
                  {chapters?.filter(chapter => attachedChapterIds.includes(chapter.id)).map(chapter => {
                    const title = chapter.title || 'Bab Tanpa Judul';
                    return <AttachmentChip key={chapter.id} remove={`Lepas rujukan ${title}`} onRemove={() => onToggleChapter(chapter.id)}>
                      <BookOpen size={12} className="shrink-0 text-slate-400" /><span className="max-w-24 truncate sm:max-w-48">{title}</span>
                    </AttachmentChip>;
                  })}
                </div>
              )}
              {attachedCodexEntries.length > 0 && (
                <div className="contents" role="group" aria-label="Lampiran Codex">
                  {attachedCodexEntries.map(entry => (
                    <AttachmentChip key={entry.id} remove={`Lepas lampiran ${entry.name}`} onRemove={() => { if (entry.id !== undefined) onRemoveCodex(entry.id); }}>
                      <Sparkles size={12} className="shrink-0 text-indigo-500" /><span className="max-w-24 truncate sm:max-w-48">{entry.name}</span>
                    </AttachmentChip>
                  ))}
                </div>
              )}
              {timelineAttached && (
                <AttachmentChip remove="Lepas Linimasa" onRemove={() => setTimelineAttachment(false)}>
                  <CalendarDays size={12} className="shrink-0 text-indigo-500" /><span>Linimasa</span>
                </AttachmentChip>
              )}
            </div>
          )}
          <div role="group" aria-label="Kontrol pesan" className="flex min-w-0 items-center gap-2 rounded-b-2xl border-t border-slate-100 px-2 py-1.5 dark:border-slate-800">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 text-slate-400">
                <div 
                  className="relative min-w-0 max-w-[210px]"
                  ref={chapterMenuRef}
                >
                  <button
                    type="button"
                    aria-expanded={showChapterMenu}
                    aria-describedby={sessionChapterId ? chapterStatusId : undefined}
                    disabled={updatingChapter}
                    onClick={() => {
                      setShowChapterReferences(false);
                      setChapterSearch('');
                      setShowChapterMenu(!showChapterMenu);
                    }}
                    className={cn(
                      "flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 rounded-lg shadow-sm px-2.5 py-1.5 transition-all text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 max-w-full",
                      showChapterMenu && "border-indigo-300 dark:border-indigo-500 ring-2 ring-indigo-500/20"
                    )}
                  >
                    <BookOpen size={14} className={cn("shrink-0 transition-colors", showChapterMenu ? "text-indigo-500" : "text-slate-400 group-hover:text-indigo-500")} />
                    <span className="truncate text-slate-700 dark:text-slate-300 font-medium">
                      {sessionChapterId ? chapters?.find(c => c.id === sessionChapterId)?.title || 'Bab Tanpa Judul' : GENERAL_CONTEXT}
                    </span>
                    <ChevronDown size={14} className={cn("shrink-0 transition-all opacity-70", showChapterMenu ? "text-indigo-500 rotate-180" : "text-slate-400 group-hover:text-indigo-500")} />
                  </button>

                  {showChapterMenu && (
                    <div className="absolute bottom-full left-0 mb-2 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 ring-1 ring-black/5 dark:ring-white/10">
                      {showChapterReferences ? (
                        <>
                          <div className="border-b border-slate-100 p-2 dark:border-slate-700">
                            <input type="search" placeholder="Cari bab…" aria-label="Cari bab rujukan"
                              value={chapterSearch} onChange={event => setChapterSearch(event.target.value)}
                              className="w-full rounded-md border bg-transparent px-2 py-1.5 text-xs text-slate-700 dark:text-slate-200" />
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Cuplikan rujukan hingga {MAX_CHAPTER_REFERENCE_CHARS.toLocaleString('id-ID')} karakter per pesan.</p>
                          </div>
                          <div className="max-h-52 overflow-y-auto p-1.5">
                            {filteredReferences.map(chapter => (
                              <label key={chapter.id} className="flex cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-xs text-slate-700 hover:bg-indigo-50 dark:text-slate-200 dark:hover:bg-indigo-950">
                                <input type="checkbox" checked={attachedChapterIds.includes(chapter.id)} onChange={() => onToggleChapter(chapter.id)} />
                                <span className="min-w-0 break-words">{chapter.title || 'Bab Tanpa Judul'}</span>
                              </label>
                            ))}
                            {!filteredReferences.length && <p className="p-2 text-xs text-slate-500">Bab tidak ditemukan.</p>}
                          </div>
                          <button type="button" onClick={() => { setShowChapterMenu(false); inputRef.current?.focus(); }}
                            className="w-full border-t px-3 py-2 text-right text-xs font-medium text-indigo-700 dark:border-slate-700 dark:text-indigo-300">
                            Selesai
                          </button>
                        </>
                      ) : <>
                      {sessionChapterId && (
                        <div className="space-y-0.5 border-b border-slate-100 p-1.5 dark:border-slate-700">
                          <button type="button" onClick={() => attachForMessage('excerpt')}
                            disabled={manualChapterAttachment === 'excerpt'}
                            className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:text-indigo-300 dark:hover:bg-indigo-950">
                            Sertakan cuplikan untuk pesan ini
                          </button>
                          {sessionChapter?.summary && (
                            <button type="button" onClick={() => attachForMessage('summary')}
                              disabled={manualChapterAttachment === 'summary'}
                              className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:text-indigo-300 dark:hover:bg-indigo-950">
                              Sertakan ringkasan untuk pesan ini
                            </button>
                          )}
                          {manualChapterAttachment && (
                            <button type="button" onClick={() => attachForMessage()}
                              className="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700">
                              Lepas lampiran bab
                            </button>
                          )}
                        </div>
                      )}
                      {!!chapters?.length && (
                        <button type="button" onClick={() => setShowChapterReferences(true)}
                          className="w-full border-b border-slate-100 px-4 py-2 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50 dark:border-slate-700 dark:text-indigo-300 dark:hover:bg-indigo-950">
                          Tambah bab rujukan
                        </button>
                      )}
                      <div className="max-h-56 overflow-y-auto custom-scrollbar p-1.5 flex flex-col gap-0.5">
                        <button
                          type="button"
                          onClick={() => void chooseChapter()}
                          className={cn(
                            "w-full flex justify-between items-center px-3 py-2 text-left text-xs rounded-lg transition-all",
                            !sessionChapterId 
                              ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold"
                              : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-slate-100 font-medium"
                          )}
                        >
                          {GENERAL_CONTEXT}
                          {!sessionChapterId && <Check size={14} className="text-indigo-600 dark:text-indigo-400" />}
                        </button>
                        
                        {chapters && chapters.length > 0 && (
                          <div className="px-3 py-1.5 mt-1 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">Bab</div>
                        )}
                        {chapters?.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => void chooseChapter(c.id)}
                            className={cn(
                              "w-full flex justify-between items-center px-3 py-2 text-left text-xs rounded-lg transition-all group",
                              sessionChapterId === c.id
                                ? "bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-bold"
                                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/50 hover:text-slate-900 dark:hover:text-slate-100 font-medium"
                            )}
                          >
                            <span className="truncate pr-2">{c.title || 'Bab Tanpa Judul'}</span>
                            {sessionChapterId === c.id && <Check size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
                          </button>
                        ))}
                      </div>
                      </>}
                    </div>
                  )}
                </div>

                <div className="relative shrink-0">
                  <button 
                    onClick={() => setShowLoreMenu(!showLoreMenu)}
                    className={cn(
                      "hover:text-indigo-500 transition-all p-1 rounded-full",
                      showLoreMenu ? "bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 scale-110" : ""
                    )}
                    title="Lampirkan Lore"
                  >
                    <Plus size={20} />
                  </button>
                </div>
                
                {/* Context Meter */}
                <div className="group/meter flex shrink-0 cursor-help items-center gap-1.5 sm:relative">
                  <div className="relative w-6 h-6 flex items-center justify-center">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-slate-200 dark:text-slate-700"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className={cn("transition-all duration-500", getProgressColor())}
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeDasharray={`${tokenPercentage}, 100`}
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    {isCalculatingTokens ? (
                      <Activity size={10} className="absolute text-slate-400 animate-pulse" />
                    ) : (
                      <span className="absolute text-[8px] font-bold text-slate-500 dark:text-slate-400">
                        {Math.round(tokenPercentage)}%
                      </span>
                    )}
                  </div>
                  
                  <div className="flex flex-col">
                    <span className="hidden text-[10px] font-medium text-slate-500 sm:block dark:text-slate-400">Konteks</span>
                    <span className="text-[10px] tabular-nums text-slate-400 dark:text-slate-500 leading-none">
                      {tokenStats.total.toLocaleString()} tk
                    </span>
                  </div>

                  {/* Tooltip for Token Breakdown */}
                  <div className="pointer-events-none absolute bottom-full left-2 z-50 mb-3 w-56 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3 text-[color:var(--text-secondary)] opacity-0 shadow-xl transition-opacity group-hover/meter:opacity-100 sm:left-0">
                    <div className="mb-2 border-b border-[var(--border-primary)] pb-1 text-xs font-bold text-foreground">Rincian Pemakaian Token</div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>Prompt/Teks:</span>
                      <span className="tabular-nums font-medium">{tokenStats.text.toLocaleString()}</span>
                    </div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>Memori Lore{isCachingMode ? ' (penuh)' : ' (relevan)'}:</span>
                      <span className="tabular-nums font-medium">{tokenStats.codex.toLocaleString()}</span>
                    </div>
                    <div className="mb-2 flex justify-between text-xs">
                      <span>Aturan Bible:</span>
                      <span className="tabular-nums font-medium">{tokenStats.rules.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t border-[var(--border-primary)] pt-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      <span>Total:</span>
                      <span className="tabular-nums">{tokenStats.total.toLocaleString()}</span>
                    </div>
                    <div className="mt-2 border-t border-[var(--border-primary)] pt-1.5 text-[10px] leading-relaxed">
                      Mode: <span className="font-bold text-foreground">{isCachingMode ? 'Caching (lore penuh)' : 'RAG (lore terpilih)'}</span>
                      <br />
                      Jendela {providerLabel(provider)}: <span className="tabular-nums">{MAX_TOKENS.toLocaleString()}</span> tk
                      {!!attachedChapterIds.length && <p>Estimasi belum menghitung cuplikan bab rujukan.</p>}
                      {timelineAttached && <p>Estimasi belum menghitung ringkasan Linimasa.</p>}
                    </div>
                    <div className="absolute -bottom-[5px] left-4 size-2 rotate-45 border-b border-r border-[var(--border-primary)] bg-[var(--bg-secondary)]" />
                  </div>
                </div>
            </div>
            {isLoading ? (
              <button
                onClick={onStop}
                className="flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-red-500 px-2.5 text-sm font-bold text-white transition-colors hover:bg-red-600 sm:px-3"
                title="Hentikan generasi"
              >
                <span className="sr-only sm:not-sr-only">Hentikan</span><Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!canSend}
                className="flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-2.5 text-sm font-bold text-white transition-colors hover:bg-indigo-700 disabled:bg-slate-400 sm:px-3"
              >
                <span className="sr-only sm:not-sr-only">Kirim Ide</span><Send size={16} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
