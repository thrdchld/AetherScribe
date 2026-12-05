import { useEffect, useId, useRef, useState } from 'react';
import { ModalDialog } from '@/src/components/common/ModalDialog';
import { db } from '@/src/db';
import { useChapterList } from '@/src/hooks/useChapterQueries';
import { useOptimizedLiveQuery } from '@/src/hooks/useOptimizedLiveQuery';
import { MAX_WORKSHOP_SOURCES, type WorkshopEvidenceExcerpt } from '@/src/lib/workshopSources';
import { scanWorkshopSources } from '@/src/lib/workshopSourcesClient';
import { readChapter } from '@/src/services/chapterQueries';
import { workshopReferenceKey, type WorkshopReference } from '@/src/features/codex-workshop/workshopReferences';

const field = 'w-full rounded-md border border-slate-300 bg-background px-2 py-2 text-sm dark:border-slate-700';
const button = 'shrink-0 rounded-md border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800';

export function WorkshopReferencePicker({ projectId, references, onPick, onClose }: {
  projectId: number;
  references: WorkshopReference[];
  onPick: (reference: WorkshopReference) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const codex = useOptimizedLiveQuery(async () => (
    await db.codex.where('projectId').equals(projectId).sortBy('name')
  ).flatMap(({ id, name, aliases }) => id === undefined ? [] : [{ id, name, aliases: aliases ?? [] }]), [projectId]);
  const chapters = useChapterList(projectId);
  const [codexQuery, setCodexQuery] = useState('');
  const [codexId, setCodexId] = useState<number>();
  const [chapterId, setChapterId] = useState<number>();
  const [quoteQuery, setQuoteQuery] = useState('');
  const [request, setRequest] = useState<{ id: number; query: string }>();
  const [result, setResult] = useState<{
    request: NonNullable<typeof request>;
    quotes: WorkshopEvidenceExcerpt[];
    revision?: number;
    error?: string;
  }>();
  const selectedCodex = codex?.find(entry => entry.id === codexId);
  const chapter = chapters?.find(row => row.id === chapterId);
  const chapterName = chapter?.title.trim() || 'Bab tanpa judul';
  const term = codexQuery.trim().toLocaleLowerCase('id');
  const codexChoices = codex?.filter(entry => [entry.name, ...entry.aliases]
    .some(value => value.toLocaleLowerCase('id').includes(term)));
  const disabled = (reference: WorkshopReference) => references.length >= MAX_WORKSHOP_SOURCES ||
    references.some(item => workshopReferenceKey(item) === workshopReferenceKey(reference));
  const codexReference = selectedCodex && { kind: 'codex' as const, id: selectedCodex.id, title: selectedCodex.name };
  const chapterReference = chapter && { kind: 'chapter' as const, id: chapter.id, title: chapterName };
  const displayed = result?.request === request ? result : undefined;

  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const find = async () => {
      try {
        const saved = await readChapter(request.id);
        if (saved?.projectId !== projectId) throw new Error('Bab sudah tidak tersedia.');
        const [match] = await scanWorkshopSources({
          names: [],
          chapters: [{ id: request.id, title: saved.title, content: saved.content }],
          evidence: { mode: 'search', search: request.query },
        }, controller.signal);
        if (!controller.signal.aborted) {
          setResult({ request, quotes: match?.sources ?? [], revision: saved.lastModified });
        }
      } catch {
        if (!controller.signal.aborted) setResult({ request, quotes: [], error: 'Kutipan bab gagal dibaca.' });
      }
    };
    void find();
    return () => controller.abort();
  }, [request, projectId]);

  return (
    <ModalDialog titleId={titleId} initialFocus={closeRef} onClose={onClose} className="max-w-xl" closeOnBackdrop>
      <div className="flex max-h-[85dvh] flex-col overflow-hidden rounded-xl border border-slate-200 bg-background dark:border-slate-800">
        <header className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 id={titleId} className="font-semibold">Lampirkan rujukan</h2>
          <button type="button" ref={closeRef} onClick={onClose} className={button}>Tutup</button>
        </header>
        <div className="space-y-5 overflow-y-auto px-4 py-3 text-sm">
          <div className="space-y-2">
            <label className="block space-y-1">
              <span>Cari Codex</span>
              <input type="search" value={codexQuery} className={field}
                onChange={event => { setCodexQuery(event.target.value); setCodexId(undefined); }} />
            </label>
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-40 flex-1 space-y-1">
                <span>Entri Codex</span>
                <select className={field} value={codexId ?? ''} onChange={event => setCodexId(Number(event.target.value) || undefined)}>
                  <option value="">Pilih entri</option>
                  {codexChoices?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <button type="button" className={button} disabled={!codexReference || disabled(codexReference)}
                onClick={() => codexReference && onPick(codexReference)}>Lampirkan Codex</button>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-end gap-2">
              <label className="min-w-40 flex-1 space-y-1">
                <span>Bab rujukan</span>
                <select className={field} value={chapterId ?? ''} onChange={event => {
                  setChapterId(Number(event.target.value) || undefined);
                  setRequest(undefined);
                  setQuoteQuery('');
                }}>
                  <option value="">Pilih bab</option>
                  {chapters?.map(row => <option key={row.id} value={row.id}>{row.title.trim() || 'Bab tanpa judul'}</option>)}
                </select>
              </label>
              <button type="button" className={button} disabled={!chapterReference || disabled(chapterReference)}
                onClick={() => chapterReference && onPick(chapterReference)}>Lampirkan bab</button>
            </div>
            {chapter && <>
              <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                setRequest({ id: chapter.id, query: quoteQuery.trim() });
              }}>
                <label className="min-w-40 flex-1 space-y-1">
                  <span>Kata atau frasa dalam bab</span>
                  <input type="search" value={quoteQuery} maxLength={180} className={field}
                    onChange={event => { setQuoteQuery(event.target.value); setRequest(undefined); }} />
                </label>
                <button type="submit" className={button}>Cari kutipan</button>
              </form>
              {request && !displayed && <p role="status">Mencari kutipan…</p>}
              {displayed?.error && <p role="alert">{displayed.error}</p>}
              {displayed && !displayed.error && !displayed.quotes.length && <p>Tidak ada kutipan yang cocok.</p>}
              {displayed?.quotes.map(quote => {
                if (displayed.revision === undefined) return null;
                const reference = {
                  kind: 'quote' as const, id: quote.id, chapterId: quote.chapterId, title: quote.title,
                  revision: displayed.revision, text: quote.text,
                };
                return <article key={quote.id} className="space-y-2 rounded-md border border-slate-200 p-3 dark:border-slate-700">
                  <blockquote className="break-words border-l-2 border-indigo-300 pl-2">{quote.text}</blockquote>
                  <button type="button" className={button} disabled={disabled(reference)}
                    onClick={() => onPick(reference)}>Lampirkan kutipan</button>
                </article>;
              })}
            </>}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
