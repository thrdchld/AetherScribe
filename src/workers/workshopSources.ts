import { getCodexRegex } from '@/src/lib/utils';
import { normalizeChapterSearchBlock } from '@/src/lib/globalSearch';
import { MAX_WORKSHOP_EXCERPT, type WorkshopChapterSources, type WorkshopScanRequest } from '@/src/lib/workshopSources';
import { getSearchableHtmlBlocks } from '@/src/workers/chapterSearch';

export function collectWorkshopSources({ chapters, names, manual }: WorkshopScanRequest): WorkshopChapterSources[] {
  const patterns = [...new Set(names.map(name => name.trim().toLowerCase()).filter(Boolean))].map(name => getCodexRegex(name));
  return chapters.flatMap(({ id, title: chapterTitle, content }) => {
    const title = chapterTitle.trim() || 'Bab tanpa judul';
    const blocks = getSearchableHtmlBlocks(content);
    if (manual) {
      const text = normalizeChapterSearchBlock(manual.text);
      if (id !== manual.chapterId || !text || text.length > MAX_WORKSHOP_EXCERPT || !blocks.join(' ').includes(text)) return [];
      return [{ chapterId: id, title, mentions: 0, sources: [{ id: `${id}-manual`, chapterId: id, title, text }] }];
    }

    const sources: WorkshopChapterSources['sources'] = [];
    let mentions = 0;
    const text = blocks.join(' ');
    const positions = [...new Set(patterns.flatMap(pattern => Array.from(text.matchAll(pattern), match => match.index)))].sort((a, b) => a - b);
    let previousEnd = 0;
    for (const position of positions) {
      mentions++;
      if (sources.length >= 6 || (sources.length && position < previousEnd - 100)) continue;
      const start = Math.max(0, position - 250);
      const end = start + MAX_WORKSHOP_EXCERPT;
      const excerpt = text.slice(start, end).trim();
      sources.push({ id: `${id}-${position}`, chapterId: id, title, text: excerpt });
      previousEnd = end;
    }
    return mentions ? [{ chapterId: id, title, mentions, sources }] : [];
  });
}
