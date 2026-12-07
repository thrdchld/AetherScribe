import { useId, useRef, useState } from 'react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import { findCodexResults } from '@/src/lib/globalSearch';
import type { CodexEntry } from '@/src/types';

export function FactionSearchDialog({ entries, onClose, onSelect }: {
  entries: CodexEntry[];
  onClose: () => void;
  onSelect: (id: number) => void;
}) {
  const [query, setQuery] = useState('');
  const titleId = useId();
  const input = useRef<HTMLInputElement>(null);
  const found = query.trim() ? findCodexResults(entries, query.trim(), false) : [];
  return (
    <ModalDialog titleId={titleId} initialFocus={input} onClose={onClose} closeOnBackdrop className="max-w-md rounded-xl">
      <div className="space-y-3 bg-white p-4 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="font-semibold">Cari faksi di Kanvas</h2>
          <button type="button" onClick={onClose} className="rounded px-2 py-1 text-sm">Tutup</button>
        </div>
        <input ref={input} type="search" aria-label="Nama atau alias faksi" placeholder="Nama atau alias faksi…" value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && found[0]) {
              event.preventDefault();
              onSelect(found[0].id);
            }
          }}
          className="w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm dark:border-slate-700" />
        {query.trim() && (found.length ? (
          <ul className="max-h-[45dvh] space-y-1 overflow-auto">
            {found.map(({ entry, id }) => (
              <li key={id}>
                <button type="button" onClick={() => onSelect(id)}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium [overflow-wrap:anywhere] hover:bg-indigo-50 dark:hover:bg-indigo-950">
                  {entry.name}
                </button>
              </li>
            ))}
          </ul>
        ) : <p role="status" className="text-sm text-slate-600 dark:text-slate-300">Tidak ada faksi yang cocok.</p>)}
      </div>
    </ModalDialog>
  );
}
