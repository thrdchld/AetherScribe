import { useId, useRef, useState } from 'react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import { getCategoryLabel, type CategoryDef } from '@/src/lib/codexCategories';
import { createFaction } from '@/src/services/factionOperations';
import type { CodexEntry } from '@/src/types';

interface Props {
  projectId: number;
  entries: CodexEntry[];
  categories: CategoryDef[];
  onClose: () => void;
  onSaved: (id: number) => void;
}

export function CreateFactionDialog({ projectId, entries, categories, onClose, onSaved }: Props) {
  const titleId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const saving = useRef(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const query = name.trim().toLocaleLowerCase('id');
  const matches = query ? entries.filter(entry => entry.name.trim().toLocaleLowerCase('id') === query) : [];

  async function save(input: Parameters<typeof createFaction>[1]) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      onSaved(await createFaction(projectId, input));
    } catch {
      setError('Faksi belum tersimpan. Silakan coba lagi.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <ModalDialog titleId={titleId} initialFocus={nameRef} onClose={onClose} busy={busy} className="max-w-md rounded-2xl">
      <form onSubmit={event => {
        event.preventDefault();
        if (query) void save({ name });
      }} className="space-y-4 bg-white p-5 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
        <h2 id={titleId} className="text-lg font-bold">Buat faksi atau kelompok</h2>
        <label className="block text-sm">
          Nama faksi atau kelompok
          <input ref={nameRef} value={name} onChange={event => setName(event.target.value)} disabled={busy}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-transparent px-3 py-2 dark:border-slate-700" />
        </label>
        {matches.length > 0 && (
          <div className="max-h-[40dvh] space-y-1 overflow-auto">
            <p className="text-sm font-semibold">Entri Codex dengan nama yang sama</p>
            {matches.map(entry => entry.id != null && (
              <button key={entry.id} type="button" disabled={busy} onClick={() => void save({ entryId: entry.id! })}
                className="block w-full rounded-lg bg-slate-100 p-2 text-left text-sm dark:bg-slate-800">
                <span className="block font-semibold">{entry.factionTag ? 'Buka' : 'Gunakan'} {entry.name}</span>
                <span>{getCategoryLabel(entry.category, categories)}</span>
                {entry.description && <span className="ml-2 line-clamp-2 text-xs">{entry.description}</span>}
              </button>
            ))}
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-3 py-2 text-sm">Batal</button>
          <button type="submit" disabled={busy || !query} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm text-white disabled:opacity-50">
            {busy ? 'Menyimpan…' : matches.length > 0 ? 'Buat entri baru' : 'Buat'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
