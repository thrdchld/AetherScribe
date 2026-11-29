import { useEffect, useMemo, useState } from 'react';
import { readChapter, readEarlierChapterSummaries } from '@/src/services/chapterQueries';
import type { Chapter, CodexEntry } from '@/src/types';
import type { AssistantContextRequest, AssistantExcerpt } from '@/src/workers/assistantContextWorker';

export type AssistantContext = AssistantExcerpt & {
  chapterTitle: string;
  wordCount: number;
  manualType?: 'excerpt' | 'summary';
};

function attachmentType(question: string) {
  if (question.includes('@chapter-excerpt')) return 'excerpt';
  if (question.includes('@chapter-summary')) return 'summary';
}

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
  codexEntries: AssistantContextRequest['codexEntries'], signal: AbortSignal, includeEarlierSummaries: boolean,
): Promise<AssistantContext | undefined> {
  const manualType = attachmentType(question);
  if (!chapter || (!smartAuto && !manualType)) return;
  let chosen: AssistantExcerpt;
  if (manualType === 'summary') {
    const summary = chapter.summary?.trim();
    if (!summary) return;
    chosen = { name: 'Ringkasan bab', context: `[CHAPTER SUMMARY]\n${summary.slice(0, 6000)}\n[END SUMMARY]` };
  } else {
    chosen = await selectExcerpt({ content: chapter.content, question, codexEntries, excerptOnly: manualType === 'excerpt' }, signal);
  }
  if (!manualType && includeEarlierSummaries) {
    const summaries = await readEarlierChapterSummaries(chapter.projectId, chapter.order);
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
) {
  if (chapterId === undefined || (!smartAuto && !attachmentType(question))) return;
  const chapter = await readChapter(chapterId);
  if (chapter?.projectId !== projectId) return;
  return buildAssistantContext(question, chapter, smartAuto, codexEntries.map(({ name, aliases }) => ({ name, aliases })), signal, true);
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
      void buildAssistantContext(input, chapter, smartAuto, names, controller.signal, false).then(context => {
        if (!controller.signal.aborted) setPreview({ request, context });
      }).catch(() => {});
    }, attachmentType(input) ? 0 : 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [request, input, chapter, smartAuto, names]);
  return preview?.request === request ? preview.context : undefined;
}
