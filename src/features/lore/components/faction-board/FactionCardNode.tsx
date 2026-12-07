/**
 * Papan Faksi (#15) — kartu faksi sebagai custom node React Flow.
 *
 * 1 kartu = 1 faksi. Header (ikon kategori + nama + menu buka entri + chevron ciut),
 * daftar anggota berikon kategori (klik → buka entri), footer (jumlah anggota + kohesi).
 * Node = DOM biasa → klik/hover native (tak ada jebakan hit-test seperti force-graph #14).
 * Semua state (posisi/ciut/sorot) diberikan induk lewat `data`; node ini murni presentasi.
 */
import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ChevronDown, Eye } from 'lucide-react';
import { CategoryIcon } from '@/src/features/codex/components/CategoryIcon';
import type { CategoryDef } from '@/src/lib/codexCategories';
import { cn } from '@/src/lib/utils';
import { FactionRelationChip } from '../FactionDetail';
import { FactionThumbnail } from '../FactionThumbnail';

export interface FactionNodeMember {
  id: number;
  name: string;
  category: string;
}

export interface FactionNodeData {
  factionId: number;
  name: string;
  hidden: boolean;
  accent: string;
  members: FactionNodeMember[];
  internal: Record<string, number>;
  collapsed: boolean;
  /** Sorot ego-network: true bila ada fokus & node ini bukan fokus/tetangganya. */
  dimmed: boolean;
  focused: boolean;
  neighbor: boolean;
  categories: CategoryDef[];
  onOpenEntry: (id: number) => void;
  onInspect: (id: number) => void;
  onToggleCollapse: (id: number) => void;
  [key: string]: unknown;
}

function FactionCardNodeInner({ data, selected }: NodeProps) {
  const d = data as FactionNodeData;
  const internal = Object.entries(d.internal).sort((a, b) => b[1] - a[1]);

  return (
    <div
      className={cn(
        'group rounded-xl border bg-white dark:bg-slate-900 shadow-sm transition-[box-shadow,border-color,opacity]',
        'w-[186px]',
        d.hidden
          ? 'border-dashed border-purple-400 dark:border-purple-500'
          : 'border-slate-200 dark:border-slate-800',
        (d.focused || selected) && 'ring-2 ring-indigo-500 border-indigo-400 shadow-lg',
        d.neighbor && !d.focused && 'border-indigo-300 dark:border-indigo-600',
        d.dimmed && 'opacity-30 saturate-50',
      )}
    >
      {/* Handle: floating edge menghitung sendiri titik tempel garis, tapi React Flow tetap
          butuh handle agar edge ter-render & sebagai titik tarik "drag-to-connect".
          Tersembunyi, muncul saat kartu di-hover (ConnectionMode.Loose → tarik dari mana pun
          ke kartu mana pun). */}
      <Handle
        type="target" position={Position.Top}
        className="!w-3 !h-3 !bg-white dark:!bg-slate-900 !border-2 !border-indigo-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />
      <Handle
        type="source" position={Position.Bottom}
        className="!w-3 !h-3 !bg-white dark:!bg-slate-900 !border-2 !border-indigo-500 !opacity-0 group-hover:!opacity-100 transition-opacity"
      />

      {/* Header */}
      <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-slate-100 dark:border-slate-800">
        <button type="button"
          className="nodrag shrink-0 grid place-items-center w-5 h-5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-transform"
          style={{ transform: d.collapsed ? 'rotate(-90deg)' : undefined }}
          onClick={event => { event.stopPropagation(); d.onToggleCollapse(d.factionId); }}
          title={d.collapsed ? 'Buka anggota' : 'Ciutkan'}
        >
          <ChevronDown size={13} strokeWidth={2.5} />
        </button>
        <FactionThumbnail entryId={d.factionId} color={d.accent} fit="contain" className="size-5 rounded-md" />
        <button type="button"
          className={cn(
            'nodrag min-w-0 flex-1 text-left text-[13px] font-semibold leading-snug [overflow-wrap:anywhere] hover:underline',
            d.hidden ? 'text-purple-700 dark:text-purple-300' : 'text-slate-800 dark:text-slate-100',
          )}
          title={d.name}
          onClick={event => { event.stopPropagation(); d.onInspect(d.factionId); }}
        >
          {d.name}
        </button>
        {d.collapsed && (
          <span className="shrink-0 text-[10.5px] tabular-nums text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-full px-1.5 py-0.5">
            {d.members.length}
          </span>
        )}
        <button type="button"
          className="nodrag shrink-0 grid place-items-center w-5 h-5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          onClick={event => { event.stopPropagation(); d.onOpenEntry(d.factionId); }}
          title="Lihat detail Codex"
        >
          <Eye size={13} />
        </button>
      </div>

      {!d.collapsed && (
        <>
          {/* Anggota */}
          <div className="nowheel flex max-h-[132px] flex-col gap-px overflow-y-auto px-2 py-1.5">
            {d.members.length === 0 ? (
              <span className="px-1.5 py-1 text-[11px] italic text-slate-400">Belum ada anggota</span>
            ) : (
              d.members.map(m => (
                <button
                  key={m.id}
                  className="nodrag flex items-center gap-1.5 px-1.5 py-1 rounded-md text-[12px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 text-left"
                  onClick={event => { event.stopPropagation(); d.onOpenEntry(m.id); }}
                  title={m.name}
                >
                  <span className="shrink-0 opacity-80">
                    <CategoryIcon category={m.category} categories={d.categories} size={12} />
                  </span>
                  <span className="truncate">{m.name}</span>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 px-2.5 py-1.5 dark:border-slate-800">
            <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300">{d.members.length} anggota</span>
            {internal.length > 0 && <span aria-label="Ringkasan hubungan internal" className="flex flex-wrap items-center gap-1">
              <FactionRelationChip type={internal[0][0]} count={internal[0][1]} />
              {internal.length > 1 && <span className="text-xs text-slate-600 dark:text-slate-300">+{internal.length - 1}</span>}
            </span>}
          </div>
        </>
      )}
    </div>
  );
}

export const FactionCardNode = memo(FactionCardNodeInner);
