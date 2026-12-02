# Verifikasi ketepatan konteks dan pemulihan Diskusi AI

Uji sebelum perbaikan menunggu pratinjau “Mercusuar”, mengganti pertanyaan
menjadi “Perpustakaan”, lalu langsung menekan Enter. Payload memuat
pertanyaan terbaru bersama cuplikan mercusuar. Setelah perbaikan, uji
mendapat cuplikan perpustakaan. Pengiriman segera setelah mengganti bab
memakai bab baru. Teks yang dibuka lewat **Konteks permintaan** cocok dengan
teks yang dikirim ke proxy, termasuk saat konteks melebihi 3.000 karakter.

- Setelah dua percakapan diisi dengan draf dan lampiran yang berbeda,
  Chromium memuat ulang halaman dan memulihkan keduanya. Kegagalan menulis
  pertanyaan disimulasikan di transaksi IndexedDB. Draf dan lampiran tetap
  tersedia setelah muat ulang.
- Chromium menahan balasan pertama, memuat ulang setelah pertanyaan tersimpan,
  lalu menjalankan **Coba Lagi**. Lampiran asli ikut dikirim dan riwayat
  memiliki satu pesan pengguna.
- Respons SSE yang berhenti tanpa penanda selesai menyimpan teks awal.
  Setelah muat ulang, **Lanjutkan jawaban** memakai teks awal. Sambungan
  yang gagal mempertahankan teks tersebut. Sambungan sukses ditambahkan
  pada pesan yang sama.
- Vitest memeriksa bahwa penyimpanan pertanyaan mempertahankan revisi draf
  yang lebih baru, penghapusan entri melepas lampiran, dan backup v13 memetakan
  ulang ID lampiran saat impor proyek. Arsip v12 tanpa draf masih tervalidasi.

Balasan AI pada Chromium disimulasikan. Skenario muat ulang dilakukan
sebelum balasan pertama atau setelah teks parsial sudah tersimpan karena
stream terputus.

| Pemeriksaan | Hasil akhir |
| --- | --- |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus |
| `npm run test:run` | 882 tes lulus di 98 berkas |
| `npm run test:e2e -- e2e/assistantChat.spec.ts` | 17 tes Chromium lulus pada pengulangan penuh |
| `npm run build`, `git diff --check` | Lulus |

Tes unit awal mendeteksi perubahan waktu mulai pada pemanggil chat lama.
Jalur tersebut dikembalikan ke perilaku sebelumnya. Satu tes lampiran
cuplikan kehilangan sesi saat halaman termuat ulang pada putaran Chromium
awal dan lulus pada pengulangan penuh.

## Rincian sumber pengiriman, 2 Desember 2026

Vitest memeriksa kesesuaian teks Codex, Buku Cerita, dan Relasi dengan prompt
pada jalur cache dan relevansi, serta memastikan detail privat dikecualikan.
Uji backup memeriksa bahwa rincian tersimpan ikut dalam impor proyek.

Chromium membandingkan teks cuplikan, lampiran Codex, dan Linimasa yang
ditampilkan dengan payload proxy. Uji juga membuka potongan riwayat,
memeriksa pesan saat tidak ada bab, dan memastikan lampiran asli tersedia
setelah muat ulang dan pembuatan ulang balasan. Pengujian memakai SSE simulasi.

Ketiga lint, 954 tes Vitest, build produksi, dan `git diff --check` lulus.
Putaran penuh Chromium meluluskan 18 dari 19 skenario. Uji cuplikan 390 px
tertahan karena sidebar utama menutupi daftar sesi. Setelah uji mengikuti
navigasi ponsel untuk menutup sidebar, pengulangan khusus lampiran lulus
untuk cuplikan 390 px dan ringkasan desktop.

## Pemilih bab dan status cuplikan

Uji Smart Auto memeriksa status otomatis dan cuplikan yang dikirim setelah
berpindah bab. Uji lampiran memeriksa pilihan ringkasan di desktop dan
cuplikan pada 390 px, perubahan status sebelum dan sesudah kirim, penggunaan
ulang konteks asli, dan pelepasan lampiran draf setelah berpindah bab.
Ketiga lint, build produksi, 954 tes Vitest, dan seluruh 19 skenario Chromium
lulus. Proxy AI pada Chromium memakai balasan simulasi.

## Lampiran beberapa bab rujukan

Chromium pada 390 px memeriksa pencarian dan pemilihan beberapa judul,
pelepasan satu pilihan, pemulihan draf setelah muat ulang, dan pengiriman
cuplikan dalam urutan naskah tanpa menduplikasi konteks otomatis bab aktif.
Teks di Konteks permintaan cocok dengan payload proxy. Bab kosong, cuplikan
yang dipotong, dan bab yang melewati batas memiliki status tersendiri.
Pembuatan ulang balasan memakai cuplikan asli meski isi bab sudah diedit.

Vitest memeriksa remap ID draf saat impor, penolakan rujukan lintas proyek,
dan penghapusan rujukan draf sambil mempertahankan cuplikan riwayat. Ketiga
lint, 954 tes Vitest, build produksi, dan 20 skenario Chromium lulus.
Proxy AI pada Chromium memakai balasan simulasi.

## Tata letak kolom obrolan dengan semua lampiran

Cuplikan aktif, tiga bab rujukan, Codex, dan Linimasa diuji bersama pada
1280 dan 390 px. Tes memastikan kolom pertanyaan menyembunyikan penanda
lampiran, seluruh chip terlihat, dan tombol kirim sejajar dengan pemilih
bab tanpa keluar dari layar. Gambar uji mengonfirmasi tampilan setelah
lebar panel ponsel dan jarak chip diperbaiki. Payload proxy tetap membawa
pertanyaan, cuplikan, rujukan, Codex, dan Linimasa.

Ketiga lint, 954 tes Vitest, dan build produksi lulus. Seluruh 22 tes
Chromium lulus pada putaran penuh setelah koreksi lebar panel. Kedua tes
tata letak diulang dan lulus setelah penyesuaian jarak chip terakhir.
