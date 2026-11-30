# Ekspor PDF dan EPUB · verifikasi A04

30 November 2026 · Windows · Node 24.15.0.

- PDF dan EPUB membaca HTML bab melalui parser non-DOM. Eksportir EPUB
  membangun XHTML dari prosa yang diizinkan. Eksportir PDF menggambar teks,
  gaya, daftar, dan pemisah dari model prosa yang sama.
- EPUB mempertahankan tautan HTTP/HTTPS absolut dan perataan teks yang
  didukung. Tautan lain menjadi teks biasa. Gambar dan media, kontrol,
  atribut internal, serta isi tersembunyi disaring dari keluaran.
- Pengujian mengimpor novel sintetis, memilih satu bab, dan memeriksa
  berkas yang diunduh. HTML asli di IndexedDB sama setelah ekspor. Pada
  fixture ini tidak ada permintaan untuk gambar yang disaring. Fixture
  tersedia di `e2e/manuscriptExport.spec.ts` untuk pengujian A09 dan A10.

[Temuan A04](../audit-aplikasi-2026-11-30/temuan.md#a04) ·
[Kontrak ekspor](../../features.md#ekspor-manuskrip-multi-format)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run test:run` | 910 tes lulus di 100 berkas |
| `npm run test:e2e -- e2e/manuscriptExport.spec.ts` | Dua skenario Chromium lulus. Memeriksa font tebal dan miring di PDF, struktur daftar, serta XHTML EPUB yang dapat diurai dan memuat teks Unicode. |
| `npm run lint`, `npm run lint:strict`, dan `npm run lint:maintenance` | Lulus |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist |
| `npm run test:startup` | Lulus. Build produksi dapat mengunduh MD, PDF, dan EPUB setelah dimuat ulang melalui service worker dalam keadaan offline. |

Pemeriksaan memakai dokumen sintetis dan membaca isi berkas dari Chromium.
Tampilan di pembaca PDF atau EPUB eksternal masih terbuka. Cakupan karakter
PDF mengikuti font bawaan, dan Unicode di luar cakupan itu diverifikasi
melalui EPUB.
