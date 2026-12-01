// Google Identity Services (GIS) token flow — tanpa dependensi firebase.

export interface GoogleUser {
  name: string;
  email: string;
  picture: string;
}

const SCOPE = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile';
const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GIS_LOAD_TIMEOUT_MS = 15_000;
let gisLoad: Promise<void> | null = null;

export class GoogleSdkLoadError extends Error {
  constructor() {
    super('Layanan login Google gagal dimuat. Periksa koneksi, lalu coba lagi.');
    this.name = 'GoogleSdkLoadError';
  }
}

let cachedAccessToken: string | null = null;
let cachedUser: GoogleUser | null = null;
let tokenExpiresAt: number | null = null;

// Disimpan agar token bisa di-refresh diam-diam tanpa interaksi ulang (BK7).
let tokenClient: any = null;
let tokenClientId: string | null = null;

function gisReady(): boolean {
  const browser = window as Window & { google?: { accounts?: { oauth2?: { initTokenClient?: unknown } } } };
  return typeof browser.google?.accounts?.oauth2?.initTokenClient === 'function';
}

function loadGisScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new GoogleSdkLoadError());
  if (gisLoad) return gisLoad;
  if (gisReady()) return Promise.resolve();

  gisLoad = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;

    const finish = (ready: boolean) => {
      clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      if (ready) {
        resolve();
      } else {
        script.remove();
        reject(new GoogleSdkLoadError());
      }
    };
    const timeout = setTimeout(() => finish(false), GIS_LOAD_TIMEOUT_MS);
    script.onload = () => finish(gisReady());
    script.onerror = () => finish(false);
    try {
      document.head.appendChild(script);
    } catch {
      finish(false);
    }
  }).finally(() => { gisLoad = null; });

  return gisLoad;
}

// Buat (atau pakai ulang) token client GIS untuk clientId tertentu.
const getTokenClient = (clientId: string): any => {
  if (tokenClient && tokenClientId === clientId) return tokenClient;
  tokenClientId = clientId;
  tokenClient = (window as any).google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPE,
    callback: () => {}, // diganti per-request di requestToken()
  });
  return tokenClient;
};

// Minta access token. `prompt: ''` = diam-diam (tanpa UI) bila user sudah pernah
// memberi consent di sesi browser ini; `prompt: 'consent'` = paksa tampilkan dialog.
const requestToken = (prompt: '' | 'consent'): Promise<string> => {
  return new Promise((resolve, reject) => {
    const client = tokenClient;
    if (!client) {
      reject(new Error('NO_TOKEN_CLIENT'));
      return;
    }
    client.callback = (response: any) => {
      if (response.error !== undefined) {
        reject(response);
        return;
      }
      cachedAccessToken = response.access_token;
      // Tandai kedaluwarsa 5 menit sebelum batas asli agar aman.
      const expiresIn = response.expires_in ? parseInt(response.expires_in, 10) : 3600;
      tokenExpiresAt = Date.now() + (expiresIn - 300) * 1000;
      resolve(response.access_token);
    };
    try {
      client.requestAccessToken({ prompt });
    } catch (err) {
      reject(err);
    }
  });
};

export const initAuth = async (
  onAuthSuccess?: (user: GoogleUser, token: string) => void,
  onAuthFailure?: () => void
) => {
  if (cachedAccessToken && cachedUser) {
    if (onAuthSuccess) onAuthSuccess(cachedUser, cachedAccessToken);
  } else {
    if (onAuthFailure) onAuthFailure();
  }
};

export const googleSignIn = async (clientId: string): Promise<{ user: GoogleUser; accessToken: string } | null> => {
  if (!clientId || clientId.trim() === '') {
    alert("Silakan masukkan Google Client ID di Pengaturan terlebih dahulu.");
    return null;
  }

  await loadGisScript();

  const trimmedId = clientId.trim();
  getTokenClient(trimmedId);

  // Login interaktif pertama: paksa consent agar GIS mengingat persetujuan
  // (memungkinkan refresh diam-diam berikutnya).
  const accessToken = await requestToken('consent');

  // Ambil info user.
  try {
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (userInfoRes.ok) {
      const data = await userInfoRes.json();
      cachedUser = { name: data.name, email: data.email, picture: data.picture };
    } else {
      cachedUser = { name: 'Unknown', email: 'Connected', picture: '' };
    }
  } catch (e) {
    console.error("Failed to fetch user info", e);
    cachedUser = { name: 'Unknown', email: 'Connected', picture: '' };
  }

  return { user: cachedUser, accessToken };
};

export const getAccessToken = async (): Promise<string | null> => {
  // Belum login sama sekali.
  if (!cachedAccessToken) return null;

  // Token masih berlaku.
  if (!tokenExpiresAt || Date.now() <= tokenExpiresAt) {
    return cachedAccessToken;
  }

  // Kedaluwarsa: coba refresh diam-diam dulu (BK7) sebelum menyerah.
  if (tokenClient) {
    try {
      await loadGisScript();
      return await requestToken('');
    } catch (err) {
      console.warn('Refresh token Google diam-diam gagal, perlu login ulang:', err);
    }
  }

  clearGoogleSession();
  throw new Error("TOKEN_EXPIRED");
};

export function clearGoogleSession() {
  cachedAccessToken = null;
  cachedUser = null;
  tokenExpiresAt = null;
}

export const logout = async () => {
  if (cachedAccessToken) {
    try {
      if ((window as any).google?.accounts?.oauth2) {
         (window as any).google.accounts.oauth2.revoke(cachedAccessToken, () => {
             console.log("Access token revoked");
         });
      }
    } catch (e) {}
  }
  clearGoogleSession();
};
