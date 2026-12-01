import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import { buildSearchRegex, findInText, type MatchSnippet, type SearchOptions } from '@/src/lib/findReplace';

export interface ChapterReplacePreviewRequest {
  query: string;
  options: SearchOptions;
  chapters: { id: number; title: string; content: string }[];
}

interface ChapterResult {
  id: number;
  title: string;
  count: number;
  snippets: MatchSnippet[];
}

export type ChapterReplacePreviewResponse = { results: ChapterResult[]; totalMatches: number } | { error: true };

const MAX_SNIPPETS_PER_CHAPTER = 5;

function* bodyTextNodes(html: string): Generator<string> {
  // Match DOMParser's inert HTML document and the writer's body-only text walker.
  const doc = parse(html, { scriptingEnabled: false });
  const root = doc.childNodes.find(node => 'tagName' in node && node.tagName === 'html');
  if (!root || !('tagName' in root)) return;
  const body = root.childNodes.find(node => 'tagName' in node && (node.tagName === 'body' || node.tagName === 'frameset'));
  if (!body || !('tagName' in body)) return;

  const pending: DefaultTreeAdapterTypes.ChildNode[] = [...body.childNodes].reverse();
  while (pending.length) {
    const node = pending.pop()!;
    if ('value' in node) yield node.value;
    // Template contents are in a separate fragment, just as in the DOM.
    else if ('tagName' in node) {
      for (let index = node.childNodes.length - 1; index >= 0; index--) pending.push(node.childNodes[index]);
    }
  }
}

export function scanChapterReplacePreview({ query, options, chapters }: ChapterReplacePreviewRequest): ChapterReplacePreviewResponse {
  const regex = buildSearchRegex(query, options);
  if (!regex) return { error: true };
  const results: ChapterResult[] = [];
  let totalMatches = 0;
  for (const { id, title, content } of chapters) {
    let count = 0;
    const snippets: MatchSnippet[] = [];
    for (const text of bodyTextNodes(content)) {
      const found = findInText(text, regex, MAX_SNIPPETS_PER_CHAPTER - snippets.length);
      count += found.count;
      snippets.push(...found.snippets);
    }
    if (count) {
      results.push({ id, title: title || 'Tanpa Judul', count, snippets });
      totalMatches += count;
    }
  }
  return { results, totalMatches };
}
