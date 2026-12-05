import { useState } from 'react';
import { ArrowRight, MessageCircle, Plus, Search } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface WorkshopTopic {
  id: number;
  title: string;
  question?: string;
}

export interface WorkshopDiscussionNavigation {
  topics: WorkshopTopic[];
  revision: number;
  openTopic: (sessionId?: number) => void;
  openEntry: () => void;
}

export function WorkshopDiscussionHistory({ topics, currentId, busy, onSelect, onEntry }: {
  topics: WorkshopTopic[];
  currentId: number | null;
  busy: boolean;
  onSelect: (sessionId?: number) => void;
  onEntry: () => void;
}) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLocaleLowerCase('id');
  const matches = topics.filter(topic => (topic.question || topic.title).toLocaleLowerCase('id').includes(query));
  const hasCurrentTopic = topics.some(topic => topic.id === currentId);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3 text-sm">
      <button type="button" onClick={() => onSelect()} disabled={busy || !hasCurrentTopic}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
        <Plus size={15} aria-hidden="true" /> Diskusi baru
      </button>
      {topics.length > 0 && (
        <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] px-2 focus-within:border-indigo-500">
          <Search size={14} aria-hidden="true" className="shrink-0 text-slate-500 dark:text-slate-400" />
          <span className="sr-only">Cari topik</span>
          <input type="search" placeholder="Cari topik…" value={search} onChange={event => setSearch(event.target.value)}
            className="min-h-9 min-w-0 w-full bg-transparent text-base focus-visible:ring-0 focus-visible:ring-offset-0 sm:text-xs" />
        </label>
      )}
      {busy && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">Tunggu proses diskusi selesai.</p>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {!hasCurrentTopic && !query && (
          <p aria-current="true" className="mb-1 flex items-center gap-2 rounded-lg bg-indigo-50 px-2 py-2 text-xs font-semibold text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-200">
            <MessageCircle size={13} aria-hidden="true" className="shrink-0" /> Diskusi baru
          </p>
        )}
        {query && !matches.length && <p role="status" className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300">Topik belum ditemukan.</p>}
        <ul className="space-y-1">
          {matches.map(({ id, question, title }) => (
            <li key={id}>
              <button type="button" disabled={busy && id !== currentId} aria-current={id === currentId ? 'true' : undefined}
                onClick={() => onSelect(id)}
                className={cn('min-h-9 w-full rounded-lg px-2 py-2 text-left text-xs hover:bg-[var(--bg-tertiary)] disabled:opacity-60',
                  id === currentId && 'bg-indigo-50 font-semibold text-indigo-800 hover:bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/15')}>
                <span className="line-clamp-2 wrap-anywhere">{question || title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <button type="button" onClick={onEntry} disabled={busy}
        className="inline-flex min-h-9 items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
        Riwayat entitas <ArrowRight size={14} aria-hidden="true" className="shrink-0" />
      </button>
    </div>
  );
}
