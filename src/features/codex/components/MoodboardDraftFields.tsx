import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { CODEX_COVER_TYPES } from '@/src/lib/codexCoverLimits';
import { MOODBOARD_CAPTION_LENGTH, type MoodboardDraft } from '@/src/lib/moodboard';
import { prepareMoodboardImage, moodboardSpaceTight } from '@/src/features/codex/lib/prepareMoodboardImage';
import { useCoverUrl } from '@/src/features/codex/hooks/useCodexCover';

export interface NamedMoodboardDraft extends MoodboardDraft {
  key: string;
  name: string;
}

export const moodboardTextarea = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950';
export const moodboardButton = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-800';

function DraftRow({ draft, disabled, onChange, onRemove }: {
  draft: NamedMoodboardDraft;
  disabled: boolean;
  onChange: (caption: string) => void;
  onRemove: () => void;
}) {
  const url = useCoverUrl(draft.thumbnail.blob);
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
      {url && <img src={url} alt="" className="size-14 shrink-0 rounded-md object-cover sm:size-20" />}
      <label className="min-w-0 flex-1 text-sm">
        <span className="block truncate font-medium" title={draft.name}>{draft.name}</span>
        <textarea
          aria-label={`Keterangan ${draft.name}`}
          placeholder="Keterangan opsional"
          className={moodboardTextarea}
          rows={2}
          maxLength={MOODBOARD_CAPTION_LENGTH}
          disabled={disabled}
          value={draft.caption}
          onChange={event => onChange(event.currentTarget.value)}
        />
      </label>
      <button type="button" className={moodboardButton} aria-label={`Lepas ${draft.name}`} disabled={disabled} onClick={onRemove}>
        <X size={16} />
      </button>
    </div>
  );
}

export function MoodboardDraftFields({ drafts, onChange, busy, onProcessing }: {
  drafts: NamedMoodboardDraft[];
  onChange: (drafts: NamedMoodboardDraft[]) => void;
  busy: boolean;
  onProcessing: (processing: boolean) => void;
}) {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [spaceWarning, setSpaceWarning] = useState(false);

  const select = async (files: File[]) => {
    onProcessing(true);
    setError('');
    const added: NamedMoodboardDraft[] = [];
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setStatus(`Memproses gambar ${index + 1} dari ${files.length}…`);
        try {
          added.push({ ...await prepareMoodboardImage(file), key: crypto.randomUUID(), name: file.name });
        } catch (reason) {
          failures.push(`${file.name} — ${reason instanceof Error ? reason.message : 'Gagal diproses.'}`);
        }
      }
      const next = [...drafts, ...added];
      onChange(next);
      setSpaceWarning(await moodboardSpaceTight(next.reduce((bytes, item) => bytes + item.image.blob.size + item.thumbnail.blob.size, 0)));
    } finally {
      setStatus('');
      setError(failures.join('\n'));
      onProcessing(false);
    }
  };

  return (
    <div className="space-y-3">
      <label className={`${moodboardButton} cursor-pointer bg-indigo-50 text-indigo-700 focus-within:ring-2 focus-within:ring-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300`}>
        <ImagePlus size={17} /> Pilih gambar
        <input type="file" multiple aria-label="Pilih gambar referensi" accept={CODEX_COVER_TYPES.join(',')} className="sr-only"
          disabled={busy} onChange={event => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            if (files.length) void select(files);
          }} />
      </label>
      {status && <p role="status" className="text-sm text-slate-500">{status}</p>}
      {error && <p role="alert" className="whitespace-pre-wrap text-sm text-red-700 dark:text-red-300">{error}</p>}
      {spaceWarning && <p role="status" className="text-sm text-amber-800 dark:text-amber-300">Ruang penyimpanan browser menipis. Pertimbangkan mengurangi jumlah gambar yang dipilih.</p>}
      <div className="space-y-2">
        {drafts.map(draft => <DraftRow key={draft.key} draft={draft} disabled={busy}
          onChange={caption => onChange(drafts.map(item => item.key === draft.key ? { ...item, caption } : item))}
          onRemove={() => onChange(drafts.filter(item => item.key !== draft.key))} />)}
      </div>
    </div>
  );
}
