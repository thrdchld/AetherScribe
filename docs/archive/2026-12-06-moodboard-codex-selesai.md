# Moodboard Codex

**Selesai pada 6 Desember 2026.** Entitas Codex dapat memiliki koleksi gambar
referensi lokal dengan keterangan beberapa paragraf. Jumlah gambar per
entri mengikuti kapasitas penyimpanan dan batas teknis arsip.

| Area | Hasil |
| --- | --- |
| Kelola gambar | Penulis dapat memilih beberapa gambar saat membuat entri atau lewat **Gambar → Tambah gambar** pada entri yang sudah ada. Gambar dan keterangannya dapat disunting atau dihapus satu per satu. |
| Galeri dan penampil | Tab **Gambar** memuat thumbnail sesuai area yang terlihat. Penampil mendukung gulir gambar panjang, perpindahan antargambar, zoom **25–300%**, dan **Pas ke layar**. |
| Detail entri | Mode **Perluas** membatasi lebar bacaan dan menyejajarkan deskripsi satu kolom dengan sisi kiri tab. Keterangan singkat berada di bawah gambar. Keterangan panjang dapat tampil di samping jika ruang cukup. |
| Penyimpanan dan pemulihan | Dexie v40 menyimpan metadata dan aset WebP terpisah. Arsip `.aetherscribe` membawa koleksi saat ekspor, impor, dan pemulihan. Snapshot internal menjaga aset yang masih dirujuk. |

Uji Chromium mencakup tampilan desktop dan ponsel, pengelolaan gambar,
akses offline, serta ekspor dan pemulihan melalui Pengaturan. Arsip uji
**1.000 gambar** dalam satu entri berukuran **242,59 MiB** dan berhasil
diimpor serta dipulihkan beserta naskah, keterangan, urutan, dan entri
pemilik. Jalur Google Drive diuji dengan respons tiruan. CI rilis dan
verifikasi Drive nyata tercatat dalam [verifikasi terbuka](../../ROADMAP.md#verifikasi-terbuka).

[Laporan uji dan implementasi](../reports/audits/2026-12-06-moodboard-codex.md)
· [Kontrak Codex](../features.md#kontrak-codex-dan-graf-lore)
· [Format cadangan Moodboard](../backup-format.md#arsip-moodboard)
