import { useId, type ReactNode } from 'react';
import { ArrowUp, Paperclip, Square } from 'lucide-react';
import { MAX_WORKSHOP_SOURCES } from '@/src/lib/workshopSources';

export function WorkshopComposer({ value, onChange, disabled, canSend, generating, onSend, onStop, attachment, context, children }: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  canSend: boolean;
  generating: boolean;
  onSend: () => void;
  onStop: () => void;
  attachment?: { count: number; disabled: boolean; open: () => void };
  context: string;
  children: ReactNode;
}) {
  const inputId = useId();
  return (
    <form aria-label="Tulis pesan Lokakarya" onSubmit={event => { event.preventDefault(); onSend(); }}
      className="shrink-0 border-t border-[var(--border-primary)] bg-[var(--bg-secondary)] p-3 sm:px-5 sm:py-4">
      <div className="mx-auto max-w-3xl space-y-1.5">
        <div className="min-w-0 rounded-2xl border border-[var(--border-primary)] bg-background px-2 pb-2 focus-within:border-indigo-500">
          <label htmlFor={inputId} className="sr-only">Pesan</label>
          <textarea id={inputId} rows={2} value={value} disabled={disabled} onChange={event => onChange(event.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onSend();
            }}
            placeholder="Diskusikan entitas ini dengan AI..."
            className="block max-h-36 min-h-16 w-full resize-y rounded-xl bg-transparent px-2 py-2.5 text-base text-foreground placeholder:text-slate-500 focus-visible:ring-0 focus-visible:ring-offset-0 dark:placeholder:text-slate-400 sm:text-sm"
          />
          {children}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-1.5">
            {attachment && (
              <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                <button type="button" aria-haspopup="dialog" disabled={attachment.disabled || attachment.count >= MAX_WORKSHOP_SOURCES}
                  onClick={attachment.open}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
                  <Paperclip size={15} aria-hidden="true" /> Lampirkan rujukan
                </button>
                {attachment.count >= MAX_WORKSHOP_SOURCES && <p className="px-2 text-xs text-slate-600 dark:text-slate-300">Maksimal {MAX_WORKSHOP_SOURCES} rujukan.</p>}
              </div>
            )}
            {generating ? (
              <button type="button" onClick={onStop} aria-label="Hentikan generasi" title="Hentikan generasi"
                className="ml-auto grid size-10 shrink-0 place-items-center rounded-xl bg-red-700 text-white hover:bg-red-800">
                <Square size={15} fill="currentColor" aria-hidden="true" />
              </button>
            ) : (
              <button type="submit" disabled={!canSend} aria-label="Kirim pesan" title="Kirim pesan"
                className="ml-auto grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-slate-400 disabled:opacity-70 dark:bg-indigo-500 dark:hover:bg-indigo-600 dark:disabled:bg-slate-600">
                <ArrowUp size={19} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <p className="px-1 text-xs text-slate-600 dark:text-slate-300">{context}</p>
      </div>
    </form>
  );
}
