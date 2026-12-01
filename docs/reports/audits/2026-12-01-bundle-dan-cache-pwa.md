# Pengukuran bundle dan cache PWA

1 Desember 2026 · A14 · baseline `dd498e2`

## Pemakaian dependensi

Penelusuran literal paket di source yang dilacak Git mencakup 44 dependensi
langsung. `npm explain` dipakai untuk membedakan deklarasi langsung,
dependensi transitif, dan peer dependency.

| Paket | Hasil penelusuran |
| --- | --- |
| `firebase` | Tidak ada impor aplikasi. Login Drive memakai Google Identity Services dari [googleAuth.ts](../../../src/services/googleAuth.ts). |
| `textarea-caret` | Tidak ada impor aplikasi. Toolbar dan saran penyebutan memakai Tippy. [Toolbar editor](../../../src/features/editor/components/EditorToolbar.tsx) · [Setup editor](../../../src/features/editor/hooks/useEditorSetup.ts) |
| `@tiptap/extension-collaboration`, `y-indexeddb`, `yjs` | Editor tidak memasang ekstensi Collaboration. Yjs terpasang sebagai peer dari rangkaian kolaborasi, sehingga tiga dependensi langsung dilepas bersama. |
| `@tiptap/extension-bubble-menu`, `@tiptap/extension-underline` | React Tiptap menarik Bubble Menu sebagai dependensi opsional. StarterKit menarik Underline. Keduanya tetap dipin ke 3.22.5. |

Kandidat melepas lima dependensi langsung. Ekstensi Highlight, History, dan
Typography juga tercatat sebagai deklarasi tanpa impor langsung. Kandidat
difokuskan pada paket A14 dan rangkaian peer kolaborasi. Versi paket yang
dipertahankan sama. Regenerasi lockfile npm juga memperbarui klasifikasi
beberapa paket dev dan metadata dependensi opsional WASI Tailwind.

## Hasil A/B

Dua salinan terisolasi memakai Windows, Node 24.15.0, npm 11.12.1, dan
Chromium 159.0.8154.6. Ukuran instalasi menjumlahkan byte berkas reguler
dalam `node_modules` dari `npm ci` atau `npm ci --omit=dev`, dengan cache
Vite dikeluarkan. Byte precache dijumlahkan dari berkas untuk URL unik yang
tercatat di service worker hasil build.

| Metrik | Baseline | Kandidat | Selisih |
| --- | ---: | ---: | ---: |
| Paket terpasang, instalasi lengkap | 949 | 874 | −75 |
| Byte instalasi lengkap | 798.325.888 | 652.392.442 | −145.933.446 (−18,3%) |
| Paket terpasang, produksi | 516 | 438 | −78 |
| Byte instalasi produksi | 626.301.769 | 480.258.945 | −146.042.824 (−23,3%) |
| Byte seluruh aset JavaScript web | 11.541.605 | 11.541.605 | 0 |
| Byte entry JavaScript, gzip | 420.737 | 420.737 | 0 |
| Byte JavaScript yang dimuat sampai editor siap, median | 1.509.015 | 1.509.015 | 0 |
| URL precache unik | 112 | 112 | 0 |
| Byte precache unik | 11.827.523 | 11.827.523 | 0 |

Seluruh keluaran web di `dist` memiliki hash SHA-256 gabungan yang sama
(`efa0288fdeae0ed947665c896a35e687c23d50871990076cb1a337704ae7ada1`).
Workbox melaporkan 114 entri karena dua ikon muncul dua kali dengan URL dan
revisi yang sama. Worker konteks berukuran 5.756.302 byte atau 48,7% dari
precache unik. Perubahan dependensi diterapkan atas penghematan instalasi
produksi sebesar 139,3 MiB. [Worker konteks](../../../src/services/contextWorker.ts) ·
[Konfigurasi PWA](../../../vite.config.ts)

## Verifikasi

- `test:startup` lulus pada baseline dan kandidat. Sesudah reload offline yang
  dikendalikan service worker, editor, tokenisasi, worker backup, pratinjau
  ganti lintas bab, dan unduhan Markdown, PDF, serta EPUB berfungsi.
- `test:production` lulus pada kandidat dengan instalasi production-only.
  Fixture proxy sekarang mengembalikan `Response.json()` agar properti
  `ok` tersedia sebagaimana pada respons Fetch yang dipakai handler A15.
- Ketiga lint dan 940 tes Vitest lulus pada kandidat.
- Dua skenario Chromium terarah lulus pada pengulangan. Skenario pertama
  memeriksa tooltip Bold dan komposisi IME melalui CDP, lalu memastikan teks
  Jepang tersimpan dan terbaca lagi setelah reload. Skenario A09 memeriksa
  empat format ekspor, termasuk DOCX. Pada putaran pertama, A09 lulus dan
  skenario IME kehabisan waktu saat menunggu autosave karena navigasi awal
  memakan 26 detik selama pemeriksaan lain berjalan bersamaan.
