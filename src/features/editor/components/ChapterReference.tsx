import { useMemo, useState } from 'react';
import { DOMParser } from '@tiptap/pm/model';
import type { Schema } from '@tiptap/pm/model';
import { useChapter, useChapterList } from '@/src/hooks/useChapterQueries';

const buttonClass = 'rounded-md px-2 py-1.5 font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950';

export function ChapterReference({ projectId, chapterId, schema, onBack, onResume }: {
  projectId: number;
  chapterId: number;
  schema: Schema;
  onBack: () => void;
  onResume: () => void;
}) {
  const chapters = useChapterList(projectId);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number>();
  const activeIndex = chapters?.findIndex(chapter => chapter.id === chapterId) ?? -1;
  const previous = chapters?.[activeIndex - 1];
  const term = query.trim().toLocaleLowerCase();
  const results = chapters?.filter(chapter => chapter.id !== chapterId && chapter.title.toLocaleLowerCase().includes(term));

  return (
    <section aria-label="Intip bab lain" className="flex min-h-0 flex-1 flex-col p-4 text-sm">
      <div className="mb-3 flex flex-wrap justify-between gap-1">
        <button type="button" className={buttonClass} onClick={onBack}>Kembali ke Kerangka Bab</button>
        <button type="button" className={buttonClass} onClick={onResume}>Kembali menulis</button>
      </div>
      {selectedId === undefined ? (
        <div className="min-h-0 space-y-3 overflow-y-auto">
          <h2 className="text-base font-semibold">Intip bab lain</h2>
          {!term && previous && (
            <button type="button" className={buttonClass + ' block break-words text-left'} onClick={() => setSelectedId(previous.id)}>
              Bab sebelumnya · {previous.title || 'Bab tanpa judul'}
            </button>
          )}
          <label className="block">Cari judul bab
            <input type="search" value={query} className="mt-1 block w-full rounded-md border border-slate-300 bg-transparent p-2 dark:border-slate-600" onChange={event => setQuery(event.target.value)} />
          </label>
          {!results ? <p role="status">Memuat daftar bab…</p> : !results.length ? (
            <p role="status">{term ? 'Judul bab tidak ditemukan.' : 'Belum ada bab lain.'}</p>
          ) : (
            <ul className="space-y-1">
                {results.filter(chapter => term || chapter.id !== previous?.id).map(chapter => (
                <li key={chapter.id}>
                  <button type="button" className={buttonClass + ' w-full break-words text-left'} onClick={() => setSelectedId(chapter.id)}>
                    {chapter.title || 'Bab tanpa judul'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <>
          <button type="button" className={buttonClass + ' mb-2 self-start'} onClick={() => setSelectedId(undefined)}>Kembali ke daftar bab</button>
          {chapters?.some(chapter => chapter.id === selectedId) ? (
            <ChapterText key={selectedId} id={selectedId} projectId={projectId} schema={schema} />
          ) : <p role="status">Bab sudah tidak tersedia.</p>}
        </>
      )}
    </section>
  );
}

function ChapterText({ id, projectId, schema }: { id: number; projectId: number; schema: Schema }) {
  const chapter = useChapter(id);
  const content = chapter?.projectId === projectId ? chapter.content : '';
  const text = useMemo(() => {
    if (!content) return '';
    const template = document.createElement('template');
    template.innerHTML = content;
    const doc = DOMParser.fromSchema(schema).parse(template.content);
    return doc.textBetween(0, doc.content.size, '\n\n', node => {
      if (node.type.name === 'hardBreak') return '\n';
      if (node.type.name === 'horizontalRule') return '⁂';
      return node.type.spec.leafText?.(node) ?? '';
    });
  }, [content, schema]);

  if (!chapter) return <p role="status">Memuat bab…</p>;
  if (chapter.projectId !== projectId) return <p role="status">Bab tidak ditemukan.</p>;

  return (
    <article className="min-h-0 flex-1 space-y-3 overflow-y-auto">
      <h2 className="break-words text-base font-semibold">{chapter.title || 'Bab tanpa judul'}</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400">Baca saja</p>
      <p className="whitespace-pre-wrap break-words font-serif text-base leading-relaxed">{text.trim() ? text : 'Bab ini belum berisi naskah.'}</p>
    </article>
  );
}
