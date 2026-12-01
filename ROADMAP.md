# Roadmap AetherScribe

**Pekerjaan aktif:** belum ada yang dijadwalkan.

[Prioritas implementasi](#prioritas-implementasi) · [Verifikasi](#verifikasi-terbuka) · [Pekerjaan bersyarat](#pekerjaan-bersyarat) · [Ide diparkir](#ide-diparkir) · [Pekerjaan selesai](#pekerjaan-selesai)

## Prioritas implementasi

Paket dari audit 30 November 2026 berikut menunggu penjadwalan. Urutan yang disarankan mengikuti P1 → P2 → P3 dan urutan paket di tiap bagian. Tautan tiap tugas memuat bukti, estimasi, dan skenario uji. Penyempurnaan P2 dari putaran sebelumnya tercatat di [pekerjaan selesai](#pekerjaan-selesai).

### P1 — Lindungi cadangan, naskah, dan pilihan penulis

Seluruh paket P1 tercatat di [pekerjaan selesai](#pekerjaan-selesai).

### P2 — Pulihkan alur menulis dan pemulihan saat gagal

Seluruh paket P2 tercatat di [pekerjaan selesai](#pekerjaan-selesai).

### P3 — Perbaikan terarah dan pemeliharaan bersyarat

#### Pemeliharaan UI saat subalur berubah · A13

- [ ] [A13](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a13) Saat subalur Atlas, Story Bible, atau Kalender Dunia perlu diubah, pisahkan tanggung jawab yang sulit diuji. Pertahankan perilaku subalur dengan tes terarah.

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
<a id="audit-2026-11-09"></a>

## Pekerjaan selesai

### Pengukuran bundle dan cache PWA

- [A14](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a14) menghapus lima
  dependensi langsung yang tidak terpakai. Instalasi produksi Windows
  berkurang 139,3 MiB. Bundle browser dan precache identik, dan startup
  offline lulus. [Laporan pengukuran](docs/reports/audits/2026-12-01-bundle-dan-cache-pwa.md)

### Dokumentasi skema

- [A16](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a16) menghapus angka
  statis dari panduan database dan mencocokkan 22 nama tabel dengan katalog
  serta object store Dexie v39. [Laporan verifikasi](docs/reports/audits/2026-12-01-dokumentasi-skema.md)

### Ketahanan katalog model

- [A12](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a12) mengabaikan cache
  OpenRouter yang rusak dan memakai daftar lama yang valid bila jaringan putus.
  Penulis bisa mencoba lagi atau mengetik ID saat daftar tidak tersedia.
- [A15](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a15) memberi enam
  rute cloud batas 8 detik, membatalkan permintaan penyedia saat klien terputus,
  dan memberi pesan kegagalan yang bisa ditindaklanjuti.
  [Laporan verifikasi](docs/reports/audits/2026-12-01-ketahanan-katalog-model.md)

### Pratinjau ganti lintas bab

- [A08](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a08) memindahkan
  pemindaian pratinjau ke Web Worker setelah pengukuran menemukan jeda pada
  thread UI. Kueri baru membatalkan pemindaian lama dan menunggu hasil terbaru
  sebelum tindakan ganti aktif. [Laporan verifikasi](docs/reports/audits/2026-12-01-pratinjau-ganti-lintas-bab.md)

### Dialog dan pembacaan ekspor

- [A10](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a10) menjaga fokus di
  dialog ekspor dan pemilih proyek serta mengembalikannya ke tombol pemicu.
- [A09](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a09) menyimpan edit
  tertunda sebelum membaca proyek dan isi bab terpilih untuk empat format.
  [Laporan verifikasi](docs/reports/audits/2026-12-01-dialog-ekspor.md)

### Pemulihan login Drive

- [A06](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a06) mengulang
  pemuatan skrip Google dari tombol login dan membuka [daftar cadangan Drive](#cadangan-drive)
  setelah login berhasil. [Laporan verifikasi](docs/reports/audits/2026-12-01-login-drive.md)

### Pemulihan saat membuka proyek atau bab

- [A07](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a07) menyediakan
  **Coba lagi** saat penyiapan proyek, pencarian bab pertama, atau pembacaan
  bab terpilih gagal. Proyek kosong mendapat status tersendiri.
  [Laporan verifikasi](docs/reports/audits/2026-11-30-pemulihan-buka-proyek-bab.md)

### Pengaturan ringkasan otomatis

- [A11 · pengaturan dan privasi](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a11)
  menambahkan izin di Konfigurasi AI, menjelaskan bagian bab yang dikirim,
  dan membatasi pengiriman pada penyedia utama yang diizinkan. Papan Rencana
  menunjukkan ringkasan dari bagian awal bab.
  [Laporan verifikasi](docs/reports/audits/2026-11-30-ringkasan-otomatis.md)

### Navigasi penyebutan Codex di ponsel

- [A17](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a17) memberi
  indikator model ruang di bawah area kerja pada layar sempit. Tombol
  penyebutan dan detail tetap terjangkau saat model memuat atau gagal.
  [Laporan verifikasi](docs/reports/audits/2026-11-30-navigasi-penyebutan-codex.md)

### Ekspor PDF dan EPUB

- [A04](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a04) membangun
  ulang isi PDF dan EPUB dari prosa yang diizinkan. Format dasar tetap
  terbawa dan HTML asli disimpan utuh. [Laporan verifikasi](docs/reports/audits/2026-11-30-ekspor-pdf-epub.md)

### Papan Rencana dan ringkasan manual

- [A01](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a01) menyimpan POV,
  target kata, dan ringkasan setelah pengeditan. Draf tetap tersedia di
  Papan Rencana jika simpan gagal.
- [A11 · perlindungan ringkasan manual](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a11)
  melindungi ringkasan penulis, termasuk ringkasan lama tanpa hash dan
  ringkasan yang sengaja dikosongkan, dari hasil AI yang tiba terlambat.
  [Laporan verifikasi](docs/reports/audits/2026-11-30-papan-rencana.md)

### Pemilihan provider AI

- [A02](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a02) menyatukan
  pembacaan kunci Pengaturan dan pemilih AI. Pilihan penulis tetap tersimpan
  saat akses hilang. Pengiriman baru menunggu pilihan atau pemulihan akses.
  [Laporan verifikasi](docs/reports/audits/2026-11-30-pemilihan-provider-ai.md)

### Cadangan Drive

- [A03](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a03) membatasi rotasi
  pada arsip bertanda dan mempertahankan berkas lain, termasuk arsip lama tanpa
  penanda.
- [A05](docs/reports/audit-aplikasi-2026-11-30/temuan.md#a05) membaca semua
  halaman sebelum cek konflik, unggah, dan rotasi. Kegagalan satu halaman
  menghentikan sinkronisasi. [Laporan verifikasi](docs/reports/audits/2026-11-30-cadangan-drive.md)

### Janji Plot — petunjuk sebelum pengungkapan

Kartu rahasia mendukung [peninjauan urutan petunjuk](docs/features.md#janji-plot-chekhovs-gun--payoff)
dengan bab pengungkapan sementara dan tautan ke bab kemunculan pertama.
[Laporan pengujian](docs/reports/audits/2026-11-29-janji-plot-petunjuk.md).

- Editor mendukung [pencarian dan pembacaan Codex novel lain](docs/features.md#catatan-novel-dan-sidebar-editor)
  dari panel **Codex di Bab Ini**. Penulis sudah mencoba dan menilai alur baca-saja
  cukup untuk saat ini. [Catatan keputusan](docs/reports/audits/2026-11-29-referensi-codex-novel-lain.md#keputusan-setelah-dicoba-penulis).

### Pengaturan AI

- [Penyempurnaan Konfigurasi AI, Data & Cadangan, dan pemulihan](docs/reports/audits/2026-11-26-pengaturan-ai-dan-pemulihan.md)
- [Pemilih model tugas ringan per penyedia](docs/reports/audits/2026-11-26-model-tugas-ringan.md)

### Editor, Snippet, dan pencarian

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

### Diskusi AI dan Nova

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

### Worldbuilding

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

### Penguatan aplikasi dan database

- [Audit F01–F29](docs/archive/2026-11-15-roadmap-audit-completed.md)
- [Penguatan L01–L06](docs/archive/2026-11-15-roadmap-l01-l06-completed.md)
- [Penguatan database DB01–DB08](docs/reports/audits/2026-11-19-db01-db08.md)
