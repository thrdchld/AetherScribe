import express from "express";
import path from "path";
import fs from "fs";
import type { RequestHandler } from "express";
import { runtimePort } from "./src/server/runtimeConfig";
import { createProxyBoundary, validateProxyRequest } from "./src/server/proxyBoundary";
import { sendCloudModelCatalog } from "@/src/server/cloudModelCatalog";
import { CLOUD_PROVIDERS } from "./src/services/ai/providerPolicy";

const providerKeyNames: Record<(typeof CLOUD_PROVIDERS)[number], string[]> = {
  google: ['GEMINI_API_KEY'],
  groq: ['GROQ_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
  claude: ['CLAUDE_API_KEY'],
  huggingface: ['HF_API_KEY', 'HUGGINGFACE_API_KEY'],
  openai: ['OPENAI_API_KEY'],
};

function serverProviderKey(provider: string) {
  const cloudProvider = CLOUD_PROVIDERS.find(value => value === provider);
  if (!cloudProvider) return '';
  return providerKeyNames[cloudProvider].map(name => process.env[name]?.trim()).find(Boolean) ?? '';
}

// Menghormati SV3: bila header sudah terkirim (stream SSE) jangan tulis status lagi.
function sendError(res: express.Response, status: number, error: any, context: string) {
  console.error(`${context}: request failed (status ${status}); sensitive details omitted.`);
  if (res.headersSent) {
    res.end();
    return;
  }
  res.status(status).json({ error: error?.message || String(error) });
}

function bearerCatalog(url: string, apiKey: string) {
  return { url, headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' } };
}

export function createProxyApp(port = 3000) {
  const app = express();

  // Body bisa besar pada mode caching (full Story Bible + Codex di system prompt).
  // Default Express 100kb akan menolak (413), jadi limit dinaikkan.
  app.use('/api', createProxyBoundary(port));
  app.get('/api/ai/providers', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ providers: CLOUD_PROVIDERS.filter(provider => serverProviderKey(provider)) });
  });
  app.use(express.json({ limit: '25mb' }));

  app.use('/api', validateProxyRequest);

  const post = (route: string, handler: express.RequestHandler) => app.post(route, (req, res, next) => {
    void Promise.resolve().then(() => handler(req, res, next)).catch(next);
  });

  // API Proxy Layer for AI Calls
  post("/api/ai/proxy", async (req, res) => {
    // SV2: batalkan permintaan ke provider bila klien memutus koneksi (hemat kuota & resource).
    const upstream = new AbortController();
    res.on('close', () => upstream.abort());

    // SV15: validasi input agar request malformed tidak melempar di luar try.
    // (Express 4 tidak menangkap error async → request bisa menggantung tanpa respons.)
    const { provider, body, ollamaBaseUrl } = req.body || {};
    if (!provider || typeof provider !== 'string' || !body || typeof body !== 'object') {
      return res.status(400).json({ error: "Permintaan tidak valid: 'provider' dan 'body' wajib ada." });
    }

    const clientApiKey = req.get('x-api-key')?.trim();
    const isStream = !!body.stream;
    
    // Resolve API Key (prioritize client-provided API keys)
    const apiKey = clientApiKey || serverProviderKey(provider);
    if (provider !== 'ollama' && !apiKey) {
      return res.status(401).json({ error: 'Kredensial penyedia AI tidak tersedia. Pilih penyedia atau atur kunci API di Pengaturan.' });
    }
    let url = '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    switch (provider) {
      case 'groq':
        url = 'https://api.groq.com/openai/v1/chat/completions';
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        break;
      case 'openai':
        url = 'https://api.openai.com/v1/chat/completions';
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        break;
      case 'openrouter':
        url = 'https://openrouter.ai/api/v1/chat/completions';
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        headers['HTTP-Referer'] = 'http://localhost:3000';
        headers['X-Title'] = 'AetherScribe IWE';
        break;
      case 'huggingface':
        // Router HF: endpoint OpenAI-compatible terpadu (Inference Providers).
        url = 'https://router.huggingface.co/v1/chat/completions';
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        break;
      case 'claude':
        url = 'https://api.anthropic.com/v1/messages';
        if (apiKey) headers['x-api-key'] = apiKey;
        headers['anthropic-version'] = '2023-06-01';
        // Aktifkan prompt caching + TTL diperpanjang (cache_control ttl '1h' pada blok system).
        headers['anthropic-beta'] = 'prompt-caching-2024-07-31,extended-cache-ttl-2025-04-11';
        break;
      case 'google':
        // Ensure model name is correctly formatted for the URL
        const modelName = body.model || 'gemini-2.5-flash';
        const sanitizedModel = modelName.includes('/') ? modelName : `models/${modelName}`;
        if (isStream) {
          url = `https://generativelanguage.googleapis.com/v1beta/${sanitizedModel}:streamGenerateContent?alt=sse&key=${apiKey}`;
          // Gemini doesn't use a 'stream: true' property in the body, it uses the alt=sse url
          delete body.stream;
        } else {
          url = `https://generativelanguage.googleapis.com/v1beta/${sanitizedModel}:generateContent?key=${apiKey}`;
        }
        break;
      case 'ollama':
        // Use Ollama's OpenAI-compatible endpoint so the request body matches other providers.
        url = `${(ollamaBaseUrl || 'http://localhost:11434').replace(/\/$/, '')}/v1/chat/completions`;
        break;
      default:
        return res.status(400).json({ error: "Unsupported provider" });
    }

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body),
        redirect: 'error',
        signal: upstream.signal
      });

      if (!response.ok) {
        const errorData = await response.text();
        // SV5: teruskan JSON error ASLI provider bila ada (bentuk { error: { message } }),
        // agar klien & log melihat pesan asli alih-alih string ter-bungkus ganda. Klien
        // (proxy.ts extractErrorMessage) menangani kedua bentuk. Selain itu, bungkus string.
        let payload: any;
        try {
          const parsed = JSON.parse(errorData);
          payload = (parsed && typeof parsed === 'object') ? parsed : { error: errorData };
        } catch {
          payload = { error: errorData || `HTTP error ${response.status}` };
        }
        return res.status(response.status).json(payload);
      }

      if (isStream) {
        // SSE headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        const reader = response.body?.getReader();
        if (!reader) {
          return res.status(500).json({ error: "Streaming not supported by proxy response." });
        }

        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(decoder.decode(value, { stream: true }));
        }
        res.end();
        return;
      }

      const data = await response.json();
      res.status(response.status).json(data);
    } catch (error: any) {
      // Klien memutus / kita abort upstream → koneksi sudah tidak ada, jangan kirim apa-apa.
      if (error?.name === 'AbortError') return;
      // SV3 ditangani di sendError (guard headersSent untuk stream SSE yang sudah dimulai).
      sendError(res, 500, error, `Proxy error for ${provider}`);
    }
  });

  const cloudCatalogs = {
    google: (apiKey: string) => ({
      url: `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      headers: { 'Content-Type': 'application/json' },
    }),
    groq: (apiKey: string) => bearerCatalog('https://api.groq.com/openai/v1/models', apiKey),
    openai: (apiKey: string) => bearerCatalog('https://api.openai.com/v1/models', apiKey),
    openrouter: (apiKey: string) => ({
      url: 'https://openrouter.ai/api/v1/models/user?output_modalities=text',
      headers: { Authorization: `Bearer ${apiKey}` },
    }),
    huggingface: (apiKey: string) => bearerCatalog('https://router.huggingface.co/v1/models', apiKey),
    claude: (apiKey: string) => ({
      url: 'https://api.anthropic.com/v1/models?limit=1000',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
    }),
  };

  for (const provider of CLOUD_PROVIDERS) {
    post(`/api/ai/${provider}-models`, async (req, res) => {
      const apiKey = req.get('x-api-key')?.trim() || serverProviderKey(provider);
      if (!apiKey) {
        res.status(400).json({ error: 'Masukkan API key atau periksa konfigurasi penyedia di server.' });
        return;
      }

      const { url, headers } = cloudCatalogs[provider](apiKey);
      await sendCloudModelCatalog(res, url, headers, provider === 'google' ? 'models' : 'data');
    });
  }

  // Query Ollama Models
  post("/api/ai/ollama-models", async (req, res) => {
    const { baseUrl } = req.body;
    const url = `${(baseUrl || 'http://localhost:11434').replace(/\/$/, '')}/api/tags`;
    const timeout = AbortSignal.timeout(8000);

    let response: Response;
    try {
      response = await fetch(url, { redirect: 'manual', signal: timeout, headers: { Accept: 'application/json' } });
    } catch {
      if (timeout.aborted) return res.status(504).json({ error: 'Ollama terlalu lama merespons.' });
      return res.status(503).json({ error: 'Ollama tidak dapat dijangkau.' });
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return res.status(502).json({ error: 'Alamat tersebut tidak mengembalikan daftar model Ollama.' });
    }
    try {
      res.json(await response.json());
    } catch {
      if (timeout.aborted) return res.status(504).json({ error: 'Ollama terlalu lama merespons.' });
      res.status(502).json({ error: 'Respons daftar model Ollama tidak valid.' });
    }
  });

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (res.headersSent) { res.end(); return; }
    const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
    res.status(status).json({ error: status === 500 ? 'Proxy gagal memproses permintaan.' : 'Permintaan JSON tidak valid atau terlalu besar.' });
  });
  return app;
}

export async function startServer(options: { middleware?: RequestHandler; distPath?: string } = {}) {
  const port = runtimePort(process.env.PORT);
  const app = createProxyApp(port);
  if (options.middleware) {
    app.use(options.middleware);
  } else {
    const distPath = options.distPath;
    if (!distPath || !fs.existsSync(path.join(distPath, 'index.html'))) {
      throw new Error('Build frontend tidak ditemukan. Jalankan npm run build terlebih dahulu.');
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }
  return await new Promise<import('http').Server>((resolve, reject) => {
    const server = app.listen(port, '127.0.0.1', () => {
      console.log(`Server running on http://localhost:${port}`);
      resolve(server);
    });
    server.once('error', reject);
  });
}
