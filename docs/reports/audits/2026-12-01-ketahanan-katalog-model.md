# Verifikasi ketahanan katalog model

1 Desember 2026 · A12 dan A15

- Model utama OpenRouter memakai cache publik yang diperiksa saat dibaca.
  Cache yang valid berlaku 24 jam dan dapat dipakai setelah kedaluwarsa jika
  pemuatan gagal. JSON atau data model yang rusak dilewati. Saat daftar tidak
  tersedia, pemilih memberi opsi mencoba lagi atau mengetik ID model.
- Enam rute katalog cloud membatasi waktu menunggu header dan isi respons
  hingga 8 detik. Koneksi klien yang putus membatalkan fetch upstream.
  Proxy mempertahankan status 401/403 dan 429 dengan pesan yang aman.
  Respons rusak menghasilkan 502 dan waktu habis menghasilkan 504.

## Bukti verifikasi

| Pemeriksaan | Bukti |
| --- | --- |
| Cache publik OpenRouter di Chromium | Dua cache rusak diuji dengan permintaan jaringan yang dibatalkan, satu JSON terpotong dan satu nama model dengan tipe keliru. Pemilih menampilkan pesan serta opsi ID manual. Cache lama yang valid menampilkan modelnya, dan model yang tersimpan tetap terpilih. |
| Enam rute cloud melalui HTTP loopback | Semua rute mengirim permintaan yang dapat dibatalkan ke tujuan penyedia masing-masing dan mengembalikan katalog sesuai bentuknya. Tes OpenRouter memeriksa pilihan kunci form dan kunci server. |
| Batas waktu dan sambungan putus | Timer virtual menunjukkan sinyal aktif pada 7.999 ms dan dibatalkan pada 8.000 ms, saat menunggu header maupun saat membaca body. Sambungan HTTP klien yang benar-benar diputus membatalkan fetch tiruan sebelum batas waktu. |
| Pesan kesalahan dan pilihan penyedia | HTTP memeriksa status dan pesan untuk 401, 429, jaringan gagal, JSON rusak, dan data model tidak valid. Chromium menampilkan pesan 504 dan memungkinkan percobaan ulang di penyedia yang sama, serta memeriksa pilihan A02 di Diskusi AI, Lokakarya, dan Snippet. |

Pengujian menggunakan respons penyedia tiruan, kredensial sintetis, dan
konteks browser terisolasi.

Vitest lulus 940 tes dan Chromium lulus empat skenario terarah. Ketiga
pemeriksaan lint dan build produksi lulus. Build mencatat peringatan Vite
tentang ukuran chunk, penggunaan `eval` dalam ONNX Runtime Web, dan data
Browserslist yang lama.
