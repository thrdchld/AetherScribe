import { useCallback, useEffect, useState } from 'react';
import { KEY_PROVIDERS, readCredentials, type KeyProvider } from '@/src/services/ai/credentialStore';
import { readProviderPolicy } from '@/src/services/ai/providerPolicy';

let discovery: Promise<KeyProvider[]> | undefined;

function discoverServerProviders() {
  discovery ??= (async () => {
    const response = await fetch('/api/ai/providers', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Daftar penyedia dari server tidak tersedia.');
    const result: { providers?: unknown } = await response.json();
    const names = result?.providers;
    if (!Array.isArray(names)) throw new Error('Daftar penyedia dari server tidak valid.');
    return KEY_PROVIDERS.filter(provider => names.includes(provider));
  })().finally(() => { discovery = undefined; });
  return discovery;
}

function readSelection() {
  return localStorage.getItem('ai_provider') || 'google';
}

function listAvailable(serverProviders: readonly KeyProvider[]) {
  const localOnly = readProviderPolicy().localOnly;
  const keys = readCredentials();
  const providers: string[] = localOnly
    ? []
    : KEY_PROVIDERS.filter(provider => keys[provider].trim() || serverProviders.includes(provider));
  if (localStorage.getItem('ollama_enabled') === 'true') providers.push('ollama');
  return providers;
}

export function useAvailableProviders() {
  const [selectedProvider, setSelection] = useState(readSelection);
  const [serverProviders, setServerProviders] = useState<KeyProvider[]>([]);
  const [availableProviders, setAvailable] = useState(() => listAvailable([]));
  const [checkingServer, setCheckingServer] = useState(true);

  useEffect(() => {
    const refresh = () => {
      setSelection(readSelection());
      setAvailable(listAvailable(serverProviders));
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => window.removeEventListener('storage', refresh);
  }, [serverProviders]);

  useEffect(() => {
    let active = true;
    const refreshServer = async () => {
      try {
        const providers = await discoverServerProviders();
        if (active) setServerProviders(providers);
      } catch {
        if (active) setServerProviders([]);
      } finally {
        if (active) setCheckingServer(false);
      }
    };
    void refreshServer();
    window.addEventListener('focus', refreshServer);
    return () => {
      active = false;
      window.removeEventListener('focus', refreshServer);
    };
  }, []);

  const canUseSelectedProvider = useCallback(() =>
    selectedProvider === readSelection() && listAvailable(serverProviders).includes(selectedProvider),
  [selectedProvider, serverProviders]);
  const providerReady = availableProviders.includes(selectedProvider);
  const providerNotice = providerReady ? '' : checkingServer
    ? 'Memeriksa penyedia AI…'
    : availableProviders.length > 0
      ? 'Penyedia pilihan tidak tersedia. Pilih penyedia AI untuk melanjutkan.'
      : 'Belum ada penyedia AI yang siap. Tambahkan kunci API atau aktifkan Ollama di Pengaturan.';

  const setSelectedProvider = (provider: string) => {
    if (!listAvailable(serverProviders).includes(provider)) return;
    localStorage.setItem('ai_provider', provider);
    window.dispatchEvent(new Event('storage'));
  };

  return { availableProviders, selectedProvider, setSelectedProvider, providerReady, providerNotice, canUseSelectedProvider };
}
