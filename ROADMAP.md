# Roadmap AetherScribe

[Prioritas implementasi](#prioritas-implementasi) · [Verifikasi terbuka](#verifikasi-terbuka) · [Pekerjaan bersyarat](#pekerjaan-bersyarat) · [Ide diparkir](#ide-diparkir) · [Pekerjaan selesai](#pekerjaan-selesai)

## Prioritas implementasi

Seluruh 17 temuan P1–P3 pada [audit 30 November 2026](#audit-30-november-2026)
sudah ditangani.

Paket [Lokakarya Codex](#lokakarya-codex) selesai pada 5 Desember 2026.

### Nova Editor dan Nova Codex

**Ketujuh langkah selesai pada 5 Desember 2026.** Riwayat membantu penulis memulai topik baru
dan kembali ke pembahasan lama. Pertahankan Nova Codex untuk tanya jawab
tentang lore proyek dan Lokakarya untuk mengembangkan entri.

1. **Selesai — simpan beberapa percakapan di kedua panel.** Nova Editor mengelompokkan sesi per bab dan Nova Codex per proyek. Obrolan lama tetap bisa dibuka dengan seluruh pesannya. Balasan tetap masuk ke sesi asal saat penulis berpindah percakapan. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md)
2. **Selesai — tambahkan Percakapan baru dan Riwayat.** Nova membuka topik baru sambil menyimpan obrolan sebelumnya, mengambil judul dari pertanyaan pertama, dan mengingat sesi terakhir yang dibuka. Hapus satu percakapan melalui menu opsi dan dialog konfirmasi. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#riwayat-dan-percakapan-baru)
3. **Selesai — baca riwayat Nova Editor lintas bab.** Riwayat terbuka pada **Bab ini**. **Semua bab** mencari judul dan isi pesan dalam proyek aktif serta menampilkan bab asal. Penulis dapat membaca obrolan Bab 3 dari Bab 8 sambil mempertahankan posisi edit, lalu memakai **Lanjutkan di Bab 3** untuk membuka bab dan sesi asal. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#riwayat-nova-editor-lintas-bab)
4. **Selesai — teruskan relasi ke percakapan.** Nova Editor dan Nova Codex meneruskan relasi proyek ke penyusun konteks AI. Kedua panel mengirim nama, jenis, arah, dan deskripsi relasi yang hanya tercatat di graf saat penulis menyebut dua tokoh. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#relasi-graf-di-percakapan-nova)
5. **Selesai — tampilkan Konteks permintaan di Nova Codex.** Penulis dapat memeriksa lore, relasi, dan rujukan eksplisit yang dikirim untuk balasan baru. Pengujian mencakup pertanyaan dengan nama biasa dan dengan pilihan entri melalui `@`. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#konteks-permintaan-di-nova-codex)
6. **Selesai — perjelas bantuan dan sederhanakan balasan Nova Codex.** **? Cara kerja Nova** menjelaskan cara menyebut nama, memilih rujukan dengan `@`, dan memeriksa sumber. Sambutan menjelaskan kegunaan Nova di Codex proyek. Contoh pertanyaan dapat diedit sebelum dikirim. Tombol **Salin** dan pintasan Lokakarya untuk nama baru dihapus dari balasan. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#bantuan-dan-balasan-nova-codex)
7. **Selesai — sorot cuplikan sumber di editor dari Nova Codex.** Penulis dapat memilih satu bab rujukan secara opsional. **Konteks permintaan** menyimpan salinan teks yang dikirim dan menyediakan **Sorot di editor** pada cuplikan yang tertaut ke bab asal. [Hasil verifikasi](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#sorot-cuplikan-sumber-dari-nova-codex)

**P1 audit Nova selesai.** Nova mencegah dua tab menimpa riwayat dalam
percakapan yang sama. [Verifikasi lintas tab](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#perlindungan-riwayat-nova-lintas-tab)

**P2 arsip bab selesai.** Nova Editor menyimpan percakapan bab yang
dihapus dalam **Riwayat → Semua bab**. [Verifikasi arsip](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#arsip-nova-editor-setelah-bab-dihapus)

**P2 sorot teks berformat selesai.** Penyusun cuplikan mempertahankan
tanda baca di batas format dan editor dapat mencocokkan cuplikan lama.
[Verifikasi sorotan](docs/reports/audits/2026-12-05-nova-penyimpanan-percakapan.md#sorotan-pada-teks-berformat)

## Verifikasi terbuka

| Kapan | Pemeriksaan | Bukti yang dicari |
| --- | --- | --- |
| Saat commit siap dibagikan | Verifikasi CI Windows dan Ubuntu | Hasil job dan artefak dari SHA yang sama. |
| Saat menilai alur kerja dan prioritas penyempurnaan | Uji dengan salinan proyek nyata di profil terpisah | Kelancaran menulis, Atlas, ekspor, backup, dan pemulihan. |
| Saat menulis satu adegan dengan proyek nyata | Coba referensi editor di desktop dan ponsel | Penulis bisa menemukan informasi dan kembali ke titik edit. Catat kapan perlu kalimat asli dari bab lain dan kapan Codex atau catatan cukup. |
| Saat meninjau satu rahasia di naskah nyata | Coba **Tinjau urutan petunjuk** di Janji Plot | Penulis dapat memutuskan kapan pembaca sebaiknya menemukan petunjuk. Catat juga kecocokan yang bergantung pada konteks adegan. |
| Saat menyunting satu kutipan dari naskah nyata | Coba **Beri masukan** di menu **Tanya AI** | Komentar menjelaskan efek pilihan kata atau dialog dan membantu penulis merevisi sendiri. |
| Saat model generatif siap diuji | Bandingkan prompt lama dan baru di [Diskusi AI](docs/reports/audits/2026-11-29-diskusi-ai-mode-percakapan.md#perbandingan-kualitas-jawaban) | Pakai model dan konteks yang sama. Periksa kutipan prosa, temuan plot dengan bukti terbatas, usulan yang merujuk lore, dan pilihan bahasa. |
| Saat ada lingkungan atau integrasi yang perlu dipastikan | Uji sesuai kebutuhan pengguna | Perilaku Drive atau provider nyata, beberapa tab, browser lain, atau aksesibilitas. |

<a id="database-improvement"></a>

## Pekerjaan bersyarat

| Pekerjaan | Pemicu |
| --- | --- |
| [DB09 — Identitas global dan pelacakan perubahan](docs/archive/2026-11-18-database-improvement-plan.md#db09--identitas-global-dan-pelacakan-perubahan-bersyarat) | Kebutuhan sinkronisasi atau penggabungan perangkat sudah jelas. |
| [DB10 — Pembuktian migrasi](docs/archive/2026-11-18-database-improvement-plan.md#db10--pembuktian-migrasi-bersyarat) | Target migrasi sudah dipilih. |
| Migrasi bertahap | Migrasi baru memproses tabel besar. |
| Font PDF non-Latin | Naskah memerlukan glyph di luar cakupan font saat ini. |
| Pemisahan Atlas lanjutan | Perubahan fitur memerlukan pemisahan toolbar, modal, atau orkestrasi. |
| Optimasi backup lanjutan | Pengukuran menunjukkan kendala collect/Blob, memori, atau koordinasi antartab. |
| [Tinjau kembali referensi lintas novel](docs/reports/audits/2026-11-29-referensi-codex-novel-lain.md#kapan-pengembangan-layak-dibuka-kembali) | Penulis berulang kali menyalin fakta, perlu mencari kutipan di naskah sumber, atau mengoreksi fakta yang sama di beberapa buku. Pilih tindak lanjut sesuai kendala yang muncul. |

## Ide diparkir

- Simulator dunia untuk status karakter dan artefak lintas bab.
- Lensa suara dialog untuk membandingkan gaya bicara tokoh.
- Moodboard Codex dengan kajian kuota gambar.
- Peringatan perpindahan POV dengan kajian false positive.

<a id="prioritas-lanjutan"></a>

## Pekerjaan selesai

### Lokakarya Codex

**Selesai pada 5 Desember 2026.** Lokakarya mendukung dua alur penulis,
membuat entri baru bersama AI dan mengembangkan entri yang sudah ada dengan
memeriksa sumber dalam naskah.

| Area | Hasil | Rujukan |
| --- | --- | --- |
| Pengembangan entri | Diskusi memakai profil, relasi tercatat, dan cuplikan bab. Kemunculan dapat dibaca dari halaman entitas atau ruang obrolan. Penulis meninjau perubahan profil sebelum menyimpan. | [Edit manual](docs/reports/audits/2026-12-03-lokakarya-edit-manual.md), [Konteks naskah](docs/reports/audits/2026-12-03-lokakarya-konteks-naskah.md), [Penelusuran hubungan](docs/reports/audits/2026-12-04-lokakarya-hubungan.md) |
| Beranda dan riwayat | Sidebar membuka beranda dengan pencarian entitas, topik, dan draf. Satu tombol **Buat entri baru** membuka formulir untuk memilih kategori. Riwayat dikelompokkan per entitas dan topik, dengan penghapusan melalui konfirmasi. | [Panduan Lokakarya](docs/features.md#lokakarya-codex-codex-workshop) |
| Draf dan penyimpanan | Formulir draf, pesan yang belum dikirim, serta lampiran Codex, bab, dan kutipan disimpan per percakapan. Pembuatan entri menautkan riwayat ke Codex sambil mempertahankan ruang obrolan dan pilihan isi otomatis. | [Cadangan proyek](docs/backup-format.md), [Data percakapan](docs/database.md) |
| Ruang obrolan | Lampiran tersedia untuk pembuatan dan pengembangan entri. **Konteks permintaan** menampilkan sumber dan model yang tercatat. Panjang jawaban tersimpan per sesi. Balasan parsial dapat dilanjutkan dan posisi baca dipertahankan saat penulis menggulir ke pesan lama. | [Verifikasi UI dan alur obrolan](docs/reports/audits/2026-12-04-lokakarya-halaman-awal.md) |

[Mockup beranda](docs/mockups/lokakarya-codex/index.html) dan
[mockup obrolan](docs/mockups/lokakarya-codex/chat.html) merekam rancangan awal.
Panduan fitur menjelaskan alur yang tersedia di aplikasi.

### Audit 30 November 2026

Tautan ID mengarah ke temuan awal. Laporan mencatat hasil dan batas
verifikasi setiap paket.

| Paket | Temuan | Hasil | Laporan |
| --- | --- | --- | --- |
| Kalender Dunia | [A13](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a13) | Tampilan tahunan dipisah. Total tahun, kartu bulan, sel hari, dan detail memakai aturan rentang inklusif yang sama. | [Verifikasi kalender](docs/reports/audits/2026-12-01-pemeliharaan-ui-kalender.md) |
| Bundle dan cache PWA | [A14](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a14) | Lima dependensi dilepas. Instalasi produksi Windows berkurang 139,3 MiB. Bundle dan precache identik, dan startup offline lulus. | [Pengukuran A/B](docs/reports/audits/2026-12-01-bundle-dan-cache-pwa.md) |
| Dokumentasi skema | [A16](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a16) | Panduan merujuk katalog aktif. Seluruh 22 nama tabel cocok dengan object store Dexie v39. | [Verifikasi skema](docs/reports/audits/2026-12-01-dokumentasi-skema.md) |
| Katalog model | [A12](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a12) · [A15](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a15) | OpenRouter memakai cache lama yang valid saat offline, dengan opsi coba lagi atau ID manual. Enam rute cloud memakai batas 8 detik, membatalkan fetch saat klien putus, dan memberi pesan kegagalan yang spesifik. | [Verifikasi katalog](docs/reports/audits/2026-12-01-ketahanan-katalog-model.md) |
| Pratinjau ganti lintas bab | [A08](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a08) | Worker memindai pratinjau. Kueri baru membatalkan pemindaian lama dan tindakan ganti menunggu hasil terbaru. | [Pengukuran dan verifikasi](docs/reports/audits/2026-12-01-pratinjau-ganti-lintas-bab.md) |
| Dialog dan pembacaan ekspor | [A09](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a09) · [A10](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a10) | Ekspor menyimpan edit tertunda sebelum membaca bab terpilih untuk empat format. Dialog ekspor dan pemilih proyek menjaga serta mengembalikan fokus. | [Verifikasi ekspor](docs/reports/audits/2026-12-01-dialog-ekspor.md) |
| Pemulihan login Drive | [A06](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a06) | Tombol login dapat memuat ulang skrip Google yang gagal. Login berhasil langsung membuka [daftar cadangan](#cadangan-drive). | [Verifikasi login](docs/reports/audits/2026-12-01-login-drive.md) |
| Pembukaan proyek atau bab | [A07](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a07) | **Coba lagi** tersedia saat penyiapan proyek, pencarian bab pertama, atau pembacaan bab gagal. Proyek kosong memiliki status tersendiri. | [Verifikasi pemulihan](docs/reports/audits/2026-11-30-pemulihan-buka-proyek-bab.md) |
| Papan Rencana dan ringkasan bab | [A01](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a01) · [A11](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a11) | POV, target kata, dan ringkasan tersimpan. Draf tersedia saat simpan gagal. Ringkasan manual, termasuk yang lama tanpa hash atau sudah dikosongkan, terlindung dari hasil AI yang terlambat. Pengaturan meminta izin dan menjelaskan bagian bab yang dikirim ke penyedia utama. Papan Rencana menandai ringkasan parsial. | [Papan Rencana](docs/reports/audits/2026-11-30-papan-rencana.md) · [Izin ringkasan](docs/reports/audits/2026-11-30-ringkasan-otomatis.md) |
| Penyebutan Codex di ponsel | [A17](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a17) | Indikator model berada di bawah area kerja. Kontrol penyebutan dan detail tetap terjangkau saat model memuat atau gagal. | [Verifikasi di ponsel](docs/reports/audits/2026-11-30-navigasi-penyebutan-codex.md) |
| Ekspor PDF dan EPUB | [A04](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a04) | Ekspor menyusun ulang prosa yang diizinkan dan membawa format dasar. HTML asli tersimpan utuh. | [Verifikasi hasil unduhan](docs/reports/audits/2026-11-30-ekspor-pdf-epub.md) |
| Pemilihan penyedia AI | [A02](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a02) | Pengaturan dan pemilih AI memakai sumber kunci yang sama. Pilihan penulis tetap tersimpan dan pengiriman menunggu pemulihan akses atau pilihan baru. | [Verifikasi penyedia](docs/reports/audits/2026-11-30-pemilihan-provider-ai.md) |
| <a id="cadangan-drive"></a>Cadangan Drive | [A03](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a03) · [A05](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a05) | Rotasi hanya menyentuh arsip bertanda. Cadangan lama tanpa penanda tetap tersedia untuk pemulihan. Sinkronisasi membaca seluruh halaman sebelum cek konflik, unggah, dan rotasi, serta berhenti jika daftar gagal dimuat. | [Verifikasi cadangan Drive](docs/reports/audits/2026-11-30-cadangan-drive.md) |

### Riwayat sebelumnya

#### Janji Plot — petunjuk sebelum pengungkapan

Kartu rahasia mendukung [peninjauan urutan petunjuk](docs/features.md#janji-plot-chekhovs-gun--payoff)
dengan bab pengungkapan sementara dan tautan ke bab kemunculan pertama.
[Laporan pengujian](docs/reports/audits/2026-11-29-janji-plot-petunjuk.md).

#### Pengaturan AI

- [Penyempurnaan Konfigurasi AI, Data & Cadangan, dan pemulihan](docs/reports/audits/2026-11-26-pengaturan-ai-dan-pemulihan.md)
- [Pemilih model tugas ringan per penyedia](docs/reports/audits/2026-11-26-model-tugas-ringan.md)

#### Editor, Snippet, dan pencarian

- Editor mendukung [pencarian dan pembacaan Codex novel lain](docs/features.md#catatan-novel-dan-sidebar-editor)
  dari panel **Codex di Bab Ini**. Penulis sudah mencoba dan menilai alur baca-saja
  cukup untuk saat ini. [Catatan keputusan](docs/reports/audits/2026-11-29-referensi-codex-novel-lain.md#keputusan-setelah-dicoba-penulis).
- [Snippet — masukan untuk kutipan](docs/reports/audits/2026-11-29-snippet-masukan-kutipan.md).
  **Beri masukan** tersedia di samping **Tulis ulang** dan menampilkan komentar
  bersama kutipan pilihan.
- [Editor — membaca referensi sambil menulis](docs/features.md#catatan-novel-dan-sidebar-editor).
  Cari Codex novel aktif, baca dan tautkan catatan, atau intip bab lain dari
  sidebar editor. [Laporan pengujian](docs/reports/audits/2026-11-29-editor-referensi-sambil-menulis.md).
- [P2.2 dan P2.3 · Posisi edit dan filter catatan revisi](docs/reports/audits/2026-11-26-editor-posisi-catatan-revisi.md)
- [P2.1 dan P2.4 · Kemunculan Codex dan tombol Opsi Snippet](docs/reports/audits/2026-11-26-interaksi-kartu-codex-snippet.md)
- [Undo dan Redo saat berpindah panel](docs/reports/audits/2026-11-25-editor-history.md)
- [Pengamanan Snippet, retensi nilai templat Codex, dan navigasi hasil pencarian global](docs/reports/audits/2026-11-25-writer-priorities.md)
- [Catatan Novel dan Codex di sidebar editor](docs/reports/audits/2026-11-21-editor-notes-codex.md)

#### Diskusi AI dan Nova

- [Diskusi AI — ketepatan konteks dan pemulihan percakapan](docs/reports/audits/2026-11-29-diskusi-ai-konteks-dan-pemulihan.md).
  Smart Auto memakai pertanyaan dan bab saat Kirim. Pertanyaan tanpa balasan
  bisa dicoba lagi, balasan terputus bisa disambung, dan draf beserta lampiran
  pulih setelah muat ulang.
- [Diskusi AI — jawaban sesuai mode percakapan](docs/reports/audits/2026-11-29-diskusi-ai-mode-percakapan.md).
  Review Prosa mengaitkan kritik dengan kutipan, Plot & Konsistensi meminta
  sumber setiap temuan, dan Tanya Bebas menandai usulan baru.
- [Balasan Diskusi AI saat pindah percakapan](docs/reports/audits/2026-11-27-diskusi-ai-pindah-percakapan.md)
- [Balasan Diskusi AI saat pindah panel](docs/reports/audits/2026-11-27-diskusi-ai-pindah-panel.md)
- [Kutipan balasan Diskusi AI ke Lokakarya Codex](docs/reports/audits/2026-11-27-kutipan-diskusi-ai-lokakarya.md)
- [P2.5–P2.7 · Draf per sesi, pencarian seluruh riwayat, dan Coba Lagi di Nova](docs/reports/audits/2026-11-26-diskusi-ai-riwayat-nova.md)
- [Pemilihan entri Codex dan pemulihan lampiran saat Buat Ulang](docs/reports/audits/2026-11-26-diskusi-ai-lampiran.md)

#### Worldbuilding

- [P2.8 dan P2.9 · Pencarian fakta dan tampilan Codex sampai bab pilihan](docs/reports/audits/2026-11-26-codex-fakta.md)
- [Pengetikan alias dan tag serta penyimpanan tanggal lahir karakter Codex](docs/reports/audits/2026-11-26-codex-form.md)
- [Linimasa, Kalender, dan pencatatan dari editor](docs/reports/audits/2026-11-22-linimasa.md)
- [Seleksi, kamera, dan panel detail Atlas](docs/reports/audits/2026-11-21-atlas-sidebar.md)
- [Isi wilayah dan peran lokasi penting Atlas](docs/reports/audits/2026-11-21-atlas-areas.md#isi-wilayah-dan-lokasi-penting)
- [Pratinjau batas melengkung dan sudut tegas pada area Atlas](docs/reports/audits/2026-11-21-atlas-areas.md)
- [Tempat singgah, visibilitas per titik, dan tautan pin Atlas](docs/reports/audits/2026-11-21-atlas-routes.md#tempat-singgah-dan-tautan-pin)
- [Penanda titik dan kurva rute Atlas](docs/reports/audits/2026-11-21-atlas-routes.md)
- [Perbaikan gulir tab Kelengkapan Dunia](docs/reports/audits/2026-11-20-codex-layout.md#gulir-tab-kelengkapan-dunia)
- [Gambar sampul Codex dan cadangan aset](docs/reports/audits/2026-11-20-codex-cover.md)
- [Detail tambahan Codex, riwayat per bab, dan konteks AI](docs/reports/audits/2026-11-20-codex-details.md)

<a id="audit-2026-11-09"></a>

#### Penguatan aplikasi dan database

- [Audit F01–F29](docs/archive/2026-11-15-roadmap-audit-completed.md)
- [Penguatan L01–L06](docs/archive/2026-11-15-roadmap-l01-l06-completed.md)
- [Penguatan database DB01–DB08](docs/reports/audits/2026-11-19-db01-db08.md)
