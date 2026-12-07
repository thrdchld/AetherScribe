import { useRef } from 'react';
import { ListFilter } from 'lucide-react';
import { getRelationshipLabel } from '@/src/features/codex/relationshipTypes';
import { styleOf } from '@/src/features/lore/relationshipStyles';

export function FactionRelationFilter({ types, hiddenTypes, onChange }: {
  types: string[];
  hiddenTypes: ReadonlySet<string>;
  onChange: (types: Set<string>) => void;
}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const hiddenCount = types.filter(type => hiddenTypes.has(type)).length;
  return (
    <details ref={menu} onKeyDown={event => {
      if (event.key !== 'Escape' || !menu.current?.open) return;
      event.preventDefault();
      event.stopPropagation();
      menu.current.open = false;
      menu.current.querySelector('summary')?.focus();
    }}>
      <summary className="flex min-h-8 cursor-pointer list-none items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
        <ListFilter size={14} /> Filter hubungan
        {hiddenCount > 0 && <span className="rounded bg-indigo-100 px-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{types.length - hiddenCount}/{types.length}</span>}
      </summary>
      <div className="absolute inset-x-2 top-full z-20 mt-1.5 max-w-72 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
        <fieldset className="space-y-1">
          <legend className="mb-1 font-semibold">Jenis hubungan yang tampil</legend>
          <div className="max-h-48 overflow-auto">
            {types.length === 0 && <p className="text-slate-600 dark:text-slate-300">Belum ada hubungan antar-faksi.</p>}
            {types.map(type => (
              <label key={type} className="flex min-h-8 items-center gap-2 rounded px-1 hover:bg-slate-50 dark:hover:bg-slate-800">
                <input type="checkbox" checked={!hiddenTypes.has(type)} onChange={event => {
                  const next = new Set(hiddenTypes);
                  if (event.target.checked) next.delete(type);
                  else next.add(type);
                  onChange(next);
                }} />
                <span aria-hidden="true" style={{ backgroundColor: styleOf(type).hex }} className="size-2.5 rounded-full" />
                {getRelationshipLabel(type, true)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-2 flex flex-wrap justify-between gap-1">
          <button type="button" onClick={() => onChange(new Set(types))} disabled={hiddenCount === types.length}
            className="rounded px-2 py-1 font-medium text-indigo-700 disabled:opacity-50 dark:text-indigo-300">Kosongkan pilihan</button>
          <button type="button" onClick={() => onChange(new Set())} disabled={!hiddenCount}
            className="rounded px-2 py-1 font-medium text-indigo-700 disabled:opacity-50 dark:text-indigo-300">Tampilkan semua</button>
          <button type="button" className="rounded px-2 py-1" onClick={() => {
            if (!menu.current) return;
            menu.current.open = false;
            menu.current.querySelector('summary')?.focus();
          }}>Tutup filter</button>
        </div>
      </div>
    </details>
  );
}
