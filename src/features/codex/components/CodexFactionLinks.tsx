import { useRef, useState } from 'react';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useDeleteConfirmation } from '@/src/hooks/useDeleteConfirmation';
import { factionsOfEntry } from '@/src/lib/factions';
import { cn } from '@/src/lib/utils';
import { createFaction, deactivateFaction } from '@/src/services/factionOperations';
import type { CodexEntry } from '@/src/types';

const linkClass = 'rounded px-1 text-indigo-700 underline underline-offset-2 dark:text-indigo-300';

export function CodexFactionLinks({ entry, entries, manage = false, referenceOnly = false, className }: {
  entry: CodexEntry;
  entries: readonly CodexEntry[];
  manage?: boolean;
  referenceOnly?: boolean;
  className?: string;
}) {
  const { openFaction } = useNavigation();
  const { requestDelete, deleteDialog } = useDeleteConfirmation();
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (entry.id == null) return null;
  const id = entry.id;
  const active = !!entry.factionTag?.trim();
  const memberships = factionsOfEntry(entry, entries);

  async function activate() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await createFaction(entry.projectId, { entryId: id });
      await openFaction(id);
    } catch {
      setError('Status faksi belum dapat disimpan. Silakan coba lagi.');
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  if (memberships.length === 0 && (referenceOnly || (!active && !manage))) return null;

  return (
    <div className={cn('space-y-2 text-sm [overflow-wrap:anywhere]', className)}>
      {deleteDialog}
      {memberships.length > 0 && <div className="flex flex-wrap items-center gap-1">
        <span className="font-semibold">Anggota dari</span>
        {referenceOnly ? <span>{memberships.map(faction => faction.name).join(', ')}</span> : memberships.map(faction => (
          <button key={faction.id} className={linkClass} onClick={() => void openFaction(faction.id!)}>{faction.name}</button>
        ))}
      </div>}
      {!referenceOnly && (active || manage) && <div className="flex flex-wrap gap-2">
        {active ? (
          <button className={linkClass} onClick={() => void openFaction(id)}>Kelola anggota dan hubungan</button>
        ) : (
          <button className={linkClass} disabled={busy} onClick={() => void activate()}>{busy ? 'Menyimpan…' : 'Jadikan faksi'}</button>
        )}
        {active && manage && (
          <button className="rounded px-1 text-slate-600 underline dark:text-slate-300" onClick={() => requestDelete({
            title: 'Lepas status faksi?',
            message: `${entry.name} akan keluar dari Daftar, Kanvas, dan filter faksi Atlas. Jika dijadikan faksi lagi, pilih ulang anggotanya. Entri dan catatan hubungan tetap tersedia di Codex.`,
            confirmLabel: 'Lepas status faksi',
            run: () => deactivateFaction(entry.projectId, id),
          })}>Lepas status faksi</button>
        )}
      </div>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
