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

Daftar ini berisi pengingat. Setiap pekerjaan baru perlu ditinjau saat kondisi di kolom kanan muncul.

| Pekerjaan | Pemicu |
| --- | --- |
| [DB09 — Identitas global dan pelacakan perubahan](docs/archive/2026-11-18-database-improvement-plan.md#db09--identitas-global-dan-pelacakan-perubahan-bersyarat) | Kebutuhan sinkronisasi atau penggabungan perangkat sudah jelas. |
| [DB10 — Pembuktian migrasi](docs/archive/2026-11-18-database-improvement-plan.md#db10--pembuktian-migrasi-bersyarat) | Target migrasi sudah dipilih. |
| Migrasi data bertahap | Jika pembaruan aplikasi harus mengubah banyak data lama, misalnya ribuan bab, proses sedikit demi sedikit agar penggunaan memori tetap rendah. |
| Font PDF untuk aksara non-Latin | Jika aksara tertentu, misalnya huruf Jepang, muncul sebagai kotak kosong di PDF karena font belum mendukungnya, tambahkan font yang sesuai dan uji hasil ekspornya. |
| Pemisahan kode Atlas lanjutan | Jika tombol atau jendela edit peta sulit diubah karena kodenya bercampur dengan fungsi lain, pisahkan bagian yang terdampak. Contohnya saat mengubah tombol gambar rute ikut memengaruhi pemilihan lokasi. |
| Optimasi backup lanjutan | Jika pengukuran menunjukkan pencadangan lambat saat mengumpulkan naskah atau gambar, memakai terlalu banyak memori, atau terganggu saat beberapa tab terbuka, perbaiki bagian yang bermasalah. |
| [Tinjau kembali referensi lintas novel](docs/reports/audits/2026-11-29-referensi-codex-novel-lain.md#kapan-pengembangan-layak-dibuka-kembali) | Penulis berulang kali menyalin fakta, perlu mencari kutipan di naskah sumber, atau mengoreksi fakta yang sama di beberapa buku. Pilih tindak lanjut sesuai kendala yang muncul. |

## Ide diparkir

Keempat ide ini belum dijadwalkan.

- **Moodboard Codex — paling menarik untuk dikaji.** Saat ini satu entri punya satu sampul. Galeri kecil bisa menampung beberapa referensi sekaligus, misalnya wajah dan kostum tokoh. Sebelum menentukan batas gambar, ukur ruang penyimpanan lokal dan uji ekspor serta pemulihan cadangan proyek dengan banyak gambar.
- **Lensa suara dialog — simpan untuk nanti.** Penulis bisa membaca dialog dua tokoh berdampingan untuk menilai apakah gaya bicara mereka cukup berbeda. Saat ide ini ditinjau, periksa apakah dialog bisa dikaitkan dengan tokoh yang tepat, terutama ketika nama pembicara tidak disebut.
- **Simulator dunia — prioritas rendah.** Untuk pertanyaan sesekali seperti “Siapa yang terakhir membawa pedang ini?”, penulis sudah bisa bertanya ke AI. Pertimbangkan pelacakan khusus jika penulis sering perlu mengetahui pemilik barang atau status tokoh pada bab tertentu.
- **Peringatan perpindahan POV — prioritas rendah.** Penulis dapat memantau sendiri sudut pandang adegan. Tinjau lagi jika perpindahan yang tidak disengaja sering terlewat saat revisi. Peringatan yang keliru bisa mengganggu ketika perpindahan memang disengaja.
