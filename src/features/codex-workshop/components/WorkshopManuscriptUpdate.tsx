import { useEffect, useId, useRef, useState } from 'react';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/src/db';
import { useAvailableProviders } from '@/src/hooks/useAvailableProviders';
import { useChapterList } from '@/src/hooks/useChapterQueries';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useToast } from '@/src/hooks/useToast';
import { readChapter, readProjectChapters } from '@/src/services/chapterQueries';
import { cancelAI, suggestWorkshopUpdates, type WorkshopSuggestion } from '@/src/services/ai';
import { updateCodexEntry } from '@/src/services/codexOperations';
import { invalidateContextCache } from '@/src/services/contextEngine';
import { buildRelationshipGraph } from '@/src/lib/loreFormat';
import { MAX_WORKSHOP_EXCERPT, MAX_WORKSHOP_SOURCES, type WorkshopChapterSources, type WorkshopScanRequest } from '@/src/lib/workshopSources';

type ScanResponse = { chapters: WorkshopChapterSources[] } | { error: true };

function scanSources(request: WorkshopScanRequest, signal: AbortSignal): Promise<WorkshopChapterSources[]> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('../../../workers/workshopSourcesWorker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      signal.removeEventListener('abort', cancel);
    };
    const cancel = () => {
      cleanup();
      reject(signal.reason);
    };
    const fail = () => {
      cleanup();
      reject(new Error('Cuplikan naskah gagal diperiksa.'));
    };
    signal.addEventListener('abort', cancel, { once: true });
    worker.onerror = fail;
    worker.onmessage = ({ data }: MessageEvent<ScanResponse>) => {
      if ('error' in data) return fail();
      cleanup();
      resolve(data.chapters);
    };
    worker.postMessage(request);
  });
}

const fieldClass = 'rounded-md border border-(--border-primary) bg-background px-3 py-2 text-sm';
const secondaryClass = 'rounded-md border border-(--border-primary) px-3 py-2 text-sm font-medium hover:bg-(--bg-tertiary) disabled:opacity-50';
const primaryClass = 'rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';

export function WorkshopManuscriptUpdate({ projectId, entryId, onDiscuss }: {
  projectId: number;
  entryId: number;
  onDiscuss: () => void;
}) {
  const { closeWorkshop } = useNavigation();
  const { toast } = useToast();
  const entry = useLiveQuery(async () => {
    const row = await db.codex.get(entryId);
    return row?.projectId === projectId ? row : null;
  }, [entryId, projectId]);
  const chapterList = useChapterList(projectId);
  const { availableProviders, selectedProvider, setSelectedProvider, providerNotice, canUseSelectedProvider } = useAvailableProviders();
  const [chapters, setChapters] = useState<WorkshopChapterSources[]>();
  const [selected, setSelected] = useState<string[]>([]);
  const [manualChapter, setManualChapter] = useState('');
  const [manualText, setManualText] = useState('');
  const [includeSecret, setIncludeSecret] = useState(false);
  const [review, setReview] = useState<{ base: string; items: Array<WorkshopSuggestion & { accepted: boolean }> }>();
  const [busy, setBusy] = useState<'scan' | 'manual' | 'analysis' | 'save'>();
  const [error, setError] = useState('');
  const operation = useRef<AbortController | null>(null);
  const abortKey = `workshop-update-${useId()}`;
  useEffect(() => () => {
    operation.current?.abort();
    cancelAI(abortKey);
  }, [abortKey]);

  const run = async (action: NonNullable<typeof busy>, work: (signal: AbortSignal) => Promise<void>) => {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(action);
    setError('');
    try {
      await work(controller.signal);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Terjadi kesalahan di Lokakarya.');
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(undefined);
    }
  };

  const sources = chapters?.flatMap(chapter => chapter.sources).filter(source => selected.includes(source.id)) ?? [];
  const foundCount = chapters?.filter(chapter => chapter.mentions > 0).length ?? 0;
  const selectedChapterCount = new Set(sources.map(source => source.chapterId)).size;
  const draft = review?.items.filter(item => item.accepted && item.text.trim()).map(item => item.text.trim()) ?? [];
  const preview = [review?.base.trimEnd(), ...draft].filter(Boolean).join('\n\n');

  const collect = () => run('scan', async signal => {
    if (!entry) return;
    const rows = await readProjectChapters(projectId, 'manuscript');
    const found = await scanSources({
      names: [entry.name, ...(entry.aliases || [])],
      chapters: rows.flatMap(row => row.id === undefined ? [] : [{ id: row.id, title: row.title, content: row.content }]),
    }, signal);
    setChapters(found);
    const defaults = found.length <= MAX_WORKSHOP_SOURCES ? found
      : Array.from({ length: MAX_WORKSHOP_SOURCES }, (_, index) =>
        found[Math.round(index * (found.length - 1) / (MAX_WORKSHOP_SOURCES - 1))]);
    setSelected(defaults.map(chapter => chapter.sources[0].id));
    setReview(undefined);
  });

  const addManual = () => run('manual', async signal => {
    const id = Number(manualChapter);
    const row = await readChapter(id);
    if (!row || row.projectId !== projectId) throw new Error('Bab rujukan tidak tersedia.');
    const [found] = await scanSources({
      names: [],
      chapters: [{ id, title: row.title, content: row.content }],
      manual: { chapterId: id, text: manualText },
    }, signal);
    if (!found) throw new Error('Cuplikan tidak ditemukan. Tempel potongan teks persis dari bab pilihan.');
    const source = found.sources[0];
    setChapters(previous => {
      const existing = previous?.find(chapter => chapter.chapterId === id);
      if (!existing) return [...(previous ?? []), found];
      return previous?.map(chapter => chapter === existing
        ? { ...chapter, sources: [...chapter.sources.filter(item => item.id !== source.id), source] }
        : chapter);
    });
    setSelected(previous => previous.includes(source.id) || previous.length >= MAX_WORKSHOP_SOURCES ? previous : [...previous, source.id]);
    setReview(undefined);
    setManualText('');
  });

  const analyze = () => run('analysis', async signal => {
    if (!entry || !sources.length || !canUseSelectedProvider()) return;
    const relations = (await db.relationships.where('projectId').equals(projectId).toArray())
      .filter(relation => relation.sourceId === entryId || relation.targetId === entryId);
    const relatedIds = [...new Set(relations.flatMap(relation => [relation.sourceId, relation.targetId]))];
    const relatedEntries = (await db.codex.bulkGet(relatedIds)).filter(row => row?.projectId === projectId);
    signal.throwIfAborted();
    const items = await suggestWorkshopUpdates({
      provider: selectedProvider,
      abortKey,
      entry: { name: entry.name, category: entry.category, aliases: entry.aliases ?? [], description: entry.description.slice(0, 6000) },
      relationships: buildRelationshipGraph(relations, relatedEntries).slice(0, 3000),
      secret: includeSecret ? entry.secret?.slice(0, 3000) : undefined,
      sources,
    });
    signal.throwIfAborted();
    setReview({ base: entry.description, items: items.map(item => ({ ...item, accepted: false })) });
  });

  const save = () => run('save', async () => {
    if (!review || !draft.length) return;
    await db.transaction('rw', db.codex, async () => {
      const latest = await db.codex.get(entryId);
      if (!latest || latest.projectId !== projectId) throw new Error('Entri Codex sudah tidak tersedia.');
      if (latest.description !== review.base) throw new Error('Deskripsi Codex sudah berubah. Analisis ulang sebelum menyimpan.');
      await updateCodexEntry(entryId, { description: preview });
    });
    void invalidateContextCache().catch(() => {});
    toast.success('Deskripsi entri Codex diperbarui.');
    closeWorkshop();
  });

  const updateItem = (index: number, patch: { text?: string; accepted?: boolean }) => {
    setReview(previous => previous && {
      ...previous,
      items: previous.items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item),
    });
  };

  return (
    <section className="absolute inset-0 z-20 flex min-h-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-(--border-primary) p-3">
        <button type="button" onClick={closeWorkshop} disabled={busy === 'save'} className={secondaryClass}>
          <ArrowLeft size={15} className="mr-1 inline" /> Kembali
        </button>
        <h2 className="min-w-0 flex-1 break-words font-semibold">Lokakarya Codex{entry ? ` · ${entry.name}` : ''}</h2>
        <button type="button" onClick={onDiscuss} disabled={!!busy} className={secondaryClass}>Diskusi bebas</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Perbarui dari naskah</h3>
            <p className="text-sm text-(--text-secondary)">Temukan informasi baru dari naskah, periksa kutipannya, lalu pilih tambahan untuk deskripsi entri ini.</p>
            <button type="button" disabled={!entry || !!busy} onClick={() => void collect()} className={primaryClass}>
              {chapters ? 'Cari ulang kemunculan' : 'Kumpulkan informasi dari naskah'}
            </button>
          </div>

          {entry === null && <p role="alert">Entri Codex tidak tersedia.</p>}
          {error && <p role="alert" className="rounded-md border border-red-300 p-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
          {busy && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin" />
            {{ scan: 'Mencari kemunculan di naskah…', manual: 'Memeriksa cuplikan…', analysis: 'Menyusun usulan dari cuplikan…', save: 'Menyimpan ke Codex…' }[busy]}
          </p>}

          {chapters && (
            <fieldset disabled={!!busy} className="min-w-0 space-y-3">
              <legend className="font-semibold">Sumber naskah</legend>
              <p className="text-sm text-(--text-secondary)">{foundCount} bab ditemukan dari nama dan alias. {sources.length} dari maksimal {MAX_WORKSHOP_SOURCES} cuplikan dipilih dari {selectedChapterCount} bab untuk dikirim.</p>
              {chapters.length > 0 && <div className="max-h-80 space-y-1 overflow-y-auto rounded-lg border border-(--border-primary) p-2">
                {chapters.map(chapter => (
                  <details key={chapter.chapterId} className="rounded-md border border-(--border-primary) px-2 py-1.5">
                    <summary className="cursor-pointer break-words text-sm font-medium">{chapter.title}{chapter.mentions > 0 && ` · ${chapter.mentions} kemunculan`} · {chapter.sources.filter(source => selected.includes(source.id)).length} dipilih</summary>
                    {chapter.sources.map((source, index) => (
                      <label key={source.id} className="mt-2 flex items-start gap-2 rounded-md bg-(--bg-tertiary) p-2 text-sm">
                        <input type="checkbox" checked={selected.includes(source.id)} disabled={!selected.includes(source.id) && sources.length >= MAX_WORKSHOP_SOURCES}
                          onChange={event => setSelected(event.target.checked ? [...selected, source.id] : selected.filter(id => id !== source.id))} />
                        <span className="min-w-0 break-words"><span className="block text-xs font-semibold">{source.id.endsWith('-manual') ? 'Cuplikan manual' : `Cuplikan ${index + 1}`}</span>{source.text}</span>
                      </label>
                    ))}
                  </details>
                ))}
              </div>}
              <details className="rounded-lg border border-(--border-primary) p-3">
                <summary className="cursor-pointer text-sm font-medium">Tambahkan cuplikan manual</summary>
                <div className="mt-2 grid gap-2">
                  <select aria-label="Bab cuplikan manual" value={manualChapter} onChange={event => setManualChapter(event.target.value)} className={fieldClass}>
                    <option value="">Pilih bab</option>
                    {chapterList?.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title || 'Bab tanpa judul'}</option>)}
                  </select>
                  <textarea aria-label="Teks cuplikan manual" placeholder="Tempel kutipan persis dari bab pilihan" value={manualText} maxLength={MAX_WORKSHOP_EXCERPT} onChange={event => setManualText(event.target.value)} rows={3} className={fieldClass} />
                  <button type="button" disabled={!manualChapter || !manualText.trim()} onClick={() => void addManual()} className={secondaryClass}>Tambahkan cuplikan</button>
                </div>
              </details>
              <p className="text-sm text-(--text-secondary)">AI juga menerima deskripsi entri saat ini dan relasi langsung yang tercatat. Deskripsi dibatasi 6.000 karakter dan relasi 3.000 karakter.</p>
              {entry?.secret?.trim() && <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={includeSecret} onChange={event => setIncludeSecret(event.target.checked)} /> Sertakan rahasia penulis sebagai acuan
              </label>}
              {availableProviders.length > 1 && <label className="flex flex-wrap items-center gap-2 text-sm">
                Penyedia AI
                <select value={selectedProvider} onChange={event => setSelectedProvider(event.target.value)} className={fieldClass}>
                  {availableProviders.map(provider => <option key={provider} value={provider}>{provider === 'google' ? 'Gemini' : provider}</option>)}
                </select>
              </label>}
              {providerNotice && <p className="text-sm text-(--text-secondary)">{providerNotice}</p>}
              <button type="button" disabled={!sources.length || !canUseSelectedProvider()} onClick={() => void analyze()} className={primaryClass}>Analisis cuplikan terpilih</button>
            </fieldset>
          )}

          {review && (
            <fieldset disabled={!!busy} className="min-w-0 space-y-3">
              <legend className="font-semibold">Usulan berbasis naskah</legend>
              {review.items.length === 0 && <p className="text-sm text-(--text-secondary)">Tidak ada usulan dengan kutipan yang bisa diverifikasi dari cuplikan terpilih.</p>}
              {review.items.map((item, index) => (
                <article key={index} className="space-y-2 rounded-lg border border-(--border-primary) p-3">
                  <p className="text-sm font-semibold">{item.source.title}</p>
                  <blockquote className="border-l-2 border-indigo-400 pl-3 text-sm italic">{item.quote}</blockquote>
                  <textarea rows={2} aria-label={`Teks usulan ${index + 1}`} value={item.text} onChange={event => updateItem(index, { text: event.target.value })} className={`${fieldClass} w-full`} />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={item.accepted} onChange={event => updateItem(index, { accepted: event.target.checked })} /> Masukkan usulan {index + 1} ke draf
                  </label>
                </article>
              ))}
              {draft.length > 0 && (
                <details className="rounded-lg border border-(--border-primary) p-3">
                  <summary className="cursor-pointer text-sm font-medium">Pratinjau deskripsi yang akan disimpan</summary>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm">{preview}</p>
                </details>
              )}
              <button type="button" disabled={!draft.length} onClick={() => void save()} className={primaryClass}>Simpan ke Codex</button>
            </fieldset>
          )}
        </div>
      </div>
    </section>
  );
}
