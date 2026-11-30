import { useProjectChapters } from '@/src/hooks/useChapterQueries';
import { changeChapters, updateChapter } from '@/src/services/chapterOperations';
import { useToast } from '@/src/hooks/useToast';
import type { ChapterPatch } from '@/src/lib/chapterContracts';
import type { Chapter } from '@/src/types';
import { useEffect, useState } from 'react';

export const OUTLINE_DRAFT_FIELDS = ['title', 'pov', 'wordGoal', 'summary'] as const;
export type OutlineField = (typeof OUTLINE_DRAFT_FIELDS)[number];

interface DraftField {
  value: string;
  savedValue?: string;
  error?: string;
  retryable?: boolean;
}

export type OutlineDraft = Partial<Record<OutlineField, DraftField>>;

function makePatch(field: OutlineField, value: string): { patch: ChapterPatch; savedValue: string } {
  if (field !== 'wordGoal') return { patch: { [field]: value }, savedValue: value };

  const goal = Number(value);
  if (!/^\d*$/.test(value) || !Number.isSafeInteger(goal)) {
    throw new Error('Target kata harus berupa bilangan bulat dari 0 sampai 9.007.199.254.740.991.');
  }
  return { patch: { wordGoal: goal }, savedValue: goal ? String(goal) : '' };
}

function savedFieldValue(chapter: Chapter, field: OutlineField): string {
  return String(chapter[field] || '');
}

export function useChapterManagement(projectId: number) {
  const chapters = useProjectChapters(projectId, 'manuscript');
  const { toast } = useToast();

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, OutlineDraft>>({});

  useEffect(() => {
    if (!chapters || Object.keys(drafts).length === 0) return;
    // Tunggu live query memantulkan simpan agar input tidak kembali ke nilai lama.
    setDrafts(current => {
      let next = current;
      for (const chapter of chapters) {
        const id = chapter.id;
        if (id === undefined || !current[id]) continue;
        const draft = { ...current[id] };
        for (const field of OUTLINE_DRAFT_FIELDS) {
          if (draft[field]?.savedValue === savedFieldValue(chapter, field)) {
            delete draft[field];
            if (next === current) next = { ...current };
            if (Object.keys(draft).length) next[id] = draft;
            else delete next[id];
          }
        }
      }
      return next;
    });
  }, [chapters, drafts]);

  const saveField = async (id: number, field: OutlineField, value: string) => {
    const pending: DraftField = { value };
    setDrafts(current => ({ ...current, [id]: { ...current[id], [field]: pending } }));
    const complete = (result: DraftField) => {
      setDrafts(current => current[id]?.[field] === pending
        ? { ...current, [id]: { ...current[id], [field]: result } }
        : current);
    };

    let change: ReturnType<typeof makePatch>;
    try { change = makePatch(field, value); }
    catch (error) {
      complete({ value, error: error instanceof Error ? error.message : 'Nilai tidak valid.' });
      return;
    }

    try {
      await updateChapter(id, change.patch);
      complete({ value, savedValue: change.savedValue });
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Penyimpanan tidak dapat diakses.';
      complete({ value, error: `Draf belum tersimpan. ${reason}`, retryable: true });
    }
  };

  const updateMetadata = async (id: number, patch: Pick<ChapterPatch, 'status' | 'act'>) => {
    try { await updateChapter(id, patch); }
    catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyimpan perubahan bab.');
    }
  };

  const deleteChapter = async (id: number) => {
    if (deleteConfirmId === id) {
      await changeChapters(projectId, 'delete', id);
      setDeleteConfirmId(null);
    } else {
      setDeleteConfirmId(id);
      setTimeout(() => setDeleteConfirmId(null), 3000);
    }
  };

  const addChapter = async () => {
    await changeChapters(projectId, 'add');
  };

  return {
    chapters,
    deleteConfirmId,
    drafts,
    saveField,
    updateMetadata,
    deleteChapter,
    addChapter
  };
}
