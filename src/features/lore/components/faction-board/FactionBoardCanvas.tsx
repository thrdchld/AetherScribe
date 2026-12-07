/**
 * Papan Faksi (#15 fase 2) — kanvas drag-and-drop React Flow.
 *
 * Prinsip "logika murni = sumber kebenaran, React Flow = cermin": node/edge dirakit dari
 * `buildFactionBoard` (murni, teruji) di `useFactions`. React Flow HANYA lapisan render/
 * interaksi. Posisi kartu = kebenaran DB (`CodexEntry.factionBoard`); selama sesi React
 * Flow memegang posisi transien, di-commit balik ke DB saat drag selesai (`onNodeDragStop`).
 *
 * Di-`React.lazy` dari FactionsPanel → bundle React Flow + CSS hanya dimuat saat kanvas
 * dibuka (mode "Kanvas"), tak membebani load awal.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ReactFlow, ReactFlowProvider, Background, BackgroundVariant, Controls, MiniMap,
  useNodesState, useNodesInitialized, applyNodeChanges, useReactFlow, ConnectionMode,
  type Node, type Edge, type NodeChange, type NodeTypes, type EdgeTypes, type ColorMode, type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Layers, Eye, EyeOff, Magnet, Grid3x3, Info, Search } from 'lucide-react';
import type { CategoryDef } from '@/src/lib/codexCategories';
import { styleOf } from '@/src/features/lore/relationshipStyles';
import { RELATIONSHIP_TYPES, getRelationshipLabel } from '@/src/features/codex/relationshipTypes';
import type { CodexEntry } from '@/src/types';
import { buildFactionBoard, fallbackSlot, pairKey, type Faction, type FactionBoardView, type FactionRelationData } from '@/src/lib/factions';
import { FactionCardNode, type FactionNodeData } from './FactionCardNode';
import { FloatingEdge, type FactionEdgeData } from './FloatingEdge';
import { FactionRelationForm, type FactionRelationSelection } from '../FactionDetail';
import { FactionSearchDialog } from '../FactionSearchDialog';
import { FactionRelationFilter } from './FactionRelationFilter';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import { cn } from '@/src/lib/utils';

// nodeTypes/edgeTypes WAJIB stabil (referensi modul) — kalau tidak React Flow memperingatkan
// & me-remount tiap render.
const nodeTypes: NodeTypes = { faction: FactionCardNode };
const edgeTypes: EdgeTypes = { floating: FloatingEdge };

interface Props {
  factions: Faction[];
  relData: FactionRelationData;
  entries: CodexEntry[];
  entryById: Map<number, CodexEntry>;
  categories: CategoryDef[];
  colorMode: ColorMode;
  onOpenEntry: (id: number) => void;
  colors: Map<number, string>;
  previewOpen: boolean;
  renderDetail: (id: number, onClose: () => void, selection?: FactionRelationSelection) => ReactNode;
  onPersistPosition: (factionId: number, pos: { x: number; y: number }) => void;
  onAddRelation: (sourceFactionId: number, targetFactionId: number, type: string, note: string) => Promise<void>;
}

function FactionBoardInner({ factions, relData, entries, entryById, categories, colorMode, colors, previewOpen, onOpenEntry, renderDetail, onPersistPosition, onAddRelation }: Props) {
  const [rfNodes, setRfNodes] = useNodesState<Node>([]);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [focusId, setFocusId] = useState<number | null>(null);
  const [relationSelection, setRelationSelection] = useState<FactionRelationSelection>();
  const [showDerived, setShowDerived] = useState(true);
  const [hiddenTypes, setHiddenTypes] = useState<Set<string>>(new Set());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTarget, setSearchTarget] = useState<number>();
  const [snap, setSnap] = useState(false);
  const [pendingConnect, setPendingConnect] = useState<{ source: number; target: number } | null>(null);
  const [wide, setWide] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const detailTitleId = useId();
  const connectTitleId = useId();
  const detailFocus = useRef<HTMLDivElement>(null);
  const connectFocus = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const rf = useReactFlow();
  const nodesInitialized = useNodesInitialized();
  const closeDetail = useCallback(() => {
    setFocusId(null);
    setSearchTarget(undefined);
    setRelationSelection(undefined);
  }, []);
  const inspect = useCallback((id: number) => {
    setSearchTarget(undefined);
    setRelationSelection(undefined);
    setFocusId(current => current === id ? null : id);
  }, []);
  const boardView = useMemo(() => buildFactionBoard(factions, relData, { showDerived, hiddenTypes }),
    [factions, relData, showDerived, hiddenTypes]);
  const availableTypes = useMemo(() => {
    const used = new Set(relData.pairs.flatMap(pair => [...pair.declared.map(relation => relation.type), ...Object.keys(pair.derived)]));
    const known = RELATIONSHIP_TYPES.flatMap(type => used.delete(type.value) ? [type.value] : []);
    return [...known, ...used];
  }, [relData]);

  useLayoutEffect(() => {
    if (!boardRef.current) return;
    const syncWidth = () => setWide((boardRef.current?.clientWidth ?? 0) >= 880);
    syncWidth();
    const observer = new ResizeObserver(syncWidth);
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, []);

  const toggleCollapse = useCallback((id: number) => {
    setCollapsed(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  // Ketetanggaan (untuk sorot ego-network) dari edge yang benar-benar tampak.
  const adjacency = useMemo(() => {
    const m = new Map<number, Set<number>>();
    for (const e of boardView.edges) {
      const a = Number(e.source), b = Number(e.target);
      if (!m.has(a)) m.set(a, new Set());
      if (!m.has(b)) m.set(b, new Set());
      m.get(a)!.add(b); m.get(b)!.add(a);
    }
    return m;
  }, [boardView.edges]);

  // Reframe the focused group only if the inspector would crop it.
  useLayoutEffect(() => {
    if ((!wide && searchTarget === undefined) || !nodesInitialized || !rf.viewportInitialized || focusId === null || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const frame = requestAnimationFrame(() => {
      const padding = 24;
      const viewport = rf.getViewport();
      if (searchTarget === focusId) {
        const bounds = rf.getNodesBounds([String(focusId)]);
        if (!bounds.width || !bounds.height) return;
        const zoom = Math.min(Math.max(viewport.zoom, 0.9), 1.2, canvas.clientWidth / (bounds.width + padding * 2));
        void rf.setViewport({
          x: canvas.clientWidth / 2 - (bounds.x + bounds.width / 2) * zoom,
          y: canvas.clientHeight / 2 - (bounds.y + bounds.height / 2) * zoom,
          zoom,
        });
        setSearchTarget(undefined);
        return;
      }
      if (!wide) return;
      const ids = [focusId, ...(adjacency.get(focusId) ?? [])].map(String);
      let bounds = rf.getNodesBounds(ids);
      const roomWidth = Math.max(1, canvas.clientWidth - padding * 2);
      const roomHeight = Math.max(1, canvas.clientHeight - padding * 2);
      if (Math.min(roomWidth / bounds.width, roomHeight / bounds.height) < 0.55) {
        bounds = rf.getNodesBounds([String(focusId)]);
      }
      if (!bounds.width || !bounds.height) return;
      const zoom = Math.max(0.3, Math.min(viewport.zoom, roomWidth / bounds.width, roomHeight / bounds.height));
      const x = Math.max(padding - bounds.x * zoom, Math.min(viewport.x, canvas.clientWidth - padding - (bounds.x + bounds.width) * zoom));
      const y = Math.max(padding - bounds.y * zoom, Math.min(viewport.y, canvas.clientHeight - padding - (bounds.y + bounds.height) * zoom));
      if (x !== viewport.x || y !== viewport.y || zoom !== viewport.zoom) void rf.setViewport({ x, y, zoom });
    });
    return () => cancelAnimationFrame(frame);
  }, [adjacency, focusId, nodesInitialized, rf, searchTarget, wide]);

  // Bangun data node dari boardView + state UI (murni). Dipakai reconcile effect.
  const buildData = useCallback((n: FactionBoardView['nodes'][number]): FactionNodeData => {
    const neighbors = focusId != null ? adjacency.get(focusId) : undefined;
    const focused = focusId === n.factionId;
    const neighbor = !!neighbors?.has(n.factionId);
    return {
      factionId: n.factionId,
      name: n.name,
      hidden: n.hidden,
      accent: colors.get(n.factionId) ?? '#64748b',
      members: n.memberIds
        .map(id => entryById.get(id))
        .filter((e): e is CodexEntry => !!e)
        .map(e => ({ id: e.id!, name: e.name, category: e.category })),
      internal: n.cohesion,
      collapsed: collapsed.has(n.factionId),
      dimmed: focusId != null && !focused && !neighbor,
      focused,
      neighbor,
      categories,
      onOpenEntry,
      onInspect: inspect,
      onToggleCollapse: toggleCollapse,
    };
  }, [entryById, categories, colors, focusId, adjacency, collapsed, onOpenEntry, inspect, toggleCollapse]);

  // Reconcile: rebuild node list saat data/UI berubah. Posisi = kebenaran sesi React Flow
  // (dipertahankan dari node yang sudah ada); node baru di-seed dari boardView.position (DB).
  // Effect ini TAK jalan saat drag (deps stabil) → drag mulus, tanpa lompatan.
  useEffect(() => {
    setRfNodes(prev => {
      const prevById = new Map(prev.map(p => [p.id, p]));
      return boardView.nodes.map(n => {
        const existing = prevById.get(n.id);
        return {
          id: n.id,
          type: 'faction',
          position: existing ? existing.position : n.position,
          data: buildData(n),
          measured: existing?.measured,
          selected: existing?.selected,
        } as Node;
      });
    });
  }, [boardView.nodes, buildData, setRfNodes]);

  // Edge dari boardView (floating). Warna per-tipe (styleOf.hex), declared solid / derived dashed.
  const rfEdges = useMemo<Edge[]>(() => {
    return boardView.edges.map(e => {
      const a = Number(e.source), b = Number(e.target);
      const dimmed = focusId != null && a !== focusId && b !== focusId;
      const emphasis = focusId != null && (a === focusId || b === focusId);
      const data: FactionEdgeData = {
        color: styleOf(e.type).hex,
        kind: e.kind,
        label: e.kind === 'derived'
          ? `${getRelationshipLabel(e.type, true)} · ${relData.pairMap.get(pairKey(a, b))?.derived[e.type] ?? 0}`
          : getRelationshipLabel(e.type, true),
        onInspect: () => {
          const sourceId = focusId === b ? b : a;
          setSearchTarget(undefined);
          setFocusId(sourceId);
          setRelationSelection({ targetId: sourceId === a ? b : a, memberType: e.kind === 'derived' ? e.type : undefined });
        },
        dimmed,
        emphasis,
      };
      return { id: e.id, source: e.source, target: e.target, type: 'floating', data, zIndex: emphasis ? 2 : 1 };
    });
  }, [boardView.edges, focusId, relData.pairMap]);

  const onNodesChange = useCallback((changes: NodeChange<Node>[]) => {
    for (const c of changes) {
      if (c.type === 'position' && c.dragging) draggingRef.current = true;
    }
    setRfNodes(nds => applyNodeChanges(changes, nds));
  }, [setRfNodes]);

  // Klik kartu (bukan drag) → toggle sorot ego-network.
  const onNodeClick = useCallback((_: unknown, node: Node) => {
    if (draggingRef.current) return; // klik palsu di akhir drag
    const id = Number(node.id);
    inspect(id);
  }, [inspect]);

  const onNodeDragStop = useCallback((_: unknown, node: Node) => {
    draggingRef.current = false;
    onPersistPosition(Number(node.id), node.position);
  }, [onPersistPosition]);

  // Drag-to-connect: tarik dari handle satu kartu ke kartu lain → dialog pilih tipe.
  const onConnect = useCallback((c: Connection) => {
    const source = Number(c.source), target = Number(c.target);
    if (!source || !target || source === target) return;
    setPendingConnect({ source, target });
  }, []);

  const collapseAll = useCallback(() => {
    setCollapsed(prev => (prev.size === boardView.nodes.length ? new Set() : new Set(boardView.nodes.map(n => n.factionId))));
  }, [boardView.nodes]);

  // "Susun rapi": tata ulang SEMUA kartu ke grid deterministik (fallbackSlot) lalu paskan
  // kamera. Aksi eksplisit → menimpa posisi manual disengaja (persist balik ke DB).
  const tidyLayout = useCallback(() => {
    const total = boardView.nodes.length;
    const posById = new Map<string, { x: number; y: number }>();
    boardView.nodes.forEach((n, i) => {
      const pos = fallbackSlot(i, total);
      posById.set(String(n.factionId), pos);
      onPersistPosition(n.factionId, pos);
    });
    setRfNodes(prev => prev.map(p => (posById.has(p.id) ? { ...p, position: posById.get(p.id)! } : p)));
    requestAnimationFrame(() => rf.fitView({ padding: 0.25, maxZoom: 1.2, duration: 400 }));
  }, [boardView.nodes, onPersistPosition, setRfNodes, rf]);

  // Tipe relasi yang benar-benar dipakai (untuk legenda per-tipe), urut RELATIONSHIP_TYPES.
  const presentTypes = useMemo(() => [...new Set(boardView.edges.map(edge => edge.type))], [boardView.edges]);

  const allCollapsed = collapsed.size === boardView.nodes.length && boardView.nodes.length > 0;
  const focused = boardView.nodes.find(node => node.factionId === focusId);
  const detail = focused && renderDetail(focused.factionId, closeDetail, relationSelection);
  const source = pendingConnect && boardView.nodes.find(node => node.factionId === pendingConnect.source);
  const target = pendingConnect && boardView.nodes.find(node => node.factionId === pendingConnect.target);

  return (
    <div ref={boardRef} className="flex h-full w-full min-w-0 gap-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
        <div role="group" aria-label="Alat Kanvas" className="relative z-10 flex flex-wrap items-center gap-1.5 border-b border-slate-200 p-2 dark:border-slate-800">
          <button type="button" onClick={() => setSearchOpen(true)}
            className="flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
            <Search size={14} /> Cari faksi
          </button>
          <button
            onClick={collapseAll}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-400 shadow-sm"
            title="Ciutkan / buka semua kartu"
          >
            <Layers size={13} /> {allCollapsed ? 'Buka semua' : 'Ciutkan semua'}
          </button>
          <button
            onClick={() => setShowDerived(v => !v)}
            aria-pressed={showDerived}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium shadow-sm backdrop-blur',
              showDerived
                ? 'border-indigo-400 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300',
            )}
            title="Tampilkan garis relasi antar-anggota"
          >
            {showDerived ? <Eye size={13} /> : <EyeOff size={13} />} Relasi anggota
          </button>
          <button
            onClick={() => setSnap(v => !v)}
            aria-pressed={snap}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium shadow-sm backdrop-blur',
              snap
                ? 'border-indigo-400 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300',
            )}
            title="Rekatkan posisi kartu ke grid saat menyeret"
          >
            <Magnet size={13} /> Rekatkan ke grid
          </button>
          <button
            onClick={tidyLayout}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-indigo-400 shadow-sm"
            title="Tata ulang semua kartu ke grid rapi"
          >
            <Grid3x3 size={13} /> Susun rapi
          </button>
          <FactionRelationFilter types={availableTypes} hiddenTypes={hiddenTypes} onChange={setHiddenTypes} />

          <details className="relative ml-auto">
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <Info size={14} /> Legenda
            </summary>
            <div className="absolute right-0 top-full z-20 mt-1.5 flex max-h-48 w-44 flex-col gap-2 overflow-auto rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
              {presentTypes.length > 0 && (
                <div className="flex flex-col gap-1">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Tipe relasi</div>
                  {presentTypes.map(type => (
                    <div key={type} className="flex items-center gap-2">
                      <span className="w-5 border-t-2" style={{ borderColor: styleOf(type).hex }} />
                      <span className="text-slate-600 dark:text-slate-300">{getRelationshipLabel(type, true)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-col gap-1">
                <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Gaya garis</div>
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 border-t-2 border-slate-500 dark:border-slate-300" /> <span className="text-slate-600 dark:text-slate-300">Status yang ditetapkan</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-5 shrink-0 border-t-2 border-dashed border-slate-400" /> <span className="text-slate-600 dark:text-slate-300">Relasi antar-anggota</span>
                </div>
              </div>
            </div>
          </details>
        </div>
        <div ref={canvasRef} className="relative min-h-0 flex-1 overflow-hidden rounded-b-2xl">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            colorMode={colorMode}
            onNodesChange={onNodesChange}
            onNodeClick={onNodeClick}
            onNodeDragStop={onNodeDragStop}
            onConnect={onConnect}
            onPaneClick={closeDetail}
            connectionMode={ConnectionMode.Loose}
            nodesConnectable
            snapToGrid={snap}
            snapGrid={[22, 22]}
            proOptions={{ hideAttribution: true }}
            fitView
            fitViewOptions={{ padding: 0.25, maxZoom: 1.2 }}
            minZoom={0.3}
            maxZoom={1.8}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} size={1} />
            <Controls showInteractive={false} />
            <MiniMap
              pannable
              zoomable
              nodeColor={(n) => (n.data as FactionNodeData | undefined)?.accent ?? '#64748b'}
              nodeStrokeWidth={2}
              style={{ width: wide ? 144 : 96, height: wide ? 96 : 64 }}
              className="rounded-lg !bg-white/90 shadow-sm dark:!bg-slate-900/90"
            />
          </ReactFlow>
          <p className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-lg bg-white/90 px-2 py-1 text-center text-xs text-slate-600 lg:block dark:bg-slate-900/90 dark:text-slate-300">
            Pilih kartu untuk detail. Seret kartu untuk menata atau tarik titiknya untuk menghubungkan.
          </p>
        </div>
      </div>

      {searchOpen && <FactionSearchDialog entries={entries} onClose={() => setSearchOpen(false)} onSelect={id => {
        setSearchOpen(false);
        setFocusId(id);
        setRelationSelection(undefined);
        setSearchTarget(id);
      }} />}
      {detail && (wide ? (
        <aside aria-label="Detail faksi di Kanvas" className="w-[clamp(22rem,35%,31rem)] shrink-0 [&>section]:h-full">{detail}</aside>
      ) : (
        <ModalDialog titleId={detailTitleId} initialFocus={detailFocus} onClose={closeDetail} closeOnBackdrop suspended={previewOpen}
          className="fixed inset-x-0 bottom-0 top-auto !m-0 max-h-[min(80dvh,48rem)] !w-full max-w-none overflow-y-auto rounded-t-2xl bg-slate-50 pb-[env(safe-area-inset-bottom)] dark:bg-slate-950">
          <div ref={detailFocus} tabIndex={-1} className="outline-none">
            <span id={detailTitleId} className="sr-only">Detail faksi</span>
            {detail}
          </div>
        </ModalDialog>
      ))}
      {source && target && (
        <ModalDialog titleId={connectTitleId} initialFocus={connectFocus} onClose={() => setPendingConnect(null)} className="max-w-md rounded-xl">
          <div ref={connectFocus} tabIndex={-1} className="rounded-xl bg-white p-4 outline-none dark:bg-slate-900">
            <h2 id={connectTitleId} className="text-base font-semibold [overflow-wrap:anywhere]">{source.name} → {target.name}</h2>
            <FactionRelationForm targets={[{ id: target.factionId, name: target.name }]}
              onSave={(id, type, note) => onAddRelation(source.factionId, id, type, note)} onCancel={() => setPendingConnect(null)} />
          </div>
        </ModalDialog>
      )}
    </div>
  );
}

export default function FactionBoardCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <FactionBoardInner {...props} />
    </ReactFlowProvider>
  );
}
