import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { updateChapter } from '@/src/services/chapterOperations';
import { summarizeChapterBackground } from './useAutoSummarizer';
const { proxy } = vi.hoisted(() => ({ proxy: vi.fn() }));
vi.mock('@/src/contexts/NavigationContext', () => ({ useNavigation: vi.fn() }));
vi.mock('@/src/services/ai/proxy', () => ({ callProxy: proxy, getLightModelForProvider: () => undefined }));
beforeEach(async () => {
  proxy.mockReset(); proxy.mockResolvedValue('Summary');
  vi.stubGlobal('localStorage', { getItem: (key: string) => key.startsWith('ai_key_') ? btoa('fixture') : null });
  vi.stubGlobal('sessionStorage', { getItem: () => null });
  await db.chapters.add({ id: 1, projectId: 1, title: 'Chapter', content: 'Original text '.repeat(12), order: 0, lastModified: 100 });
});
afterEach(async () => { vi.unstubAllGlobals(); await db.chapters.clear(); });
afterAll(async () => { await db.delete(); });
it('F29 commits only an unchanged version and skips a fresh hash-matched summary', async () => {
  await summarizeChapterBackground(1);
  const chapter = (await db.chapters.get(1))!;
  expect(chapter.summary).toBe('Summary'); expect(chapter.summaryUpdatedAt).toBe(100); expect(chapter.summarySourceHash).toMatch(/^[a-f0-9]{64}$/);
  await summarizeChapterBackground(1); expect(proxy).toHaveBeenCalledTimes(1);
});
it.each(['content', 'timestamp', 'deleted', 'manual-summary', 'manual-clear'])('discards response after %s changes during request', async change => {
  let finish: (value: string) => void;
  let started: () => void; const ready = new Promise<void>(resolve => { started = resolve; });
  proxy.mockImplementation(() => { started!(); return new Promise<string>(resolve => { finish = resolve; }); });
  const pending = summarizeChapterBackground(1); await ready;
  if (change === 'deleted') await db.chapters.delete(1);
  else if (change === 'manual-summary' || change === 'manual-clear') await updateChapter(1, { summary: change === 'manual-clear' ? '' : 'Manual' });
  else await db.chapters.update(1, change === 'content' ? { content: 'Changed '.repeat(20) } : { lastModified: 101 });
  finish!('Stale'); await pending;
  const chapter = await db.chapters.get(1);
  expect(chapter?.summary).not.toBe('Stale'); expect(chapter?.summarySourceHash).toBeUndefined();
  if (change === 'manual-summary' || change === 'manual-clear') {
    expect(chapter?.summary).toBe(change === 'manual-clear' ? '' : 'Manual');
    await summarizeChapterBackground(1);
    expect(proxy).toHaveBeenCalledTimes(1);
  }
});
it('F29 concurrent calls share the in-flight guard', async () => {
  let finish: (value: string) => void; let started: () => void;
  const ready = new Promise<void>(resolve => { started = resolve; });
  proxy.mockImplementation(() => { started!(); return new Promise<string>(resolve => { finish = resolve; }); });
  const first = summarizeChapterBackground(1); await ready;
  await summarizeChapterBackground(1); expect(proxy).toHaveBeenCalledTimes(1);
  finish!('Summary'); await first;
});
it.each([undefined, 0, 100])('A11 protects a legacy summary without a source hash and timestamp %s', async summaryUpdatedAt => {
  await db.chapters.update(1, { summary: 'Legacy', summaryUpdatedAt });
  await summarizeChapterBackground(1);
  expect(proxy).not.toHaveBeenCalled();
  expect((await db.chapters.get(1))?.summary).toBe('Legacy');
});
it('A11 continues to regenerate AI summaries until the writer saves the same text as manual', async () => {
  await summarizeChapterBackground(1);
  await db.chapters.update(1, { content: 'Updated text '.repeat(12), lastModified: 101 });
  proxy.mockResolvedValueOnce('Updated summary');
  await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledTimes(2);
  expect((await db.chapters.get(1))?.summary).toBe('Updated summary');
  await updateChapter(1, { summary: 'Updated summary' });
  expect((await db.chapters.get(1))?.summarySourceHash).toBeUndefined();
  await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledTimes(2);
});
it('F29 zero source timestamp can still be fresh when its hash matches', async () => {
  await db.chapters.update(1, { lastModified: 0 });
  await summarizeChapterBackground(1); await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledTimes(1);
});
