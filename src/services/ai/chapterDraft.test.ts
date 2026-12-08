import { beforeEach, expect, it, vi } from 'vitest';
import { processChapterDraft } from './chapterDraft';
import type { ChapterDraftParams } from './chapterDraft';

const { execute, resolveContext, countScenes, searchScenes } = vi.hoisted(() => ({ execute: vi.fn(), resolveContext: vi.fn(), countScenes: vi.fn(), searchScenes: vi.fn() }));
vi.mock('./execution', () => ({ executeAIAction: execute }));
vi.mock('./context', () => ({ resolveContextBuilder: resolveContext }));
vi.mock('@/src/services/contextEngine', () => ({ countIndexedScenes: countScenes, searchManuscript: searchScenes }));

const params: ChapterDraftParams = {
  chapterId: 12, projectId: 3, chapterTitle: 'Bab Dua', point: 'Mira menemukan surat di laci.',
  planPoints: ['Mira pulang.', 'Mira menemukan surat di laci.', 'Mira membaca surat itu.'], activePointIndex: 1,
  chapterContext: 'Bab sebelumnya berakhir di rumah Mira.', previousDraft: 'Mira menutup pintu.',
  bibleRules: [], codexEntries: [], relationships: [],
};

beforeEach(() => { execute.mockReset(); resolveContext.mockReset(); countScenes.mockReset().mockResolvedValue(0); searchScenes.mockReset().mockResolvedValue([]); });

it('builds a scene prompt with chapter-scoped canon context and the preceding draft', async () => {
  resolveContext.mockResolvedValue({ contextBlock: 'Mira tinggal di Bandung.' });
  let prompts: { systemInstruction: string; userPrompt: string } | undefined;
  execute.mockImplementation(async (config: { buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<{ systemInstruction: string; userPrompt: string }>; callOptions: { onChunk?: (chunk: string) => void; onFinish?: (status: 'complete') => void } }) => {
    prompts = await config.buildPrompts({ useCaching: false, settings: { contextDepth: 'balanced' } });
    config.callOptions.onChunk?.('Paragraf baru.');
    config.callOptions.onFinish?.('complete');
    return '  Hasil adegan.  ';
  });
  const onChunk = vi.fn();
  const onFinish = vi.fn();
  await expect(processChapterDraft({ ...params, draftOpening: 'Mira sejak awal membawa kunci kuningan.', onChunk, onFinish })).resolves.toEqual({ text: 'Hasil adegan.', status: 'complete' });
  expect(resolveContext).toHaveBeenCalledWith(false, 'balanced', [], [], [], expect.stringContaining('Mira menutup pintu.'), { chapterId: 12 });
  const ragQuery = resolveContext.mock.calls[0][0][5] as string;
  expect(ragQuery).toContain('Mira sejak awal membawa kunci kuningan.');
  expect(ragQuery.indexOf('Mira sejak awal membawa kunci kuningan.')).toBeLessThan(ragQuery.indexOf(params.previousDraft));
  expect(ragQuery.indexOf(params.previousDraft)).toBeLessThan(ragQuery.indexOf(params.point));
  expect(ragQuery.trim().endsWith(params.point)).toBe(true);
  expect(execute.mock.calls[0][0].abortKey).toBe('chapter-draft');
  expect(prompts?.systemInstruction).toContain('Mira tinggal di Bandung.');
  expect(prompts?.systemInstruction).toContain('ikuti perubahan paling akhir yang dinyatakan jelas');
  expect(prompts?.systemInstruction).toContain('bukan keadaan terkini secara otomatis');
  expect(prompts?.systemInstruction).toContain('informasi yang benar-benar diketahui setiap tokoh');
  expect(prompts?.systemInstruction).toContain('jangan mengarang detail spesifik');
  expect(prompts?.userPrompt).toContain('[POIN SEBELUMNYA] 1. Mira pulang.');
  expect(prompts?.userPrompt).toContain('[POIN AKTIF] 2. Mira menemukan surat di laci.');
  expect(prompts?.userPrompt).toContain('[POIN BERIKUTNYA] 3. Mira membaca surat itu.');
  expect(prompts?.userPrompt).toContain('Mira menemukan surat di laci.');
  expect(prompts?.userPrompt).toContain('Mira sejak awal membawa kunci kuningan.');
  expect(prompts?.userPrompt).toContain('Mira menutup pintu.');
  expect(onChunk).toHaveBeenCalledWith('Paragraf baru.');
  expect(onFinish).toHaveBeenCalledWith('complete');
});


it('uses related indexed scenes from the same chapter as continuity references', async () => {
  countScenes.mockResolvedValue(25);
  searchScenes.mockResolvedValue([
    { chapterId: 12, chunkIndex: 2, snippet: 'Mira menyimpan kunci kuningan di saku mantel.', score: 0.91 },
    { chapterId: 12, chunkIndex: 3, snippet: 'Mira pernah memakai mantel merah yang sudah dibuang.', score: 0.90 },
    { chapterId: 13, chunkIndex: 1, snippet: 'Adegan dari bab lain yang tidak boleh masuk.', score: 0.89 },
  ]);
  resolveContext.mockResolvedValue({});
  let userPrompt = '';
  execute.mockImplementation(async (config: { buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<{ userPrompt: string }> }) => {
    userPrompt = (await config.buildPrompts({ useCaching: false, settings: { contextDepth: 'balanced' } })).userPrompt;
    return 'Draf lanjutan.';
  });

  await processChapterDraft({ ...params, draftOpening: 'Mira pulang ke rumah.', draftTextForMatching: 'Mira menyimpan kunci kuningan di saku mantel.' });

  expect(searchScenes).toHaveBeenCalledWith(3, expect.stringContaining(params.point), 40, 12);
  expect(userPrompt).toContain('Mira menyimpan kunci kuningan di saku mantel.');
  expect(userPrompt).not.toContain('Mira pernah memakai mantel merah yang sudah dibuang.');
  expect(userPrompt).not.toContain('Adegan dari bab lain yang tidak boleh masuk.');
});

it('does not search or trigger semantic retrieval when no manuscript index exists', async () => {
  countScenes.mockResolvedValue(0);
  resolveContext.mockResolvedValue({});
  execute.mockImplementation(async (config: { buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<unknown> }) => {
    await config.buildPrompts({ useCaching: false, settings: { contextDepth: 'balanced' } });
    return 'Draf.';
  });

  await processChapterDraft(params);

  expect(searchScenes).not.toHaveBeenCalled();
});

it('keeps cached canon context separate from the system instruction', async () => {
  resolveContext.mockResolvedValue({ cachedContext: ['Story Bible tersimpan.'] });
  execute.mockImplementation(async (config: { buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<{ systemInstruction: string; cachedContext?: string[] }> }) => {
    const prompts = await config.buildPrompts({ useCaching: true, settings: { contextDepth: 'balanced' } });
    expect(prompts.cachedContext).toEqual(['Story Bible tersimpan.']);
    expect(prompts.systemInstruction).not.toContain('KONTEKS KANON CERITA');
    return 'Draf.';
  });
  await expect(processChapterDraft(params)).resolves.toEqual({ text: 'Draf.', status: 'complete' });
});

it('returns a partial-output status so sequential writing can stop safely', async () => {
  resolveContext.mockResolvedValue({});
  execute.mockImplementation(async (config: { buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<unknown>; callOptions: { onFinish?: (status: 'length') => void } }) => {
    await config.buildPrompts({ useCaching: false, settings: { contextDepth: 'balanced' } });
    config.callOptions.onFinish?.('length');
    return 'Draf terpotong.';
  });
  const onFinish = vi.fn();
  await expect(processChapterDraft({ ...params, onFinish })).resolves.toEqual({
    text: 'Draf terpotong.', status: 'length',
  });
  expect(onFinish).toHaveBeenCalledWith('length');
});

it('uses the editor-specific abort key so parallel editors can cancel independently', async () => {
  resolveContext.mockResolvedValue({});
  execute.mockImplementation(async (config: { abortKey: string; buildPrompts: (context: { useCaching: boolean; settings: { contextDepth: string } }) => Promise<unknown> }) => {
    await config.buildPrompts({ useCaching: false, settings: { contextDepth: 'balanced' } });
    return 'Draf.';
  });

  await expect(processChapterDraft({ ...params, abortKey: 'editor-instance-42' })).resolves.toEqual({
    text: 'Draf.', status: 'complete',
  });
  expect(execute.mock.calls[0][0].abortKey).toBe('editor-instance-42');
});
