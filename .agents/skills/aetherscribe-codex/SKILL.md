---
name: aetherscribe-codex
description: Khusus thread utama Codex di AetherScribe saat pengguna secara eksplisit meminta atau menyetujui penggunaan subagent untuk tugas saat ini.
---

Persetujuan implementasi saja tidak memberi izin delegasi. Untuk delegasi yang
diminta atau disetujui pengguna, ikuti lingkupnya. Peran `architect` tersedia
untuk analisis atau review mendalam dan `developer` untuk implementasi serta tes.

Beri tiap subagent ringkasan temuan relevan, lingkup, dan kriteria penerimaan. Gunakan konteks baru
agar peran memakai konfigurasi modelnya. Paralelkan hanya pekerjaan independen
dengan kepemilikan file yang terpisah. Subagent melapor ke thread utama dan
mengerjakan tugasnya sendiri tanpa mendelegasikan lagi. Jika peran atau model
yang dibutuhkan gagal dipanggil, laporkan sebelum memakai pengganti.

Thread utama berkomunikasi dengan pengguna, meninjau diff, mengarahkan revisi
dan memvalidasi hasil akhir. Jika memakai subagent, sebutkan singkat peran dan
kontribusinya. Nyatakan model efektif hanya bila runtime memberikan bukti.
