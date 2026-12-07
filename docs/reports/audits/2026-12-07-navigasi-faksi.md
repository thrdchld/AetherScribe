# Pencarian, filter, dan gambar faksi

Pencarian Daftar dan Kanvas mencocokkan nama serta alias entri Codex.
Pilihan dari hasil Kanvas mengarahkan kamera ke kartu dan membuka
detail. Posisi kartu di database tetap mengikuti penataan penulis.

Filter jenis hubungan bekerja sebelum Kanvas memilih garis utama.
Ketika deklarasi **Sekutu** disembunyikan, relasi anggota **Musuh** pada
pasangan yang sama dapat muncul sebagai garis putus-putus. Pengaturan
**Relasi anggota** mengatur apakah garis tersebut ikut tampil. Filter
berlaku pada garis Kanvas, sementara detail menampilkan relasi tercatat.

Potret anggota dan lambang faksi membaca thumbnail sampul Codex. Potret
tampil di bagian Anggota. Lambang tampil di Daftar, kartu Kanvas, dan
kepala detail. Minimap memakai penanda warna. Semua gambar memakai
penyimpanan Codex yang sudah ada.

## Verifikasi lokal

- Lulus 992 tes Vitest dan tujuh skenario Chromium. Lint, lint strict,
  pemeriksaan pemeliharaan, dan build produksi juga lulus.
- Uji Vitest memeriksa pasangan dengan status dan beberapa jenis relasi
  anggota, hasil filter, serta posisi kartu dan data relasi.
- Uji Chromium memakai profil sementara dengan proyek sintetis. Skenario
  meliputi pencarian lewat alias, posisi kamera dan posisi tersimpan,
  gambar dari thumbnail, ikon cadangan, serta kombinasi filter jenis dan
  saklar relasi anggota. Alur ponsel membuka pencarian, filter, dan
  detail Kanvas.
