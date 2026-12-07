# Tampilan Faksi & Kelompok

Daftar dan detail Kanvas memakai tampilan anggota, status faksi, dan
hubungan internal yang sama. Penulis dapat menambah atau melepas anggota
langsung dari Kanvas. Pemilih yang sama menerapkan konfirmasi ketika dua
faksi lama berbagi tag. Formulir relasi dibuka saat diminta dan beberapa
status untuk satu pasangan faksi tetap dapat dicatat.

Pada ruang lebar, detail Kanvas tampil di sisi papan. Kanvas menjaga kartu
terpilih dan tetangga dekatnya terlihat jika ruang mencukupi. Pada ruang
sempit, detail muncul sebagai dialog dari bawah dengan fokus kembali ke
kartu ketika ditutup. Kartu, daftar, dan minimap memakai warna penanda yang
sama. Warna garis menunjukkan jenis relasi, dengan garis utuh untuk status
yang ditetapkan dan garis putus-putus untuk relasi antar-anggota.

## Verifikasi lokal

- Enam skenario Chromium lulus. Tangkapan layar diperiksa pada
  1672 × 941 dan 390 × 720, termasuk tampilan gelap pada desktop.
- Vitest lulus 991 tes. Lint, lint strict, pemeriksaan pemeliharaan, dan
  build produksi lulus. Build melaporkan peringatan dari ONNX Runtime,
  ukuran chunk, dan usia data Browserslist.
- Chromium memakai proyek contoh dalam profil sementara. Uji mencakup
  penambahan anggota di Daftar dan Kanvas pada desktop dan ponsel,
  visibilitas kartu dan minimap di samping detail, serta ukuran, penutupan
  dan pemulihan fokus dialog dari bawah.
- Uji relasi memeriksa kolom berdampingan pada desktop, garis putus-putus,
  penyimpanan status dan catatan, garis utuh, serta pembatalan dan
  konfirmasi penghapusan status.
- Uji yang sudah ada mencakup penanganan entri senama, tag faksi bersama,
  percobaan ulang setelah gagal, pelepasan status, dan penyuntingan Codex
  dari tab lain.
