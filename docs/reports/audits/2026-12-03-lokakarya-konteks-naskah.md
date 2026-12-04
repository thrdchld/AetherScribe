# Lokakarya Codex — kemunculan dan sumber obrolan

Verifikasi lokal di Windows, 3 Desember 2026. Chromium memakai proyek sintetis,
IndexedDB browser dan respons AI simulasi. Pemeriksaan membandingkan sumber yang
terlihat di Lokakarya dengan teks yang benar-benar sampai di proxy.

| Skenario | Hasil |
| --- | --- |
| Membaca sebelum berdiskusi | Nama Raka dan alias “Sang Penjaga” ditemukan di dua bab. Membuka ringkasan, memeriksa kutipan dan memilih sumber berlangsung tanpa permintaan AI. Bab yang dikeluarkan dari obrolan masih bisa dibaca. |
| Bertanya langsung | Pertanyaan tentang Raka membawa cuplikan kedua bab, profil, dan relasi Sekutu dengan Mira. Kolom rahasia Raka dan bab yang hanya menyebut “ia” tidak ikut dalam permintaan otomatis yang diuji. |
| Memilih bab sendiri | Setelah Bab 12 dikeluarkan dan kutipan “Ia kembali memegang busurnya” ditambahkan, proxy menerima kutipan Bab 14 dan 15. Kedua judul serta teks sumber bisa diperiksa pada balasan. |
| Naskah berubah setelah percakapan | Setelah sesi dibuka ulang, regenerasi memakai kutipan asli. Pertanyaan baru memakai naskah terbaru. Menutup obrolan mempertahankan isi Codex. |
| Entri tanpa kemunculan | Pertanyaan tentang Tara tetap terkirim dengan deskripsi profilnya. Cuplikan tentang Raka tidak dilampirkan. |

Semua 960 tes Vitest, 9 skenario E2E terpilih, tiga lint dan build produksi
lulus. Alur membaca sumber, menambah rujukan dan memeriksa edit manual diuji
pada lebar 1280 dan 390 piksel. Tes impor proyek juga memeriksa pelestarian
kutipan historis saat ID dipetakan ulang.

Pada putaran awal, pemeriksaan tipe mendeteksi perbedaan tipe pada penanda
pilihan manual. Build dan alur pembaruan dari naskah sempat gagal saat modul
worker dipindahkan. Satu uji navigasi desktop juga sempat kehabisan waktu saat
menunggu kolom pesan. Putaran akhir menjalankan ulang semua skenario terpilih
dengan kode yang sama untuk desktop dan ponsel, tanpa retry Playwright.

Ringkasan menggunakan pilihan kalimat asli. Kecocokan ide kreatif yang
dihasilkan model nyata dengan maksud penulis belum dinilai.
