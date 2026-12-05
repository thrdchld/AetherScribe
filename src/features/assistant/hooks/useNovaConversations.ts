import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigation } from '@/src/contexts/NavigationContext';
import {
  createNovaConversation, deleteNovaConversation, ensureNovaConversation, readNovaConversation,
  requireNovaConversationRevision, saveNovaMessages,
} from '@/src/services/chatSessionOperations';
import type { ChatMessage } from '@/src/types';

function lastOpenedId(storageKey: string) {
  try {
    const id = Number(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(id) && id > 0) return id;
  } catch {
    // IndexedDB can still provide the latest conversation without this preference.
  }
}

export function useNovaConversations(projectId: number, chapterId?: number) {
  const { pendingNovaConversation, clearPendingNovaConversation } = useNavigation();
  const requested = pendingNovaConversation?.projectId === projectId && pendingNovaConversation.chapterId === chapterId
    ? pendingNovaConversation : undefined;
  const scopeKey = JSON.stringify([projectId, chapterId]);
  const storageKey = `aether_nova_conversation:${scopeKey}`;
  const [selection, setSelection] = useState<{ scopeKey: string; id: number }>();
  const selectedId = selection?.scopeKey === scopeKey ? selection.id : undefined;
  const activeSelection = useRef({ scopeKey, selectedId });
  const mounted = useRef(false);
  const pendingWrites = useRef(new Map<number, { revision: number; onQuestionSaved?: () => void }>());
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useLayoutEffect(() => {
    activeSelection.current = { scopeKey, selectedId };
    if (selectedId === undefined) return;
    try {
      localStorage.setItem(storageKey, String(selectedId));
    } catch {
      // The saved conversations remain available through IndexedDB.
    }
  }, [scopeKey, selectedId, storageKey]);

  useEffect(() => {
    if (!projectId || (selectedId !== undefined && !requested)) return;
    let cancelled = false;
    const openConversation = async () => {
      const scope = { projectId, chapterId };
      const lastId = requested?.sessionId ?? lastOpenedId(storageKey);
      const previous = lastId === undefined ? undefined : await readNovaConversation(scope, lastId);
      return previous?.id ?? ensureNovaConversation(scope);
    };
    void openConversation().then(id => {
      if (cancelled) return;
      setSelection(current => !requested && current?.scopeKey === scopeKey ? current : { scopeKey, id });
      if (requested) clearPendingNovaConversation(requested);
    }).catch(error => {
      if (!cancelled) console.error('Gagal membuka percakapan Nova.', error);
    });
    return () => { cancelled = true; };
  }, [chapterId, clearPendingNovaConversation, projectId, requested, scopeKey, selectedId, storageKey]);

  const loaded = useLiveQuery(async () => selectedId === undefined
    ? undefined
    : { scopeKey, id: selectedId, session: await readNovaConversation({ projectId, chapterId }, selectedId) },
  [chapterId, projectId, scopeKey, selectedId]);
  const current = loaded?.scopeKey === scopeKey && loaded.id === selectedId ? loaded : undefined;
  const session = current?.session;
  useEffect(() => {
    // The selected row may also disappear from another tab.
    if (current && !current.session) {
      setSelection(previous => previous?.scopeKey === scopeKey && previous.id === selectedId ? undefined : previous);
    }
  }, [current, scopeKey, selectedId]);
  const [saved, setSaved] = useState<{ id: number; lastMessageAt: number; messages: ChatMessage[] }>();
  const latest = session && saved?.id === session.id && saved.lastMessageAt > session.lastMessageAt
    ? saved : session;

  const selectConversation = async (id: number) => {
    const request = activeSelection.current;
    const found = await readNovaConversation({ projectId, chapterId }, id);
    if (!found || activeSelection.current !== request) return false;
    setSelection({ scopeKey, id });
    return true;
  };

  const createConversation = async () => {
    const request = activeSelection.current;
    const id = await createNovaConversation({ projectId, chapterId });
    if (activeSelection.current === request) setSelection({ scopeKey, id });
    return id;
  };

  const deleteConversation = async (id: number) => {
    await deleteNovaConversation({ projectId, chapterId }, id);
    setSelection(current => current?.scopeKey === scopeKey && current.id === id ? undefined : current);
  };

  const runConversationTurn = async (run: () => Promise<unknown>, onQuestionSaved?: () => void) => {
    const id = session?.id;
    if (id === undefined || !latest || pendingWrites.current.has(id)) return;
    const turn = { revision: latest.lastMessageAt, onQuestionSaved };
    pendingWrites.current.set(id, turn);
    try {
      const runIfCurrent = async () => {
        await requireNovaConversationRevision({ projectId, chapterId }, id, turn.revision);
        if (mounted.current) await run();
      };
      if (navigator.locks) {
        await navigator.locks.request(`aether-nova-conversation:${id}`, { ifAvailable: true }, async lock => {
          if (!lock) throw new Error('Nova sedang menjawab di tab lain. Coba lagi setelah balasannya selesai.');
          await runIfCurrent();
        });
      } else {
        await runIfCurrent();
      }
    } finally {
      pendingWrites.current.delete(id);
    }
  };

  const saveMessages = async (id: number, messages: ChatMessage[]) => {
    const turn = pendingWrites.current.get(id);
    if (!turn) throw new Error('Giliran Nova sudah tidak aktif.');
    const saved = await saveNovaMessages({ projectId, chapterId }, id, messages, turn.revision);
    turn.revision = saved.lastMessageAt;
    const active = activeSelection.current;
    // Live query can still show the previous revision when the stream finishes.
    if (active.scopeKey === scopeKey && active.selectedId === id) setSaved({ id, ...saved });
    turn.onQuestionSaved?.();
    turn.onQuestionSaved = undefined;
  };

  return { session, messages: latest?.messages, createConversation, selectConversation, deleteConversation, runConversationTurn, saveMessages };
}
