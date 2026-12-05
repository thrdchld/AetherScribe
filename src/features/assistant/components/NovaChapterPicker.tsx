import { useEffect, useId, useRef, useState } from 'react';
import { BookOpen, Check, ChevronDown, X } from 'lucide-react';

interface NovaChapterPickerProps {
  chapters: readonly { id: number; title: string }[];
  selectedId?: number;
  onSelect: (id?: number) => void;
  disabled: boolean;
  inCodex?: boolean;
}

function chapterTitle(title: string) {
  return title.trim() || 'Bab Tanpa Judul';
}

export function NovaChapterPicker({ chapters, selectedId, onSelect, disabled, inCodex = false }: NovaChapterPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const selected = chapters.find(chapter => chapter.id === selectedId);
  const label = selected ? chapterTitle(selected.title) : selectedId === undefined
    ? 'Tambah bab rujukan' : 'Bab rujukan tidak tersedia';
  const term = query.trim().toLocaleLowerCase('id-ID');
  const results = open ? chapters.filter(chapter => chapterTitle(chapter.title).toLocaleLowerCase('id-ID').includes(term)) : [];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [open]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  const choose = (id?: number) => {
    onSelect(id);
    close();
  };

  return (
    <div ref={root} className="mb-2 min-w-0"
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}>
      <div className="flex items-center gap-1">
        <button ref={trigger} type="button" aria-expanded={open && !disabled} aria-controls={open && !disabled ? panelId : undefined}
          aria-describedby={`${panelId}-hint`}
          title={label} disabled={disabled}
          onClick={() => {
            setQuery('');
            setOpen(!open);
          }}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
          <BookOpen size={14} className="shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
          <ChevronDown size={14} className="shrink-0" aria-hidden="true" />
        </button>
        {selectedId !== undefined && (
          <button type="button" aria-label="Hapus bab rujukan" title="Hapus bab rujukan" disabled={disabled}
            onClick={() => choose()}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800">
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      <p id={`${panelId}-hint`} className="mt-1 text-xs text-slate-600 dark:text-slate-300">
        {inCodex ? 'Opsional. Sertakan cuplikan satu bab untuk pertanyaan ini.'
          : 'Sertakan cuplikan bab lain untuk membantu Nova menjawab pertanyaan ini.'}
      </p>
      {open && !disabled && (
        <div id={panelId} className="mt-1 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
          <div className="border-b border-slate-200 p-2 dark:border-slate-700">
            <input type="search" autoFocus aria-label="Cari bab rujukan" placeholder="Cari judul bab..."
              value={query} onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter' && results.length === 1) {
                  event.preventDefault();
                  choose(results[0].id);
                }
              }}
              className="w-full rounded-md border border-slate-200 bg-transparent px-2 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-200" />
          </div>
          {results.length ? (
            <ul aria-label="Daftar bab rujukan" className="max-h-[min(9rem,22dvh)] overflow-y-auto overscroll-contain p-1">
              {results.map(chapter => (
                <li key={chapter.id}>
                  <button type="button" aria-pressed={chapter.id === selectedId} onClick={() => choose(chapter.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-slate-700 hover:bg-indigo-50 aria-pressed:text-indigo-700 dark:text-slate-200 dark:hover:bg-indigo-950 dark:aria-pressed:text-indigo-300">
                    <span className="min-w-0 flex-1 break-words">{chapterTitle(chapter.title)}</span>
                    {chapter.id === selectedId && <Check size={14} className="shrink-0" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="p-2 text-xs text-slate-500 dark:text-slate-400">Bab tidak ditemukan.</p>
          )}
        </div>
      )}
    </div>
  );
}
