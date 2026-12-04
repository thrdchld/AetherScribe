# Roadmap AetherScribe

[Prioritas implementasi](#prioritas-implementasi) · [Verifikasi terbuka](#verifikasi-terbuka) · [Pekerjaan bersyarat](#pekerjaan-bersyarat) · [Ide diparkir](#ide-diparkir) · [Pekerjaan selesai](#pekerjaan-selesai)

## Prioritas implementasi

Seluruh 17 temuan P1–P3 pada [audit 30 November 2026](#audit-30-november-2026)
sudah ditangani.

### Lokakarya Codex

**Status per 4 Desember 2026 — Prioritas 1 selesai. Prioritas 2 mencakup halaman Lokakarya, riwayat per entitas, serta rujukan dan kendali draf. Pengerjaannya belum dijadwalkan.**
Lokakarya menjadi ruang diskusi AI untuk mengembangkan satu entitas berdasarkan
apa yang sudah ditulis di naskah. Penulis boleh selesai setelah mendapat ide.
Jika ingin memperbarui Codex, penulis mengedit formulir sendiri lalu menyimpan.

#### Prioritas 1 — Kembangkan entitas yang sudah ada

- [x] **Buka diskusi dari detail entitas.** Dari entri Raka, penulis bisa memilih
  **Kembangkan Raka di Lokakarya** dan langsung bertanya. Pertahankan obrolan
  di kiri dan formulir entri di kanan. Hapus pengisian atau penyalinan hasil
  obrolan ke formulir secara otomatis. [Verifikasi desktop dan ponsel](docs/reports/audits/2026-12-03-lokakarya-edit-manual.md).
- [x] **Pertahankan kemunculan di naskah sebagai referensi baca-saja.** Gunakan
  pencarian nama dan alias yang sudah tersedia. Tampilkan bab dan kutipan asli
  serta sediakan ringkasan singkat peran entitas di bab yang dipilih. Penulis
  bisa memeriksa semuanya tanpa harus memulai diskusi atau mengedit entri.
- [x] **Gunakan konteks naskah saat menjawab.** Untuk pertanyaan seperti
  “Bagaimana cara mengembangkan Raka?”, gunakan profil, relasi tercatat, dan
  cuplikan relevan. Tunjukkan bab yang dipakai. Pemilihan bab bersifat opsional:
  penulis bisa membatasi konteks atau menambahkan bab secara manual, termasuk
  adegan yang menyebut Raka hanya sebagai “murid itu”. [Verifikasi sumber obrolan](docs/reports/audits/2026-12-03-lokakarya-konteks-naskah.md).
- [x] **Telusuri hubungan melalui relasi dan adegan.** Untuk pertanyaan
  “Bagaimana hubungan Raka dengan karakter lain?”, bedakan relasi yang tercatat,
  interaksi yang didukung kutipan, dan tafsir AI. Kemunculan dalam bab yang
  sama saja belum cukup sebagai bukti hubungan. [Verifikasi penelusuran hubungan](docs/reports/audits/2026-12-04-lokakarya-hubungan.md).

**Patokan selesai.** Penulis dapat membuka Raka, menemukan adegan yang relevan,
mendapat saran yang merujuk adegan tersebut, lalu menutup Lokakarya dengan isi
entri tetap utuh. Jika penulis mengedit formulir dan memilih **Simpan**, hanya
edit penulis yang masuk ke Codex.

#### Prioritas 2 — Halaman Lokakarya dan percakapan per entitas

**Tahap 1 — Akses, riwayat, dan draf**

- [ ] **Buka halaman Lokakarya dari sidebar.** Tampilkan entitas yang memiliki
  percakapan dan bagian **Draf entri**, dengan aktivitas terbaru lebih dahulu.
  Sediakan **Buat entri baru** dan pencarian melalui **Kembangkan entri**.
- [ ] **Kelompokkan diskusi menurut entitas yang dikembangkan.** Membuka Raka
  menampilkan topik percakapannya dan pilihan **Mulai diskusi baru**. Dari
  detail Codex, langsung buka diskusi jika Raka belum memiliki riwayat.
- [ ] **Pulihkan percakapan dan draf bersama.** Setiap **Buat entri baru**
  membuka pekerjaan tersendiri, termasuk sebelum penulis menentukan nama.
  Draf “Guru untuk Raka” memiliki riwayat sendiri meskipun Raka dilampirkan.
  Saat guru disimpan sebagai Aruna, semua diskusi draf bisa dibuka dari Aruna.
- [ ] **Tempatkan Kemunculan di naskah di halaman entitas.** Saat penulis
  membuka Raka, tampilkan tab **Percakapan** terlebih dahulu. Di sebelahnya,
  tab **Kemunculan di naskah** menampilkan daftar bab yang menyebut nama atau
  alias Raka. Pilih satu bab untuk membaca ringkasan dan kutipan aslinya.
- [ ] **Buka kemunculan dari obrolan saat diperlukan.** Sediakan tombol
  **Lihat kemunculan** di dekat nama entitas. Penulis bisa membaca kutipan,
  memilih **Gunakan sebagai rujukan** bila ingin membahasnya dengan AI,
  lalu kembali ke posisi obrolan semula. Tampilkan **Bab yang dipakai**
  pada pesan terkait agar penulis bisa memeriksa sumbernya.

**Tahap 2 — Rujukan dan kendali draf untuk entri baru**

Mode **Buat entri baru** sudah menyediakan obrolan, pengisian otomatis draf,
dan penyimpanan manual. Penulis dapat langsung berdiskusi sebelum menentukan
nama. Tanpa lampiran, AI tetap memakai konteks bawaan Codex, Story Bible,
dan relasi proyek sesuai pengaturan AI.

- [ ] **Lampirkan rujukan opsional di percakapan.** Penulis dapat memilih entri
  Codex, bab, atau kutipan naskah yang ingin dijadikan rujukan AI. Tampilkan
  lampiran di percakapan agar penulis dapat melihat rujukan yang dipakai.
- [ ] **Tambahkan sakelar Isi draf otomatis di panel kanan.** Sakelar aktif
  secara bawaan. Saat dinonaktifkan, AI tetap menjawab di percakapan dan isi
  draf tetap utuh. Penulis bisa mengisi formulir sendiri atau memilih
  **Tarik dari diskusi** untuk mengisinya saat siap.

**Patokan selesai.** Penulis bisa mulai membahas calon guru tanpa lampiran,
lalu melampirkan profil Raka saat ingin menjadikannya rujukan. Formulir di
kanan tetap untuk calon guru. Saat membahas kota baru, AI memakai bab atau
kutipan yang dilampirkan. Setelah isi otomatis dinonaktifkan, balasan berikutnya
tetap muncul di percakapan dan formulir mempertahankan isinya. Entri baru
dibuat saat penulis memilih **Simpan ke Codex**.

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
