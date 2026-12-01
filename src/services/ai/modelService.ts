import { CLOUD_PROVIDERS } from './providerPolicy';

const MODEL_CACHE_KEY = 'openrouter_models_cache';
const CACHE_TTL = 1000 * 60 * 60 * 24; // 24 jam

/** Bentuk model yang sudah dinormalkan, seragam lintas-provider. */
export interface ProviderModel {
  id: string;          // nilai yang disimpan sebagai pilihan model
  name: string;        // label tampilan
  description?: string; // keterangan tambahan (opsional)
}

export type ModelListProvider = typeof CLOUD_PROVIDERS[number];

export function isModelListProvider(provider: string): provider is ModelListProvider {
  return CLOUD_PROVIDERS.some((candidate) => candidate === provider);
}

interface ModelListOptions {
  lightTask?: boolean;
  signal?: AbortSignal;
}

// Some model catalogs expose only IDs for filtering out specialized models.
const SPECIALIZED_MODEL_IDS = /(?:^|[-_.])(?:audio|realtime|transcribe|tts|whisper|image|embedding|embed|moderation|guard|safeguard|rerank|robotics|live|orpheus)(?=$|[-_.])/i;

interface RouterModel {
  id?: unknown;
  name?: unknown;
  architecture?: { input_modalities?: unknown; output_modalities?: unknown };
  endpoints?: unknown;
}

function supportsText(architecture: RouterModel['architecture']): boolean {
  return [architecture?.input_modalities, architecture?.output_modalities]
    .every((modalities) => !Array.isArray(modalities) || modalities.includes('text'));
}

function readPublicCatalog(catalog: unknown): ProviderModel[] | undefined {
  if (!catalog || typeof catalog !== 'object' || !('data' in catalog) || !Array.isArray(catalog.data)) return;
  const entries: unknown[] = catalog.data;
  const models: ProviderModel[] = [];
  for (const model of entries) {
    if (!model || typeof model !== 'object' || !('id' in model) || typeof model.id !== 'string' || !model.id.trim()
      || !('name' in model) || typeof model.name !== 'string') return;
    models.push({ id: model.id, name: model.name });
  }
  return models;
}

function readOpenRouterCache() {
  try {
    const raw = localStorage.getItem(MODEL_CACHE_KEY);
    if (!raw) return;
    const cached: unknown = JSON.parse(raw);
    if (!cached || typeof cached !== 'object' || !('timestamp' in cached)
      || typeof cached.timestamp !== 'number' || !Number.isFinite(cached.timestamp)) return;
    const data = readPublicCatalog(cached);
    if (data) return { data, timestamp: cached.timestamp };
  } catch {
    // Cache yang rusak atau storage yang tidak tersedia dapat dilewati.
  }
}

export async function fetchOpenRouterModels(signal?: AbortSignal): Promise<ProviderModel[]> {
  signal?.throwIfAborted();
  const cached = readOpenRouterCache();
  if (cached) {
    const age = Date.now() - cached.timestamp;
    if (age >= 0 && age < CACHE_TTL) return cached.data;
  }

  let models: ProviderModel[];
  try {
    const timeout = AbortSignal.timeout(8_000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const response = await fetch('https://openrouter.ai/api/v1/models', { signal: requestSignal });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      throw new Error('Katalog publik OpenRouter tidak tersedia.');
    }
    const catalog = readPublicCatalog(await response.json());
    requestSignal.throwIfAborted();
    if (!catalog) throw new Error('Respons daftar model OpenRouter tidak valid.');
    models = catalog;
  } catch {
    signal?.throwIfAborted();
    return cached?.data ?? [];
  }

  try {
    localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify({ data: models, timestamp: Date.now() }));
  } catch {
    // Katalog yang sudah diterima tetap bisa dipakai walaupun cache gagal ditulis.
  }
  return models;
}

/** POST ke endpoint proxy listing model, dengan key diteruskan via header. */
async function postModelListing(path: string, apiKey: string | undefined, signal?: AbortSignal): Promise<any> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey) headers['x-api-key'] = apiKey;

  const fallback = 'Gagal memuat daftar model. Periksa koneksi penyedia dan coba lagi.';
  const response = await fetch(path, { method: 'POST', headers, signal }).catch(() => {
    signal?.throwIfAborted();
    throw new Error(fallback);
  });
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    signal?.throwIfAborted();
    const message = payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
      ? payload.error
      : fallback;
    throw new Error(message);
  }
  return response.json().catch(() => {
    signal?.throwIfAborted();
    throw new Error('Respons daftar model dari penyedia tidak valid.');
  });
}

/**
 * Sumber tunggal pengambilan daftar model lintas-provider.
 * Mengembalikan daftar ternormalisasi `ProviderModel[]`.
 * OpenRouter memakai katalog publik untuk model utama dan katalog akun
 * melalui proxy untuk tugas ringan. Proxy dapat memakai kredensial server.
 */
export async function fetchModelsForProvider(
  provider: ModelListProvider,
  apiKey?: string,
  options: ModelListOptions = {},
): Promise<ProviderModel[]> {
  switch (provider) {
    case 'openrouter': {
      if (options.lightTask) {
        const data = await postModelListing('/api/ai/openrouter-models', apiKey, options.signal);
        if (!Array.isArray(data.data)) throw new Error('Format daftar model OpenRouter tidak sesuai.');
        return data.data.flatMap((model: RouterModel | null) => {
          if (typeof model?.id !== 'string' || !supportsText(model.architecture)) return [];
          if (Array.isArray(model.endpoints) && !model.endpoints.includes('/api/v1/chat/completions')) return [];
          return [{ id: model.id, name: typeof model.name === 'string' ? model.name : model.id }];
        });
      }
      return fetchOpenRouterModels(options.signal);
    }

    case 'google': {
      const data = await postModelListing('/api/ai/google-models', apiKey, options.signal);
      if (!Array.isArray(data.models)) {
        throw new Error(data.error || 'Format data dari Google API tidak sesuai.');
      }
      return data.models
        .filter((m: any) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent')
          && (!options.lightTask || !SPECIALIZED_MODEL_IDS.test(m.name)))
        .map((m: any) => {
          const id = typeof m.name === 'string' && m.name.startsWith('models/')
            ? m.name.substring(7)
            : m.name;
          return {
            id,
            name: typeof m.displayName === 'string' && m.displayName ? m.displayName : id,
            description: typeof m.description === 'string' ? m.description : '',
          };
        });
    }

    case 'groq': {
      const data = await postModelListing('/api/ai/groq-models', apiKey, options.signal);
      if (!Array.isArray(data.data)) {
        throw new Error(data.error || 'Format data dari Groq API tidak sesuai.');
      }
      return data.data
        .filter((m: any) => m.active !== false
          && (!options.lightTask || (typeof m.id === 'string' && !SPECIALIZED_MODEL_IDS.test(m.id.split('/').pop() ?? ''))))
        .map((m: any) => ({
          id: m.id,
          name: m.id,
          description: typeof m.owned_by === 'string' && m.owned_by ? `oleh ${m.owned_by}` : '',
        }));
    }

    case 'claude': {
      const data = await postModelListing('/api/ai/claude-models', apiKey, options.signal);
      if (!Array.isArray(data.data)) {
        throw new Error(data.error || 'Format data dari Claude API tidak sesuai.');
      }
      return data.data.map((m: any) => ({
        id: m.id,
        name: typeof m.display_name === 'string' && m.display_name ? m.display_name : m.id,
      }));
    }

    case 'huggingface': {
      const data = await postModelListing('/api/ai/huggingface-models', apiKey, options.signal);
      if (!Array.isArray(data.data)) {
        throw new Error(data.error || 'Format data dari Hugging Face API tidak sesuai.');
      }
      return data.data
        .filter((model: RouterModel | null) => !options.lightTask || (typeof model?.id === 'string' && supportsText(model.architecture)))
        .map((m: { id: string }) => ({ id: m.id, name: m.id }));
    }

    case 'openai': {
      const data = await postModelListing('/api/ai/openai-models', apiKey, options.signal);
      if (!Array.isArray(data.data)) {
        throw new Error(data.error || 'Format data dari OpenAI API tidak sesuai.');
      }
      // Hanya model chat/GPT yang relevan; buang embedding/tts/whisper/dll.
      return data.data
        .filter((m: any) => typeof m.id === 'string' && (m.id.startsWith('gpt-') || m.id.startsWith('o1') || m.id.startsWith('o3') || m.id.startsWith('o4') || m.id.startsWith('chatgpt')))
        .filter((m: { id: string }) => !options.lightTask || !SPECIALIZED_MODEL_IDS.test(m.id))
        .sort((a: any, b: any) => a.id.localeCompare(b.id))
        .map((m: any) => ({
          id: m.id,
          name: m.id,
          description: typeof m.owned_by === 'string' && m.owned_by ? `oleh ${m.owned_by}` : '',
        }));
    }

    default:
      return [];
  }
}
