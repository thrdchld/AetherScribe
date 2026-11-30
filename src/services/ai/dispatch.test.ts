// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { callAI } from './dispatch';
import { callProxy } from './proxy';

vi.mock('./proxy', () => ({ callProxy: vi.fn(), getLightModelForProvider: vi.fn() }));
vi.mock('@/src/services/errorService', () => ({ ErrorService: { log: vi.fn() } }));

const prompt = { userPrompt: 'Tinjau adegan.', systemInstruction: 'Bantu penulis.', provider: 'groq' };
const invalidKey = Object.assign(new Error('Kunci tidak tersedia'), { code: 'INVALID_KEY' });
const proxy = vi.mocked(callProxy);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem('ai_fallback_providers', JSON.stringify(['openai']));
  sessionStorage.setItem('ai_key_openai', 'allowed-fallback');
  proxy.mockReset();
});

afterEach(() => vi.useRealTimers());

it('keeps the selected destination on missing credentials and resumes when the key returns', async () => {
  proxy.mockRejectedValue(invalidKey);
  for (let attempt = 0; attempt < 3; attempt++) {
    await expect(callAI(prompt)).rejects.toMatchObject({ code: 'INVALID_KEY', provider: 'groq' });
  }
  expect(proxy.mock.calls.map(([provider]) => provider)).toEqual(['groq', 'groq', 'groq']);

  sessionStorage.setItem('ai_key_groq', 'restored-key');
  proxy.mockResolvedValueOnce('Respons simulasi');
  await expect(callAI(prompt)).resolves.toBe('Respons simulasi');
  expect(proxy).toHaveBeenLastCalledWith('groq', expect.anything(), 'restored-key');
});

it('re-reads the browser credential before retrying', async () => {
  vi.useFakeTimers();
  sessionStorage.setItem('ai_key_groq', 'first-key');
  proxy.mockRejectedValueOnce(new Error('Koneksi terputus')).mockRejectedValueOnce(invalidKey);
  const pending = expect(callAI({
    ...prompt,
    onRetry: () => sessionStorage.removeItem('ai_key_groq'),
  })).rejects.toMatchObject({ code: 'INVALID_KEY', provider: 'groq' });
  await vi.runAllTimersAsync();
  await pending;
  expect(proxy.mock.calls.map(([provider, , key]) => [provider, key])).toEqual([
    ['groq', 'first-key'], ['groq', ''],
  ]);
});
