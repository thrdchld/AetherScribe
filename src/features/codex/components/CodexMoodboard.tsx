import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { VirtuosoGrid } from 'react-virtuoso';
import { ArrowLeft, ChevronLeft, ChevronRight, ImagePlus, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { db } from '@/src/db';
import type { MoodboardImage } from '@/src/types';
import { CODEX_COVER_TYPES } from '@/src/lib/codexCoverLimits';
import { MOODBOARD_CAPTION_LENGTH, type MoodboardDraft } from '@/src/lib/moodboard';
import { cn } from '@/src/lib/utils';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { useCoverUrl } from '@/src/features/codex/hooks/useCodexCover';
import { moodboardSpaceTight, prepareMoodboardImage } from '@/src/features/codex/lib/prepareMoodboardImage';
import { addMoodboardImages, deleteMoodboardImage, editMoodboardImage } from '@/src/services/moodboardOperations';
import { MoodboardDraftFields, moodboardButton, moodboardTextarea, type NamedMoodboardDraft } from './MoodboardDraftFields';

const primary = cn(moodboardButton, 'bg-indigo-600 text-white hover:bg-indigo-700 dark:hover:bg-indigo-500');
const minZoom = 25;
const maxZoom = 300;
const zoomStep = 25;

function errorMessage(error: unknown) {
  if (error instanceof Error) {
    if (/quota/i.test(error.name + ' ' + error.message)) return 'Ruang penyimpanan browser habis. Perubahan gambar belum tersimpan.';
    return error.message;
  }
  return 'Gagal menyimpan perubahan gambar.';
}

function useMoodboardAsset(hash?: string) {
  const blob = useLiveQuery(async () => hash ? (await db.moodboardAssets.get(hash))?.blob : undefined, [hash]);
  return useCoverUrl(blob);
}

function MoodboardTile({ id, index, onOpen }: { id: number; index: number; onOpen: (trigger: HTMLButtonElement) => void }) {
  const row = useLiveQuery(() => db.moodboardImages.get(id), [id]);
  const preview = useMoodboardAsset(row?.thumbnailHash);
  return (
    <button type="button" onClick={event => onOpen(event.currentTarget)}
      aria-label={`Buka gambar ${index + 1}`}
      className="group block w-full rounded-xl border border-slate-200 bg-white text-left hover:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900">
      <div className="aspect-[4/3] overflow-hidden rounded-t-[inherit] bg-slate-100 dark:bg-slate-800">
        {preview && <img alt="" src={preview} className="size-full object-cover" />}
      </div>
      <span className="block truncate px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200">
        {row?.caption.trim().split('\n', 1)[0] || `Gambar ${index + 1}`}
      </span>
    </button>
  );
}

function MoodboardViewer({ id, index, count, canManage, onClose, onMove }: {
  id: number;
  index: number;
  count: number;
  canManage: boolean;
  onClose: () => void;
  onMove: (index: number) => void;
}) {
  const row = useLiveQuery(() => db.moodboardImages.get(id), [id]);
  const fullImage = useMoodboardAsset(row?.imageHash);
  const returnRef = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<{ caption: string; replacement?: MoodboardDraft }>();
  const [processing, setProcessing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [spaceWarning, setSpaceWarning] = useState(false);
  const replacementUrl = useCoverUrl(draft?.replacement?.image.blob);
  const image = replacementUrl ?? fullImage;
  const caption = row?.caption.trim() ?? '';
  const longCaption = caption.length >= 280;
  const sideCaption = longCaption || !!draft;
  const contentsRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const zoomAnchor = useRef<{ x: number; y: number }>(null);
  const [naturalSize, setNaturalSize] = useState<{ src: string; width: number; height: number }>();
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState<{ src: string; value: number | 'fit' }>();
  const zoomMode = zoom && zoom.src === image ? zoom.value : 100;
  const size = naturalSize?.src === image ? naturalSize : undefined;
  const baseWidth = size && Math.min(size.width, viewport.width);
  const displayWidth = baseWidth && size && (zoomMode === 'fit'
    ? Math.min(baseWidth, viewport.height * size.width / size.height)
    : baseWidth * zoomMode / 100);
  const percent = baseWidth && displayWidth ? Math.round(100 * displayWidth / baseWidth) : 100;

  useEffect(() => { returnRef.current?.focus(); }, []);

  useLayoutEffect(() => {
    const contents = contentsRef.current;
    const frame = frameRef.current;
    if (!contents || !frame) return;
    const observer = new ResizeObserver(entries => {
      setViewport(previous => {
        let { width, height } = previous;
        for (const { target, contentRect } of entries) {
          if (target === frame) width = contentRect.width;
          if (target === contents) height = contentRect.height;
        }
        return width === previous.width && height === previous.height ? previous : { width, height };
      });
    });
    observer.observe(contents);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [image]);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    const picture = imageRef.current;
    const frame = frameRef.current;
    const contents = contentsRef.current;
    if (!anchor || !picture || !frame || !contents) return;
    const bounds = picture.getBoundingClientRect();
    frame.scrollLeft += bounds.left + anchor.x * bounds.width - (frame.getBoundingClientRect().left + frame.clientWidth / 2);
    contents.scrollTop += bounds.top + anchor.y * bounds.height - (contents.getBoundingClientRect().top + contents.clientHeight / 2);
    zoomAnchor.current = null;
  }, [displayWidth, zoomMode]);

  const changeZoom = (direction: -1 | 1) => {
    const picture = imageRef.current;
    const frame = frameRef.current;
    const contents = contentsRef.current;
    if (!image || !picture || !frame || !contents || !displayWidth) return;
    const level = typeof zoomMode === 'number' ? zoomMode : percent;
    const next = Math.max(minZoom, Math.min(maxZoom, level + direction * zoomStep));
    const bounds = picture.getBoundingClientRect();
    zoomAnchor.current = {
      x: Math.max(0, Math.min(1, (frame.getBoundingClientRect().left + frame.clientWidth / 2 - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (contents.getBoundingClientRect().top + contents.clientHeight / 2 - bounds.top) / bounds.height)),
    };
    setZoom({ src: image, value: next });
  };

  const mutate = async (action: () => Promise<void>, success: () => void) => {
    setBusy(true);
    setError('');
    try {
      await action();
      success();
    } catch (reason) {
      setError(errorMessage(reason));
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  };

  const chooseReplacement = async (file: File) => {
    setProcessing(true);
    setError('');
    try {
      const replacement = await prepareMoodboardImage(file);
      setDraft(current => current && { ...current, replacement });
      setSpaceWarning(await moodboardSpaceTight(replacement.image.blob.size + replacement.thumbnail.blob.size));
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setProcessing(false);
    }
  };

  const close = () => {
    if (draft) {
      setDraft(undefined);
      setSpaceWarning(false);
      setError('');
    } else onClose();
  };

  return (
    <div role="region" aria-label="Pratinjau gambar" className="absolute inset-0 flex min-h-0 flex-col bg-white dark:bg-slate-900"
      onKeyDown={event => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        if (!busy && !processing && !confirmDelete) close();
      }}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
        <button type="button" ref={returnRef} className={moodboardButton} disabled={busy || processing}
          onClick={close}><ArrowLeft size={16} /> {draft ? 'Batal edit' : 'Kembali ke galeri'}</button>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Gambar sebelumnya" disabled={index <= 0 || !!draft || busy}
            className={moodboardButton} onClick={() => onMove(index - 1)}><ChevronLeft size={18} /></button>
          <span className="text-sm tabular-nums text-slate-500">{index + 1} / {count}</span>
          <button type="button" aria-label="Gambar berikutnya" disabled={index + 1 >= count || !!draft || busy}
            className={moodboardButton} onClick={() => onMove(index + 1)}><ChevronRight size={18} /></button>
        </div>
        <div role="group" aria-label="Zoom gambar" className="flex w-full items-center gap-1 @min-[37rem]:w-auto">
          <button type="button" aria-label="Perkecil gambar" title="Perkecil gambar" className={moodboardButton}
            disabled={!displayWidth || percent <= minZoom} onClick={() => changeZoom(-1)}><Minus size={16} /></button>
          <output aria-label="Persentase zoom" className="min-w-[3ch] text-center text-sm tabular-nums">{percent}%</output>
          <button type="button" aria-label="Perbesar gambar" title="Perbesar gambar" className={moodboardButton}
            disabled={!displayWidth || percent >= maxZoom} onClick={() => changeZoom(1)}><Plus size={16} /></button>
          <button type="button" aria-pressed={zoomMode === 'fit'} className={cn(moodboardButton, 'aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-300')}
            disabled={!image || !displayWidth} onClick={() => {
              if (!image) return;
              zoomAnchor.current = null;
              if (contentsRef.current) contentsRef.current.scrollTop = 0;
              if (frameRef.current) frameRef.current.scrollLeft = 0;
              setZoom({ src: image, value: 'fit' });
            }}>Pas ke layar</button>
        </div>
      </div>
      <div ref={contentsRef} role="region" aria-label="Isi gambar dan keterangan" tabIndex={0}
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 focus-visible:ring-inset">
        <div className={cn(
          'mx-auto grid w-full items-start gap-3',
          sideCaption ? 'max-w-[68rem] @min-[52rem]:grid-cols-[minmax(0,1fr)_minmax(15rem,22rem)] @min-[52rem]:gap-6' : 'max-w-[58rem]',
        )}>
          {image ? (
            <div ref={frameRef} role="group" className="min-w-0 overflow-x-auto overscroll-x-contain rounded-lg bg-slate-100 dark:bg-slate-950"
              tabIndex={!!displayWidth && displayWidth > viewport.width ? 0 : undefined}
              aria-label="Area gambar">
              <img ref={imageRef} src={image} alt={`Gambar referensi ${index + 1}`} draggable={false}
                className="mx-auto block h-auto rounded-lg"
                style={displayWidth ? { width: displayWidth, maxWidth: 'none' } : undefined}
                onLoad={event => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  setNaturalSize({ src: image, width: naturalWidth, height: naturalHeight });
                }} />
            </div>
          )
            : <p role="status" className="p-4 text-sm text-slate-500">{row === undefined ? 'Memuat gambar…' : 'Memuat gambar besar…'}</p>}
          <div className="mx-auto w-full min-w-0 max-w-[65ch] space-y-3">
            {draft && row ? (
              <>
                <label className="block text-sm font-medium">Keterangan gambar
                  <textarea className={moodboardTextarea} value={draft.caption} rows={6} maxLength={MOODBOARD_CAPTION_LENGTH}
                    disabled={busy || processing} onChange={event => {
                      const caption = event.currentTarget.value;
                      setDraft(current => current && { ...current, caption });
                    }} />
                </label>
                <label className="block text-sm font-medium">Ganti file gambar
                  <input type="file" aria-label="Ganti file gambar" accept={CODEX_COVER_TYPES.join(',')} disabled={busy || processing}
                    className="mt-1 block w-full text-sm file:mr-2 file:rounded-md file:border-0 file:bg-indigo-50 file:px-2 file:py-1.5 file:text-indigo-700 dark:file:bg-indigo-950 dark:file:text-indigo-300"
                    onChange={event => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      if (file) void chooseReplacement(file);
                    }} />
                </label>
                {spaceWarning && <p role="status" className="text-sm text-amber-800 dark:text-amber-300">Ruang penyimpanan browser menipis.</p>}
                <button type="button" disabled={busy || processing} className={primary}
                  onClick={() => void mutate(() => editMoodboardImage(row.id, draft.caption, draft.replacement), () => {
                    setDraft(undefined);
                    setSpaceWarning(false);
                    returnRef.current?.focus();
                  })}>{processing ? 'Memproses gambar…' : busy ? 'Menyimpan…' : 'Simpan perubahan gambar'}</button>
              </>
            ) : (
              <>
                {caption && <p className={cn('whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]', !longCaption && 'text-center')}>{caption}</p>}
                {canManage && row && (
                  <div className={cn('flex flex-wrap gap-1', !longCaption && 'justify-center')}>
                    <button type="button" className={moodboardButton} onClick={() => setDraft({ caption: row.caption })}>
                      <Pencil size={15} /> Edit gambar
                    </button>
                    <button type="button" className={moodboardButton + ' text-red-600 dark:text-red-400'} onClick={() => setConfirmDelete(true)}>
                      <Trash2 size={15} /> Hapus gambar
                    </button>
                  </div>
                )}
              </>
            )}
            {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          </div>
        </div>
      </div>
      <ConfirmDialog open={confirmDelete} busy={busy} title="Hapus gambar referensi?"
        message="Gambar dan keterangannya akan dihapus dari galeri entri ini." confirmLabel="Hapus gambar"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void mutate(() => deleteMoodboardImage(id), onClose)} />
    </div>
  );
}

export function CodexMoodboard({ codexId, canManage }: { codexId: number; canManage: boolean }) {
  const keys = useLiveQuery(() => db.moodboardImages.where('[codexId+position]')
    .between([codexId, 0], [codexId, Number.MAX_SAFE_INTEGER], true, true).primaryKeys(), [codexId]);
  const [selectedId, setSelectedId] = useState<number>();
  const [uploading, setUploading] = useState(false);
  const [drafts, setDrafts] = useState<NamedMoodboardDraft[]>([]);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const index = keys?.indexOf(selectedId ?? -1) ?? -1;
  const viewing = selectedId !== undefined && index >= 0;

  const closeViewer = () => {
    setSelectedId(undefined);
    requestAnimationFrame(() => {
      const button = trigger.current?.isConnected ? trigger.current : addButton.current;
      button?.focus({ preventScroll: true });
    });
  };

  const closeUpload = () => {
    setDrafts([]);
    setError('');
    setUploading(false);
    requestAnimationFrame(() => addButton.current?.focus({ preventScroll: true }));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await addMoodboardImages(codexId, drafts);
      closeUpload();
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="@container relative flex min-h-[min(50dvh,25rem)] flex-1 flex-col text-slate-800 dark:text-slate-200">
      <div inert={viewing || uploading} className={`flex min-h-0 flex-1 flex-col ${viewing || uploading ? 'invisible' : ''}`}>
        {canManage && (
          <div className="flex shrink-0 justify-end px-4 pb-1 pt-3">
            <button type="button" ref={addButton} className={primary} onClick={() => setUploading(true)}>
              <ImagePlus size={16} /> Tambah gambar
            </button>
          </div>
        )}
        {keys === undefined ? <p role="status" className="p-4 text-sm text-slate-500">Memuat galeri…</p>
          : keys.length === 0 ? <p className="p-4 text-sm text-slate-500">Belum ada gambar referensi.</p>
            : <VirtuosoGrid
                className="min-h-0 flex-1"
                role="region"
                aria-label="Kisi gambar referensi"
                style={{ height: 'auto' }}
                listClassName="grid grid-cols-2 gap-3 p-4 @min-[32rem]:grid-cols-3 @min-[55rem]:grid-cols-5"
                data={keys}
                computeItemKey={(_index, id) => id}
                itemContent={(position, id) => <MoodboardTile id={id} index={position} onOpen={button => {
                  trigger.current = button;
                  setSelectedId(id);
                }} />}
              />}
      </div>
      {viewing && keys && <MoodboardViewer key={selectedId} id={selectedId} index={index} count={keys.length}
        canManage={canManage} onClose={closeViewer} onMove={next => setSelectedId(keys[next])} />}
      {uploading && (
        <div className="absolute inset-0 flex min-h-0 flex-col bg-white dark:bg-slate-900"
          onKeyDown={event => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            if (!processing && !saving) closeUpload();
          }}>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <MoodboardDraftFields drafts={drafts} onChange={setDrafts} busy={processing || saving} onProcessing={setProcessing} />
            {error && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
            <button type="button" className={moodboardButton} disabled={processing || saving} onClick={closeUpload}>Batal</button>
            <button type="button" className={primary} disabled={processing || saving || drafts.length === 0}
              onClick={() => void save()}>{saving ? 'Menyimpan…' : 'Simpan gambar'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
