# Lokakarya Codex — diskusi dan edit manual

Verifikasi 3 Desember 2026 di Windows memakai Chromium, proyek sintetis, dan respons AI simulasi.

- Pada lebar 1280 dan 390 px, aksi **Kembangkan Raka di Lokakarya** membuka diskusi. Balasan berformat lama yang berisi blok `codex-draft` tampil sebagai percakapan dan tidak mengubah formulir. Menutup diskusi mempertahankan seluruh isi entri di IndexedDB.
- Setelah Lokakarya dibuka lagi, percakapan tersedia. Pertanyaan lanjutan menyertakan jawaban yang terlihat dan mengabaikan isian terstruktur dari balasan lama.
- Membatalkan konfirmasi simpan mempertahankan isi entri. Mengonfirmasi edit manual memperbarui deskripsi yang diketik penulis serta mempertahankan nama, alias, tag, dan rahasia Raka.
- Enam skenario E2E terpilih lulus, termasuk alur **Perbarui dari naskah**, kutipan dari Diskusi AI, dan pilihan penyedia. Pada percobaan awal di ponsel, sidebar menutupi daftar entri. Tes kemudian memilih **Codex** dari sidebar seperti pada navigasi ponsel dan lulus saat diulang.
- Seluruh 954 tes Vitest serta pemeriksaan `lint`, `lint:strict`, dan `lint:maintenance` lulus. Kualitas saran penyedia AI nyata berada di luar cakupan uji ini.
