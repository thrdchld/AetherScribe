// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NavigationProvider, useNavigation } from './NavigationContext';
import { registerActiveEditor, unregisterActiveEditor } from '@/src/features/editor/editorBridge';
const { firstChapter } = vi.hoisted(() => ({ firstChapter: vi.fn(async () => ({ id: 7, projectId: 1 })) }));
vi.mock('./ProjectContext', () => ({ useProject: () => ({ projectId: 1 }) }));
vi.mock('@/src/db', () => ({ db: { chapters: {
  where: () => ({ equals: () => ({ first: firstChapter }) }),
  get: async () => ({ id: 7, projectId: 1 }),
} } }));
afterEach(() => { cleanup(); localStorage.clear(); });
const wrapper = ({ children }: { children: React.ReactNode }) => <NavigationProvider>{children}</NavigationProvider>;

it('lets the writer choose another chapter while a first-chapter retry is pending', async () => {
  const retried = Promise.withResolvers<{ id: number; projectId: number }>();
  firstChapter.mockRejectedValueOnce(new Error('Read failed')).mockReturnValueOnce(retried.promise);
  const hook = renderHook(useNavigation, { wrapper });
  await waitFor(() => expect(hook.result.current.chapterSelectionState).toBe('error'));
  act(() => hook.result.current.retryFirstChapter());
  expect(hook.result.current.chapterSelectionState).toBe('loading');
  await act(async () => { await hook.result.current.setActiveChapterId(9); });
  await act(async () => { retried.resolve({ id: 7, projectId: 1 }); });
  expect(hook.result.current.chapterSelectionState).toBe('ready');
  expect(hook.result.current.activeChapterId).toBe(9);
});

it('canonicalizes storage/setter while preserving chapter and entity deep links', async () => {
  localStorage.setItem('aether_view_mode', 'orphans');
  const hook = renderHook(useNavigation, { wrapper });
  await waitFor(() => expect(hook.result.current.activeChapterId).toBe(7));
  expect(hook.result.current.viewMode).toBe('completeness');
  expect(localStorage.getItem('aether_view_mode')).toBe('completeness');
  await act(async () => { await hook.result.current.setViewMode('arc'); });
  expect(hook.result.current.viewMode).toBe('continuity');
  await act(async () => { await hook.result.current.openCodexEntry(44); });
  expect(hook.result.current.viewMode).toBe('codex');
  expect(hook.result.current.pendingCodexEntryId).toBe(44);
  act(() => hook.result.current.openAtlasMarker(9, 3));
  expect(hook.result.current.pendingAtlasTarget).toEqual({ mapId: 9, markerId: 3 });
  expect(hook.result.current.activeChapterId).toBe(7);
});
it('opens the workshop home and preserves the panel that opened the discussion', async () => {
  const hook = renderHook(useNavigation, { wrapper });
  await act(async () => { await hook.result.current.setViewMode('workshop'); });
  expect(hook.result.current.viewMode).toBe('workshop');
  expect(hook.result.current.workshopTarget).toBeNull();
  act(() => hook.result.current.openWorkshop({ mode: 'edit', entryId: 44 }));
  expect(hook.result.current.viewMode).toBe('workshop');
  expect(hook.result.current.workshopTarget).toEqual({ mode: 'edit', entryId: 44 });
  expect(localStorage.getItem('aether_view_mode')).toBe('write');
  act(() => hook.result.current.closeWorkshop());
  expect(hook.result.current.viewMode).toBe('workshop');
  expect(hook.result.current.workshopTarget).toBeNull();
  await act(async () => { await hook.result.current.setViewMode('codex'); });
  act(() => hook.result.current.openWorkshop({ mode: 'edit', entryId: 44 }));
  act(() => hook.result.current.closeWorkshop());
  expect(hook.result.current.viewMode).toBe('codex');
  expect(hook.result.current.workshopTarget).toBeNull();
});

it('keeps the current panel and deep link state if the editor cannot save', async () => {
  const hook = renderHook(useNavigation, { wrapper });
  await waitFor(() => expect(hook.result.current.activeChapterId).toBe(7));
  const bridge = {
    getChapterId: () => 7,
    flush: vi.fn().mockRejectedValue(new Error('quota')),
    reload: vi.fn(),
  };
  registerActiveEditor(bridge);
  try {
    await act(async () => {
      expect(await hook.result.current.openCodexEntry(44)).toBe(false);
      expect(await hook.result.current.openChapterFromSearch(9)).toBe(false);
      expect(await hook.result.current.resumeChapter(9, { novaSessionId: 12 })).toBe(false);
      hook.result.current.jumpToText(9, 'kutipan');
    });
    expect(hook.result.current.viewMode).toBe('write');
    expect(hook.result.current.activeChapterId).toBe(7);
    expect(hook.result.current.pendingCodexEntryId).toBeNull();
    expect(hook.result.current.pendingHighlight).toBeNull();
    expect(hook.result.current.pendingNovaConversation).toBeNull();
    bridge.flush.mockResolvedValue(undefined);
    await act(async () => { hook.result.current.openCodexEntry(44); });
    expect(hook.result.current.viewMode).toBe('codex');
    expect(hook.result.current.pendingCodexEntryId).toBe(44);
  } finally {
    unregisterActiveEditor(bridge);
  }
});

it('opens the Nova conversation target with its chapter and clears it on other navigation', async () => {
  const hook = renderHook(useNavigation, { wrapper });
  await waitFor(() => expect(hook.result.current.activeChapterId).toBe(7));
  await act(async () => { expect(await hook.result.current.resumeChapter(9, { novaSessionId: 12 })).toBe(true); });
  expect(hook.result.current.activeChapterId).toBe(9);
  const target = hook.result.current.pendingNovaConversation;
  expect(target).toEqual({ projectId: 1, chapterId: 9, sessionId: 12 });
  await act(async () => { await hook.result.current.resumeChapter(7); });
  expect(hook.result.current.pendingNovaConversation).toBeNull();
});

it('opens a chapter and its search target atomically, then clears it for title-only navigation', async () => {
  const hook = renderHook(useNavigation, { wrapper });
  await waitFor(() => expect(hook.result.current.activeChapterId).toBe(7));
  const match = { block: 1, offset: 2, text: 'target', before: 'a ', after: '.', chapterHash: 'hash' };
  await act(async () => { expect(await hook.result.current.openChapterFromSearch(9, match)).toBe(true); });
  expect(hook.result.current.viewMode).toBe('write');
  expect(hook.result.current.activeChapterId).toBe(9);
  expect(hook.result.current.pendingChapterSearch).toEqual({ chapterId: 9, projectId: 1, match });
  await act(async () => { await hook.result.current.openChapterFromSearch(9); });
  expect(hook.result.current.pendingChapterSearch).toBeNull();
});
