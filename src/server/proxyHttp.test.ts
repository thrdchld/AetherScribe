import { request } from 'node:http';
import type { Server } from 'node:http';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createProxyApp } from '../../server';

let server: Server;
beforeAll(async () => { server = createProxyApp().listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve)); });
afterAll(async () => { await new Promise<void>(resolve => server.close(() => resolve())); });
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function requestJson(path: string, body: unknown, host: string, apiKey?: string, method = 'POST', signal?: AbortSignal) {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('HTTP test server is unavailable');
  const headers: Record<string, string> = { host, 'content-type': 'application/json' };
  if (apiKey) headers['x-api-key'] = apiKey;
  return new Promise<{ status: number; body: string; cacheControl?: string }>((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port: address.port, path, method, headers, signal }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode!, body: data, cacheControl: res.headers['cache-control'] }));
    });
    req.on('error', reject);
    req.end(JSON.stringify(body));
  });
}

const postJson = requestJson;

it.each([
  ['/api/ai/proxy', { provider: 'google', body: { model: 42 } }, 'localhost:3000', 400],
  ['/api/ai/ollama-models', { baseUrl: 42 }, 'localhost:3000', 400],
  ['/api/ai/ollama-models', { baseUrl: 'http://localhost:3000' }, 'localhost:3000', 400],
  ['/api/ai/google-models', {}, 'attacker.test:3000', 403],
  ['/api/ai/openrouter-models', {}, 'attacker.test:3000', 403],
] as const)('HTTP %s rejects before contacting upstream', async (path, body, host, status) => {
  const upstream = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Unexpected upstream'));
  try {
    const result = await postJson(path, body, host);
    expect(result.status).toBe(status); expect(JSON.parse(result.body).error).toBeTruthy(); expect(upstream).not.toHaveBeenCalled();
  } finally { upstream.mockRestore(); }
});

it('distinguishes an unreachable Ollama from an invalid or empty model catalog', async () => {
  const upstream = vi.spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new TypeError('fetch failed'))
    .mockResolvedValueOnce(new Response('Not Ollama'))
    .mockResolvedValueOnce(Response.json({ models: [] }));
  try {
    const load = () => postJson('/api/ai/ollama-models', { baseUrl: 'http://127.0.0.1:11434' }, 'localhost:3000');
    expect((await load()).status).toBe(503);
    expect((await load()).status).toBe(502);
    const empty = await load();
    expect(empty.status).toBe(200);
    expect(JSON.parse(empty.body)).toEqual({ models: [] });
    expect(upstream).toHaveBeenCalledWith('http://127.0.0.1:11434/api/tags', expect.objectContaining({ redirect: 'manual' }));
    expect(upstream).toHaveBeenCalledTimes(3);
  } finally {
    upstream.mockRestore();
  }
});

it('loads the OpenRouter account catalog with the form key or server key', async () => {
  const catalog = { data: [{ id: 'example/text-model' }] };
  const upstream = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(catalog));
  const endpoint = '/api/ai/openrouter-models';
  vi.stubEnv('OPENROUTER_API_KEY', '');
  try {
    expect((await postJson(endpoint, {}, 'localhost:3000')).status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();

    vi.stubEnv('OPENROUTER_API_KEY', 'synthetic-server-key');
    const serverKey = await postJson(endpoint, {}, 'localhost:3000');
    const formKey = await postJson(endpoint, {}, 'localhost:3000', 'synthetic-form-key');
    for (const result of [serverKey, formKey]) {
      expect(result.status).toBe(200);
      expect(result.cacheControl).toBe('no-store');
      expect(JSON.parse(result.body)).toEqual(catalog);
    }
    expect(upstream.mock.calls.map(([url, init]) => [url, init?.headers])).toEqual([
      ['https://openrouter.ai/api/v1/models/user?output_modalities=text', { Authorization: 'Bearer synthetic-server-key' }],
      ['https://openrouter.ai/api/v1/models/user?output_modalities=text', { Authorization: 'Bearer synthetic-form-key' }],
    ]);
  } finally {
    upstream.mockRestore();
    vi.unstubAllEnvs();
  }
});

it.each([
  ['google', 'https://generativelanguage.googleapis.com/v1beta/models?key=test-key', { models: [] }],
  ['groq', 'https://api.groq.com/openai/v1/models', { data: [] }],
  ['openai', 'https://api.openai.com/v1/models', { data: [] }],
  ['openrouter', 'https://openrouter.ai/api/v1/models/user?output_modalities=text', { data: [] }],
  ['huggingface', 'https://router.huggingface.co/v1/models', { data: [] }],
  ['claude', 'https://api.anthropic.com/v1/models?limit=1000', { data: [] }],
] as const)('loads the %s catalog with a cancellable, provider-specific request', async (provider, url, catalog) => {
  const fetchUpstream = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(catalog));
  const result = await postJson(`/api/ai/${provider}-models`, {}, 'localhost:3000', 'test-key');
  expect(result.status).toBe(200);
  expect(result.cacheControl).toBe('no-store');
  expect(JSON.parse(result.body)).toEqual(catalog);
  expect(fetchUpstream).toHaveBeenCalledExactlyOnceWith(url, expect.objectContaining({
    method: 'GET', redirect: 'error', signal: expect.any(AbortSignal),
  }));
});

it.each([
  [401, 'upstream-secret', 401, 'Akses daftar model ditolak. Periksa API key dan izinnya.'],
  [429, 'upstream-secret', 429, 'Penyedia membatasi permintaan. Coba lagi nanti.'],
  [200, '{"models": upstream-secret}', 502, 'Respons daftar model dari penyedia tidak valid.'],
  [200, '{"models": "upstream-secret"}', 502, 'Respons daftar model dari penyedia tidak valid.'],
  [200, '{"models": [{"name": 42}]}', 502, 'Respons daftar model dari penyedia tidak valid.'],
] as const)('sanitizes cloud catalog failures with upstream status %s', async (status, body, expectedStatus, error) => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body, { status }));
  const result = await postJson('/api/ai/google-models', {}, 'localhost:3000', 'test-key');
  expect(result.status).toBe(expectedStatus);
  expect(JSON.parse(result.body)).toEqual({ error });
});

it('sanitizes errors when the upstream catalog cannot be reached', async () => {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('upstream-secret'));
  const result = await postJson('/api/ai/google-models', {}, 'localhost:3000', 'test-key');
  expect(result.status).toBe(502);
  expect(JSON.parse(result.body)).toEqual({ error: 'Gagal memuat daftar model dari penyedia. Periksa koneksi dan coba lagi.' });
});

it.each(['headers', 'body'] as const)('times out cloud catalog waits for %s after eight seconds', async phase => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const started = Promise.withResolvers<AbortSignal>();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
    const signal = init!.signal!;
    if (phase === 'headers') {
      const response = new Promise<Response>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      });
      started.resolve(signal);
      return response;
    }
    return new Response(new ReadableStream({
      start(controller) {
        signal.addEventListener('abort', () => controller.error(signal.reason), { once: true });
      },
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('{"data": ['));
        started.resolve(signal);
        return new Promise<void>(() => {});
      },
    }));
  });
  const pending = postJson('/api/ai/groq-models', {}, 'localhost:3000', 'test-key');
  const signal = await started.promise;
  await vi.advanceTimersByTimeAsync(7_999);
  expect(signal.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(signal.aborted).toBe(true);
  const result = await pending;
  expect(result.status).toBe(504);
  expect(JSON.parse(result.body)).toEqual({ error: 'Penyedia terlalu lama mengirim daftar model. Coba lagi.' });
});

it('aborts a pending upstream catalog when the HTTP client disconnects', async () => {
  const started = Promise.withResolvers<void>();
  const cancelled = Promise.withResolvers<void>();
  vi.spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
    const signal = init!.signal!;
    return new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        cancelled.resolve();
        reject(signal.reason);
      }, { once: true });
      started.resolve();
    });
  });
  const client = new AbortController();
  const disconnected = expect(requestJson('/api/ai/openrouter-models', {}, 'localhost:3000', 'test-key', 'POST', client.signal))
    .rejects.toMatchObject({ code: 'ABORT_ERR' });
  await started.promise;
  client.abort();
  await disconnected;
  await cancelled.promise;
});

it('advertises configured providers at runtime without returning credentials', async () => {
  const pairs = [
    ['google', 'GEMINI_API_KEY'], ['groq', 'GROQ_API_KEY'], ['openrouter', 'OPENROUTER_API_KEY'],
    ['claude', 'CLAUDE_API_KEY'], ['huggingface', 'HUGGINGFACE_API_KEY'], ['openai', 'OPENAI_API_KEY'],
  ] as const;
  for (const [, key] of pairs) vi.stubEnv(key, ' ');
  vi.stubEnv('HF_API_KEY', '');
  const list = (host = 'localhost:3000') => requestJson('/api/ai/providers', undefined, host, undefined, 'GET');
  const upstream = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ choices: [] }));
  try {
    const empty = await list();
    expect(empty.status).toBe(200);
    expect(empty.cacheControl).toBe('no-store');
    expect(JSON.parse(empty.body)).toEqual({ providers: [] });
    for (const [, key] of pairs) vi.stubEnv(key, 'configured-server-key');
    const configured = await list();
    expect(JSON.parse(configured.body)).toEqual({ providers: pairs.map(([provider]) => provider) });
    expect(configured.body).not.toContain('configured-server-key');
    expect((await list('attacker.test:3000')).status).toBe(403);
    expect(upstream).not.toHaveBeenCalled();

    vi.stubEnv('GROQ_API_KEY', '');
    const request = { provider: 'groq', body: { model: 'example-model', messages: [] } };
    expect((await postJson('/api/ai/proxy', request, 'localhost:3000')).status).toBe(401);
    expect(upstream).not.toHaveBeenCalled();
    vi.stubEnv('GROQ_API_KEY', 'configured-server-key');
    expect((await postJson('/api/ai/proxy', request, 'localhost:3000')).status).toBe(200);
    expect(upstream).toHaveBeenCalledWith('https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer configured-server-key' }) }));
  } finally {
    upstream.mockRestore();
    vi.unstubAllEnvs();
  }
});
