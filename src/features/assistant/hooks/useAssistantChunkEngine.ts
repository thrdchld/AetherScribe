import { useEffect, useMemo, useState } from 'react';
import { readChapter, readChapterList, readEarlierChapterSummaries } from '@/src/services/chapterQueries';
import type { Chapter, ChatChapterReference, CodexEntry } from '@/src/types';
import type { AssistantContextRequest, AssistantExcerpt } from '@/src/workers/assistantContextWorker';

export type AssistantContext = AssistantExcerpt & {
  chapterTitle: string;
  wordCount: number;
  manualType?: 'excerpt' | 'summary';
};

export function chapterAttachmentType(question: string) {
  if (question.includes('@chapter-excerpt')) return 'excerpt';
  if (question.includes('@chapter-summary')) return 'summary';
}

export const MAX_CHAPTER_REFERENCE_CHARS = 12_000;
const MAX_SINGLE_REFERENCE_CHARS = 3000;
const TRUNCATED_EXCERPT_END = '\n[…]\n[END EXCERPT]';

function selectExcerpt(request: AssistantContextRequest, signal: AbortSignal) {
  return new Promise<AssistantExcerpt>((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker(new URL('../../../workers/assistantContextWorker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      worker.terminate();
      signal.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      reject(signal.reason);
    };
    worker.onmessage = (event: MessageEvent<AssistantExcerpt>) => {
      cleanup();
      resolve(event.data);
    };
    worker.onerror = () => {
      cleanup();
      reject(new Error('Cuplikan bab gagal disiapkan.'));
    };
    signal.addEventListener('abort', abort, { once: true });
    worker.postMessage(request);
  });
}

async function buildAssistantContext(
  question: string, chapter: Chapter | undefined, smartAuto: boolean | undefined,
  codexEntries: AssistantContextRequest['codexEntries'], signal: AbortSignal,
  excludedSummaryChapters?: readonly number[],
): Promise<AssistantContext | undefined> {
  const manualType = chapterAttachmentType(question);
  if (!chapter || (!smartAuto && !manualType)) return;
  let chosen: AssistantExcerpt;
  if (manualType === 'summary') {
    const summary = chapter.summary?.trim();
    if (!summary) return;
    chosen = { name: 'Ringkasan bab', context: `[CHAPTER SUMMARY]\n${summary.slice(0, 6000)}\n[END SUMMARY]` };
  } else {
    chosen = await selectExcerpt({ content: chapter.content, question, codexEntries, excerptOnly: manualType === 'excerpt' }, signal);
  }
  if (!manualType && excludedSummaryChapters) {
    const summaries = await readEarlierChapterSummaries(chapter.projectId, chapter.order, excludedSummaryChapters);
    const recent: string[] = [];
    let remaining = 4000;
    for (const { title, summary } of summaries.reverse()) {
      if (remaining <= title.length + 6) break;
      const limit = remaining - title.length - 6;
      const excerpt = summary.trim();
      const line = `${title}: ${excerpt.length > limit ? excerpt.slice(0, limit) + ' […]' : excerpt}`;
      recent.unshift(line);
      remaining -= line.length + 2;
    }
    if (recent.length) {
      chosen.context = `[RINGKASAN BAB SEBELUMNYA]\n${recent.join('\n\n')}\n[AKHIR RINGKASAN]\n\n${chosen.context}`.trim();
    }
  }
  signal.throwIfAborted();
  if (!chosen.context) return;
  return {
    ...chosen,
    name: chosen.name || 'Ringkasan bab sebelumnya',
    chapterTitle: chapter.title || 'Bab Tanpa Judul',
    wordCount: chosen.context.trim().split(/\s+/).length,
    manualType,
  };
}

export async function prepareAssistantContext(
  question: string, projectId: number, chapterId: number | undefined, smartAuto: boolean | undefined,
  codexEntries: CodexEntry[], signal: AbortSignal,
  attachedChapterIds: readonly number[] = [],
) {
  if (chapterId === undefined || (!smartAuto && !chapterAttachmentType(question))) return;
  const chapter = await readChapter(chapterId);
  if (chapter?.projectId !== projectId) return;
  return buildAssistantContext(question, chapter, smartAuto, codexEntries.map(({ name, aliases }) => ({ name, aliases })), signal, attachedChapterIds);
}

export async function prepareChapterReferences(
  question: string, projectId: number, chapterIds: readonly number[], codexEntries: CodexEntry[], signal: AbortSignal,
): Promise<ChatChapterReference[]> {
  if (!chapterIds.length) return [];
  const selected = new Set(chapterIds);
  const chapters = (await readChapterList(projectId)).filter(chapter => selected.delete(chapter.id));
  const names = codexEntries.map(({ name, aliases }) => ({ name, aliases }));
  const references: ChatChapterReference[] = [];
  let remaining = MAX_CHAPTER_REFERENCE_CHARS;

  for (const { id, title: name } of chapters) {
    signal.throwIfAborted();
    const title = name.trim() || 'Bab Tanpa Judul';
    const header = `[BAB RUJUKAN: ${title}]\n`;
    const available = Math.min(MAX_SINGLE_REFERENCE_CHARS, remaining) - header.length;
    if (available < 80) {
      references.push({ title, status: 'limit' });
      continue;
    }
    const chapter = await readChapter(id);
    if (chapter?.projectId !== projectId) {
      references.push({ title, status: 'unavailable' });
      continue;
    }
    const { context, truncated } = await selectExcerpt({ content: chapter.content, question, excerptOnly: false, codexEntries: names }, signal);
    if (!context) {
      references.push({ title, status: 'empty' });
      continue;
    }
    const cut = context.length > available;
    const text = header + (cut ? context.slice(0, available - TRUNCATED_EXCERPT_END.length).trimEnd() + TRUNCATED_EXCERPT_END : context);
    remaining -= text.length + 2;
    references.push({ title, text, ...(cut || truncated ? { status: 'truncated' } : {}) });
  }

  signal.throwIfAborted();
  for (const id of selected) references.push({ title: `Bab rujukan #${id}`, status: 'unavailable' });
  return references;
}

export function useAssistantChunkEngine(
  input: string, smartAuto: boolean | undefined, chapter: Chapter | undefined, codexEntries: CodexEntry[] | undefined,
) {
  const names = useMemo(() => (codexEntries ?? []).map(({ name, aliases }) => ({ name, aliases })), [codexEntries]);
  const request = useMemo(() => ({ input, smartAuto, chapter, names }), [input, smartAuto, chapter, names]);
  const [preview, setPreview] = useState<{ request: typeof request; context: AssistantContext | undefined }>();
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void buildAssistantContext(input, chapter, smartAuto, names, controller.signal).then(context => {
        if (!controller.signal.aborted) setPreview({ request, context });
      }).catch(() => {});
    }, chapterAttachmentType(input) ? 0 : 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, input, chapter, smartAuto, names]);
  return preview?.request === request ? preview.context : undefined;
}
