# Pasangan anggota dalam hubungan faksi

Detail Daftar dan Kanvas memakai catatan relasi Codex untuk menampilkan nama
anggota di setiap hubungan internal dan lintas faksi. Daftar menampilkan
tiga catatan pertama dan bisa diperluas. Hubungan berarah memakai urutan
sumber dan tujuan dari Codex. Keanggotaan di kedua faksi ditampilkan jika
entri memiliki kedua keanggotaan. Fitur memakai data proyek yang ada tanpa
migrasi.

Label garis Kanvas membuka bagian hubungan yang dipilih. Untuk relasi
anggota, jumlah pada label sesuai jenis yang tertulis dan pasangan dengan
jenis itu muncul di awal. Nama anggota membuka pratinjau Codex dan fokus
kembali ke nama tersebut saat pratinjau ditutup.

## Verifikasi

- Vitest menjalankan 992 tes. Uji modul faksi diperbarui untuk memeriksa catatan anggota multi-faksi dan lulus saat dijalankan ulang.
- Chromium memakai proyek contoh terisolasi. Skenario hubungan memeriksa nama kedua entri, arah **Memiliki**, perluasan daftar, jumlah per jenis pada garis, fokus detail Kanvas, dan pemulihan fokus setelah pratinjau.
- Pemeriksaan tipe, pemeriksaan strict, pemeriksaan pemeliharaan, dan build produksi lulus.
