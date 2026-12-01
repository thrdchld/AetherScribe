# Pemulihan login Google Drive · verifikasi A06

1 Desember 2026 · Windows · Chromium.

Pemuatan Google Identity Services yang masih berlangsung dipakai bersama.
Jika skrip gagal, tidak menyediakan `initTokenClient`, atau belum selesai
dalam 15 detik, aplikasi melepas skrip dan membuka kembali tombol login.
Penulis dapat mencoba lagi dari halaman yang sama. [Panduan pemuatan SDK Google](https://developers.google.com/identity/oauth2/web/guides/load-3p-authorization-library)

[Temuan A06](../audit-aplikasi-2026-11-30/temuan.md#a06) ·
[Retensi dan daftar cadangan A03/A05](2026-11-30-cadangan-drive.md)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Chromium terarah | Dua skenario lulus dalam dua putaran. A06 membatalkan permintaan skrip pertama, lalu menyajikan SDK tiruan pada percobaan kedua. Daftar menampilkan cadangan bertanda dan cadangan lama dari dua halaman serta menyaring dokumen lain. DB01 memeriksa login ulang setelah sesi kedaluwarsa. |
| `npm run test:run` | 921 tes lulus di 101 berkas. Kasus baru memeriksa pemuatan bersamaan, respons tanpa OAuth, batas waktu, dan percobaan ulang. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist. |

Pada putaran awal, sesi dan daftar cadangan sudah tampil, tetapi tes A06
mencari judul panel sebagai heading. Pengecekan disesuaikan dengan elemen
yang tampil, lalu kedua putaran lulus. Skrip, token, dan respons Drive
memakai fixture. Login OAuth dan akun Drive nyata belum diuji.
