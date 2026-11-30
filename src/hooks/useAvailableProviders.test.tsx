// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAISettings } from '@/src/components/panels/settings/useAISettings';
import { KEY_PROVIDERS } from '@/src/services/ai/credentialStore';
import { useAvailableProviders } from './useAvailableProviders';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ providers: [] }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each(['session', 'persistent'] as const)('offers keys for every cloud provider in %s mode', async mode => {
  localStorage.setItem('ai_key_storage', mode);
  for (const provider of KEY_PROVIDERS) {
    if (mode === 'session') sessionStorage.setItem(`ai_key_${provider}`, 'fixture-key');
    else localStorage.setItem(`ai_key_${provider}`, btoa('fixture-key'));
  }
  const { result } = renderHook(useAvailableProviders);
  await waitFor(() => expect(result.current.availableProviders).toEqual(KEY_PROVIDERS));
  for (const provider of KEY_PROVIDERS) {
    act(() => result.current.setSelectedProvider(provider));
    expect(result.current.selectedProvider).toBe(provider);
    expect(result.current.canUseSelectedProvider()).toBe(true);
  }
});

it('reacts to saving and clearing settings in the same tab and keeps the explicit choice', async () => {
  vi.mocked(fetch).mockImplementation(async () => Response.json({ providers: ['openai'] }));
  const { result } = renderHook(() => ({ settings: useAISettings(), picker: useAvailableProviders() }));
  await waitFor(() => expect(result.current.picker.availableProviders).toEqual(['openai']));
  expect(result.current.picker.selectedProvider).toBe('google');
  expect(result.current.picker.canUseSelectedProvider()).toBe(false);
  act(() => {
    result.current.settings.setProvider('groq');
    result.current.settings.setKeys({ ...result.current.settings.keys, groq: 'fixture-key' });
  });
  act(() => result.current.settings.handleSave());
  expect(result.current.picker.selectedProvider).toBe('groq');
  expect(result.current.picker.canUseSelectedProvider()).toBe(true);
  expect(sessionStorage.getItem('ai_key_groq')).toBe('fixture-key');

  act(() => result.current.settings.handleClearCredentials());
  expect(result.current.picker.selectedProvider).toBe('groq');
  expect(result.current.picker.canUseSelectedProvider()).toBe(false);
  expect(result.current.picker.availableProviders).toEqual(['openai']);
  act(() => result.current.picker.setSelectedProvider('openai'));
  expect(result.current.settings.provider).toBe('openai');
  expect(result.current.picker.canUseSelectedProvider()).toBe(true);

  act(() => result.current.settings.setLocalOnly(true));
  expect(result.current.picker.availableProviders).toEqual([]);
  expect(result.current.picker.canUseSelectedProvider()).toBe(false);
  expect(result.current.picker.selectedProvider).toBe('openai');
});

it('keeps browser keys usable when runtime discovery fails', async () => {
  vi.mocked(fetch).mockRejectedValue(new TypeError('offline'));
  localStorage.setItem('ai_provider', 'groq');
  sessionStorage.setItem('ai_key_groq', 'fixture-key');
  const { result } = renderHook(useAvailableProviders);
  await waitFor(() => expect(result.current.availableProviders).toEqual(['groq']));
  expect(result.current.canUseSelectedProvider()).toBe(true);
});
