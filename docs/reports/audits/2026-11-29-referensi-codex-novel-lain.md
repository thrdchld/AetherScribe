# Referensi Codex dari novel lain

Uji lokal 29 November 2026 dengan Node 24.15.0 dan proyek sintetis.

- Lulus pemeriksaan TypeScript, strict, dan maintenance.
- Seluruh 880 tes Vitest di 98 berkas lulus. Percobaan awal memfilter nama
  modul tanpa berkas tes yang cocok, kemudian seluruh suite dijalankan.
- Empat skenario Chromium di `e2e/writerPriorities.spec.ts` lulus pada lebar
  1280 dan 390 px. Dua skenario baru memeriksa pencarian lewat alias,
  pengecualian entri tersembunyi, nilai dan bab dari novel sumber, pergantian
  sumber, serta pengetikan di posisi awal setelah menutup referensi. Dua
  skenario lama memeriksa acuan bab dan kilas balik pada Codex bab aktif.
- Browser menggunakan IndexedDB terisolasi dalam mode AI lokal. Pengujian
  otomatis memakai proyek sintetis dan hanya menjalankan skenario E2E terkait.

## Keputusan setelah dicoba penulis

Pada 29 November 2026, penulis mencoba **Cari di novel lain** dan menyatakan
alur yang tersedia sudah cukup untuk sekarang. Pengembangan berhenti pada
pencarian dan pembacaan referensi dari editor. Penulis belum melaporkan
kesulitan akibat ukuran koleksi atau perbedaan zaman antarnovel.

Pertimbangan utama untuk prekuel dan sekuel adalah membedakan fakta yang
ingin dicek dari keadaan yang berlaku dalam adegan. Misalnya, penulis cukup
membaca entri benteng untuk mengingat nama sungai. Jika prekuelnya terjadi
saat lokasi itu masih berupa desa, menyalin seluruh deskripsi justru membawa
keadaan dari masa depan. Riwayat detail mengikuti urutan bab novel sumber.
Penulis tetap menentukan fakta yang berlaku, termasuk saat menulis kilas balik.

## Kapan pengembangan layak dibuka kembali

| Jika saat menulis… | Pilihan yang layak diuji |
| --- | --- |
| Penulis berulang kali menyalin dan menyunting fakta yang sama dari novel sumber | Coba **Ambil ke Codex novel ini** untuk fakta pilihan. Penulis meninjau isinya sebelum menyimpan. Entri lokal perlu tetap terbaca jika novel sumber dihapus atau novel tujuan diekspor sendiri. |
| Penulis sering meninggalkan editor karena jawaban hanya ada di dialog atau adegan lama | Uji pencarian dan pratinjau bab novel sumber. Amati apakah penulis menemukan kutipan dan bisa melanjutkan di posisi semula. |
| Penulis berulang kali mengoreksi fakta yang sama secara manual di beberapa buku | Evaluasi pustaka dunia bersama. Bedakan koreksi yang berlaku lintas buku, seperti salah eja, dari perubahan dalam cerita, seperti pergantian penguasa. Tinjau dampaknya pada buku yang sudah selesai, ekspor, dan konteks AI. |

Ketiga pilihan ini belum dijadwalkan. Jika muncul kendala, gunakan contoh
adegan yang memicunya untuk membandingkan alur sekarang dengan perbaikan
terkecil. Selama membaca sumber sudah menjawab kebutuhan, pertahankan alur ini.
