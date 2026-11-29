# Editor — membaca referensi sambil menulis

Pengujian lokal 29 November 2026 memakai Node 24.15.0 dan proyek sintetis.

Skenario Chromium di `e2e/writerPriorities.spec.ts` mencari alias entri yang
belum muncul di bab, lalu mencari isi catatan dan menautkannya tanpa melepas
tautan lama. Skenario yang sama membuka bab sebelumnya, membaca dialog,
mencari bab lain, dan mengetik lanjutan di titik edit semula. Ukuran viewport
yang digunakan adalah 1280 dan 390 px.

Percobaan awal dari cache Vite baru memuat ulang halaman saat dependensi
ditemukan setelah navigasi. Parser ProseMirror dipindahkan ke optimasi awal
Vite. Dependensi worker yang muncul terlambat juga dimasukkan ke optimasi
awal server tes.

- Lulus `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance`,
  dan `npm run build`.
- Seluruh 880 tes Vitest di 98 berkas lulus.
- Putaran lengkap `writerPriorities.spec.ts` meluluskan 22 dari 25 skenario.
  Dua skenario terganggu pemuatan ulang browser. Satu skenario Snippet
  kehabisan waktu saat menunggu stream simulasi setelah reload.
- Pengujian ulang meluluskan 12 skenario Chromium, termasuk dua skenario
  baru dan seluruh skenario yang gagal pada putaran sebelumnya.

Pengujian memakai IndexedDB browser yang terisolasi dan memblokir permintaan
ke luar server lokal. Pengamatan saat menulis adegan dalam proyek nyata
dan pemakaian di perangkat fisik masih tercatat di [roadmap](../../../ROADMAP.md#verifikasi-terbuka).
