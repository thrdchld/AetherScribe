import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ListOrdered, Pencil } from 'lucide-react';
import { saveChapterPlan } from '@/src/services/chapterOperations';

interface ChapterPlanProps {
  chapterId: number;
  points?: string[];
  inEditor?: boolean;
}

export function ChapterPlan({ chapterId, points = [], inEditor = false }: ChapterPlanProps) {
  const [expanded, setExpanded] = useState(inEditor);
  const [draft, setDraft] = useState<{ original: string[]; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(previous: string[], next: string[]) {
    setSaving(true);
    setError('');
    try {
      await saveChapterPlan(chapterId, previous, next);
      setDraft(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Rencana belum tersimpan.');
    } finally {
      setSaving(false);
    }
  }

  function move(index: number, offset: number) {
    const next = [...points];
    const target = index + offset;
    [next[index], next[target]] = [next[target], next[index]];
    void save(points, next);
  }

  return (
    <section aria-label="Rencana Bab" className="min-w-0 text-sm text-slate-700 dark:text-slate-200">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 py-1.5 font-semibold">
        <ListOrdered size={16} aria-hidden /> Rencana Bab
        {points.length > 0 && <span className="text-xs font-normal">{points.length}</span>}
        <ChevronDown size={14} className={expanded ? 'ml-auto rotate-180' : 'ml-auto'} />
      </button>
      {expanded && (
        <div className="py-2">
          {draft ? (
            <form onSubmit={event => {
              event.preventDefault();
              void save(draft.original, draft.text.split('\n').map(line => line.trim()).filter(Boolean));
            }}>
              <label className="block text-xs">Tulis satu kejadian per baris
                <textarea autoFocus rows={5} disabled={saving} value={draft.text}
                  onChange={event => setDraft({ ...draft, text: event.target.value })}
                  className="mt-1 w-full rounded border bg-transparent p-2 text-sm" />
              </label>
              <div className="mt-2 flex gap-3">
                <button type="submit" disabled={saving} className="rounded bg-indigo-600 px-3 py-1 text-white">Simpan rencana</button>
                <button type="button" disabled={saving} onClick={() => { setDraft(null); setError(''); }}>Batal</button>
              </div>
            </form>
          ) : (
            <>
              <ol className="list-decimal space-y-2 pl-5">
                {points.map((point, index) => (
                  <li key={index}>
                    <div className="flex items-start gap-1">
                      <span className="min-w-0 flex-1 break-words">{point}</span>
                      {points.length > 1 && <div className="flex shrink-0">
                        <button type="button" aria-label={`Naikkan poin ${index + 1}`} disabled={saving || index === 0}
                          onClick={() => move(index, -1)} className="rounded p-1 disabled:opacity-25"><ArrowUp size={14} /></button>
                        <button type="button" aria-label={`Turunkan poin ${index + 1}`} disabled={saving || index === points.length - 1}
                          onClick={() => move(index, 1)} className="rounded p-1 disabled:opacity-25"><ArrowDown size={14} /></button>
                      </div>}
                    </div>
                  </li>
                ))}
              </ol>
              <button type="button" disabled={saving} className="mt-1 inline-flex items-center gap-2 py-1 text-indigo-600 dark:text-indigo-300"
                onClick={() => { setDraft({ original: points, text: points.join('\n') }); setError(''); }}>
                <Pencil size={14} /> {points.length ? 'Ubah rencana' : 'Susun rencana'}
              </button>
            </>
          )}
          {error && <p role="alert" className="mt-1 text-rose-600">{error}</p>}
        </div>
      )}
    </section>
  );
}
