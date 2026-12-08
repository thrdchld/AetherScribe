import 'fake-indexeddb/auto';
import { afterAll, afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '@/src/db';
import { updateChapter } from '@/src/services/chapterOperations';
import { AUTO_SUMMARY_KEY, AUTO_SUMMARY_INPUT_LIMIT } from '@/src/lib/autoSummarySettings';
import { summarizeChapterBackground, splitSummaryContent } from './useAutoSummarizer';
const stored = new Map<string, string>();
const session = new Map<string, string>();
const { proxy } = vi.hoisted(() => ({ proxy: vi.fn() }));
vi.mock('@/src/contexts/NavigationContext', () => ({ useNavigation: vi.fn() }));
vi.mock('@/src/services/ai/proxy', () => ({ callProxy: proxy, getLightModelForProvider: () => undefined }));
beforeEach(async () => {
  proxy.mockReset(); proxy.mockResolvedValue('Summary');
  stored.clear();
  session.clear();
  stored.set(AUTO_SUMMARY_KEY, 'true');
  stored.set('ai_key_google', btoa('fixture'));
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null });
  vi.stubGlobal('sessionStorage', { getItem: (key: string) => session.get(key) ?? null });
  await db.chapters.add({ id: 1, projectId: 1, title: 'Chapter', content: 'Original text '.repeat(12), order: 0, lastModified: 100 });
});
afterEach(async () => { vi.unstubAllGlobals(); await db.chapters.clear(); });
afterAll(async () => { await db.delete(); });

it.each([undefined, 'false', 'corrupt'])('requires explicit opt-in when setting is %s', async value => {
  if (value === undefined) stored.delete(AUTO_SUMMARY_KEY);
  else stored.set(AUTO_SUMMARY_KEY, value);
  await summarizeChapterBackground(1);
  expect(proxy).not.toHaveBeenCalled();
});

it('pauses a cloud selection in local mode and uses only enabled Ollama without a key', async () => {
  stored.set('ai_local_only', 'true');
  stored.set('ai_fallback_providers', '["google"]');
  await summarizeChapterBackground(1);
  stored.set('ai_provider', 'ollama');
  await summarizeChapterBackground(1);
  expect(proxy).not.toHaveBeenCalled();
  stored.set('ollama_enabled', 'true');
  stored.set('ai_model_ollama', 'model-local');
  await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledExactlyOnceWith('ollama', expect.objectContaining({ model: 'model-local' }), undefined);
});

it('uses the selected browser credential and summarizes every part of a long chapter', async () => {
  stored.set('ai_key_storage', 'session');
  stored.set('ai_provider', 'openai');
  stored.set('ai_key_openai', btoa('old-persistent-key'));
  session.set('ai_key_google', 'other-provider-key');
  const content = `OPENING_MARKER ${'A'.repeat(AUTO_SUMMARY_INPUT_LIMIT)}\nMIDDLE_MARKER ${'B'.repeat(AUTO_SUMMARY_INPUT_LIMIT)}\nENDING_MARKER`;
  const chunks = splitSummaryContent(content);
  const prompts: string[] = [];
  proxy.mockImplementation((_provider, params) => {
    prompts.push(params.userPrompt);
    return Promise.resolve(prompts.length <= chunks.length ? `Part summary ${prompts.length}` : 'Final consolidated summary');
  });
  await db.chapters.update(1, { content });
  await summarizeChapterBackground(1);
  expect(proxy).not.toHaveBeenCalled();
  session.set('ai_key_openai', 'current-session-key');
  await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledTimes(chunks.length + 1);
  expect(proxy).toHaveBeenNthCalledWith(1, 'openai', expect.objectContaining({
    userPrompt: expect.stringContaining('OPENING_MARKER'),
  }), 'current-session-key');
  expect(prompts.some(prompt => prompt.includes('MIDDLE_MARKER'))).toBe(true);
  expect(prompts.some(prompt => prompt.includes('ENDING_MARKER'))).toBe(true);
  expect(prompts.at(-1)).toContain('Part summary 1');
  expect(prompts.at(-1)).toContain(`Part summary ${chunks.length}`);
  expect((await db.chapters.get(1))?.summary).toBe('Final consolidated summary');
});

it('keeps short chapters on a single AI request', async () => {
  const content = 'Short complete chapter. '.repeat(20);
  expect(splitSummaryContent(content)).toEqual([content]);
  await db.chapters.update(1, { content });
  await summarizeChapterBackground(1);
  expect(proxy).toHaveBeenCalledExactlyOnceWith('google', expect.objectContaining({
    userPrompt: `Teks Bab:\n\n${content}`,
  }), 'fixture');
});

it.each([AUTO_SUMMARY_KEY, 'ai_local_only'])('aborts and discards a pending response after %s changes', async key => {
  const browser = new EventTarget();
  vi.stubGlobal('window', browser);
  const started = Promise.withResolvers<AbortSignal>();
  const response = Promise.withResolvers<string>();
  proxy.mockImplementation((_provider, { signal }) => {
    started.resolve(signal);
    return response.promise;
  });
  const pending = summarizeChapterBackground(1);
  const signal = await started.promise;
  stored.set(key, key === AUTO_SUMMARY_KEY ? 'false' : 'true');
  browser.dispatchEvent(new Event('storage'));
  expect(signal.aborted).toBe(true);
  response.resolve('Late');
  await pending;
  expect((await db.chapters.get(1))?.summary).toBeUndefined();
});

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
