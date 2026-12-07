# Detail Codex di panel Faksi

Klik nama atau potret anggota, atau pilih **Lihat detail Codex** pada
faksi. Jendela detail menampilkan deskripsi, keterkaitan, dan gambar.
**Buka di Codex** tetap tersedia untuk berpindah dan menyunting entri.

Daftar dan Kanvas tetap terpasang selama detail terbuka. Di ponsel,
dialog anggota melepas lapisan modal sementara agar detail Codex dapat
dibuka. Saat kembali, panel anggota memulihkan fokus dan posisi gulir
serta mempertahankan calon anggota yang sudah dipilih.

## Verifikasi lokal

- Lulus 992 tes Vitest dan 10 skenario Chromium untuk Faksi, Graf Lore,
  dan dialog Codex. Tiga pemeriksaan lint dan build produksi lulus.
- Uji deskripsi panjang menemukan celah di bawah deskripsi pada tata letak
  lebar. Tautan faksi dipindahkan ke atas deskripsi, lalu uji lulus saat
  diulang pada desktop dan ponsel.
- Daftar mempertahankan kueri alias saat detail ditutup dengan Escape.
- Kanvas mempertahankan faksi terpilih, filter hubungan, dan kamera
  setelah menutup detail. Tautan **Buka di Codex** diuji sampai ke
  penyuntingan entri yang sama.
- Ponsel mempertahankan pilihan calon anggota, posisi gulir, dan fokus
  tombol anggota setelah menutup detail.
