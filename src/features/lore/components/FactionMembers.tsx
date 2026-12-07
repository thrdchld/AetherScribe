import { useRef, useState, type RefObject } from 'react';
import { Plus, Users, X } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { CategoryIcon } from '@/src/features/codex/components/CategoryIcon';
import { getCategoryLabel, type CategoryDef } from '@/src/lib/codexCategories';
import { changeFactionMembers } from '@/src/services/factionOperations';
import type { Faction } from '@/src/lib/factions';
import type { CodexEntry } from '@/src/types';
import { FactionThumbnail } from './FactionThumbnail';

interface Props {
  faction: Faction;
  shared: Faction[];
  members: CodexEntry[];
  nonMembers: CodexEntry[];
  categories: CategoryDef[];
  projectId: number;
  actionRef?: RefObject<HTMLButtonElement | null>;
  onOpenEntry: (id: number) => void;
}

export function FactionMembers({ faction, shared, members, nonMembers, categories, projectId, actionRef, onOpenEntry }: Props) {
  const [adding, setAdding] = useState(false);
  const [picks, setPicks] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<{ ids: number[]; enabled: boolean }>();
  const search = query.trim().toLocaleLowerCase('id');
  const candidates = nonMembers.filter(entry => entry.name.toLocaleLowerCase('id').includes(search));
  const validPicks = picks.filter(id => nonMembers.some(entry => entry.id === id));
  const saving = useRef(false);

  async function save(ids: number[], enabled: boolean, confirmShared = false) {
    if (saving.current) return;
    if (shared.length && !confirmShared) {
      setConfirmation({ ids, enabled });
      return;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await changeFactionMembers(projectId, faction.id, ids, enabled, confirmShared);
      if (enabled) {
        setPicks([]);
        setQuery('');
        setAdding(false);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Perubahan anggota belum tersimpan.');
    } finally {
      saving.current = false;
      setBusy(false);
      setConfirmation(undefined);
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white/65 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
        <h3 className="flex items-center gap-2 text-base font-semibold"><Users size={19} className="text-indigo-600 dark:text-indigo-400" /> Anggota</h3>
        <button ref={actionRef} aria-expanded={adding} disabled={busy} onClick={() => setAdding(value => !value)}
          className="flex min-h-9 items-center gap-1 rounded px-1 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
          <Plus size={16} /> Tambah anggota
        </button>
      </div>
      {adding && (
        <fieldset disabled={busy} className="mb-3 space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <legend className="px-1 text-sm font-semibold">Tambah anggota ke {faction.name}</legend>
          {nonMembers.length === 0 ? (
            <p className="text-sm">Belum ada entri Codex lain yang bisa ditambahkan. Anggota bisa ditambahkan nanti.</p>
          ) : (
            <>
              <input type="search" aria-label="Cari entri Codex" placeholder="Cari entri Codex…" value={query}
                onChange={event => setQuery(event.target.value)}
                className="w-full rounded border border-slate-300 bg-transparent px-2 py-1 text-sm dark:border-slate-700" />
              <div className="max-h-52 space-y-1 overflow-auto">
                {candidates.length === 0 && <p className="text-sm">Tidak ada entri yang cocok.</p>}
                {candidates.map(entry => entry.id != null && (
                  <label key={entry.id} className="flex items-center gap-2 rounded p-1 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">
                    <input type="checkbox" checked={picks.includes(entry.id)} onChange={event => {
                      const id = entry.id!;
                      const checked = event.target.checked;
                      setPicks(current => checked ? [...current, id] : current.filter(pick => pick !== id));
                    }} />
                    {entry.name} <span className="text-xs text-slate-500">{getCategoryLabel(entry.category, categories)}</span>
                  </label>
                ))}
              </div>
              <button type="button" disabled={validPicks.length === 0} onClick={() => void save(validPicks, true)}
                className="rounded bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50">
                {busy ? 'Menyimpan…' : `Tambahkan (${validPicks.length})`}
              </button>
            </>
          )}
        </fieldset>
      )}
      {error && <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {confirmation && <ConfirmDialog open busy={busy} tone="default" title="Ubah anggota pada beberapa faksi?"
        message={`Perubahan anggota ${faction.name} juga berlaku untuk ${shared.map(other => other.name).join(', ')} karena faksi tersebut memakai tag yang sama.`}
        onCancel={() => setConfirmation(undefined)}
        onConfirm={() => void save(confirmation.ids, confirmation.enabled, true)} />}
      {members.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada anggota.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {members.map(member => (
            <li key={member.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 pl-1.5 pr-1 text-sm dark:border-slate-700 dark:bg-slate-800">
              <button type="button" onClick={() => onOpenEntry(member.id!)} className="flex min-w-0 items-center gap-1.5 rounded-full py-1 font-medium hover:underline">
                <FactionThumbnail entryId={member.id} fit="cover" className="size-6 rounded-full"
                  fallback={<CategoryIcon category={member.category} categories={categories} size={14} />} />
                <span className="truncate">{member.name}</span>
              </button>
              <button disabled={busy} onClick={() => void save([member.id!], false)}
                aria-label={`Lepas ${member.name} dari ${faction.name}`} className="grid size-8 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950">
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
