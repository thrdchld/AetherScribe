import { useDeferredValue, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, MoreHorizontal, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { ConfirmDialog } from '@/src/components/common/ConfirmDialog';
import { AssistantRequestContext } from '@/src/features/assistant/components/AssistantRequestContext';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useToast } from '@/src/hooks/useToast';
import { novaConversationTitle, readNovaChapterConversations, readNovaConversation, readNovaConversations, type NovaConversationScope } from '@/src/services/chatSessionOperations';
import { readChapter, readChapterList } from '@/src/services/chapterQueries';
import { stripLoreTags } from '@/src/lib/loreUtils';
import { cn } from '@/src/lib/utils';

function containsQuery(text: string, query: string) {
  return stripLoreTags(text).toLocaleLowerCase('id-ID').includes(query);
}

interface NovaConversationHistoryProps extends NovaConversationScope {
  id: string;
  activeId: number | null;
  pendingIds: readonly number[];
  opening: boolean;
  onSelect: (id: number) => void;
  onDelete: (id: number) => Promise<void>;
}

export function NovaConversationHistory({
  id, projectId, chapterId, activeId, pendingIds, opening, onSelect, onDelete,
}: NovaConversationHistoryProps) {
  const { toast } = useToast();
  const { resumeChapter } = useNavigation();
  const [allChapters, setAllChapters] = useState(false);
  const [search, setSearch] = useState('');
  const query = useDeferredValue(search.trim().toLocaleLowerCase('id-ID'));
  const [previewId, setPreviewId] = useState<number>();
  const [resuming, setResuming] = useState(false);
  const data = useLiveQuery(async () => {
    if (!allChapters) return { allChapters, sessions: await readNovaConversations({ projectId, chapterId }) };
    const [sessions, chapters] = await Promise.all([readNovaChapterConversations(projectId), readChapterList(projectId)]);
    const names = new Map(chapters.map(chapter => [chapter.id, chapter.title.trim() || 'Bab tanpa judul']));
    return {
      allChapters,
      sessions: sessions.filter(session => session.archivedChapterTitle !== undefined ||
        (session.chapterId !== undefined && names.has(session.chapterId))),
      names,
    };
  }, [allChapters, chapterId, projectId]);
  const current = data?.allChapters === allChapters ? data : undefined;
  const sessions = useMemo(() => current?.sessions.filter(session => !query ||
    containsQuery(novaConversationTitle(session), query) ||
    session.messages.some(message => !message.isWelcome && containsQuery(message.content, query))), [current, query]);
  const preview = previewId === undefined ? undefined : current?.sessions.find(session => session.id === previewId);
  const previewChapter = preview?.chapterId;
  const [menuId, setMenuId] = useState<number>();
  const [target, setTarget] = useState<{ id: number; title: string }>();
  const [deleting, setDeleting] = useState(false);

  const continueInChapter = async (id: number, originChapterId: number) => {
    if (resuming) return;
    setResuming(true);
    try {
      const [chapter, session] = await Promise.all([
        readChapter(originChapterId), readNovaConversation({ projectId, chapterId: originChapterId }, id),
      ]);
      if (chapter?.projectId !== projectId || !session) {
        toast.error('Bab atau percakapan Nova sudah tidak tersedia.');
        return;
      }
      await resumeChapter(originChapterId, { novaSessionId: id });
    } catch {
      toast.error('Bab dan percakapan Nova gagal dibuka.');
    } finally {
      setResuming(false);
    }
  };

  const confirmDelete = async () => {
    if (!target || deleting) return;
    setDeleting(true);
    try {
      await onDelete(target.id);
      setTarget(undefined);
      setMenuId(undefined);
    } catch {
      toast.error('Percakapan Nova gagal dihapus.');
    } finally {
      setDeleting(false);
    }
  };

  if (preview && previewId !== undefined) {
    const messages = preview.messages.filter(message => !message.isWelcome);
    return (
      <section key={previewId} id={id} aria-label="Riwayat Nova" className="min-h-0 flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-900">
        <div className="sticky top-0 z-10 space-y-2 border-b border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-900">
          <button type="button" disabled={resuming} onClick={() => setPreviewId(undefined)}
            className="flex items-center gap-1.5 rounded-md py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300">
            <ArrowLeft size={14} aria-hidden="true" /> Kembali ke riwayat
          </button>
          <h4 className="break-words text-sm font-semibold text-slate-800 dark:text-slate-100">{novaConversationTitle(preview)}</h4>
          {previewChapter === undefined ? (
            <p className="break-words text-xs text-slate-500 dark:text-slate-400">Bab dihapus · {preview.archivedChapterTitle}</p>
          ) : (
            <button type="button" disabled={resuming} onClick={() => void continueInChapter(previewId, previewChapter)}
              className="w-full rounded-md bg-indigo-600 px-2.5 py-1.5 text-left text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
              Lanjutkan di {current?.names?.get(previewChapter)}
            </button>
          )}
        </div>
        <ol aria-label="Isi percakapan" className="space-y-2 p-3">
          {messages.map((message, index) => (
            <li key={message.id ?? index} className="break-words rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              <span className="mb-1 block text-xs font-semibold">{message.role === 'user' ? 'Anda' : 'Nova'}</span>
              {message.role === 'user'
                ? <p className="whitespace-pre-wrap">{stripLoreTags(message.content)}</p>
                : <div className="markdown-body"><ReactMarkdown>{message.content}</ReactMarkdown></div>}
              {message.sentContext && <AssistantRequestContext sent={message.sentContext} snapshot={messages[index - 1]?.requestSnapshot} />}
              {message.continuationContext && (
                <AssistantRequestContext sent={message.continuationContext} snapshot={messages[index - 1]?.requestSnapshot} continuation />
              )}
            </li>
          ))}
        </ol>
        {messages.length === 0 && <p className="px-3 text-sm text-slate-500">Belum ada pesan.</p>}
      </section>
    );
  }

  return (
    <section id={id} aria-label="Riwayat Nova" className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-3 dark:bg-slate-900">
      {chapterId !== undefined && (
        <div className="mb-3 space-y-2">
          <div role="group" aria-label="Lingkup riwayat" className="flex gap-1">
            {[false, true].map(all => (
              <button key={String(all)} type="button" aria-pressed={allChapters === all}
                onClick={() => { setAllChapters(all); setMenuId(undefined); setPreviewId(undefined); }}
                className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-800 dark:text-slate-200 dark:hover:bg-slate-800 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-200">
                {all ? 'Semua bab' : 'Bab ini'}
              </button>
            ))}
          </div>
          <input type="search" aria-label="Cari percakapan Nova" placeholder="Cari judul atau isi pesan…"
            value={search} onChange={event => setSearch(event.target.value)}
            className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200" />
        </div>
      )}
      {sessions === undefined && <p role="status" className="text-sm text-slate-500">Memuat riwayat…</p>}
      {sessions?.length === 0 && <p className="text-sm text-slate-500">{query ? 'Percakapan tidak ditemukan.' : 'Belum ada percakapan.'}</p>}
      <ul className="space-y-1">
        {sessions?.map(session => {
          const sessionId = session.id;
          if (sessionId === undefined) return null;
          const title = novaConversationTitle(session);
          const active = sessionId === activeId;
          const menuOpen = menuId === sessionId;
          const fromAnotherChapter = session.chapterId !== chapterId;
          const chapterName = session.archivedChapterTitle !== undefined
            ? `Bab dihapus · ${session.archivedChapterTitle}`
            : session.chapterId === undefined ? undefined : current?.names?.get(session.chapterId);
          return (
            <li key={sessionId} className={cn('rounded-lg border border-transparent', active && 'border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/50')}>
              <div className="flex min-w-0 items-start gap-1">
                <button type="button" aria-current={active || undefined} disabled={opening || deleting}
                  onClick={() => fromAnotherChapter ? setPreviewId(sessionId) : onSelect(sessionId)}
                  className="min-w-0 flex-1 rounded-md px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-200/60 disabled:opacity-60 dark:text-slate-100 dark:hover:bg-slate-800">
                  <span className="block break-words font-medium">{title}</span>
                  {chapterName && <span className="block break-words text-xs text-slate-500 dark:text-slate-400">{chapterName}</span>}
                  {pendingIds.includes(sessionId) && <span className="block text-xs text-indigo-700 dark:text-indigo-300">Sedang menjawab</span>}
                </button>
                {!fromAnotherChapter && <button type="button" aria-label={`Opsi untuk ${title}`} aria-expanded={menuOpen}
                  onClick={() => setMenuId(menuOpen ? undefined : sessionId)}
                  className="m-1 grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800">
                  <MoreHorizontal size={16} aria-hidden="true" />
                </button>}
              </div>
              {menuOpen && (
                <div className="flex justify-end px-2 pb-2">
                  <button type="button" disabled={opening || deleting} onClick={() => setTarget({ id: sessionId, title })}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50">
                    <Trash2 size={14} aria-hidden="true" /> Hapus percakapan
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {target && (
        <ConfirmDialog open title="Hapus percakapan Nova?"
          message={<>Seluruh pesan di <strong>{target.title}</strong> akan dihapus.</>}
          confirmLabel="Hapus percakapan" busy={deleting} onConfirm={() => void confirmDelete()}
          onCancel={() => setTarget(undefined)} />
      )}
    </section>
  );
}
