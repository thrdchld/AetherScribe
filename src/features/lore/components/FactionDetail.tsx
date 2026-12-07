import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { Eye, Layers, Plus, Trash2, Users, Workflow, X } from 'lucide-react';
import { RELATIONSHIP_TYPES, getRelationshipLabel } from '@/src/features/codex/relationshipTypes';
import { styleOf } from '@/src/features/lore/relationshipStyles';
import type { useFactions } from '@/src/features/lore/hooks/useFactions';
import { pairKey, type Faction, type FactionPairStat } from '@/src/lib/factions';
import { cn } from '@/src/lib/utils';
import type { CodexEntry, Relationship } from '@/src/types';
import { FactionMembers } from './FactionMembers';
import { FactionThumbnail } from './FactionThumbnail';

const sectionClass = 'rounded-xl border border-slate-200 bg-white/65 p-3.5 dark:border-slate-800 dark:bg-slate-900/60';
const controlClass = 'min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900';
const actionClass = 'inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300';

export function FactionColor({ color, className }: { color?: string; className?: string }) {
  return <span aria-hidden="true" className={cn('size-4 shrink-0 rounded-md', className)} style={{ backgroundColor: color ?? '#64748b' }} />;
}

export function FactionRelationChip({ type, count }: { type: string; count?: number }) {
  const color = styleOf(type).hex;
  return (
    <span className="inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-900 dark:text-slate-100"
      style={{ backgroundColor: `${color}18`, borderColor: `${color}65` }}>
      {`${count === undefined ? '' : `${count}× `}${getRelationshipLabel(type, true)}`}
    </span>
  );
}

function Tally({ tally, empty }: { tally: Record<string, number>; empty: string }) {
  const entries = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return <p className="text-sm text-slate-500 dark:text-slate-400">{empty}</p>;
  return <div className="flex flex-wrap gap-1.5">{entries.map(([type, count]) => <FactionRelationChip key={type} type={type} count={count} />)}</div>;
}

export interface FactionRelationSelection {
  targetId: number;
  memberType?: string;
}

function MemberRelations({ rows, entries, onOpenEntry, memberType, factions = [] }: {
  rows: Relationship[];
  entries: ReadonlyMap<number, CodexEntry>;
  onOpenEntry: (id: number) => void;
  memberType?: string;
  factions?: Faction[];
}) {
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const ordered = memberType ? [
    ...rows.filter(row => row.type === memberType),
    ...rows.filter(row => row.type !== memberType),
  ] : rows;
  const endpoint = (id: number) => {
    const entry = entries.get(id);
    const membership = factions.filter(faction => faction.memberIds.includes(id)).map(faction => faction.name);
    return (
      <span>
        {entry ? <button type="button" onClick={() => onOpenEntry(id)}
          className="max-w-full text-left font-semibold text-indigo-700 hover:underline [overflow-wrap:anywhere] dark:text-indigo-300">{entry.name}</button> : 'Entri tidak tersedia'}
        {membership.length > 0 && <span className="text-xs text-slate-500 dark:text-slate-400"> ({membership.join(', ')})</span>}
      </span>
    );
  };
  if (!rows.length) return null;
  return (
    <div className="space-y-1">
      <ul id={listId} className="divide-y divide-slate-200 dark:divide-slate-700">
        {(showAll ? ordered : ordered.slice(0, 3)).map((row, index) => {
          const label = getRelationshipLabel(row.type, true);
          const directed = label !== getRelationshipLabel(row.type, false);
          return (
            <li key={row.id ?? index} className="py-1.5 text-sm [overflow-wrap:anywhere]">
              {!directed && <><FactionRelationChip type={row.type} />{' '}</>}
              {endpoint(row.sourceId)} {directed ? label.toLocaleLowerCase('id') : 'dan'} {endpoint(row.targetId)}
            </li>
          );
        })}
      </ul>
      {rows.length > 3 && (
        <button type="button" className={actionClass} aria-expanded={showAll} aria-controls={listId}
          onClick={() => setShowAll(current => !current)}>
          {showAll ? 'Tampilkan lebih sedikit' : `Lihat ${rows.length - 3} hubungan lainnya`}
        </button>
      )}
    </div>
  );
}

export function FactionRelationForm({ targets, onSave, onCancel }: {
  targets: Pick<Faction, 'id' | 'name'>[];
  onSave: (id: number, type: string, note: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [target, setTarget] = useState(targets.length === 1 ? String(targets[0].id) : '');
  const [type, setType] = useState('Ally');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const saving = useRef(false);

  async function save() {
    if (!targets.some(item => String(item.id) === target) || saving.current) return;
    saving.current = true;
    setBusy(true);
    setError(false);
    try {
      await onSave(Number(target), type, note);
      onCancel();
    } catch {
      setError(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={event => { event.preventDefault(); void save(); }} className="mt-2">
      <fieldset disabled={busy} className="flex flex-wrap gap-2 rounded-lg border border-slate-200 p-2.5 dark:border-slate-700">
        {targets.length !== 1 && (
          <select aria-label="Faksi tujuan" value={target} onChange={event => setTarget(event.target.value)} className={cn(controlClass, 'w-full')}>
            <option value="">Pilih faksi…</option>
            {targets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        )}
        <select aria-label="Tipe relasi" value={type} onChange={event => setType(event.target.value)} className={controlClass}>
          {RELATIONSHIP_TYPES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        <input aria-label="Catatan relasi" value={note} onChange={event => setNote(event.target.value)}
          placeholder="Catatan (opsional)" className={cn(controlClass, 'flex-[1_1_10rem]')} />
        {error && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">Status belum tersimpan. Coba lagi.</p>}
        <div className="flex w-full justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm">Batal</button>
          <button type="submit" disabled={!target} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? 'Menyimpan…' : 'Simpan status'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

function RelationCard({ faction, currentFaction, stat, color, expanded, onToggle, onAdd, onDelete, entries, onOpenEntry, selection }: {
  faction: Faction;
  currentFaction: Faction;
  stat?: FactionPairStat;
  color?: string;
  expanded: boolean;
  onToggle: () => void;
  onAdd: (id: number, type: string, note: string) => Promise<void>;
  onDelete: (id: number) => void;
  entries: ReadonlyMap<number, CodexEntry>;
  onOpenEntry: (id: number) => void;
  selection?: FactionRelationSelection;
}) {
  const declared = stat?.declared ?? [];
  const officialRef = useRef<HTMLDivElement>(null);
  const membersRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selection) return;
    const frame = requestAnimationFrame(() => {
      const section = selection.memberType ? membersRef.current : officialRef.current;
      section?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [selection]);
  return (
    <article className="@container/relation min-w-0 rounded-lg border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-800/40">
      <h4 className={cn('flex items-center gap-2 text-base font-semibold [overflow-wrap:anywhere]', faction.hidden && 'text-purple-700 dark:text-purple-300')}>
        <FactionColor color={color} /> {faction.name}
      </h4>
      <div className="mt-2.5 grid gap-2.5 @min-[23rem]/relation:grid-cols-2 @min-[23rem]/relation:gap-4">
        <div ref={officialRef} tabIndex={-1} aria-label="Status yang ditetapkan" role="group" className="min-w-0 space-y-1.5">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className="w-5 shrink-0 border-t-2 border-current" /> Status yang ditetapkan
          </p>
          {declared.length > 0 && (
            <ul className="space-y-1">
              {declared.map(relation => (
                <li key={relation.id} className="flex min-w-0 items-start gap-2 text-sm">
                  <div className="min-w-0 grow space-y-1">
                    <FactionRelationChip type={relation.type} />
                    {relation.description && <p className="whitespace-pre-wrap text-slate-600 [overflow-wrap:anywhere] dark:text-slate-300">{relation.description}</p>}
                  </div>
                  {relation.id !== undefined && <button type="button" onClick={() => onDelete(relation.id!)} title="Hapus deklarasi" aria-label={`Hapus deklarasi ${getRelationshipLabel(relation.type, true)}`}
                    className="grid size-8 shrink-0 place-items-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700 dark:text-slate-300 dark:hover:bg-red-950"><Trash2 size={15} /></button>}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-x-3">
            {!declared.length && <span className="rounded-md bg-slate-200/80 px-2 py-1 text-sm text-slate-700 dark:bg-slate-700 dark:text-slate-200">Belum ditetapkan</span>}
            {!expanded && <button type="button" onClick={onToggle} className={actionClass}><Plus size={15} /> {declared.length ? 'Tambah status' : 'Tetapkan status'}</button>}
          </div>
        </div>
        <div ref={membersRef} tabIndex={-1} aria-label="Relasi antar-anggota" role="group" className="min-w-0 space-y-1.5 border-t border-slate-200 pt-2.5 @min-[23rem]/relation:border-l @min-[23rem]/relation:border-t-0 @min-[23rem]/relation:pl-3 @min-[23rem]/relation:pt-0 dark:border-slate-700">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span aria-hidden className="w-5 shrink-0 border-t-2 border-dashed border-current" /> Relasi antar-anggota
          </p>
          <Tally tally={stat?.derived ?? {}} empty="Belum ada relasi antar-anggota." />
          <MemberRelations rows={stat?.memberRelations ?? []} entries={entries} onOpenEntry={onOpenEntry}
            memberType={selection?.memberType} factions={[currentFaction, faction]} />
        </div>
      </div>
      {expanded && <FactionRelationForm targets={[faction]} onSave={onAdd} onCancel={onToggle} />}
    </article>
  );
}

export function FactionDetail({ faction, factions, projectId, colors, actionRef, onOpenEntry, onDeleteRelation, onClose, relationSelection }: {
  faction: Faction;
  factions: ReturnType<typeof useFactions>;
  projectId: number;
  colors: Map<number, string>;
  actionRef?: RefObject<HTMLButtonElement | null>;
  onOpenEntry: (id: number) => void;
  onDeleteRelation: (id: number) => void;
  onClose?: () => void;
  relationSelection?: FactionRelationSelection;
}) {
  const headingId = useId();
  const [editingTarget, setEditingTarget] = useState<number | 'choose'>();
  const { factions: all, entryById, allEntries, relData, categories, addRelationBetween } = factions;
  const others = all.filter(item => item.id !== faction.id);
  const rows = others.map(other => ({ other, stat: relData.pairMap.get(pairKey(faction.id, other.id)) }));
  const visibleRows = onClose ? rows.filter(row => row.stat) : rows;
  const unlinked = onClose ? rows.filter(row => !row.stat).map(row => row.other) : [];
  const shared = others.filter(other => other.tag === faction.tag);
  const { members, nonMembers } = useMemo(() => {
    const ids = new Set(faction.memberIds);
    return {
      members: faction.memberIds.flatMap(id => entryById.get(id) ?? []),
      nonMembers: (allEntries ?? []).filter(entry => entry.id !== undefined && entry.id !== faction.id && !ids.has(entry.id))
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    };
  }, [allEntries, entryById, faction]);
  const add = (id: number, type: string, note: string) => addRelationBetween(faction.id, id, type, note);

  return (
    <section aria-labelledby={headingId} className={cn('min-w-0 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-slate-900 sm:p-4 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100',
      onClose && 'max-h-full overflow-y-auto overscroll-contain')}>
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3 px-1 pb-1">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <FactionThumbnail entryId={faction.id} color={colors.get(faction.id) ?? '#64748b'} fit="contain" className="mt-0.5 size-8 rounded-lg" />
          <div className="min-w-0">
            <h2 id={headingId} className={cn('text-xl font-bold leading-tight [overflow-wrap:anywhere]', faction.hidden && 'text-purple-700 dark:text-purple-300')}>{faction.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
              <Users size={15} className="text-indigo-600 dark:text-indigo-400" /> {faction.memberIds.length} anggota
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onOpenEntry(faction.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900">
            <Eye size={14} /> Lihat detail Codex
          </button>
          {onClose && <button type="button" aria-label="Tutup detail faksi" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"><X size={17} /></button>}
        </div>
      </header>
      <FactionMembers faction={faction} shared={shared} members={members} nonMembers={nonMembers} categories={categories}
        projectId={projectId} actionRef={actionRef} onOpenEntry={onOpenEntry} />
      <section className={sectionClass}>
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-x-2">
          <h3 className="flex items-center gap-2 text-base font-semibold"><Workflow size={19} className="text-indigo-600 dark:text-indigo-400" /> Hubungan antar-faksi</h3>
          {unlinked.length > 0 && editingTarget !== 'choose' && (
            <button type="button" onClick={() => setEditingTarget('choose')} className={actionClass}><Plus size={15} /> Hubungkan faksi</button>
          )}
        </div>
        {editingTarget === 'choose' && unlinked.length > 0 && (
          <FactionRelationForm targets={unlinked} onSave={add} onCancel={() => setEditingTarget(undefined)} />
        )}
        {visibleRows.length > 0 ? (
          <div className="space-y-2.5">
            {visibleRows.map(({ other, stat }) => (
              <RelationCard key={other.id} faction={other} currentFaction={faction} stat={stat} color={colors.get(other.id)}
                entries={entryById} onOpenEntry={onOpenEntry} selection={relationSelection?.targetId === other.id ? relationSelection : undefined}
                expanded={editingTarget === other.id} onToggle={() => setEditingTarget(current => current === other.id ? undefined : other.id)}
                onAdd={add} onDelete={onDeleteRelation} />
            ))}
          </div>
        ) : <p className="text-sm text-slate-500 dark:text-slate-400">{others.length ? 'Belum ada hubungan tercatat.' : 'Belum ada faksi lain.'}</p>}
      </section>
      <section className={sectionClass}>
        <h3 className="mb-1 flex items-center gap-2 text-base font-semibold"><Layers size={19} className="text-indigo-600 dark:text-indigo-400" /> Hubungan internal</h3>
        <div className="mt-2"><Tally tally={relData.internal.get(faction.id) ?? {}} empty="Belum ada relasi di antara anggota faksi ini." /></div>
        <MemberRelations rows={relData.internalRelations.get(faction.id) ?? []} entries={entryById} onOpenEntry={onOpenEntry} />
      </section>
    </section>
  );
}
