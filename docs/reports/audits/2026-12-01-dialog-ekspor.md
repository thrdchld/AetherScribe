# Dialog dan pembacaan ekspor · verifikasi A10 dan A09

1 Desember 2026 · Windows · Node 24.15.0 · Chromium.

- Dialog ekspor dan pemilih proyek memakai dialog native bersama dialog
  konfirmasi. Fokus awal berada di **Tutup**. Tab dan Shift+Tab berputar di
  dalam dialog. Escape dan penutupan mengembalikan fokus ke pemicu. Operasi
  yang masih berjalan menahan penutupan dan pesan gagal tampil di dialog.
- Pemilih bab memakai indeks metadata untuk judul dan jumlah kata. Setelah
  editor menyimpan edit tertunda, ekspor membaca proyek dan isi bab terpilih
  dalam satu transaksi readonly. Urutan hasil mengikuti urutan naskah.
  Kegagalan simpan atau hilangnya bab terpilih menghentikan pembuatan berkas.

[Temuan A10](../audit-aplikasi-2026-11-30/temuan.md#a10) ·
[Temuan A09](../audit-aplikasi-2026-11-30/temuan.md#a09) ·
[Verifikasi format PDF dan EPUB A04](2026-11-30-ekspor-pdf-epub.md)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Chromium terarah | 12 skenario lulus. Memeriksa fokus pada lebar 390 dan 1.280 piksel, status sibuk, dialog konfirmasi bertingkat, pengelolaan proyek, restore cadangan, serta empat artefak ekspor. |
| `npm run test:run` | 925 tes lulus di 102 berkas. Kasus ekspor mencakup urutan, pilihan ganda, bab hilang atau dari proyek lain, serta kegagalan simpan. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. Pemeriksaan awal menemukan dua tipe yang perlu dikoreksi pada fixture alat uji. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist. |
| `npm run test:startup` | Lulus. Build produksi dapat membuka editor dan mengunduh MD, PDF, serta EPUB saat offline. |

## Sampel ekspor satu bab

Proyek sintetis berisi 500 bab dan 24 peta dengan Blob 256 KiB per peta.
Tes memakai naskah A04 untuk bab yang dipilih dan memasukkan satu edit
tertunda sebelum tiap ekspor. Keempat berkas memuat edit terbaru. Untuk
setiap format, transaksi baca ekspor mencakup dua tabel (`projects` dan
`chapters`), dengan satu ID pada pembacaan isi bab.

| Format | Ukuran berkas | Waktu sampai berkas terbaca |
| --- | ---: | ---: |
| Markdown | 165 byte | 751 ms |
| PDF | 5.359 byte | 473 ms |
| DOCX | 8.911 byte | 422 ms |
| EPUB | 2.720 byte | 465 ms |

Waktu dihitung sejak klik ekspor sampai berkas dibaca oleh tes. Sampel
Markdown mencakup jeda buatan untuk menguji tombol saat sibuk. Ukuran berasal
dari empat berkas uji dengan penanda edit yang ditambahkan bertahap.
Pengukuran ini memakai satu putaran lokal tanpa pengukuran pembanding sebelum
perubahan. Pembaca layar dan aplikasi pembaca dokumen eksternal belum diuji.
