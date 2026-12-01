// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { clearGoogleSession, GoogleSdkLoadError, googleSignIn } from '@/src/services/googleAuth';

const sdkTags = () => document.querySelectorAll('script[src="https://accounts.google.com/gsi/client"]');

afterEach(() => {
  clearGoogleSession();
  sdkTags().forEach(script => script.remove());
  Reflect.deleteProperty(window, 'google');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it.each(['error', 'load without OAuth', 'timeout'])('shares a GIS load and allows retry after %s', async outcome => {
  vi.useFakeTimers();
  const clientId = `fixture-${outcome}`;
  const failed = Promise.allSettled([googleSignIn(clientId), googleSignIn(clientId)]);
  expect(sdkTags()).toHaveLength(1);
  const first = sdkTags()[0];
  if (outcome === 'timeout') await vi.advanceTimersByTimeAsync(15_000);
  else first.dispatchEvent(new Event(outcome === 'error' ? 'error' : 'load'));

  const results = await failed;
  expect(results).toEqual(Array.from({ length: 2 }, () => ({
    status: 'rejected', reason: expect.any(GoogleSdkLoadError),
  })));
  expect(sdkTags()).toHaveLength(0);

  const retry = googleSignIn(clientId);
  expect(sdkTags()).toHaveLength(1);
  const second = sdkTags()[0];
  expect(second).not.toBe(first);
  Reflect.set(window, 'google', { accounts: { oauth2: {
    initTokenClient: () => ({
      callback: (_response: { access_token: string }) => {},
      requestAccessToken() { this.callback({ access_token: 'fixture-token' }); },
    }),
  } } });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ name: 'Fixture', email: 'fixture@example.test' }) }));
  second.dispatchEvent(new Event('load'));
  await expect(retry).resolves.toMatchObject({ accessToken: 'fixture-token', user: { name: 'Fixture' } });
  expect(vi.getTimerCount()).toBe(0);
});
