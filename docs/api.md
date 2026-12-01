# Dokumentasi API — AetherScribe

> **Arsitektur API:** Aplikasi ini beroperasi secara *local-first*. Server Express (`server.ts`, port default 3000) **bukan database server**, melainkan semata-mata bertindak sebagai **proxy AI** (untuk mengatasi CORS provider dan mengamankan streaming) serta penyaji file statis SPA di mode produksi.
> Batas body JSON server: **25 MB** (`express.json({ limit: '25mb' })`) untuk menampung Knowledge Base besar pada mode prompt caching.

---

## 1. Daftar Endpoint

### Batas proxy lokal (F02/F18, 13 November 2026)

Server bind `127.0.0.1:PORT` (default 3000). Seluruh `/api` memeriksa Host `localhost:PORT`/`127.0.0.1:PORT`; Origin bila ada harus HTTP localhost atau 127.0.0.1 pada port aktif yang sama (port 80 dinormalisasi sesuai URL browser). Request Sec-Fetch-Site cross-site ditolak 403. Klien lokal tanpa Origin tetap diizinkan; ini bukan autentikasi terhadap proses lokal.

Tujuan Ollama dibatasi ke HTTP localhost/127.0.0.1/[::1] port 11434, tanpa kredensial, path tambahan, query, atau fragment. Ollama remote/LAN dan port kustom tidak didukung oleh kebijakan ini. Semua fetch upstream memakai `redirect:'error'`, sehingga redirect tidak dapat melewati allowlist.

JSON wajib berupa objek; provider harus dikenal, body inferensi bukan array, model bila ada berupa string 1–256 karakter, stream bila ada boolean. Model Gemini hanya menerima nama model aman. URL salah tipe ditolak sebelum includes/replace. Body lebih dari 25 MB menghasilkan 413; JSON malformed menghasilkan 400. Wrapper async menangkap rejection pada semua route POST; error middleware memberi JSON terstruktur tanpa unhandled rejection. BYOK dan fallback key environment tetap berlaku setelah pemeriksaan caller.

Verifikasi memakai fixture/mocked upstream dan HTTP loopback terisolasi; tidak menggunakan key/provider nyata. F21 menyatukan konfigurasi PORT startup dan allowlist; smoke production menguji API dengan upstream mock tanpa key/provider nyata.

### GET /api/ai/providers

Daftar penyedia cloud yang memiliki kunci pada server saat ini. Contoh
respons `{"providers":["groq","openai"]}`. Respons memakai
`Cache-Control: no-store` dan hanya memuat nama penyedia. Endpoint ini tunduk
pada batas proxy lokal dan membaca konfigurasi tanpa menghubungi provider.

### POST /api/ai/proxy
- **Deskripsi:** Titik masuk utama untuk semua inferensi AI (Google Gemini, Anthropic Claude, Groq, OpenRouter, OpenAI, Hugging Face, Ollama). Mendukung respons JSON standar dan streaming Server-Sent Events (SSE).
- **File Handler:** `server.ts`
- **Autentikasi:** Mengutamakan header `x-api-key` dari klien browser (BYOK). Jika kosong, gunakan kunci dari environment server. Inferensi cloud tanpa kedua sumber kunci menerima HTTP 401 sebelum server menghubungi provider.
- **Header:**
  - `Content-Type`: `application/json`
  - `x-api-key` *(opsional)*: Kunci API klien untuk provider terkait
- **Parameter Body (JSON):**
  - `provider` (`string`, wajib): `'google' | 'claude' | 'groq' | 'openrouter' | 'openai' | 'huggingface' | 'ollama'`
  - `body` (`object`, wajib): Payload asli permintaan model sesuai standar provider (mendukung parameter `stream: true`)
  - `ollamaBaseUrl` (`string`, opsional): URL instansi Ollama lokal (default: `http://localhost:11434`)
- **Contoh Response:**
  - Non-streaming (JSON standar provider):
    ```json
    {
      "choices": [
        {
          "message": {
            "role": "assistant",
            "content": "Karakter tersebut melangkah perlahan ke dalam reruntuhan..."
          }
        }
      ],
      "usage": {
        "prompt_tokens": 120,
        "completion_tokens": 45,
        "total_tokens": 165
      }
    }
    ```
  - Streaming (SSE chunk):
    ```text
    Content-Type: text/event-stream
    data: {"choices":[{"delta":{"content":"Karakter"}}]}
    data: {"choices":[{"delta":{"content":" tersebut..."}}]}
    ```

---

### Kontrak katalog model cloud

Enam rute cloud berikut memakai handler bersama di [server.ts](../server.ts)
dan [cloudModelCatalog.ts](../src/server/cloudModelCatalog.ts). Proxy memberi
waktu 8 detik untuk menerima header dan membaca JSON dari penyedia. Jika
klien memutus koneksi, proxy membatalkan permintaan ke penyedia.

Respons sukses memuat katalog penyedia dan memakai `Cache-Control: no-store`.
Respons gagal memakai bentuk `{ "error": "pesan" }` dengan pesan aplikasi.
Kunci yang belum tersedia menghasilkan 400. Status 401/403 dan 429 dari
penyedia dipertahankan agar pemilih bisa menjelaskan penolakan akses dan
pembatasan permintaan. Kegagalan jaringan dan respons katalog yang tidak
valid menghasilkan 502. Waktu habis di proxy menghasilkan 504.

### POST /api/ai/google-models
- **Deskripsi:** Mengambil daftar model Google Gemini yang tersedia untuk API key yang diberikan.
- **Autentikasi:** Membutuhkan Google API key via header `x-api-key` atau env `GEMINI_API_KEY`.
- **Parameter Body:** Kosong (`{}`)
- **Contoh Response:**
  ```json
  {
    "models": [
      {
        "name": "models/gemini-2.5-flash",
        "displayName": "Gemini 2.5 Flash",
        "supportedGenerationMethods": ["generateContent", "countTokens"]
      }
    ]
  }
  ```

---

### POST /api/ai/groq-models
- **Deskripsi:** Mengambil daftar model terbuka berkecepatan tinggi yang aktif di akun Groq pengguna.
- **Autentikasi:** Membutuhkan Groq API key via header `x-api-key` atau env `GROQ_API_KEY`.
- **Parameter Body:** Kosong (`{}`)
- **Contoh Response:**
  ```json
  {
    "data": [
      { "id": "llama-3.3-70b-versatile", "object": "model" },
      { "id": "mixtral-8x7b-32768", "object": "model" }
    ]
  }
  ```

---

### POST /api/ai/openai-models
- **Deskripsi:** Mengambil daftar model OpenAI yang dapat diakses pengguna.
- **Autentikasi:** Membutuhkan OpenAI API key via header `x-api-key` atau env `OPENAI_API_KEY`.
- **Parameter Body:** Kosong (`{}`)
- **Contoh Response:**
  ```json
  {
    "data": [
      { "id": "gpt-4o", "object": "model" },
      { "id": "gpt-4o-mini", "object": "model" }
    ]
  }
  ```

---

### POST /api/ai/openrouter-models

Memuat katalog teks untuk tugas ringan berdasarkan pengaturan akun
OpenRouter. Header opsional `x-api-key` didahulukan dari `OPENROUTER_API_KEY`
di server. Jika keduanya kosong, respons berstatus 400. Bentuk respons
sukses mengikuti `{ "data": [...] }` dari OpenRouter dan tidak di-cache.
[Dokumentasi OpenRouter](https://openrouter.ai/docs/api/api-reference/models/list-models-filtered-by-user-provider-preferences-privacy-settings-and-guardrails)

### POST /api/ai/huggingface-models
- **Deskripsi:** Mengambil daftar model yang didukung router Hugging Face Inference.
- **Autentikasi:** Membutuhkan Hugging Face API key via header `x-api-key` atau env `HF_API_KEY`.
- **Parameter Body:** Kosong (`{}`)
- **Contoh Response:**
  ```json
  {
    "data": [
      { "id": "meta-llama/Llama-3.1-70B-Instruct", "object": "model" }
    ]
  }
  ```

---

### POST /api/ai/claude-models
- **Deskripsi:** Mengambil daftar model Anthropic Claude yang tersedia untuk akun pengguna.
- **Autentikasi:** Membutuhkan Claude API key via header `x-api-key` atau env `CLAUDE_API_KEY`.
- **Parameter Body:** Kosong (`{}`)
- **Contoh Response:**
  ```json
  {
    "data": [
      { "id": "claude-3-5-sonnet-20241022", "display_name": "Claude 3.5 Sonnet" },
      { "id": "claude-3-5-haiku-20241022", "display_name": "Claude 3.5 Haiku" }
    ]
  }
  ```

---

### POST /api/ai/ollama-models
- **Deskripsi:** Mengambil daftar model lokal yang terpasang di instansi Ollama pengguna.
- **Autentikasi:** Tidak perlu (akses jaringan lokal `localhost:11434`).
- **Parameter Body (JSON):**
  - `baseUrl` (`string`, opsional) menerima alamat HTTP `localhost`, `127.0.0.1`, atau `[::1]` pada port `11434`. Alamat bawaan adalah `http://localhost:11434`.
- Respons 200 dengan daftar kosong berarti layanan bisa dijangkau dan belum memiliki model. Alamat ditolak dengan 400, respons hulu bermasalah dengan 502, layanan tidak dapat dijangkau dengan 503, dan waktu habis dengan 504.
- **Contoh Response:**
  ```json
  {
    "models": [
      { "name": "llama3:latest", "size": 4661224676 },
      { "name": "mistral:latest", "size": 4109865159 }
    ]
  }
  ```

## Konsumsi SSE pada Klien (F12)

HTTP 200 bukan jaminan keberhasilan inferensi: error SSE provider diteruskan sebagai rejection. Klien memeriksa frame akhir/teks kosong/terminasi, membaca buffer akhir dan mengakhiri reader pada error/abort. Ini berlaku pada proxy.ts/sse.ts, bukan perubahan payload provider server. Retry/fallback membersihkan preview parsial melalui onRetry; hasil final attempt sukses bersifat otoritatif.

## Kebijakan Provider Klien (F17)

providerPolicy.ts membatasi dispatch inferensi di facade dan callProxy. Mode hanya lokal memblokir provider selain Ollama; fallback memerlukan izin per target dan key. API key tersimpan bukan izin fallback. Kebijakan ini milik aplikasi klien, bukan autentikasi server terhadap proses lokal lain. Host/Origin/tujuan proxy tetap mengikuti F02. Izin disimpan lokal, dibaca ulang sebelum request berikutnya; tidak menghapus data yang sudah terkirim ke provider.

## Penyimpanan BYOK dan Log (F27)

Header x-api-key dan fallback env server tetap sama. Klien memilih penyimpanan
sesi/permanen melalui credentialStore; clear di browser tidak mencabut key di
provider atau .env dan tidak membatalkan request/retry yang sedang berjalan.
Server sendError tidak mencetak object error mentah (misalnya URL provider dengan
query key). ErrorService klien membuang prompt/pesan mentah sebelum log DB/console;
metadata hanya allowlist diagnostik. Respons error untuk UI tetap tersedia.
