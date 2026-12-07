import { readFirstChapter, readChapter } from '@/src/services/chapterQueries';
import { normalizeViewMode } from '@/src/lib/studioNavigation';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import { ViewMode, WorkshopTarget } from '@/src/types';
import { useProject } from '@/src/contexts/ProjectContext';
import { flushActiveEditor, getActiveEditorChapterId } from '@/src/features/editor/editorBridge';
import type { ChapterSearchMatch } from '@/src/lib/globalSearch';
import { readEditPosition, type EditPosition } from '@/src/features/editor/editPosition';

type ChapterSearchTarget = { projectId: number; chapterId: number; match: ChapterSearchMatch };
type ChapterResumeTarget = EditPosition & { projectId: number; chapterId: number };
type NovaConversationTarget = { projectId: number; chapterId: number; sessionId: number };
type NovaExcerptTarget = { projectId: number; chapterId: number; text: string };
type ChapterSelection = {
  projectId: number | null;
  chapterId: number | null;
  state: 'loading' | 'ready' | 'error';
};

const VIEW_MODE_STORAGE_KEY = 'aether_view_mode';
/** Baca panel terakhir dari localStorage; fallback ke 'write' bila kosong/tidak valid. */
function loadInitialViewMode(): ViewMode {
  try {
    return normalizeViewMode(localStorage.getItem(VIEW_MODE_STORAGE_KEY));
  } catch {
    // localStorage tidak tersedia (mode privasi/SSR) — pakai default.
  }
  return 'write';
}

interface NavigationContextType {
  activeChapterId: number | null;
  chapterSelectionState: ChapterSelection['state'];
  retryFirstChapter: () => void;
  chapterReadAttempt: number;
  retryChapterRead: () => void;
  setActiveChapterId: (id: number | null) => Promise<boolean>;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => Promise<boolean>;
  /** Teks yang harus disorot & di-scroll di editor setelah berpindah ke sana. */
  pendingHighlight: string | null;
  /** Pindah ke editor pada bab tertentu lalu sorot sepotong teks (mis. dari Cek Konsistensi). */
  jumpToText: (chapterId: number, text: string) => void;
  clearPendingHighlight: () => void;
  pendingChapterSearch: ChapterSearchTarget | null;
  openChapterFromSearch: (chapterId: number, match?: ChapterSearchMatch) => Promise<boolean>;
  clearPendingChapterSearch: (target: ChapterSearchTarget) => void;
  pendingChapterResume: ChapterResumeTarget | null;
  resumeChapter: (chapterId: number, options?: { novaSessionId?: number }) => Promise<boolean>;
  clearPendingChapterResume: (target: ChapterResumeTarget) => void;
  pendingNovaConversation: NovaConversationTarget | null;
  clearPendingNovaConversation: (target: NovaConversationTarget) => void;
  pendingNovaExcerpt: NovaExcerptTarget | null;
  openNovaExcerpt: (chapterId: number, text: string) => Promise<boolean>;
  clearPendingNovaExcerpt: (target: NovaExcerptTarget) => void;
  /** Entri Codex yang harus dibuka detailnya setelah berpindah ke panel Codex (deep-link). */
  pendingCodexEntryId: number | null;
  /** Pindah ke panel Codex lalu buka modal detail entri tertentu (mis. dari panel Kelengkapan). */
  openCodexEntry: (entryId: number) => Promise<boolean>;
  clearPendingCodexEntry: () => void;
  pendingFactionId: number | undefined;
  openFaction: (id: number) => Promise<boolean>;
  clearPendingFaction: () => void;
  /** Target penanda & peta Atlas yang harus disorot setelah berpindah ke panel Atlas (deep-link). */
  pendingAtlasTarget: { mapId: number; markerId?: number } | null;
  /** Pindah ke panel Atlas lalu buka peta tertentu dan sorot penandanya jika ada. */
  openAtlasMarker: (mapId: number, markerId?: number) => void;
  clearPendingAtlasTarget: () => void;
  /** Sasaran sesi Lokakarya Codex yang sedang aktif (null bila tidak sedang di Lokakarya). */
  workshopTarget: WorkshopTarget | null;
  /** Buka Lokakarya Codex untuk entitas tertentu; mengingat panel asal untuk tombol Kembali. */
  openWorkshop: (target: WorkshopTarget) => void;
  /** Tutup Lokakarya dan kembali ke panel sebelum membukanya (default 'codex'). */
  closeWorkshop: () => void;
}

const NavigationContext = createContext<NavigationContextType | undefined>(undefined);

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const { projectId } = useProject();
  const [selection, setSelection] = useState<ChapterSelection>();
  const currentSelection = selection?.projectId === projectId ? selection : undefined;
  const activeChapterId = currentSelection?.chapterId ?? null;
  const chapterSelectionState = currentSelection?.state ?? 'loading';
  const [chapterReadAttempt, setChapterReadAttempt] = useState(0);
  const retryChapterRead = useCallback(() => setChapterReadAttempt(previous => previous + 1), []);
  const [viewMode, setViewMode] = useState<ViewMode>(loadInitialViewMode);
  const [pendingHighlight, setPendingHighlight] = useState<string | null>(null);
  const [pendingChapterSearch, setPendingChapterSearch] = useState<ChapterSearchTarget | null>(null);
  const [pendingChapterResume, setPendingChapterResume] = useState<ChapterResumeTarget | null>(null);
  const [pendingNovaConversation, setPendingNovaConversation] = useState<NovaConversationTarget | null>(null);
  const [pendingNovaExcerpt, setPendingNovaExcerpt] = useState<NovaExcerptTarget | null>(null);
  const [pendingCodexEntryId, setPendingCodexEntryId] = useState<number | null>(null);
  const [factionTarget, setFactionTarget] = useState<{ projectId: number; id: number }>();
  const [pendingAtlasTarget, setPendingAtlasTarget] = useState<{ mapId: number; markerId?: number } | null>(null);
  const [workshopSelection, setWorkshopSelection] = useState<{ projectId: number; target: WorkshopTarget } | null>(null);
  const workshopTarget = workshopSelection?.projectId === projectId ? workshopSelection.target : null;
  // Lacak proyek sebelumnya agar bisa membedakan refresh (restore panel) vs ganti proyek (reset ke editor).
  const prevProjectIdRef = useRef<number | null>(null);
  // Panel asal sebelum membuka Lokakarya, agar tombol Kembali memulihkan tempat semula.
  const workshopReturnRef = useRef<ViewMode>('codex');
  const navigationRequest = useRef(0);

  const setActiveChapterId = useCallback((chapterId: number | null) => {
    setSelection({ projectId, chapterId, state: 'ready' });
  }, [projectId]);

  const retryFirstChapter = useCallback(() => {
    if (projectId == null) return;
    const pending: ChapterSelection = { projectId, chapterId: null, state: 'loading' };
    setSelection(pending);
    void readFirstChapter(projectId).then(chapter => {
      setSelection(current => current === pending
        ? { projectId, chapterId: chapter?.id ?? null, state: 'ready' } : current);
    }, () => {
      setSelection(current => current === pending ? { ...pending, state: 'error' } : current);
    });
  }, [projectId]);

  const navigate = useCallback((leavesEditor: boolean, apply: () => void): Promise<boolean> => {
    const request = ++navigationRequest.current;
    const commit = () => {
      setPendingChapterSearch(null);
      setPendingChapterResume(null);
      setPendingNovaConversation(null);
      setPendingNovaExcerpt(null);
      apply();
    };
    if (!leavesEditor || getActiveEditorChapterId() === null) {
      commit();
      return Promise.resolve(true);
    }
    // Editor menampilkan kegagalan dan mempertahankan draf untuk percobaan berikutnya.
    return flushActiveEditor().then(() => {
      if (navigationRequest.current !== request) return false;
      // Lepas editor sebelum ia menerima input berikutnya setelah simpan berhasil.
      flushSync(commit);
      return true;
    }, () => false);
  }, []);

  const selectChapter = useCallback((id: number | null) => {
    if (id === activeChapterId && chapterSelectionState === 'ready') return Promise.resolve(true);
    return navigate(viewMode === 'write', () => setActiveChapterId(id));
  }, [activeChapterId, chapterSelectionState, navigate, setActiveChapterId, viewMode]);

  const selectView = useCallback((mode: ViewMode) => {
    const next = normalizeViewMode(mode);
    if (next === viewMode && (next !== 'workshop' || !workshopTarget)) return Promise.resolve(true);
    return navigate(viewMode === 'write', () => {
      setWorkshopSelection(null);
      setViewMode(next);
    });
  }, [navigate, viewMode, workshopTarget]);

  const jumpToText = useCallback((chapterId: number, text: string) => {
    void navigate(viewMode === 'write' && chapterId !== activeChapterId, () => {
      setActiveChapterId(chapterId);
      setViewMode('write');
      setPendingHighlight(text);
    });
  }, [activeChapterId, navigate, setActiveChapterId, viewMode]);

  const clearPendingHighlight = useCallback(() => setPendingHighlight(null), []);

  const openChapterFromSearch = useCallback((chapterId: number, match?: ChapterSearchMatch) => {
    if (projectId == null) return Promise.resolve(false);
    return navigate(viewMode === 'write' && chapterId !== activeChapterId, () => {
      setPendingHighlight(null);
      setPendingChapterSearch(match ? { projectId, chapterId, match } : null);
      setActiveChapterId(chapterId);
      setViewMode('write');
    });
  }, [activeChapterId, navigate, projectId, setActiveChapterId, viewMode]);
  const clearPendingChapterSearch = useCallback((target: ChapterSearchTarget) => {
    setPendingChapterSearch(current => current === target ? null : current);
  }, []);

  const resumeChapter = useCallback((chapterId: number, options?: { novaSessionId?: number }) => {
    if (projectId == null) return Promise.resolve(false);
    return navigate(viewMode === 'write' && chapterId !== activeChapterId, () => {
      const saved = readEditPosition(projectId, chapterId);
      setPendingHighlight(null);
      setPendingChapterResume(saved ? { projectId, chapterId, ...saved } : null);
      if (options?.novaSessionId !== undefined) {
        setPendingNovaConversation({ projectId, chapterId, sessionId: options.novaSessionId });
      }
      setActiveChapterId(chapterId);
      setViewMode('write');
    });
  }, [activeChapterId, navigate, projectId, setActiveChapterId, viewMode]);
  const clearPendingChapterResume = useCallback((target: ChapterResumeTarget) => {
    setPendingChapterResume(current => current === target ? null : current);
  }, []);
  const clearPendingNovaConversation = useCallback((target: NovaConversationTarget) => {
    setPendingNovaConversation(current => current === target ? null : current);
  }, []);

  const openNovaExcerpt = useCallback(async (chapterId: number, text: string) => {
    if (projectId == null) return false;
    const request = navigationRequest.current;
    const chapter = await readChapter(chapterId);
    if (chapter?.projectId !== projectId || navigationRequest.current !== request) return false;
    return navigate(viewMode === 'write' && chapterId !== activeChapterId, () => {
      setPendingHighlight(null);
      setPendingNovaExcerpt({ projectId, chapterId, text });
      setActiveChapterId(chapterId);
      setViewMode('write');
    });
  }, [activeChapterId, navigate, projectId, setActiveChapterId, viewMode]);

  const clearPendingNovaExcerpt = useCallback((target: NovaExcerptTarget) => {
    setPendingNovaExcerpt(current => current === target ? null : current);
  }, []);

  const openCodexEntry = useCallback((entryId: number) => {
    return navigate(viewMode === 'write', () => {
      setPendingCodexEntryId(entryId);
      setViewMode('codex');
    });
  }, [navigate, viewMode]);

  const clearPendingCodexEntry = useCallback(() => setPendingCodexEntryId(null), []);

  const openFaction = useCallback((id: number) => {
    if (projectId == null) return Promise.resolve(false);
    return navigate(viewMode === 'write', () => {
      setFactionTarget({ projectId, id });
      setViewMode('factions');
    });
  }, [navigate, projectId, viewMode]);

  const clearPendingFaction = useCallback(() => setFactionTarget(undefined), []);

  const openAtlasMarker = useCallback((mapId: number, markerId?: number) => {
    void navigate(viewMode === 'write', () => {
      setPendingAtlasTarget({ mapId, markerId });
      setViewMode('atlas');
    });
  }, [navigate, viewMode]);

  const clearPendingAtlasTarget = useCallback(() => setPendingAtlasTarget(null), []);

  const openWorkshop = useCallback((target: WorkshopTarget) => {
    if (projectId == null) return;
    void navigate(viewMode === 'write', () => {
      if (!workshopTarget || viewMode !== 'workshop') workshopReturnRef.current = viewMode;
      setWorkshopSelection({ projectId, target });
      setViewMode('workshop');
    });
  }, [navigate, projectId, viewMode, workshopTarget]);

  const closeWorkshop = useCallback(() => {
    setWorkshopSelection(null);
    setViewMode(workshopReturnRef.current || 'codex');
  }, []);

  // Refresh dari Lokakarya memulihkan panel terakhir yang disimpan.
  useEffect(() => {
    if (viewMode === 'workshop') return;
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, viewMode);
    } catch {
      // localStorage tidak tersedia — abaikan.
    }
  }, [viewMode]);

  // Load first chapter when project changes
  useEffect(() => {
    if (projectId) {
      retryFirstChapter();
      // Hanya reset ke editor saat benar-benar BERPINDAH proyek, bukan saat
      // proyek pertama dimuat (refresh) — agar panel terpulihkan dari localStorage.
      if (prevProjectIdRef.current !== null && prevProjectIdRef.current !== projectId) {
        ++navigationRequest.current;
        setPendingChapterSearch(null);
        setPendingChapterResume(null);
        setPendingNovaConversation(null);
        setPendingNovaExcerpt(null);
        setWorkshopSelection(null);
        setViewMode('write');
      }
      prevProjectIdRef.current = projectId;
    }
  }, [projectId, retryFirstChapter]);

  // Handle case where active chapter is deleted
  useEffect(() => {
    if (!activeChapterId || !projectId || !currentSelection) return;
    let active = true;
    void readChapter(activeChapterId).then(async chapter => {
      if (!active || chapter?.projectId === projectId) return;
      try {
        const first = await readFirstChapter(projectId);
        if (active && first?.id !== activeChapterId) {
          setSelection(current => current === currentSelection
            ? { projectId, chapterId: first?.id ?? null, state: 'ready' } : current);
        }
      } catch {
        if (active) setSelection(current => current === currentSelection
          ? { projectId, chapterId: null, state: 'error' } : current);
      }
    }, () => {
      // Editor menangani kegagalan baca. Pertahankan bab terpilih untuk percobaan ulang.
    });
    return () => { active = false; };
  }, [activeChapterId, currentSelection, projectId]);

  return (
    <NavigationContext.Provider value={{
      activeChapterId,
      chapterSelectionState,
      retryFirstChapter,
      chapterReadAttempt,
      retryChapterRead,
      setActiveChapterId: selectChapter,
      viewMode,
      setViewMode: selectView,
      pendingHighlight,
      jumpToText,
      clearPendingHighlight,
      pendingChapterSearch,
      openChapterFromSearch,
      clearPendingChapterSearch,
      pendingChapterResume,
      resumeChapter,
      clearPendingChapterResume,
      pendingNovaConversation,
      clearPendingNovaConversation,
      pendingNovaExcerpt,
      openNovaExcerpt,
      clearPendingNovaExcerpt,
      pendingCodexEntryId,
      openCodexEntry,
      clearPendingCodexEntry,
      pendingFactionId: factionTarget?.projectId === projectId ? factionTarget?.id : undefined,
      openFaction,
      clearPendingFaction,
      pendingAtlasTarget,
      openAtlasMarker,
      clearPendingAtlasTarget,
      workshopTarget,
      openWorkshop,
      closeWorkshop
    }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const context = useContext(NavigationContext);
  if (context === undefined) {
    throw new Error('useNavigation must be used within a NavigationProvider');
  }
  return context;
}
