import { useEffect, useRef, useState, type SetStateAction } from 'react';
import { useToast } from '@/src/hooks/useToast';
import { updateChatSession } from '@/src/services/chatSessionOperations';
import type { ChatSessionDraft, WorkshopReference } from '@/src/types';

const emptyDraft: Omit<ChatSessionDraft, 'revision'> = { input: '', attachedCodexIds: [] };
const emptyChapterIds: number[] = [];
const emptyWorkshopReferences: WorkshopReference[] = [];
type DraftOverride = { revision: string; draft?: ChatSessionDraft; pending?: Promise<boolean> };

export function useAssistantDraft(session: { id?: number; draft?: ChatSessionDraft } | undefined) {
  const { toast } = useToast();
  const overrides = useRef(new Map<number, DraftOverride>());
  const [, refresh] = useState(0);
  const id = session?.id;
  const stored = session?.draft;
  const override = id === undefined ? undefined : overrides.current.get(id);
  const draft = override?.draft ?? (override && override.revision === stored?.revision ? undefined : stored);

  useEffect(() => {
    if (id === undefined || !override || overrides.current.get(id) !== override) return;
    const observed = override.draft ? stored?.revision === override.revision : stored?.revision !== override.revision;
    if (observed) overrides.current.delete(id);
  }, [id, stored, override]);

  const edit = (update: (draft: typeof emptyDraft) => typeof emptyDraft) => {
    if (id === undefined) return;
    const current = overrides.current.get(id);
    const currentDraft = current ? current.draft : stored;
    const fields = update(currentDraft ?? emptyDraft);
    const revision = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
    const next = { ...fields, revision };
    const pending = updateChatSession(id, { draft: next }).then(() => true, () => {
      if (overrides.current.get(id)?.revision === revision) {
        toast.error('Draf belum tersimpan. Perubahan masih ada di kolom pertanyaan.');
      }
      return false;
    });
    overrides.current.set(id, { revision, draft: next, pending });
    refresh(value => value + 1);
  };

  const markSent = (sessionId: number, revision: string) => {
    const current = overrides.current.get(sessionId);
    if (current && current.revision !== revision) return;
    overrides.current.set(sessionId, { revision });
    refresh(value => value + 1);
  };

  const setInput = (value: SetStateAction<string>) => edit(draft => ({
    ...draft, input: typeof value === 'function' ? value(draft.input) : value,
  }));
  const setAttachedCodexIds = (value: SetStateAction<number[]>) => edit(draft => ({
    ...draft, attachedCodexIds: typeof value === 'function' ? value(draft.attachedCodexIds) : value,
  }));
  const setAttachedChapterIds = (update: (ids: number[]) => number[]) => edit(draft => ({
    ...draft, attachedChapterIds: update(draft.attachedChapterIds ?? emptyChapterIds),
  }));
  const setWorkshopReferences = (update: (items: WorkshopReference[]) => WorkshopReference[]) => edit(draft => ({
    ...draft, workshopReferences: update(draft.workshopReferences ?? emptyWorkshopReferences),
  }));

  return { draft, ...(draft ?? emptyDraft), attachedChapterIds: draft?.attachedChapterIds ?? emptyChapterIds,
    workshopReferences: draft?.workshopReferences ?? emptyWorkshopReferences,
    pendingSave: override?.pending,
    setInput, setAttachedCodexIds, setAttachedChapterIds, setWorkshopReferences, markSent };
}
