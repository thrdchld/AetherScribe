import { useState } from 'react';
import { ArrowRight, FilePenLine, MessageCircle, Plus, Search, Sparkles, UserRound, UsersRound } from 'lucide-react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { db } from '@/src/db';
import { WorkshopActivityDate } from '@/src/features/codex-workshop/components/WorkshopActivityDate';
import { WorkshopDeleteButton } from '@/src/features/codex-workshop/components/WorkshopDeleteButton';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { cn } from '@/src/lib/utils';
import { readWorkshopHistory } from '@/src/services/chatSessionOperations';
import type { WorkshopTarget } from '@/src/types';

type HistoryItem = Awaited<ReturnType<typeof readWorkshopHistory>>[number];
type ActivityFilter = 'all' | 'entities' | 'drafts';

const filters: { id: ActivityFilter; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'entities', label: 'Entitas' },
  { id: 'drafts', label: 'Draf' },
];

const surface = 'border border-[var(--border-primary)] bg-[var(--bg-secondary)]';
const muted = 'text-slate-600 dark:text-slate-300';
const iconBadge = 'grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300';
const draftBadge = 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300';
const row = 'flex w-full min-w-0 items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-indigo-50/70 focus-visible:relative focus-visible:z-10 dark:hover:bg-indigo-500/10 sm:p-4';
const dateStyle = cn('hidden shrink-0 text-xs @md/workshop:block', muted);

function getDraftShortcut({ id, workshopKey, title, question, draftName, draftCategory, lastMessageAt, quotePreview }: HistoryItem) {
  const seed = workshopKey?.startsWith('new:') ? workshopKey.slice(4) : undefined;
  const savedName = title.replace(/^Lokakarya:\s*/, '').trim();
  const seedName = seed && seed !== '__blank__' ? (savedName.toLowerCase() === seed ? savedName : seed) : undefined;
  const target: WorkshopTarget = { mode: 'create', sessionId: id, seedName };
  return {
    id, category: draftCategory, lastMessageAt, target,
    name: draftName || seedName || question || quotePreview || 'Draf tanpa nama',
    detail: draftName || seedName ? question || quotePreview : undefined,
  };
}

export function WorkshopHome({ projectId }: { projectId: number }) {
  const { openWorkshop } = useNavigation();
  const { categories } = useCodexCategories(projectId);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const entries = useOptimizedLiveQuery(async () => {
    const entries = await db.codex.where('projectId').equals(projectId).sortBy('name');
    return entries.flatMap(({ id, name, aliases, category }) =>
      id === undefined ? [] : [{ id, name, aliases: aliases ?? [], category }]);
  }, [projectId]);
  const history = useOptimizedLiveQuery(() => readWorkshopHistory(projectId), [projectId]);
  const query = search.trim().toLocaleLowerCase('id');
  const matches = (...values: (string | undefined)[]) => values.some(value => value?.toLocaleLowerCase('id').includes(query));
  const categoryLabels = new Map(categories.map(({ slug, label }) => [slug, label]));
  const entriesById = new Map(entries?.map(entry => [entry.id, entry]));
  const topicsByEntry = new Map<number, HistoryItem[]>();
  const drafts: ReturnType<typeof getDraftShortcut>[] = [];
  for (const item of history ?? []) {
    if (item.entryId === undefined) {
      drafts.push(getDraftShortcut(item));
    } else if (entriesById.has(item.entryId)) {
      const topics = topicsByEntry.get(item.entryId);
      if (topics) topics.push(item);
      else topicsByEntry.set(item.entryId, [item]);
    }
  }
  const matchingEntries = (entries ?? []).filter(entry => matches(entry.name, categoryLabels.get(entry.category), ...entry.aliases));
  const matchingEntryIds = new Set(matchingEntries.map(entry => entry.id));
  const recent = filter === 'drafts' ? [] : Array.from(topicsByEntry, ([entryId, topics]) => {
    const entry = entriesById.get(entryId);
    return entry && (matchingEntryIds.has(entryId) || topics.some(topic => matches(topic.question, topic.title)))
      ? [{ ...entry, topics, latest: topics[0] }]
      : [];
  }).flat();
  const otherEntries = query && filter !== 'drafts' ? matchingEntries.filter(entry => !topicsByEntry.has(entry.id)) : [];
  const matchingDrafts = filter === 'entities' ? [] : drafts.filter(draft =>
    matches(draft.name, draft.detail, draft.category && categoryLabels.get(draft.category)));
  const loading = entries === undefined || history === undefined;
  const empty = !recent.length && !matchingDrafts.length && !otherEntries.length;

  return (
    <div className="@container/workshop h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-[72rem] space-y-5 p-4 sm:space-y-6 sm:p-8 lg:p-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 sm:items-center">
            <span className={cn(iconBadge, 'size-11 sm:size-12')}><Sparkles size={22} aria-hidden="true" /></span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Lokakarya Codex</h1>
              <p className={cn('mt-1 text-sm', muted)}>Bangun karakter, dunia, dan lore ceritamu bersama AI.</p>
            </div>
          </div>
          <button type="button" onClick={() => openWorkshop({ mode: 'create' })}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600">
            <Plus size={17} aria-hidden="true" /> Buat entri baru
          </button>
        </header>

        <div role="group" aria-label="Ringkasan pekerjaan" className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {[
            { id: 'entities' as const, label: 'Entitas dengan riwayat', count: topicsByEntry.size, icon: UsersRound },
            { id: 'drafts' as const, label: 'Draf belum selesai', count: drafts.length, icon: FilePenLine },
          ].map(({ id, label, count, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={filter === id} aria-controls="workshop-activity"
              onClick={() => setFilter(filter === id ? 'all' : id)}
              className={cn(surface, 'flex min-w-0 flex-col items-start gap-2 rounded-xl p-3 text-left transition-colors hover:border-indigo-400 aria-pressed:border-indigo-500 aria-pressed:bg-indigo-50 dark:hover:border-indigo-400 dark:aria-pressed:bg-indigo-500/10 @md/workshop:flex-row @md/workshop:items-center @md/workshop:gap-3 @md/workshop:p-4')}>
              <span className={cn(iconBadge, id === 'drafts' && draftBadge)}><Icon size={17} aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block text-xl leading-none font-semibold tabular-nums sm:text-2xl">{loading ? '…' : count}</span>
                <span className={cn('mt-1 block text-xs sm:text-sm', muted)}>{label}</span>
              </span>
              <ArrowRight size={16} aria-hidden="true" className="ml-auto hidden shrink-0 text-indigo-600 @lg/workshop:block dark:text-indigo-300" />
            </button>
          ))}
        </div>

        <section aria-labelledby="workshop-continue" className={cn(surface, 'min-w-0 space-y-4 rounded-2xl p-3.5 sm:p-5')}>
          <h2 id="workshop-continue" className="text-base font-semibold text-foreground">Lanjutkan lokakarya</h2>
          <label className={cn(surface, 'flex items-center gap-2 rounded-xl px-3 focus-within:border-indigo-500 focus-within:ring-1 focus-within:ring-indigo-500')}>
            <Search size={16} aria-hidden="true" className="shrink-0 text-slate-500 dark:text-slate-400" />
            <span className="sr-only">Cari entitas, draf, atau topik</span>
            <input type="search" value={search} onChange={event => setSearch(event.target.value)}
              placeholder="Cari entitas, draf, atau topik" className="min-h-11 min-w-0 flex-1 bg-transparent text-base text-foreground placeholder:text-slate-500 focus-visible:ring-0 dark:placeholder:text-slate-400 sm:text-sm" />
          </label>
          <div role="group" aria-label="Filter aktivitas" className="flex flex-wrap gap-2">
            {filters.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={filter === id} aria-controls="workshop-activity" onClick={() => setFilter(id)}
                className={cn(surface, muted, 'min-h-9 rounded-full px-3.5 text-xs font-medium transition-colors hover:border-indigo-400 aria-pressed:border-indigo-300 aria-pressed:bg-indigo-50 aria-pressed:text-indigo-800 dark:aria-pressed:border-indigo-500 dark:aria-pressed:bg-indigo-500/15 dark:aria-pressed:text-indigo-200')}>
                {label}
              </button>
            ))}
          </div>

          <div id="workshop-activity" className="space-y-4">
            {loading ? <p role="status" className={cn('py-3 text-sm', muted)}>Memuat aktivitas Lokakarya…</p> : empty && (
              <div role="status" className={cn('rounded-xl border border-dashed border-[var(--border-primary)] px-4 py-5 text-sm', muted)}>
                {query ? 'Tidak ada hasil yang cocok.' : filter === 'drafts' ? 'Belum ada draf entri.' :
                  'Cari nama atau alias entri Codex untuk memulai diskusi.'}
              </div>
            )}
            {recent.length > 0 && (
              <section aria-labelledby="workshop-recent" className="space-y-2">
                <h3 id="workshop-recent" className={cn('text-sm font-semibold', muted)}>Entitas dengan riwayat</h3>
                <ul className="space-y-2">
                  {recent.map(({ id, name, category, topics, latest }) => (
                    <li key={id} className={cn(surface, 'rounded-xl')}>
                      <button type="button" onClick={() => openWorkshop({ mode: 'edit', entryId: id, openEntryPage: true })}
                        aria-label={`Buka riwayat ${name}`} className={cn(row, 'rounded-b-none')}>
                        <span className={cn(iconBadge, 'font-semibold uppercase')} aria-hidden="true">{Array.from(name)[0]}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-anywhere text-sm font-semibold">{name}</span>
                          <span className={cn('block wrap-anywhere text-xs', muted)}>{categoryLabels.get(category) ?? category}</span>
                        </span>
                        <WorkshopActivityDate timestamp={latest.lastMessageAt} className={dateStyle} />
                        <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-indigo-600 dark:text-indigo-300" />
                      </button>
                      <div className="space-y-1 border-t border-[var(--border-primary)] px-3 pt-2 sm:px-4">
                        <p className={cn('line-clamp-2 wrap-anywhere text-xs', muted)}>Diskusi terakhir · {latest.question || latest.title}</p>
                        <div className="flex flex-wrap items-center justify-between gap-x-2">
                          <span className={cn('inline-flex items-center gap-1.5 text-xs', muted)}>
                            <MessageCircle size={13} aria-hidden="true" /> {topics.length} percakapan
                          </span>
                          <button type="button" onClick={() => openWorkshop({ mode: 'edit', entryId: id, sessionId: latest.id })}
                            aria-label={`Lanjutkan diskusi ${name}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
                            Lanjutkan diskusi <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {matchingDrafts.length > 0 && (
              <section aria-labelledby="workshop-drafts" className="space-y-2">
                <h3 id="workshop-drafts" className={cn('text-sm font-semibold', muted)}>Draf belum selesai</h3>
                <ul className="space-y-2">
                  {matchingDrafts.map(({ id, name, category, detail, lastMessageAt, target }) => (
                    <li key={id} className={cn(surface, 'flex rounded-xl')}>
                      <button type="button" onClick={() => openWorkshop(target)} aria-label={`Buka draf ${name}`} className={row}>
                        <span className={cn(iconBadge, draftBadge)}><FilePenLine size={17} aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-anywhere text-sm font-semibold">{name}</span>
                          <span className={cn('block wrap-anywhere text-xs', muted)}>
                            {category ? `${categoryLabels.get(category) ?? category} · ` : ''}Belum masuk Codex
                          </span>
                          {detail && <span className={cn('mt-1 line-clamp-2 wrap-anywhere text-xs', muted)}>{detail}</span>}
                        </span>
                        <WorkshopActivityDate timestamp={lastMessageAt} className={dateStyle} />
                        <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-indigo-600 dark:text-indigo-300" />
                      </button>
                      <WorkshopDeleteButton projectId={projectId} sessionId={id} name={name} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {otherEntries.length > 0 && (
              <section aria-labelledby="workshop-develop" className="space-y-2">
                <h3 id="workshop-develop" className={cn('text-sm font-semibold', muted)}>Kembangkan entri</h3>
                <ul className="space-y-2">
                  {otherEntries.map(({ id, name, category }) => (
                    <li key={id} className={cn(surface, 'rounded-xl')}>
                      <button type="button" onClick={() => openWorkshop({ mode: 'edit', entryId: id, openEntryPage: true })}
                        aria-label={name} className={row}>
                        <span className={iconBadge}><UserRound size={17} aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block wrap-anywhere text-sm font-semibold">{name}</span>
                          <span className={cn('block wrap-anywhere text-xs', muted)}>{categoryLabels.get(category) ?? category}</span>
                        </span>
                        <ArrowRight size={15} aria-hidden="true" className="shrink-0 text-indigo-600 dark:text-indigo-300" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
