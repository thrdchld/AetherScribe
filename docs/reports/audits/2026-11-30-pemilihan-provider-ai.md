# Pemilihan provider AI · verifikasi A02

30 November 2026 · Windows · Node 24.15.0.

- Pemilih dan Pengaturan membaca kunci melalui `credentialStore`. Simpan,
  hapus, dan perubahan pilihan memperbarui pemilih di tab aktif. Kunci
  server lokal dikenali melalui endpoint yang hanya mengembalikan nama
  penyedia terkonfigurasi.
- Chat, Snippet, dan Lokakarya mengirim ke penyedia yang dipilih. Jika
  akses hilang, pilihan lama tetap tersimpan dan aksi menunggu pilihan
  atau pemulihan akses. Draf pesan masih bisa diedit.
- Proxy menolak inferensi cloud tanpa kunci sebelum menghubungi upstream.
  Dispatch membaca kunci saat setiap percobaan. Kegagalan autentikasi
  tetap terkait penyedia asal dan aplikasi bisa melanjutkan setelah akses
  dipulihkan.

[Temuan A02](../audit-aplikasi-2026-11-30/temuan.md#a02) ·
[Kontrak API](../../api.md#get-apiaiproviders)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run test:run` | 903 tes lulus di 100 berkas. Cakupan baru meliputi enam penyedia cloud dengan kunci sesi dan persisten, perubahan pengaturan di tab aktif, kunci server melalui HTTP loopback, dan penghapusan kunci selama percobaan ulang. |
| Chromium terarah untuk A02, Snippet, Lokakarya, dan Nova | 13 skenario lulus. Putaran awal gagal pada langkah Snippet yang menutup menu saat seharusnya membukanya. Skenario lulus setelah langkah memeriksa keadaan menu. |
| Chromium untuk Pengaturan dan pemeriksaan ulang A02 | 5 skenario lulus, termasuk 3 skenario Pengaturan dan 2 uji ulang A02. |
| `npm run lint`, `npm run lint:strict`, dan `npm run lint:maintenance` | Lulus. Pemeriksaan tipe awal menangkap tipe konfigurasi Vite dan atribut JSX ganda yang sudah diperbaiki. |
| `npm run build` | Lulus dengan peringatan ukuran chunk, ONNX Runtime, dan data Browserslist |

Chromium menangkap tujuan dan isi permintaan proxy tiruan tanpa menghubungi
penyedia cloud. Kunci yang sesungguhnya, layanan AI nyata, dan kualitas
jawaban masih terbuka untuk verifikasi.
