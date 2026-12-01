import type { Response as ExpressResponse } from 'express';

const CATALOG_TIMEOUT_MS = 8_000;

function isModelCatalog(catalog: unknown, listKey: 'models' | 'data'): boolean {
  if (!catalog || typeof catalog !== 'object' || !(listKey in catalog)) return false;
  const entries = catalog[listKey];
  const idKey = listKey === 'models' ? 'name' : 'id';
  return Array.isArray(entries) && entries.every((entry: unknown) =>
    entry !== null && typeof entry === 'object' && idKey in entry && typeof entry[idKey] === 'string');
}

function upstreamError(status: number): string {
  if (status === 401 || status === 403) {
    return 'Akses daftar model ditolak. Periksa API key dan izinnya.';
  }
  if (status === 429) return 'Penyedia membatasi permintaan. Coba lagi nanti.';
  return 'Gagal memuat daftar model dari penyedia. Coba lagi.';
}

export async function sendCloudModelCatalog(
  res: ExpressResponse,
  url: string,
  headers: Record<string, string>,
  listKey: 'models' | 'data',
): Promise<void> {
  if (res.destroyed) return;
  const upstream = new AbortController();
  const abortOnClose = () => upstream.abort();
  res.once('close', abortOnClose);
  const timeout = setTimeout(() => upstream.abort(), CATALOG_TIMEOUT_MS);
  res.set('Cache-Control', 'no-store');

  try {
    const response = await fetch(url, { method: 'GET', redirect: 'error', headers, signal: upstream.signal });
    upstream.signal.throwIfAborted();
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      const status = response.status >= 400 && response.status <= 599 ? response.status : 502;
      res.status(status).json({ error: upstreamError(status) });
      return;
    }

    const catalog: unknown = await response.json();
    upstream.signal.throwIfAborted();
    if (!isModelCatalog(catalog, listKey)) {
      res.status(502).json({ error: 'Respons daftar model dari penyedia tidak valid.' });
      return;
    }
    res.status(response.status).json(catalog);
  } catch (error) {
    if (res.destroyed) return;
    if (upstream.signal.aborted) {
      res.status(504).json({ error: 'Penyedia terlalu lama mengirim daftar model. Coba lagi.' });
      return;
    }
    const message = error instanceof SyntaxError
      ? 'Respons daftar model dari penyedia tidak valid.'
      : 'Gagal memuat daftar model dari penyedia. Periksa koneksi dan coba lagi.';
    res.status(502).json({ error: message });
  } finally {
    clearTimeout(timeout);
    res.off('close', abortOnClose);
  }
}
