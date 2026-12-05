import { useState, type RefObject, type UIEventHandler } from 'react';
import ReactMarkdown from 'react-markdown';
import { Bot, Loader2, RefreshCw, User } from 'lucide-react';
import { ChatReplyStatus } from '@/src/components/common/ChatReplyStatus';
import { stripCodexDraft } from '@/src/lib/codexDraft';
import { cn } from '@/src/lib/utils';
import type { ChatMessage, ChatRequestSnapshot, ChatSentContext } from '@/src/types';

export function WorkshopMessages({ listRef, onScroll, messages, loading, retryStatus, canRespond, regenerate, continueReply }: {
  listRef: RefObject<HTMLDivElement | null>;
  onScroll: UIEventHandler<HTMLDivElement>;
  messages: ChatMessage[];
  loading: boolean;
  retryStatus?: string | null;
  canRespond: boolean;
  regenerate: () => void;
  continueReply: (index: number) => void;
}) {
  const lastMessage = messages.at(-1);
  const needsReply = lastMessage?.role === 'user' || lastMessage?.isError;
  return (
    <div ref={listRef} onScroll={onScroll} role="region" aria-label="Riwayat obrolan"
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-background p-3 custom-scrollbar sm:p-5">
      <div className="mx-auto max-w-3xl space-y-4 pb-2">
        {messages.map((m, index) => (
          <div key={m.id} className={cn('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
            <div className={cn(
              'w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm',
              m.role === 'user'
                ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                : 'bg-indigo-600 text-white'
            )}>
              {m.role === 'user' ? <User size={14} aria-hidden="true" /> : <Bot size={14} aria-hidden="true" />}
            </div>
            <div className={cn(
              'min-w-0 max-w-[calc(100%-2.5rem)] wrap-anywhere rounded-2xl px-3 py-2.5 text-sm leading-relaxed sm:px-3.5',
              m.role === 'user'
                ? 'bg-indigo-600 text-white rounded-tr-none whitespace-pre-wrap'
                : m.isError
                  ? 'bg-red-50 border border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400 rounded-tl-none'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 rounded-tl-none font-serif [&_p]:mb-2 [&_p:last-child]:mb-0 [&_strong]:font-bold'
            )}>
              {m.role === 'user' ? (
                <>
                  <span>{m.content}</span>
                  <WorkshopRequestContext snapshot={m.requestSnapshot} sent={messages[index + 1]?.sentContext} />
                </>
              ) : (
                <>
                  <div className="markdown-body [&_pre]:overflow-x-auto"><ReactMarkdown>{stripCodexDraft(m.content)}</ReactMarkdown></div>
                  {m.continuationContext && (
                    <WorkshopRequestContext snapshot={messages[index - 1]?.requestSnapshot} sent={m.continuationContext} continuation />
                  )}
                  <ChatReplyStatus message={m} disabled={!canRespond} onContinue={() => continueReply(index)} />
                </>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bot size={14} aria-hidden="true" />
            </div>
            <div className="text-[13px] p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-indigo-500 rounded-tl-none flex items-center gap-2 shadow-sm italic font-serif">
              <Loader2 size={14} className="animate-spin" aria-hidden="true" /> {retryStatus || 'Menyusun jawaban...'}
            </div>
          </div>
        )}

        {!loading && messages.length > 1 && (
          <div className="flex justify-start pl-10">
            <button
              onClick={regenerate}
              disabled={!canRespond}
              className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700 rounded-lg px-2.5 py-1 transition-all bg-white dark:bg-slate-900 disabled:opacity-50"
            >
              <RefreshCw size={12} /> {needsReply ? 'Coba Lagi' : 'Regenerasi'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function WorkshopRequestContext({ snapshot, sent, continuation = false }: {
  snapshot?: ChatRequestSnapshot;
  sent?: ChatSentContext;
  continuation?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sources = [
    { label: 'Profil dan konteks entitas', text: sent?.manuscript ?? snapshot?.chapterContext },
    { label: 'Pertanyaan dengan rujukan Codex', text: snapshot?.loreNames?.length ? snapshot.message : undefined },
    { label: 'Codex', text: sent?.codex },
    { label: 'Buku Cerita', text: sent?.bible },
    { label: 'Relasi dari proyek', text: sent?.relationship },
  ];
  if (!sent && !snapshot?.workshopEvidenceStatus && !snapshot?.loreNames?.length &&
      !snapshot?.chapterReferences?.length && !snapshot?.chapterContext) return null;
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)}
      className="mt-2 min-w-0 whitespace-normal border-t border-current/20 pt-2 font-sans text-xs">
      <summary className="cursor-pointer font-semibold">{continuation ? 'Konteks sambungan terakhir' : 'Konteks permintaan'}</summary>
      {open && <div className="mt-2 space-y-2">
        {sent && <p className="wrap-anywhere">{sent.provider} · {sent.model}</p>}
        <WorkshopSentReferences snapshot={snapshot} />
        <WorkshopAnswerEvidence snapshot={snapshot} />
        {sources.map(({ label, text }) => text && (
          <details key={label} className="rounded-md border border-current/20 px-2 py-1">
            <summary className="cursor-pointer font-medium">{label}</summary>
            <pre className="mt-2 max-h-60 overflow-auto whitespace-pre-wrap wrap-anywhere font-sans">{text}</pre>
          </details>
        ))}
      </div>}
    </details>
  );
}

function WorkshopSentReferences({ snapshot }: { snapshot?: ChatRequestSnapshot }) {
  const chapters = snapshot?.chapterReferences?.filter(reference => !snapshot.workshopEvidenceStatus || reference.workshopAttachment);
  if (!snapshot?.loreNames?.length && !chapters?.length) return null;
  return (
    <details className="rounded-md border border-current/20 px-2 py-1">
      <summary className="cursor-pointer font-semibold">Rujukan terlampir</summary>
      <ul className="mt-2 space-y-2">
        {snapshot?.loreNames?.map((name, index) => <li key={`codex:${index}`}>Codex · {name}</li>)}
        {chapters?.map((reference, index) => (
          <li key={`chapter:${index}`}>
            <strong>{reference.title}</strong>
            {reference.text
              ? <blockquote className="mt-1 whitespace-pre-wrap border-l-2 border-white/40 pl-2">{reference.text}</blockquote>
              : <p>{reference.status === 'limit' ? 'Batas konteks pesan tercapai.' :
                reference.status === 'empty' ? 'Bab ini belum memiliki teks.' : 'Teks bab tidak tersedia untuk pesan ini.'}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function WorkshopAnswerEvidence({ snapshot }: { snapshot?: ChatRequestSnapshot }) {
  if (!snapshot?.workshopEvidenceStatus) return null;
  const chapters = snapshot.chapterReferences?.filter(reference => reference.text);
  const classes = 'rounded-md border border-current/20 px-2 py-1';
  return <>
    {snapshot.workshopRecordedRelations !== undefined && (
      <details className={classes}>
        <summary className="cursor-pointer font-semibold">Relasi tercatat saat dikirim</summary>
        <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{snapshot.workshopRecordedRelations || 'Belum ada relasi langsung yang tercatat.'}</p>
      </details>
    )}
    {snapshot.workshopEvidenceStatus !== 'included' ? <p className={classes}>{snapshot.workshopEvidenceStatus === 'empty'
      ? 'Tanpa cuplikan bab dalam cakupan saat dikirim.'
      : 'Cuplikan bab tidak tersedia saat dikirim.'}</p> : (
    <details className={classes}>
      <summary className="cursor-pointer font-semibold wrap-anywhere">
        Bab yang dipakai · {[...new Set(chapters?.map(reference => reference.title))].join(', ')}
      </summary>
      <ul className="mt-2 space-y-2">
        {chapters?.map((reference, index) => (
          <li key={index} className="wrap-anywhere">
            <strong>{reference.title}</strong>
            <blockquote className="mt-1 whitespace-pre-wrap border-l-2 border-indigo-300 pl-2">{reference.text}</blockquote>
          </li>
        ))}
      </ul>
    </details>
    )}
  </>;
}
