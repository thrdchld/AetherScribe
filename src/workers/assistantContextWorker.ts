import { buildExcerptContext, getLastScene, getRelevantScenes, splitIntoScenes } from '@/src/lib/chunkEngine';
import { htmlToPlainText } from '@/src/lib/manuscriptChunker';
import type { CodexEntry } from '@/src/types';

export interface AssistantContextRequest {
  content: string;
  question: string;
  excerptOnly: boolean;
  codexEntries: Pick<CodexEntry, 'name' | 'aliases'>[];
}

export interface AssistantExcerpt {
  context: string;
  name: string;
  truncated?: boolean;
}

self.onmessage = ({ data }: MessageEvent<AssistantContextRequest>) => {
  const { content, question, excerptOnly, codexEntries } = data;
  const withBreaks = content.replace(/<hr\b[^>]*>|\n\s*\n\s*\n+/gi, '\n***\n');
  const scenes = splitIntoScenes(htmlToPlainText(withBreaks));
  const relevant = excerptOnly ? [] : getRelevantScenes(question, scenes, codexEntries);
  const last = getLastScene(scenes);
  const selected = relevant.length ? relevant : last ? [last] : [];
  const numbers = selected.map(scene => scene.index + 1).join(' & ');
  const name = numbers ? `Scene${selected.length === 1 ? '' : 's'} ${numbers}` : '';
  const context = buildExcerptContext(selected.map(scene => ({
    ...scene,
    content: scene.content.length > 3000 ? scene.content.slice(0, 3000) + '\n[…]' : scene.content,
  })));
  self.postMessage({ name, context, truncated: selected.some(scene => scene.content.length > 3000) } satisfies AssistantExcerpt);
};
