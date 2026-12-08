# AetherScribe

Editor novel berbasis browser yang **local-first** dengan mesin AI modular untuk
menjaga konsistensi cerita, lore, karakter, dan gaya penulisan. Aplikasi membantu
penulis **mengelola novel panjang, menjaga konteks, dan mempercepat revisi**.

[Indeks dokumentasi](docs/README.md) · [Roadmap](ROADMAP.md)

## Fitur Utama

- **Editor kaya** berbasis TipTap: highlight codex, mention `@`, cari & ganti (dalam-bab & lintas-bab), mode fokus/typewriter, zoom, catatan revisi (margin notes), dan snapshot/riwayat versi per bab.
- **Story Bible & Codex** — basis data worldbuilding lokal (karakter, lokasi, item, sihir, event) lengkap dengan alias, kategori kustom, dan relasi antar-entitas (Graph-RAG). **Kategori kustom bisa punya template field terstruktur** (mis. Bestiari: Habitat/Kelemahan/Level Ancaman) yang ikut ke AI & ekspor — satu mekanisme menggantikan banyak "modul" terpisah. **Lokakarya Codex**: bangun/rombak entri lewat diskusi AI. **Kebenaran Tersembunyi**: tandai entri/fakta sebagai rahasia penulis (kanon vs yang diketahui pembaca) — disembunyikan dari sorotan, saran & ekspor, tapi tetap diberikan ke AI agar konsistensi twist terjaga.
- **Mesin Konteks hybrid** yang menyuntikkan lore relevan ke prompt AI:
  - Pencocokan nama/alias eksak (Aho-Corasick, di Web Worker).
  - Pencarian semantik lokal via embeddings `Xenova/all-MiniLM-L6-v2` (berjalan di browser, di-cache di IndexedDB).
  - Pencarian leksikal (BM25) via Orama sebagai fallback.
- **Analisis & konsistensi** — sebagian **nol token** (deterministik, lokal):
  - Cek Konsistensi per-bab (AI) & Konsistensi Inline (garis bawah: glosarium teal, ejaan nama/"Buku Gaya" merah, temuan AI ungu).
  - Peta Kontinuitas, Lensa Karakter, Wawasan Prosa, Timeline Cerita, Saran Entitas, dan Janji Plot (Chekhov's Gun).
  - **Kelengkapan Dunia**: status kematangan per entri lore (Solid/Parsial/Rangka, manual + saran otomatis) plus daftar TODO — peta bagian worldbuilding yang masih perlu digarap.
  - **Heatmap Tensi/Pacing**: kurva naik-turun tensi per bab (manual 1–5 + saran otomatis dari sinyal prosa) untuk evaluasi makro — deteksi bagian yang tegang terus (pembaca jenuh) atau melandai.
  - **Kalender Dunia**: penanggalan in-world kustom (bulan, minggu, musim, era berurutan) — tata peristiwa Timeline di grid kalender, tandai rentang panjang (mis. perang), tautkan ke bab & Codex. Tanggal terstruktur & deterministik (menyiapkan cek kelayakan tanggal ke depan).
  - **Atlas Dunia**: unggah gambar peta Anda sendiri lalu tandai **pin/area/rute** yang bisa diklik & diedit (seret titik) — tertaut ke Codex (deskripsi + "muncul di bab"), diwarnai per faksi/kategori, disaring per layer. Render lokal via Leaflet (`CRS.Simple`), tanpa peta jalan/tile online.
- **Asisten AI**: Magic Edit (tulis ulang per-seleksi), Studio Asisten & Scribble (chat), snippet/aksi kustom, plus pencarian adegan semantik.
- **AI multi-provider** dengan fallback otomatis, circuit breaker, dan exponential backoff:
  Google Gemini, Anthropic Claude, Groq, OpenRouter, Hugging Face, dan Ollama (lokal). Prompt caching & penyetel token/biaya bawaan.
- **Daemon latar belakang**: auto-backup (gzip), auto-summarizer per bab.
- **Backup berlapis & ekspor**: cadangan otomatis (IndexedDB), ke folder lokal (File System Access), dan Google Drive (BYOK); ekspor/impor per-novel; ekspor manuskrip ke **Markdown/PDF/DOCX/EPUB**.
- **Dashboard & progres**: statistik pemakaian AI (token, cache-hit) serta target menulis harian + streak.
- **Penyimpanan lokal** penuh via Dexie/IndexedDB — data tetap di perangkat Anda.

## Arsitektur Singkat

- Frontend: React 19 + Vite + TypeScript + Tailwind v4.
- Penyimpanan: Dexie/IndexedDB (skema terversi, lihat `src/db.ts`).
- Server (`server.ts`): Express tipis yang hanya berperan sebagai **proxy** ke provider AI
  dan menyajikan build statis. Tidak ada database server.
- Komputasi berat (matching codex, embeddings, token counting) dijalankan di **Web Workers**.

## Menjalankan Secara Lokal

**Prasyarat:** Ikuti `engines.node` di [package.json](package.json).
Workflow pengujian memakai Node 24.15.0.

1. Install dependency:
   ```bash
   npm ci
   ```
2. (Opsional) Salin `.env.example` menjadi `.env` dan isi kunci API provider yang ingin
   dijadikan default sisi server. Kunci API juga bisa dimasukkan langsung lewat menu
   **Pengaturan** di aplikasi (BYOK) — ini cara yang disarankan untuk pemakaian pribadi.
   ```bash
   # PowerShell (Windows)
   Copy-Item .env.example .env
   ```
   Variabel yang didukung: `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `CLAUDE_API_KEY`, `HF_API_KEY`, `HUGGINGFACE_API_KEY`, `OPENAI_API_KEY`, dan `PORT` (default 3000).
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Aplikasi berjalan di `http://localhost:3000`, atau port dari `PORT`. Server tetap bind ke `127.0.0.1`.

> Untuk Ollama, jalankan Ollama secara lokal; aplikasi memakai endpoint OpenAI-compatible
> (`/v1/chat/completions`) di base URL yang dikonfigurasi pada Pengaturan.


## Menjalankan di Android melalui Termux

AetherScribe dapat dijalankan langsung di Termux dan dibuka melalui Chrome Android. Termux menjalankan server lokal, sedangkan antarmuka dan database IndexedDB berjalan di browser pada perangkat yang sama.

**Prasyarat:** Termux dari sumber resmi, koneksi internet untuk instalasi dependency dan penggunaan provider AI, serta Node.js yang memenuhi versi di `engines` pada `package.json`.

```bash
pkg update && pkg upgrade
pkg install git nodejs-lts
git clone https://github.com/thrdchld/AetherScribe.git
cd AetherScribe
bash termux.sh install
bash termux.sh dev
```

Buka **http://127.0.0.1:3000** di Chrome Android. Biarkan sesi Termux tetap berjalan selama aplikasi digunakan. Untuk menghentikan server, tekan `Ctrl+C`.

Perintah yang tersedia:

| Perintah | Fungsi |
|----------|--------|
| `bash termux.sh install` | Memasang dependency sesuai lockfile. |
| `bash termux.sh dev` | Menjalankan server lokal untuk penggunaan harian. |
| `bash termux.sh build` | Membuat build production. |
| `bash termux.sh start` | Menjalankan build production yang sudah dibuat. |

Port default adalah `3000`. Jika port tersebut dipakai aplikasi lain, jalankan dengan port alternatif, misalnya `PORT=4321 bash termux.sh dev`, lalu buka `http://127.0.0.1:4321`.

Data novel tersimpan di penyimpanan browser Android, bukan di folder proyek Termux. Jangan menghapus data situs/browser sebelum membuat ekspor cadangan. Android dapat menghentikan proses Termux saat aplikasi berada di latar belakang; izinkan Termux berjalan tanpa optimasi baterai jika server sering terhenti.

## Menjalankan Build Production

Dari root proyek, jalankan `npm ci`, `npm run build`, lalu `npm start`.
`npm start` selalu memilih mode production, termasuk bila `NODE_ENV` dari shell
atau `.env` berisi `development`. Vite/tsx hanya digunakan saat development/build.
Untuk distribusi ke direktori bersih, salin `dist/`, `package.json`, dan
`package-lock.json`, lalu jalankan `npm ci --omit=dev` dan `npm start` di sana.
Jangan menyalin `.env` berisi kunci ke folder `dist`.

Kedua mode memuat `.env` dari working directory; environment proses menang atas
nilai `.env`. `PORT` harus bilangan bulat 1-65535. Contoh PowerShell:

```powershell
$env:PORT = "4321"
npm start
```

Build statis dicari relatif terhadap `dist/server.cjs`, sehingga pemanggilan
`node D:\aplikasi\dist\server.cjs` juga bekerja dari working directory lain
(`.env` tetap dari working directory tersebut). Build yang hilang, port invalid,
atau port terpakai membuat startup gagal dengan exit code 1. Host/Origin proxy
mengikuti port aktif dan tetap dibatasi ke HTTP localhost/127.0.0.1. `APP_URL`
tidak digunakan dan tidak membuka akses publik.

`npm run test:production` membangun dengan kunci sintetis, memeriksa bahwa nilainya
tidak masuk `dist`, lalu menginstal dependency production di direktori sementara
dan menguji startup/SPA/API dengan upstream mock. Perintah ini membutuhkan akses
registry npm dan membersihkan direktori sementara setelah selesai.

## Skrip

| Perintah | Fungsi |
|----------|--------|
| `npm run dev` | Jalankan server + Vite (mode pengembangan). |
| `npm run build` | Build frontend (Vite) dan bundle server (esbuild). |
| `npm run start` | Jalankan hasil build produksi. |
| `npm test` | Jalankan Vitest dalam mode watch. |
| `npm run test:run` | Unit/integrasi sekali jalan. |
| `npm run test:coverage` | Unit/integrasi dengan laporan coverage V8. |
| `npm run test:e2e` | Jalankan skenario Chromium dengan database dan browser context terisolasi. |
| `npm run measure:backup` | Ukur backup sintetis besar dan periksa restore; opsional, tanpa ambang waktu CI. |
| `npm run test:data-paths` | Bandingkan query dan working-set heap dengan fixture sintetis. |
| `npm run test:startup` | Ukur build dan periksa PWA/worker/ekspor offline (sesudah build). |
| `npm run test:production` | Build dan smoke test instalasi production terisolasi. |
| `npm run lint` | Type-check via `tsc --noEmit`. |
| `npm run lint:maintenance` | Jaga budget tipe, cakupan strict dan ekspor publik AI. |
| `npm run lint:strict` | Typecheck strict bertahap untuk kontrak/helper dan dependensi transitif. |

Untuk instalasi Chromium dan cakupan pemeriksaan, buka [panduan pengujian](docs/testing.md).
Untuk backup, lihat [format backup dan pemulihan](docs/backup-format.md).
Cara aplikasi menyimpan kunci dijelaskan di [privasi kredensial](docs/features.md#privasi-kredensial-dan-log-f27).
