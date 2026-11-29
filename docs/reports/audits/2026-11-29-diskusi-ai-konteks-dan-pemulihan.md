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
