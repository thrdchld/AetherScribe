import { useId, useState } from 'react';
import { BookOpen, Loader2 } from 'lucide-react';
import type { useWorkshopEvidence } from '@/src/features/codex-workshop/hooks/useWorkshopEvidence';
import { MAX_WORKSHOP_SOURCES, type WorkshopEvidenceChapter } from '@/src/lib/workshopSources';

const border = 'rounded-lg border border-slate-200 dark:border-slate-700';
const button = 'min-h-9 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800';
const field = `${border} min-h-10 w-full bg-background px-2.5 py-1.5 text-sm`;

function ChapterOccurrences({ chapter }: { chapter: WorkshopEvidenceChapter }) {
  const [open, setOpen] = useState(false);
  const sentences = open ? [...new Set(chapter.sources.map(source => source.summary))] : [];
  const highlights = sentences.length <= 3 ? sentences : [
    sentences[0], sentences[Math.floor(sentences.length / 2)], sentences[sentences.length - 1],
  ];
  return (
    <details className={`${border} px-2 py-1.5`} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer break-words text-xs font-medium">
        {chapter.title} · {chapter.mentions} kemunculan
      </summary>
      {open && <div className="mt-2 space-y-2">
        <p className="text-xs font-medium">Ringkasan dari kutipan</p>
        <p className="text-sm">{highlights.join(' ')}</p>
        <details>
          <summary className="cursor-pointer text-xs font-medium">Lihat kutipan ({chapter.sources.length})</summary>
          {chapter.sources.map(source => (
            <blockquote key={source.id} className="mt-2 break-words border-l-2 border-indigo-300 pl-2 text-xs">{source.text}</blockquote>
          ))}
        </details>
      </div>}
    </details>
  );
}

export function WorkshopEvidence({ evidence }: { evidence: ReturnType<typeof useWorkshopEvidence> }) {
  const [chapterQuery, setChapterQuery] = useState('');
  const [browseOpen, setBrowseOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const chapterListId = useId();
  if (evidence.status === 'disabled' || evidence.status === 'missing') return null;

  const {
    matchedChapters, sourceChapters, previews, candidates, restriction, setRestriction, isScanning, chapterList,
    manualSources, manualChapterId, manualQuery, isSearchingManual, manualFailed,
  } = evidence;
  const chapterFilter = chapterQuery.trim().toLowerCase();
  const filteredChapters = chapterList.filter(chapter => chapter.title.toLowerCase().includes(chapterFilter));
  const selectedChapter = chapterList.find(chapter => chapter.id === manualChapterId);
  const previewChapterIds = [...new Set(previews.map(({ source }) => source.chapterId))];

  return (
    <details className="border-b border-slate-200 bg-background px-4 py-2 text-sm dark:border-slate-800" onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">
        <span className="inline-flex items-center gap-2">
          <BookOpen size={15} aria-hidden="true" />
          Kemunculan di naskah
          <span className="text-xs font-normal text-slate-600 dark:text-slate-300">
            {isScanning ? 'Memindai…' : `${previewChapterIds.length} bab untuk pesan ini`}
          </span>
        </span>
      </summary>
      {open && <div className="space-y-3 py-2">
        {isScanning ? (
          <p role="status" className="flex items-center gap-2 text-sm">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Mencari nama dan alias di naskah tersimpan…
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-slate-600 dark:text-slate-300">
              {evidence.status === 'error' ? 'Pemindaian naskah gagal.' : matchedChapters
                ? `${matchedChapters} bab memuat nama atau alias. Maksimal ${MAX_WORKSHOP_SOURCES} kutipan dipilih sesuai pertanyaan.`
                : 'Nama dan alias belum ditemukan di naskah tersimpan.'}
            </p>
            <button type="button" className={button} onClick={evidence.rescan}>Cari ulang kemunculan</button>
          </div>
        )}

        {sourceChapters.length > 0 && (
          <details className={`${border} px-3 py-2`}>
            <summary className="cursor-pointer font-medium">Batasi bab sumber</summary>
            <label className="mt-2 flex min-h-9 items-center gap-2">
              <input type="checkbox" checked={restriction !== undefined}
                onChange={event => setRestriction(event.target.checked ? previewChapterIds : undefined)} />
              Batasi pada bab pilihan
            </label>
            {restriction && <fieldset className="max-h-40 min-w-0 space-y-1 overflow-y-auto">
              <legend className="sr-only">Bab yang boleh dipakai</legend>
              {sourceChapters.map(({ chapterId, title, mentions }) => (
                <label key={chapterId} className="flex min-h-9 items-center gap-2">
                  <input type="checkbox" checked={restriction.includes(chapterId)}
                    onChange={event => setRestriction(event.target.checked ? [...restriction, chapterId] : restriction.filter(id => id !== chapterId))} />
                  <span className="min-w-0 break-words">{title}{mentions ? ` · ${mentions} kemunculan` : ' · rujukan manual'}</span>
                </label>
              ))}
            </fieldset>}
          </details>
        )}

        {previews.map(({ source, highlights, manual }) => (
          <article key={source.id} className={`${border} space-y-2 px-3 py-2`}>
            <h3 className="break-words font-semibold">{source.title}</h3>
            {evidence.relationshipQuestion && !!source.counterparts?.length && (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Tokoh lain yang disebut dalam kutipan: {source.counterparts.map(person => person.name).join(', ')}.
              </p>
            )}
            {manual && <p className="text-xs text-slate-600 dark:text-slate-300">
              Bab rujukan pilihan penulis.{!source.hasMention && ' Hubungan entitas dengan cuplikan perlu ditafsirkan dari konteks.'}
            </p>}
            <div className="space-y-1">
              <h4 className="text-xs font-medium text-slate-600 dark:text-slate-300">Ringkasan dari kutipan</h4>
              {highlights.map(highlight => <blockquote key={highlight} className="break-words border-l-2 border-indigo-300 pl-2 text-xs">
                {highlight}
              </blockquote>)}
            </div>
            <details>
              <summary className="cursor-pointer text-xs font-medium text-indigo-700 dark:text-indigo-300">Lihat kutipan yang akan dikirim</summary>
              <blockquote className="mt-2 break-words border-l-2 border-indigo-300 pl-2 text-sm">{source.text}</blockquote>
            </details>
            {manual && <button type="button" className={button} onClick={() => evidence.removeManual(source.chapterId)}>Lepas kutipan pilihan</button>}
          </article>
        ))}

        {candidates.length > 0 && (
          <details className={`${border} px-3 py-2`} onToggle={event => setBrowseOpen(event.currentTarget.open)}>
            <summary className="cursor-pointer font-medium">Telusuri semua bab yang menyebut entitas</summary>
            {browseOpen && <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
              {candidates.map(chapter => <ChapterOccurrences key={chapter.chapterId} chapter={chapter} />)}
            </div>}
          </details>
        )}

        <details className={`${border} px-3 py-2`}>
          <summary className="cursor-pointer font-medium">Tambahkan bab rujukan</summary>
          <div className="mt-2 space-y-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium">Cari bab rujukan</span>
              <input type="search" value={chapterQuery} aria-controls={chapterListId} onChange={event => setChapterQuery(event.target.value)} className={field} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">Bab rujukan</span>
              <select id={chapterListId} value={manualChapterId ?? ''} className={field}
                onChange={event => evidence.setManualSearch(Number(event.target.value), '')}>
                <option value="" disabled>Pilih bab</option>
                {selectedChapter && !filteredChapters.includes(selectedChapter) && <option value={selectedChapter.id}>{selectedChapter.title || 'Bab tanpa judul'}</option>}
                {filteredChapters.map(({ id, title }) => <option key={id} value={id}>{title || 'Bab tanpa judul'}</option>)}
              </select>
            </label>
            {!filteredChapters.length && <p className="text-xs text-slate-600 dark:text-slate-300">Tidak ada judul bab yang cocok.</p>}
            {manualChapterId !== undefined && (
              <label className="block space-y-1">
                <span className="text-xs font-medium">Cari dalam bab</span>
                <input type="search" className={field} value={manualQuery} maxLength={180} placeholder="Ketik kata atau frasa dari naskah"
                  onChange={event => evidence.setManualSearch(manualChapterId, event.target.value)} />
              </label>
            )}
            {isSearchingManual && <p role="status" className="text-xs">Mencari kutipan…</p>}
            {manualFailed && <p role="alert" className="text-xs">Bab rujukan gagal dibaca.</p>}
            {manualChapterId !== undefined && !isSearchingManual && !manualFailed && !manualSources.length &&
              <p className="text-xs text-slate-600 dark:text-slate-300">Tidak ada kutipan yang cocok.</p>}
            {manualSources.length > 0 && <div className="max-h-52 space-y-2 overflow-y-auto">
              {manualSources.map(source => (
                <article key={source.id} className={`${border} space-y-2 p-2`}>
                  <blockquote className="break-words text-xs">{source.text}</blockquote>
                  <button type="button" className={button} disabled={!evidence.canAddManual(source.chapterId) ||
                    previews.some(preview => preview.manual && preview.source.id === source.id)}
                    onClick={() => evidence.addManual(source)}>
                    {previews.some(preview => preview.manual && preview.source.id === source.id) ? 'Kutipan dipilih' : 'Pakai kutipan'}
                  </button>
                </article>
              ))}
            </div>}
            {manualChapterId !== undefined && !evidence.canAddManual(manualChapterId) &&
              <p className="text-xs text-slate-600 dark:text-slate-300">Lepas salah satu kutipan pilihan untuk menambah bab rujukan lain.</p>}
          </div>
        </details>
      </div>}
    </details>
  );
}
