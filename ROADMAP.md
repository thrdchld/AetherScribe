# Roadmap AetherScribe

## Prioritas implementasi

Per 5 Desember 2026 belum ada paket implementasi berikutnya yang dijadwalkan.
[Rincian pekerjaan yang selesai](docs/archive/2026-12-05-roadmap-selesai.md) mencakup Nova, Lokakarya Codex, dan penutupan audit 30 November.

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
