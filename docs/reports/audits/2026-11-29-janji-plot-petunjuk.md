# Verifikasi urutan petunjuk Janji Plot

Kartu Pembayaran menampilkan bab pertama setiap petunjuk tertaut
terdeteksi relatif terhadap bab pengungkapan yang dipilih sementara.
Analisis memakai urutan baca dan hasil pencocokan lokal yang sudah tersedia.
Keputusan tentang makna petunjuk dan urutan adegan dalam satu bab tetap
di tangan penulis.

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus |
| `npm run test:run` | 880 tes lulus di 98 berkas |
| `npm run build` | Build produksi lulus |
| Chromium Janji Plot pada 1280 dan 390 piksel | Kedua skenario lulus setelah tes ponsel menutup sidebar yang terbuka saat pemuatan |
| Chromium Atlas | Dua skenario regresi lulus, untuk perubahan batas area dan perpindahan proyek |

Fixture Chromium menguji petunjuk dari alias Codex dan kata kunci, keempat
hasil peninjauan, kilas balik setelah pengungkapan, serta penyebutan
berulang di bab lain. Setelah bab dipindahkan melewati pengungkapan, hasil
berubah dan pilihan bab tetap mengacu pada bab yang sama. Tes juga
memeriksa pengosongan pilihan saat peninjauan diakhiri dan pembukaan bab
kemunculan pertama di editor.

Uji manfaat dengan satu rahasia dari naskah penulis masih tercatat di
[Verifikasi terbuka](../../../ROADMAP.md#verifikasi-terbuka).

## Alur catatan pertama · 1 Desember 2026

Empat skenario Chromium lulus pada lebar 1280 dan 390 piksel. Proyek
sintetis kosong menampilkan contoh, menerima catatan satu kalimat, dan
menyimpan status selesai serta pembukaan kembali. Catatan tanpa pelacakan
tidak masuk filter lama tanpa penyebutan. Mengubah judul dengan detail
tertutup mempertahankan kata kunci. Skenario urutan petunjuk juga lulus.
Ketiga pemeriksaan lint dan 18 tes Vitest terkait lulus. Pengujian ini
memeriksa interaksi aplikasi. Kemudahan dipelajari saat pertama kali
memakai naskah sendiri masih memerlukan umpan balik penulis.

Pada kedua ukuran layar, Chromium juga memeriksa buka-tutup **Cara menggunakan**
saat formulir terisi, posisi topik Janji Plot yang terbuka di Panduan, dan
kembalinya isi formulir melalui tombol **Buka** pada kartu topik.
