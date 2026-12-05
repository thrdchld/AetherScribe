import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Database, MessageCircle, Plus } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { db } from '@/src/db';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { WorkshopActivityDate } from '@/src/features/codex-workshop/components/WorkshopActivityDate';
import { WorkshopDeleteButton } from '@/src/features/codex-workshop/components/WorkshopDeleteButton';
import type { WorkshopDiscussionNavigation } from '@/src/features/codex-workshop/components/WorkshopDiscussionHistory';
import { WorkshopOccurrences } from '@/src/features/codex-workshop/components/WorkshopOccurrences';
import { CategoryIcon } from '@/src/features/codex/components/CategoryIcon';
import { useCodexCategories } from '@/src/features/codex/hooks/useCodexCategories';
import { getCategoryAccent, getCategoryLabel } from '@/src/lib/codexCategories';
import { cn } from '@/src/lib/utils';
import { readWorkshopHistory } from '@/src/services/chatSessionOperations';
import type { CodexEntry, WorkshopTarget } from '@/src/types';

interface WorkshopEntryProps {
  projectId: number;
  entryId: number;
  openEntryPage?: boolean;
  sessionId?: number;
  onBack: () => void;
  renderDiscussion: (target: WorkshopTarget, onClose: () => void, navigation: WorkshopDiscussionNavigation) => ReactNode;
}

const tabs = [
  { id: 'conversations', label: 'Percakapan', icon: MessageCircle },
  { id: 'occurrences', label: 'Kemunculan di naskah', icon: BookOpen },
] as const;

type EntryProfile = Pick<CodexEntry, 'name' | 'category' | 'description' | 'aliases' | 'tags'>;

const surface = 'border border-[var(--border-primary)] bg-[var(--bg-secondary)]';
const muted = 'text-slate-600 dark:text-slate-300';
const backButton = cn('inline-flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-sm font-medium hover:bg-[var(--bg-tertiary)]', muted);

function WorkshopEntryProfile({ entry, entryId, projectId }: { entry: EntryProfile; entryId: number; projectId: number }) {
  const { openCodexEntry } = useNavigation();
  const { categories } = useCodexCategories(projectId);
  const { name, category, aliases, tags } = entry;
  const accent = getCategoryAccent(category, categories);
  const description = entry.description?.trim() ?? '';
  const descriptionPreview = description.length > 420 ? `${description.slice(0, 420).trimEnd()}…` : description;
  const uniqueTags = [...new Set(tags)];

  return (
    <section aria-label="Profil entitas" className={cn(surface, 'min-w-0 rounded-2xl')}>
      <div className="space-y-3 p-4 sm:p-6">
        <div className="flex items-start gap-3 sm:gap-4">
          <span aria-hidden="true" className={cn('grid size-12 shrink-0 place-items-center rounded-xl sm:size-14', accent.iconBg)}>
            <CategoryIcon category={category} categories={categories} size={23} />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h1 className="wrap-anywhere text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{name}</h1>
            <p className={cn('wrap-anywhere text-sm', muted)}>{getCategoryLabel(category, categories)}</p>
            {aliases.length > 0 && <p className={cn('line-clamp-2 wrap-anywhere text-xs', muted)}>Alias · {aliases.join(', ')}</p>}
          </div>
        </div>
        {descriptionPreview && (
          <div className={cn('line-clamp-3 wrap-anywhere text-sm leading-relaxed sm:line-clamp-4', muted)}>
            <ReactMarkdown skipHtml disallowedElements={['a', 'img']} unwrapDisallowed>{descriptionPreview}</ReactMarkdown>
          </div>
        )}
        {uniqueTags.length > 0 && (
          <ul aria-label="Tag entitas" className="flex flex-wrap gap-1.5">
            {uniqueTags.slice(0, 4).map(tag => (
              <li key={tag} className={cn('max-w-full wrap-anywhere rounded-full bg-[var(--bg-tertiary)] px-2.5 py-1 text-xs', muted)}>{tag}</li>
            ))}
            {uniqueTags.length > 4 && <li className={cn('px-1 py-1 text-xs', muted)}>+{uniqueTags.length - 4} tag</li>}
          </ul>
        )}
      </div>
      <div className="flex justify-end border-t border-[var(--border-primary)] px-4 sm:px-6">
        <button type="button" onClick={() => void openCodexEntry(entryId)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
          <Database size={15} aria-hidden="true" /> Lihat profil di Codex <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

export function WorkshopEntry({ projectId, entryId, openEntryPage, sessionId, onBack, renderDiscussion }: WorkshopEntryProps) {
  const data = useOptimizedLiveQuery(async () => {
    const [entry, history] = await Promise.all([
      db.codex.get(entryId),
      readWorkshopHistory(projectId, entryId),
    ]);
    if (entry?.projectId !== projectId) return null;
    const { name, category, description, aliases = [], tags = [] } = entry;
    return { entry: { name, category, description, aliases, tags }, history };
  }, [projectId, entryId]);

  if (data) return <EntryPage entry={data.entry} history={data.history} entryId={entryId} projectId={projectId}
    openEntryPage={openEntryPage} sessionId={sessionId} onBack={onBack} renderDiscussion={renderDiscussion} />;

  return (
    <div className="space-y-4 p-4 sm:p-8">
      <button type="button" onClick={onBack} className={backButton}>
        <ArrowLeft size={16} aria-hidden="true" /> Kembali
      </button>
      <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
        {data === undefined ? 'Memuat percakapan…' : 'Entri Codex sudah tidak tersedia.'}
      </p>
    </div>
  );
}

function EntryPage({
  entry, history, projectId, entryId, openEntryPage, sessionId, onBack, renderDiscussion,
}: WorkshopEntryProps & {
  entry: EntryProfile;
  history: Awaited<ReturnType<typeof readWorkshopHistory>>;
}) {
  const tabsId = useId();
  const { name } = entry;
  const [selectedTab, setSelectedTab] = useState<(typeof tabs)[number]['id']>('conversations');
  const [discussion, setDiscussion] = useState<{ sessionId?: number; fromHistory: boolean } | null>(
    () => {
      if (sessionId !== undefined) return { sessionId, fromHistory: false };
      return openEntryPage || history.length ? null : { fromHistory: false };
    },
  );
  const [discussionRevision, setDiscussionRevision] = useState(0);
  const returnFocus = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (discussion || returnFocus.current === undefined) return;
    document.getElementById(returnFocus.current)?.focus();
    returnFocus.current = undefined;
  }, [discussion]);

  const startDiscussion = (buttonId: string, sessionId?: number) => {
    returnFocus.current = buttonId;
    setDiscussion({ sessionId, fromHistory: true });
  };

  if (discussion) {
    return renderDiscussion(
      { mode: 'edit', entryId, seedName: name, sessionId: discussion.sessionId },
      discussion.fromHistory ? () => setDiscussion(null) : onBack,
      {
        topics: history,
        revision: discussionRevision,
        openTopic: nextId => {
          returnFocus.current = nextId === undefined ? `${tabsId}-new` : `${tabsId}-topic-${nextId}`;
          setDiscussion({ sessionId: nextId, fromHistory: discussion.fromHistory });
          setDiscussionRevision(revision => revision + 1);
        },
        openEntry: () => {
          setSelectedTab('conversations');
          setDiscussion(null);
        },
      },
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-background">
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:space-y-5 sm:p-8 lg:p-10">
        <button type="button" onClick={onBack} className={backButton}>
          <ArrowLeft size={16} aria-hidden="true" /> Kembali
        </button>
        <WorkshopEntryProfile entry={entry} projectId={projectId} entryId={entryId} />
        <header className="flex flex-wrap items-center justify-between gap-2 pt-1 sm:gap-3">
          <h2 className="text-base font-semibold text-foreground">Aktivitas entitas</h2>
          <button id={`${tabsId}-new`} type="button" onClick={event => startDiscussion(event.currentTarget.id)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 max-[359px]:text-xs sm:px-4">
            <Plus size={16} aria-hidden="true" /> Mulai diskusi baru
          </button>
        </header>
        <div role="tablist" aria-label={`Lokakarya ${name}`} className="flex flex-wrap gap-x-2 border-b border-slate-200 dark:border-slate-700"
          onKeyDown={event => {
            const alternate = selectedTab === 'conversations' ? 1 : 0;
            const next: Record<string, number | undefined> = { ArrowLeft: alternate, ArrowRight: alternate, Home: 0, End: 1 };
            const index = next[event.key];
            if (index === undefined) return;
            event.preventDefault();
            setSelectedTab(tabs[index].id);
            event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[index]?.focus();
          }}>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" role="tab" id={`${tabsId}-${id}-tab`}
              aria-controls={`${tabsId}-${id}-panel`} aria-selected={selectedTab === id}
              tabIndex={selectedTab === id ? 0 : -1} onClick={() => setSelectedTab(id)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-t-lg border-b-2 border-transparent px-2 text-sm font-medium text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 aria-selected:border-indigo-500 aria-selected:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300 dark:aria-selected:text-indigo-300 max-[359px]:text-xs sm:gap-2 sm:px-3">
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`${tabsId}-conversations-panel`} aria-labelledby={`${tabsId}-conversations-tab`}
          hidden={selectedTab !== 'conversations'} tabIndex={0}>
          {history.length ? (
            <ul className="space-y-2.5">
              {history.map(({ id, question, title, lastMessageAt }) => (
                <li key={id} className={cn(surface, 'flex rounded-xl')}>
                  <button id={`${tabsId}-topic-${id}`} type="button" aria-labelledby={`${tabsId}-topic-title-${id}`}
                    onClick={event => startDiscussion(event.currentTarget.id, id)}
                    className="flex w-full min-w-0 items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 sm:p-4">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      <MessageCircle size={17} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span id={`${tabsId}-topic-title-${id}`} className="block wrap-anywhere text-sm font-semibold">{question || title}</span>
                      <WorkshopActivityDate timestamp={lastMessageAt} className={cn('block text-xs', muted)} />
                    </span>
                    <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      <span className="hidden sm:inline">Buka</span> <ArrowRight size={15} />
                    </span>
                  </button>
                  <WorkshopDeleteButton projectId={projectId} sessionId={id} entryId={entryId} name={question || title} />
                </li>
              ))}
            </ul>
          ) : (
            <p className={cn('flex items-center gap-2 rounded-xl border border-dashed border-[var(--border-primary)] px-4 py-5 text-sm', muted)}>
              <MessageCircle size={17} aria-hidden="true" className="shrink-0" /> Belum ada percakapan.
            </p>
          )}
        </div>
        <div role="tabpanel" id={`${tabsId}-occurrences-panel`} aria-labelledby={`${tabsId}-occurrences-tab`}
          hidden={selectedTab !== 'occurrences'} tabIndex={0}>
          {selectedTab === 'occurrences' && (
            <div className={cn(surface, 'rounded-2xl p-3.5 sm:p-5')}>
              <WorkshopOccurrences projectId={projectId} entryId={entryId} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
