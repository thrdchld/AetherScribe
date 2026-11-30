import type { Chapter } from '@/src/types';
import { requestId } from '@/src/lib/dataContracts';
import { chapterFromRecord } from './chapterRecord';
export type PersistedChapter = Chapter & { id: number };
export type ChapterCreateInput = Omit<Chapter, 'id'> & { id?: never; listMetadata?: never };
export const CHAPTER_PATCH_FIELDS = ['title', 'status', 'act', 'tension', 'pov', 'wordGoal', 'summary'] satisfies (keyof Chapter)[];
export type ChapterPatch = Partial<Pick<Chapter, (typeof CHAPTER_PATCH_FIELDS)[number]>>;

export function hasGeneratedChapterSummary(chapter: Chapter): boolean {
  return /^[a-f0-9]{64}$/.test(chapter.summarySourceHash ?? '');
}

export function hasManualChapterSummary(chapter: Chapter): boolean {
  // Pembaruan manual menyimpan waktu meskipun penulis mengosongkan ringkasan.
  return !hasGeneratedChapterSummary(chapter) && chapter.summary !== undefined &&
    (chapter.summary !== '' || chapter.summaryUpdatedAt !== undefined);
}
/** A JSON backup carries the original ID for relation remapping. */
export type ChapterExportRecord = PersistedChapter & { listMetadata?: never };

export class ChapterContentConflictError extends Error {
  constructor() {
    super('Isi bab berubah sejak editor membukanya. Salin draf ini sebelum memuat ulang bab.');
    this.name = 'ChapterContentConflictError';
  }
}

export function chapterCreateInput(chapter: Chapter): ChapterCreateInput {
 const { id, ...input } = chapterFromRecord(chapter);
 return input;
}
export function chapterIdentity(chapter: Chapter): number {
 if (!requestId(chapter.id)) throw new Error('Stored chapter has no valid ID');
 return chapter.id;
}
