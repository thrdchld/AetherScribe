# Roadmap AetherScribe

## Prioritas implementasi

Per 5 Desember 2026 belum ada paket implementasi berikutnya yang dijadwalkan.
[Rincian pekerjaan yang selesai](docs/archive/2026-12-05-roadmap-selesai.md) mencakup Nova, Lokakarya Codex, dan penutupan audit 30 November.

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
