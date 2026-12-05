import { db } from '@/src/db';
import { prepareChapterReferences } from '@/src/features/assistant/hooks/useAssistantChunkEngine';
import { resolveLoreTags } from '@/src/lib/loreUtils';
import { readChapter } from '@/src/services/chapterQueries';
import type { ChatChapterReference, ChatRequestSnapshot, CodexEntry, StoryBibleRule, WorkshopReference } from '@/src/types';

export type { WorkshopReference } from '@/src/types';

export function workshopReferenceKey(reference: WorkshopReference) {
  if (reference.kind === 'quote') return `quote:${reference.chapterId}:${reference.text}`;
  return `${reference.kind}:${reference.id}`;
}

export async function prepareWorkshopReferences(
  projectId: number,
  question: string,
  draftContext: string,
  references: readonly WorkshopReference[],
  entries: CodexEntry[],
  rules: StoryBibleRule[],
  signal: AbortSignal,
): Promise<ChatRequestSnapshot> {
  const codexIds = references.flatMap(reference => reference.kind === 'codex' ? [reference.id] : []);
  const chapterIds = references.flatMap(reference => reference.kind === 'chapter' ? [reference.id] : []);
  const attached = await db.codex.bulkGet(codexIds);
  const profiles = attached.map((entry, index) => {
    if (entry?.projectId !== projectId) {
      const title = references.find(reference => reference.kind === 'codex' && reference.id === codexIds[index])?.title;
      throw new Error(`Lepas rujukan Codex “${title}” yang sudah tidak tersedia.`);
    }
    return entry;
  });
  const quotes: ChatChapterReference[] = [];
  for (const reference of references) {
    if (reference.kind !== 'quote') continue;
    const chapter = await readChapter(reference.chapterId);
    if (chapter?.projectId !== projectId || chapter.lastModified !== reference.revision) {
      throw new Error(`Bab “${reference.title}” berubah atau sudah tidak tersedia. Lepas kutipan lama dan pilih ulang.`);
    }
    quotes.push({ title: chapter.title.trim() || 'Bab tanpa judul', text: reference.text });
  }
  const chapters = await prepareChapterReferences(question, projectId, chapterIds, [...profiles, ...entries], signal);
  signal.throwIfAborted();
  const lore = profiles.map(({ name, category, aliases, description }) => [
    `[Profil Codex rujukan: ${name}]`,
    `Kategori: ${category}`,
    aliases?.length && `Alias: ${aliases.join(', ').slice(0, 500)}`,
    description && `Deskripsi: ${description.slice(0, 3000)}`,
  ].filter(Boolean).join('\n'));
  return {
    message: [resolveLoreTags(question, entries, rules), ...lore].join('\n\n'),
    chapterContext: draftContext,
    loreNames: profiles.map(({ name }) => name),
    chapterReferences: [...quotes, ...chapters],
  };
}
