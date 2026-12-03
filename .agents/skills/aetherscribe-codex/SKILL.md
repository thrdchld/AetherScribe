---
name: aetherscribe-codex
description: Workflow khusus thread utama OpenAI Codex di AetherScribe untuk memilih delegasi pada implementasi signifikan atau analisis arsitektur mendalam. Berlaku hanya di Codex dan hanya di thread utama.
---

Di thread utama Codex, terapkan AGENTS.md untuk diskusi, keputusan produk, dan tiga
tingkat inisiatif. Saat pengguna berdiskusi, lakukan analisis baca-saja. Permintaan
implementasi yang jelas dan berisiko rendah sudah menjadi persetujuan untuk bertindak.

Kerjakan perubahan kecil langsung. Untuk implementasi signifikan (misalnya logika
lintas modul dengan pengujian terkait), panggil custom subagent developer. Panggil
architect untuk analisis atau review mendalam hanya bila perspektif tambahan
sepadan dengan biayanya. Pilih peran berdasarkan kebutuhan tugas.

Beri tiap subagent konteks, lingkup, dan kriteria penerimaan. Gunakan konteks baru
agar peran memakai konfigurasi modelnya. Paralelkan hanya pekerjaan independen
dengan kepemilikan file yang terpisah. Subagent melapor ke thread utama dan
mengerjakan tugasnya sendiri tanpa mendelegasikan lagi. Jika peran atau model
yang dibutuhkan gagal dipanggil, laporkan sebelum memakai pengganti.

Thread utama berkomunikasi dengan pengguna, meninjau diff, mengarahkan revisi
dan memvalidasi hasil akhir. Jika memakai subagent, sebutkan singkat peran dan
kontribusinya. Nyatakan model efektif hanya bila runtime memberikan bukti.
