import { scanChapterReplacePreview, type ChapterReplacePreviewRequest, type ChapterReplacePreviewResponse } from '@/src/workers/chapterReplacePreview';

self.onmessage = ({ data }: MessageEvent<ChapterReplacePreviewRequest>) => {
  try {
    self.postMessage(scanChapterReplacePreview(data));
  } catch {
    self.postMessage({ error: true } satisfies ChapterReplacePreviewResponse);
  }
};
