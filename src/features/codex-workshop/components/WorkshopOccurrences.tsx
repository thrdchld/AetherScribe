import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useWorkshopEvidence } from '@/src/features/codex-workshop/hooks/useWorkshopEvidence';
import type { WorkshopEvidenceChapter, WorkshopEvidenceExcerpt } from '@/src/lib/workshopSources';

export function ChapterOccurrences({ chapter, group, onUseSource, selectedSourceId, selectionFull }: {
  chapter: WorkshopEvidenceChapter;
  group?: string;
  onUseSource?: (source: WorkshopEvidenceExcerpt) => void;
  selectedSourceId?: string;
  selectionFull?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sentences = open ? [...new Set(chapter.sources.map(source => source.summary))] : [];
  const highlights = sentences.length <= 3 ? sentences : [
    sentences[0], sentences[Math.floor(sentences.length / 2)], sentences[sentences.length - 1],
  ];
  return (
    <details name={group} className="rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700"
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer break-words text-sm font-medium">
        {chapter.title} · {chapter.mentions} kemunculan
      </summary>
      {open && (
        <div className="my-2 space-y-2">
          <p className="text-xs font-medium">Ringkasan dari kutipan</p>
          <p className="break-words text-sm">{highlights.join(' ')}</p>
          <details open={group ? true : undefined}>
            <summary className="cursor-pointer text-xs font-medium">Lihat kutipan ({chapter.sources.length})</summary>
            {chapter.sources.map(source => (
              <div key={source.id} className="mt-2 space-y-2">
                <blockquote className="break-words border-l-2 border-indigo-300 pl-2 text-sm">{source.text}</blockquote>
                {onUseSource && (
                  <button type="button" onClick={() => onUseSource(source)} disabled={selectionFull || selectedSourceId === source.id}
                    className="min-h-9 rounded-md border border-indigo-200 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950">
                    {selectedSourceId === source.id ? 'Rujukan dipilih' : 'Gunakan sebagai rujukan'}
                  </button>
                )}
              </div>
            ))}
            {onUseSource && selectionFull && <p className="mt-2 text-xs">Lepas salah satu kutipan pilihan untuk menambah rujukan.</p>}
          </details>
        </div>
      )}
    </details>
  );
}

export function WorkshopOccurrences({ projectId, entryId }: { projectId: number; entryId: number }) {
  const evidence = useWorkshopEvidence({ projectId, entryId, question: '', browseOnly: true });
  const group = useId();
  if (evidence.isScanning) {
    return <p role="status" className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
      <Loader2 size={15} className="animate-spin" aria-hidden="true" /> Mencari nama dan alias di naskah tersimpan…
    </p>;
  }
  if (evidence.status === 'missing') return <p role="status" className="text-sm">Entri Codex sudah tidak tersedia.</p>;
  if (evidence.status === 'error') {
    return <div className="space-y-2">
      <p role="alert" className="text-sm">Pemindaian naskah gagal.</p>
      <button type="button" onClick={evidence.rescan}
        className="rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
        Cari ulang kemunculan
      </button>
    </div>;
  }
  if (!evidence.candidates.length) {
    return <p className="text-sm text-slate-600 dark:text-slate-300">Nama dan alias belum ditemukan di naskah tersimpan.</p>;
  }
  return (
    <div className="space-y-2">
      {evidence.candidates.map(chapter => <ChapterOccurrences key={chapter.chapterId} chapter={chapter} group={group} />)}
    </div>
  );
}
