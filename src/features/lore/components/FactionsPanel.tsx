import { useDeleteConfirmation } from '@/src/hooks/useDeleteConfirmation';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Users, Plus, ChevronRight, List, LayoutGrid, Search } from 'lucide-react';
import { useFactions } from '@/src/features/lore/hooks/useFactions';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useUI } from '@/src/contexts/UIContext';
import { cn } from '@/src/lib/utils';
import { CreateFactionDialog } from './CreateFactionDialog';
import { FactionDetail } from './FactionDetail';
import { FactionCodexPreview } from './FactionCodexPreview';
import { FactionThumbnail } from './FactionThumbnail';
import { findCodexResults } from '@/src/lib/globalSearch';
import { buildFactionColors } from './factionAppearance';
import { invalidateContextCache } from '@/src/services/contextEngine';
import { useToast } from '@/src/hooks/useToast';

// Kanvas React Flow di-lazy → bundle drag/pan/zoom + CSS hanya dimuat saat mode "Kanvas".
const FactionBoardCanvas = lazy(() => import('@/src/features/lore/components/faction-board/FactionBoardCanvas'));

interface Props {
  projectId: number;
}

export function FactionsPanel({ projectId }: Props) {
  const f = useFactions(projectId);
  const { requestDelete, deleteDialog } = useDeleteConfirmation();
  const { openCodexEntry, pendingFactionId, clearPendingFaction } = useNavigation();
  const { toast } = useToast();
  const { theme } = useUI();
  const [view, setView] = useState<'list' | 'canvas'>('list');
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [previewId, setPreviewId] = useState<number>();
  const previewTrigger = useRef<HTMLElement>(null);
  const previewEntry = previewId === undefined ? undefined : f.entryById.get(previewId);
  const previewOpen = previewEntry !== undefined;
  const [focusId, setFocusId] = useState<number>();
  const detailAction = useRef<HTMLButtonElement>(null);
  const colors = useMemo(() => buildFactionColors(f.factions), [f.factions]);
  const factionById = useMemo(() => new Map(f.factions.map(faction => [faction.id, faction])), [f.factions]);
  const entries = useMemo(() => f.factions.flatMap(faction => f.entryById.get(faction.id) ?? []), [f.factions, f.entryById]);
  const matches = useMemo(() => findCodexResults(entries, query.trim(), false), [entries, query]);
  const listedFactions = query.trim() ? matches.flatMap(({ id }) => factionById.get(id) ?? []) : f.factions;
  const { setSelectedId } = f;
  const openPreview = useCallback((id: number) => {
    previewTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPreviewId(id);
  }, []);
  const closePreview = useCallback(() => setPreviewId(undefined), []);

  useLayoutEffect(() => {
    if (previewOpen || !previewTrigger.current) return;
    previewTrigger.current.focus({ preventScroll: true });
    previewTrigger.current = null;
  }, [previewOpen]);

  const showFaction = (id: number) => {
    setQuery('');
    setSelectedId(id);
    setView('list');
    setFocusId(id);
  };

  useEffect(() => {
    if (pendingFactionId === undefined || f.loading) return;
    setQuery('');
    setSelectedId(pendingFactionId);
    setView('list');
    if (f.factions.some(faction => faction.id === pendingFactionId)) setFocusId(pendingFactionId);
    clearPendingFaction();
  }, [pendingFactionId, f.loading, f.factions, setSelectedId, clearPendingFaction]);

  useEffect(() => {
    if (focusId === undefined || focusId !== f.selectedId || !detailAction.current) return;
    detailAction.current.focus({ preventScroll: true });
    detailAction.current.scrollIntoView({ block: 'nearest' });
    setFocusId(undefined);
  }, [focusId, f.selectedId, view]);

  const onCreated = (id: number) => {
    setCreating(false);
    showFaction(id);
    void invalidateContextCache().catch(() => toast.warning('Faksi tersimpan. Indeks konteks AI belum dapat disegarkan.'));
  };
  const createButton = (
    <button type="button" onClick={() => setCreating(true)}
      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">
      <Plus size={16} /> Buat faksi atau kelompok
    </button>
  );

  const requestRelationDelete = (id: number) => {
    const relation = f.relData.pairs.flatMap(pair => pair.declared).find(item => item.id === id);
    if (!relation) return;
    requestDelete({
      title: 'Hapus deklarasi faksi?',
      message: `Deklarasi hubungan antara "${f.nameOf(relation.sourceId)}" dan "${f.nameOf(relation.targetId)}" akan dihapus.`,
      run: () => f.deleteRelation(id),
    });
  };
  const canvas = view === 'canvas';

  return (
    <div inert={previewOpen} className={cn('@container mx-auto max-w-[100rem]', canvas && 'flex h-full min-h-[28rem] flex-col')}>
      {deleteDialog}
      {creating && <CreateFactionDialog projectId={projectId} entries={f.allEntries ?? []}
        categories={f.categories} onClose={() => setCreating(false)} onSaved={onCreated} />}
      <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Users className="text-indigo-600 dark:text-indigo-400" size={26} />
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-100">Faksi &amp; Kelompok</h1>
          </div>
        </div>
        {/* Toggle Daftar / Kanvas */}
        {!f.loading && f.factions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <div className="shrink-0 inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 gap-0.5">
              {([['list', 'Daftar', List], ['canvas', 'Kanvas', LayoutGrid]] as const).map(([v, label, Icon]) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors',
                    view === v
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
                  )}
                >
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>
            {createButton}
          </div>
        )}
      </header>

      {f.loading ? (
        <p className="text-sm text-slate-400 italic py-10 text-center">Memuat…</p>
      ) : f.factions.length === 0 ? (
        <div className="space-y-4 py-14 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada faksi atau kelompok.</p>
          {createButton}
        </div>
      ) : canvas ? (
        <div className="min-h-0 flex-1">
          <Suspense fallback={<div className="h-full grid place-items-center text-sm text-slate-400">Memuat kanvas…</div>}>
            <FactionBoardCanvas
              factions={f.factions}
              relData={f.relData}
              entries={entries}
              entryById={f.entryById}
              categories={f.categories}
              colors={colors}
              previewOpen={previewOpen}
              colorMode={theme === 'dark' ? 'dark' : 'light'}
              onOpenEntry={openPreview}
              onPersistPosition={f.setFactionBoard}
              onAddRelation={f.addRelationBetween}
              renderDetail={(id, onClose, relationSelection) => {
                const faction = factionById.get(id);
                return faction && <FactionDetail key={id} faction={faction} factions={f} projectId={projectId}
                  colors={colors} onOpenEntry={openPreview} onDeleteRelation={requestRelationDelete} onClose={onClose}
                  relationSelection={relationSelection} />;
              }}
            />
          </Suspense>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 @min-[44rem]:grid-cols-[minmax(13rem,24%)_minmax(0,1fr)]">
          {/* Kiri: daftar faksi */}
          <section aria-label="Daftar faksi" className="min-w-0 space-y-2 rounded-2xl border border-slate-200 bg-white/70 p-3 dark:border-slate-800 dark:bg-slate-900/70">
            <h2 className="px-1 pb-1 text-base font-semibold text-slate-900 dark:text-slate-100">
              Daftar faksi <span className="ml-1 text-sm font-medium text-slate-500 dark:text-slate-400">· {f.factions.length}</span>
            </h2>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950">
              <Search size={15} className="shrink-0 text-slate-500" />
              <input type="search" aria-label="Cari faksi di Daftar" placeholder="Nama atau alias faksi…" value={query}
                onChange={event => setQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && matches[0]) {
                    setSelectedId(matches[0].id);
                    setFocusId(matches[0].id);
                  }
                }}
                className="min-w-0 flex-1 rounded-lg bg-transparent py-2 text-sm" />
            </label>
            {listedFactions.length === 0 && <p role="status" className="px-1 text-sm text-slate-600 dark:text-slate-300">Tidak ada faksi yang cocok.</p>}
            {listedFactions.map(fac => (
              <button
                key={fac.id}
                aria-pressed={f.selectedId === fac.id}
                onClick={() => f.setSelectedId(fac.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors',
                  f.selectedId === fac.id
                    ? 'bg-indigo-50 dark:bg-indigo-900/20 border-indigo-300 dark:border-indigo-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50',
                )}
              >
                <FactionThumbnail entryId={fac.id} color={colors.get(fac.id) ?? '#64748b'} fit="contain" className="size-6 rounded-md" />
                <span className="min-w-0 flex-1">
                  <span className={cn(
                    'block text-sm font-semibold [overflow-wrap:anywhere]',
                    fac.hidden ? 'text-purple-700 dark:text-purple-300' : 'text-slate-800 dark:text-slate-200',
                  )}>
                    {fac.name}
                  </span>
                  <span className="block text-xs text-slate-600 dark:text-slate-300">{fac.memberIds.length} anggota</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-slate-500" />
              </button>
            ))}
          </section>

          {/* Kanan: detail faksi terpilih */}
          {f.selected && <FactionDetail key={f.selected.id} faction={f.selected} factions={f} colors={colors}
            projectId={projectId} actionRef={detailAction}
            onOpenEntry={openPreview} onDeleteRelation={requestRelationDelete} />}
        </div>
      )}
      {previewEntry && (
        <FactionCodexPreview entry={previewEntry} entries={f.allEntries ?? []} relationships={f.relationships ?? []}
          categories={f.categories} onClose={closePreview} onOpenEntry={entry => setPreviewId(entry.id)}
          onOpenInCodex={async () => {
            const id = previewEntry.id;
            if (id !== undefined && await openCodexEntry(id)) closePreview();
          }} />
      )}
    </div>
  );
}
