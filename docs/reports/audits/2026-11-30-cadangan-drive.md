# Cadangan Google Drive · verifikasi A03 dan A05

30 November 2026 · Windows · Node 24.15.0.

- **A03** Unggahan baru membawa penanda privat Drive. Daftar titik pulih
  menampilkan arsip bertanda dan arsip lama dengan pola nama lengkap.
  Dalam folder campuran, hanya arsip bertanda di luar retensi yang
  dipilih untuk dihapus setelah unggahan berhasil.
- **A05** Daftar titik pulih, cek konflik, dan retensi memakai pembacaan
  seluruh halaman. Konflik pada halaman lanjutan terdeteksi, termasuk
  setelah halaman kosong. Status HTTP 401, 403, 429, dan 503, galat jaringan,
  JSON atau metadata rusak, hasil tidak lengkap, serta token berulang
  menghentikan unggahan dan penghapusan. Pencarian folder juga mengikuti
  token halaman sehingga folder yang ada dapat ditemukan sebelum membuat
  folder baru.

[Temuan audit](../audit-aplikasi-2026-11-30/temuan.md#a03) ·
[Kontrak retensi Drive](../../backup-format.md#retensi-drive-f20)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Vitest terarah untuk Drive, konsistensi backup, dan kebijakan retensi | 38 tes lulus |
| `npm run test:run` | 896 tes lulus di 98 berkas |
| `npm run lint` | Lulus setelah memperbaiki narrowing tipe metadata |
| `npm run lint:strict` dan `npm run lint:maintenance` | Lulus |
| `npm run build` | Lulus dengan peringatan ukuran chunk, penggunaan `eval` oleh ONNX Runtime, dan data Browserslist |

Pengujian Drive memakai token dan respons HTTP tiruan dengan data backup
sintetis. Verifikasi browser, akun Drive dan OAuth nyata, serta sinkronisasi
lintas perangkat masih terbuka.
