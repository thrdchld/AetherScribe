# Papan Rencana dan ringkasan manual · verifikasi A01 dan A11

30 November 2026 · Windows · Node 24.15.0.

- Papan Rencana menyimpan judul, POV, target kata, dan ringkasan melalui
  kontrak patch bab. Target kosong tersimpan sebagai nol. Input negatif,
  pecahan, dan bilangan di atas batas integer aman tetap dapat dikoreksi
  dan tidak mengganti nilai yang tersimpan. Pembaruan metadata
  mempertahankan isi serta revisi naskah.
- Pada kegagalan penyimpanan, kartu menampilkan nilai draf dan tindakan
  **Coba simpan lagi**. Draf bisa disalin atau diedit saat Papan Rencana
  terbuka, termasuk setelah berpindah dari Grid ke Papan.
- Ringkasan manual dan ringkasan berisi teks dari arsip lama tanpa hash
  yang valid dilewati sebelum permintaan ringkasan otomatis. Simpan
  manual menghapus hash dan mencatat waktu simpan. Pengosongan ringkasan
  juga terlindung setelah impor proyek. Saat AI sudah berjalan,
  pemeriksaan dalam transaksi mencegah hasilnya mengganti ringkasan manual.

[A01](../audit-aplikasi-2026-11-30/temuan.md#a01) ·
[A11](../audit-aplikasi-2026-11-30/temuan.md#a11)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Vitest terarah untuk ringkasan, integritas tulis, dan backup | 80 tes lulus |
| `npm run test:run` | 909 tes lulus di 100 berkas |
| `npm run test:e2e -- e2e/writerPriorities.spec.ts --grep A01` | 3 skenario Chromium lulus untuk nilai sesudah muat ulang, draf setelah kegagalan IndexedDB, dan drag-and-drop kartu |
| `npm run lint`, `npm run lint:strict`, dan `npm run lint:maintenance` | Lulus. Pemeriksaan awal menangkap tipe event Motion dan assertion berlebih. Putaran ulang lulus setelah memakai event drag HTML serta narrowing kontrak. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist |

Chromium menggunakan IndexedDB asli dan menyuntikkan kegagalan kuota pada
uji simpan. Vitest mensimulasikan hasil AI yang tertunda. Provider nyata,
ponsel fisik, dan browser lain masih terbuka. Kontrol serta penjelasan
pengiriman ringkasan otomatis tercatat sebagai kelanjutan A11 di P2.
