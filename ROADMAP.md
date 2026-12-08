# Roadmap AetherScribe

## Prioritas implementasi

Belum ada paket implementasi berikutnya yang dijadwalkan.

## Pekerjaan selesai

- **Penulisan Draf Bab dengan AI (tahap inti).** Editor mendukung Tulis Poin Ini dan Tulis Semua Poin secara berurutan, memakai konteks kanon, ringkasan bab terdahulu, akhir bab sebelumnya, serta draf aktif. Snapshot otomatis dibuat sebelum menambahkan teks ke bab yang sudah berisi naskah. Implementasi awal tercatat di changelog 8 Desember 2026; verifikasi lint dan tes otomatis masih perlu dijalankan.

- [Pasangan anggota dalam hubungan faksi](docs/reports/audits/2026-12-07-pasangan-hubungan-faksi.md) selesai pada 7 Desember 2026.
- [Detail Codex langsung di panel Faksi](docs/reports/audits/2026-12-07-detail-codex-di-faksi.md) selesai pada 7 Desember 2026.
- [Pencarian, filter hubungan, dan gambar faksi](docs/reports/audits/2026-12-07-navigasi-faksi.md) selesai pada 7 Desember 2026.
- [Penyempurnaan tampilan Daftar dan Kanvas Faksi](docs/reports/audits/2026-12-07-tampilan-faksi.md) selesai pada 7 Desember 2026.
- [Buat faksi dan kelola anggota langsung dari panel](docs/reports/audits/2026-12-06-faksi-kelompok.md) selesai pada 6 Desember 2026.

- [Pemisahan aturan pemilihan alat gambar Atlas](docs/reports/audits/2026-12-06-atlas-alat-gambar.md) selesai pada 6 Desember 2026.
- [Moodboard Codex](docs/archive/2026-12-06-moodboard-codex-selesai.md) selesai pada 6 Desember 2026.
- [Riwayat hingga 5 Desember 2026](docs/archive/2026-12-05-roadmap-selesai.md) mencakup Nova, Lokakarya Codex, dan penutupan audit 30 November.

## Verifikasi terbuka

Impor, simpan edit setelah muat ulang, Atlas, ekspor Markdown, dan
pemulihan sudah lulus dengan proyek contoh **Lonceng Ketiga**.
[Laporan verifikasi](docs/reports/audits/2026-12-05-verifikasi-roadmap.md)

- **Sebelum penggabungan atau rilis.** Pastikan CI Windows dan Ubuntu
  lulus pada SHA yang sama dan kedua artefak tersedia.
- **Saat mencoba satu adegan dan satu rahasia dari proyek aktif.** Nilai
  apakah referensi Editor di desktop dan ponsel membantu kembali ke titik
  edit, apakah **Tinjau urutan petunjuk** membantu menentukan waktu
  pengungkapan, dan apakah **Beri masukan** membantu penulis merevisi
  kutipan sendiri. Pakai salinan di profil terpisah jika integritas data
  proyek itu juga perlu diperiksa.
- **Saat model yang dipakai penulis tersedia.** Ulangi [perbandingan prompt
  Diskusi AI](docs/reports/audits/2026-12-05-verifikasi-roadmap.md#perbandingan-keluaran-ai)
  dengan model dan konteks yang sama. Periksa ketepatan kutipan, bukti
  plot, penggunaan lore, dan bahasa jawaban.
- **Saat ada kebutuhan khusus.** Uji Google Drive atau provider nyata,
  skenario lintas tab tambahan, browser lain, atau aksesibilitas sesuai
  lingkungan yang dipakai.

## Perbaikan yang belum dijadwalkan

- **Editor gagal dibuka di Firefox.** Pada Firefox 159.0 di Windows,
  profil bersih menampilkan galat TipTap saat membuka Editor dari build
  produksi. Periksa akses DOM di mode mesin tik dan uji buka, edit, serta
  muat ulang bab setelah perbaikan. [Bukti reproduksi](docs/reports/audits/2026-12-05-verifikasi-roadmap.md#firefox)

<a id="database-improvement"></a>

## Pekerjaan bersyarat

Daftar ini berisi pengingat. Setiap pekerjaan baru perlu ditinjau saat kondisi di kolom kanan muncul.

| Pekerjaan | Pemicu |
| --- | --- |
| [DB09 — Identitas global dan pelacakan perubahan](docs/archive/2026-11-18-database-improvement-plan.md#db09--identitas-global-dan-pelacakan-perubahan-bersyarat) | Kebutuhan sinkronisasi atau penggabungan perangkat sudah jelas. |
| [DB10 — Pembuktian migrasi](docs/archive/2026-11-18-database-improvement-plan.md#db10--pembuktian-migrasi-bersyarat) | Target migrasi sudah dipilih. |
| Migrasi data bertahap | Jika pembaruan aplikasi harus mengubah banyak data lama, misalnya ribuan bab, proses sedikit demi sedikit agar penggunaan memori tetap rendah. |
| Font PDF untuk aksara non-Latin | Jika aksara tertentu, misalnya huruf Jepang, muncul sebagai kotak kosong di PDF karena font belum mendukungnya, tambahkan font yang sesuai dan uji hasil ekspornya. |
| Pemisahan bagian Atlas lainnya | Tinjau menu atau jendela edit tertentu saat perubahan di bagian itu sulit dilakukan karena kodenya bercampur dengan fungsi lain. |
| Optimasi backup lanjutan | Jika pengukuran menunjukkan pencadangan lambat saat mengumpulkan naskah atau gambar, memakai terlalu banyak memori, atau terganggu saat beberapa tab terbuka, perbaiki bagian yang bermasalah. |
| [Tinjau kembali referensi lintas novel](docs/reports/audits/2026-11-29-referensi-codex-novel-lain.md#kapan-pengembangan-layak-dibuka-kembali) | Penulis berulang kali menyalin fakta, perlu mencari kutipan di naskah sumber, atau mengoreksi fakta yang sama di beberapa buku. Pilih tindak lanjut sesuai kendala yang muncul. |

## Ide diparkir

Ketiga ide ini belum dijadwalkan.

- **Lensa suara dialog — simpan untuk nanti.** Penulis bisa membaca dialog dua tokoh berdampingan untuk menilai apakah gaya bicara mereka cukup berbeda. Saat ide ini ditinjau, periksa apakah dialog bisa dikaitkan dengan tokoh yang tepat, terutama ketika nama pembicara tidak disebut.
- **Simulator dunia — prioritas rendah.** Untuk pertanyaan sesekali seperti “Siapa yang terakhir membawa pedang ini?”, penulis sudah bisa bertanya ke AI. Pertimbangkan pelacakan khusus jika penulis sering perlu mengetahui pemilik barang atau status tokoh pada bab tertentu.
- **Peringatan perpindahan POV — prioritas rendah.** Penulis dapat memantau sendiri sudut pandang adegan. Tinjau lagi jika perpindahan yang tidak disengaja sering terlewat saat revisi. Peringatan yang keliru bisa mengganggu ketika perpindahan memang disengaja.
