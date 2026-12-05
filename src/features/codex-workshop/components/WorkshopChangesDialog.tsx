import { useId, useRef } from 'react';
import { Check } from 'lucide-react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import type { FieldDiff } from '@/src/features/codex-workshop/hooks/useCodexWorkshop';

export function WorkshopChangesDialog({ changes, onClose, onConfirm }: {
  changes: FieldDiff[];
  onClose: () => void;
  onConfirm: () => void;
}) {
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  return (
    <ModalDialog titleId={`${id}-title`} descriptionId={`${id}-description`} initialFocus={cancelRef}
      onClose={onClose} className="max-w-xl" closeOnBackdrop>
      <div className="flex max-h-[85dvh] flex-col overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] text-foreground">
        <header className="shrink-0 border-b border-[var(--border-primary)] px-4 py-3 sm:px-5">
          <h3 id={`${id}-title`} className="text-base font-semibold">Konfirmasi perubahan</h3>
          <p id={`${id}-description`} className="mt-1 text-sm text-slate-600 dark:text-slate-300">{changes.length} kolom akan diperbarui di Codex.</p>
        </header>
        <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5">
          {changes.map(({ field, label, before, after }) => (
            <section key={field} className="rounded-xl border border-[var(--border-primary)] bg-background p-3">
              <h4 className="mb-2 text-sm font-semibold">{label}</h4>
              <dl className="grid gap-2 text-sm sm:grid-cols-2">
                <div className="min-w-0 rounded-lg bg-[var(--bg-tertiary)] p-2">
                  <dt className="mb-1 text-xs font-semibold text-slate-600 dark:text-slate-300">Sebelumnya</dt>
                  <dd className="whitespace-pre-wrap wrap-anywhere">{before || <em>Kosong</em>}</dd>
                </div>
                <div className="min-w-0 rounded-lg bg-indigo-50 p-2 dark:bg-indigo-500/15">
                  <dt className="mb-1 text-xs font-semibold text-indigo-800 dark:text-indigo-200">Sesudah</dt>
                  <dd className="whitespace-pre-wrap wrap-anywhere">{after || <em>Kosong</em>}</dd>
                </div>
              </dl>
            </section>
          ))}
        </div>
        <footer className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-[var(--border-primary)] px-4 py-3 sm:px-5">
          <button ref={cancelRef} type="button" onClick={onClose}
            className="min-h-10 rounded-xl px-3 text-sm font-semibold hover:bg-[var(--bg-tertiary)]">Batal</button>
          <button type="button" onClick={onConfirm} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white hover:bg-indigo-700">
            <Check size={15} aria-hidden="true" /> Terapkan &amp; Simpan
          </button>
        </footer>
      </div>
    </ModalDialog>
  );
}
