# Izin ringkasan bab otomatis · verifikasi A11

30 November 2026 · Windows · Chromium.

- **Ringkasan bab otomatis** di Konfigurasi AI nonaktif secara bawaan untuk
  browser baru maupun profil lama tanpa izin. Pengaturan menjelaskan bahwa
  hingga 15.000 karakter awal HTML dikirim setelah penulis meninggalkan bab
  selama delapan detik. Papan Rencana menandai ringkasan otomatis yang berasal
  dari bagian awal bab panjang saat revisinya masih sesuai.
- Daemon memeriksa izin dan penyedia aktif sebelum mengirim dan setelah
  mendapat respons. Cloud memerlukan kunci browser yang aktif. Pada mode lokal,
  Ollama harus dipilih dan diaktifkan. Mematikan izin menghapus antrean dan
  membatalkan permintaan browser yang masih berjalan.
- Ringkasan manual dan lama tetap dilindungi, termasuk ringkasan yang sengaja
  dikosongkan. Transaksi penulisan memeriksa ulang revisi dan kepemilikan
  ringkasan sebelum menyimpan hasil otomatis.

[Temuan A11](../audit-aplikasi-2026-11-30/temuan.md#a11) ·
[Kontrak ringkasan](../../features.md#ringkasan-otomatis-dan-metrik-ai-f29f13)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run test:run` | 917 tes lulus di 100 berkas. Kasus A11 meliputi opt-in, penyedia lokal, cakupan bab panjang, dan penolakan respons setelah izin berubah. Kasus sebelumnya tetap menguji ringkasan manual, kosong, lama, dan hasil basi. |
| Chromium terarah | Lima skenario lulus pada putaran terakhir. Skenario A11 menguji izin yang bertahan setelah muat ulang, perubahan bab, cloud yang diblokir mode lokal, pembatalan antrean meski izin diaktifkan kembali, lalu permintaan Ollama dengan penanda bagian awal di Papan Rencana. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist. |

Uji browser memakai proyek sintetis, IndexedDB Chromium, dan respons proxy
tiruan. Pengiriman cloud dan inferensi Ollama nyata belum diuji. Dua percobaan
awal A11 gagal pada langkah navigasi fixture sebelum langkah tersebut
diperbaiki. Satu putaran regresi lain gagal membuka kembali draf saat berpindah
ke Papan. Draf masih tampil di kartu dan skenario lulus saat diulang.
