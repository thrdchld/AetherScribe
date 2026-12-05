# Penyimpanan percakapan Nova

Nova menyimpan beberapa record percakapan dalam tabel `chatSessions` yang
sudah tersedia. Nova Editor memakai lingkup bab dan Nova Codex memakai
lingkup proyek. Sesi lama dibaca dari record asal bersama seluruh pesannya.
Tugas kedua menambahkan tombol **Percakapan baru** dan **Riwayat**.

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Integrasi panel dengan IndexedDB tiruan | Nova Editor dan Nova Codex memuat percakapan lama, membuat sesi lain, dan menyimpan dua balasan yang berjalan bersamaan ke sesi masing-masing. Seleksi menolak ID studio, bab lain, dan proyek lain. Pembukaan bersamaan membuat satu sesi awal. |
| Vitest | 981 tes lulus dalam 105 berkas. |
| Playwright Chromium dengan respons AI tiruan | Tiga tes Nova Editor lulus. Cakupan meliputi membuka ulang obrolan, batas dan sambungan jawaban, serta mencoba ulang giliran gagal atau terputus. |
| Pemeriksaan kode | Typecheck umum, typecheck strict, dan pemeriksaan maintenance lulus. |

Uji perpindahan beberapa sesi dijalankan melalui hook panel. Skenario browser
memakai kontrol Nova yang tersedia saat ini.

## Riwayat dan percakapan baru

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Nova Editor di Chromium desktop dan Nova Codex di Chromium pada lebar 390 piksel | Kedua panel membuka sesi lama, memulai topik baru, mengambil judul dari pertanyaan pertama, dan mengingat pilihan saat panel dibuka kembali. Daftar hanya memuat sesi dalam lingkup panel tersebut. Draf terpisah selama panel terbuka. Penghapusan sesi memerlukan konfirmasi. |
| Integrasi IndexedDB tiruan | Setelah sesi aktif dihapus, Nova memilih percakapan lain. Setelah sesi terakhir dihapus, Nova membuka sesi kosong baru. |
| Vitest | 982 tes lulus dalam 105 berkas. |
| Playwright Chromium | Kelima tes Nova lulus pada pengujian ulang. |
| Pemeriksaan kode | Typecheck umum, typecheck strict, dan pemeriksaan maintenance lulus. |

Pengujian Chromium menggunakan balasan AI tiruan. Pada percobaan awal,
locator Codex memilih tombol Asisten AI di sidebar. Pengujian memakai
tombol di halaman Codex dan menutup sidebar sebelum mengubah ukuran layar.
Satu percobaan uji lama editor mengalami muat ulang halaman pengembangan.

## Riwayat Nova Editor lintas bab

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Chromium pada lebar 1280 dan 390 piksel | **Bab ini** tampil pertama. **Semua bab** menemukan pesan lewat judul dan isinya serta menampilkan bab asal. Tes memeriksa bahwa sesi Codex, Diskusi AI, dan proyek lain berada di luar hasil. |
| Baca dan lanjutkan | Membaca obrolan Bab 3 dari Bab 8 mempertahankan bab dan seleksi editor. **Lanjutkan di Bab 3** membuka sesi yang dipilih walau ada sesi Bab 3 lain yang lebih baru. Permintaan berikutnya membawa percakapan dan naskah Bab 3. |
| Regresi Playwright | Ketujuh tes Nova lulus pada pengujian ulang. |
| Navigasi dan integrasi | Navigasi gagal simpan mempertahankan bab asal. Unit dan integrasi Vitest lulus, 983 tes dalam 105 berkas. |
| Pemeriksaan kode | Typecheck umum, typecheck strict, dan pemeriksaan maintenance lulus. |

Tes browser memakai respons AI tiruan dan memilih Bab 8 sebelum membuka
Nova agar menguji alur yang dimaksud.

## Relasi graf di percakapan Nova

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Permintaan Nova Editor dan Nova Codex | Dengan kedalaman konteks seimbang, pertanyaan “Apa hubungan Aruna dengan Bima?” menghasilkan blok graf yang memuat `Aruna (Mentor) -> Bima: Membimbing penggunaan segel perak.` Relasi tersebut hanya tersimpan di graf. |
| Regresi Playwright | Tujuh tes Nova lulus. Tes memeriksa isi permintaan yang dikirim ke proxy dan memakai respons AI tiruan. |
| Vitest dan pemeriksaan kode | 983 tes lulus dalam 105 berkas. Typecheck umum, typecheck strict, dan pemeriksaan maintenance lulus. |

## Konteks permintaan di Nova Codex

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Pertanyaan dengan nama biasa | **Codex** dan **Relasi** menampilkan profil Aruna dan relasi graf yang terkirim. |
| Pertanyaan dengan pilihan `@Aruna` | Isi pertanyaan di proxy dan **Pertanyaan dengan rujukan yang diperluas** memuat informasi Aruna yang sama. Kedua catatan konteks tetap tersedia setelah panel dibuka kembali. |
| Regresi | Tujuh tes Nova di Chromium dengan respons AI tiruan, 983 tes Vitest, dan ketiga pemeriksaan lint lulus. |

## Bantuan dan balasan Nova Codex

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Bantuan Nova Codex di Chromium pada lebar 390 piksel | Tombol **?** menjelaskan nama biasa, pilihan `@`, dan **Konteks permintaan**. Kotak pesan dan petunjuk `@` terlihat saat bantuan terbuka. Tekan Escape untuk menutup bantuan. |
| Sambutan dan contoh | Percakapan lama dan baru menampilkan sambutan Nova Codex. Memilih contoh mengisi kolom pesan dan menyeleksi nama contoh pertama untuk diedit. Tidak ada permintaan yang dikirim saat contoh dipilih. |
| Balasan | Balasan yang menyebut nama baru tampil bersama catatan konteks. Tombol **Salin** dan saran **Belum di Codex** tidak tampil. Tombol **Buat entri dengan AI** tetap tersedia di halaman Codex. |
| Pengujian | Tujuh tes Chromium dengan respons AI tiruan, 977 tes Vitest, dan tiga pemeriksaan lint lulus. Enam tes deteksi nama dihapus bersama kode pintasan yang sudah dilepas. |

Uji pertama mendapati kolom pesan terpotong ketika bantuan dan contoh
tampil bersamaan. Contoh kini disembunyikan selama bantuan terbuka dan
pengujian ulang memastikan kolom pesan serta petunjuk tetap dapat dilihat.

## Sorot cuplikan sumber dari Nova Codex

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Pengiriman dari Nova Codex di Chromium pada lebar 390 piksel | Pertanyaan bisa dikirim langsung atau dengan satu bab rujukan. Cuplikan yang sama dipakai saat melanjutkan balasan, dan sumber tersimpan setelah panel dibuka kembali. |
| Navigasi dan sorotan | **Sorot di editor** membuka bab asal setelah judulnya diganti dan menyorot cuplikan dari dua paragraf, termasuk teks tebal. Sorotan dilepas otomatis. Setelah isi bab disunting, aplikasi masih membuka bab asal, menampilkan pemberitahuan, dan mempertahankan salinan cuplikan. |
| Integritas data | Impor proyek meremap ID bab sumber. Penghapusan bab dan penyimpanan balasan setelah bab dihapus melepas tautan sambil mempertahankan teks. |
| Regresi | Delapan tes Nova di Chromium dengan respons AI tiruan, 978 tes Vitest, dan ketiga pemeriksaan lint lulus. |

## Perlindungan riwayat Nova lintas tab

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Dua tab Chromium dengan satu sesi | Tab kedua menampilkan pemberitahuan dan mempertahankan draf saat tab pertama sedang menjawab. Tab kedua bisa menjalankan sesi lain, kembali ke sesi asal, lalu mengirim draf setelah balasan pertama selesai. Kedua giliran tersimpan berurutan di IndexedDB. |
| Penyimpanan dari versi lama | Tes IndexedDB tiruan menolak balasan yang terlambat setelah penulisan yang lebih baru. Pesan yang sudah tersimpan tetap tersedia. Pemeriksaan berlaku juga saat browser tidak menyediakan Web Locks. |
| Regresi | Sembilan tes Nova di Chromium dengan respons AI tiruan, 979 tes Vitest, dan ketiga pemeriksaan lint lulus. |

## Arsip Nova Editor setelah bab dihapus

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Penghapusan bab | Sesi Nova Editor, termasuk sesi lama yang masih terhubung ke bab, menyimpan judul bab asal dan seluruh pesan. Sesi dipisahkan dari riwayat Codex. |
| Pratinjau Chromium | Penghapusan saat pratinjau terbuka langsung mengubahnya menjadi arsip berlabel **Bab dihapus**. Isi tetap terbaca dari **Semua bab** sambil mempertahankan bab aktif. |
| Cadangan proyek | Ekspor dan impor proyek mempertahankan judul bab asal dan isi arsip. |
| Regresi | Sepuluh tes Nova di Chromium, 981 tes Vitest, dan ketiga pemeriksaan lint lulus. Tes percakapan menggunakan respons AI tiruan. |

Penanda arsip dibuat saat bab dihapus. Sesi yang sudah kehilangan
informasi bab asal sebelum perbaikan memerlukan identifikasi terpisah.

## Sorotan pada teks berformat

| Pemeriksaan pada 5 Desember 2026 | Hasil |
| --- | --- |
| Ekstraksi teks | Pengujian mempertahankan koma, titik, dan kata yang formatnya berubah di tengah kata. Batas paragraf dan pemisah baris tetap terbaca. |
| Nova Codex di Chromium | Cuplikan baru dikirim dengan tanda baca yang sesuai naskah. Cuplikan lama dengan spasi tambahan pada batas format tetap menyorot teks asal. Setelah teks disunting, editor menampilkan pemberitahuan dan salinan tetap bisa dibaca. |
| Regresi | 12 tes Chromium pada Nova dan cuplikan Diskusi AI lulus dengan respons AI tiruan. 982 tes Vitest dan ketiga pemeriksaan lint lulus. |
