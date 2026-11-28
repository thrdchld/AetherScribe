# Verifikasi balasan Diskusi AI saat pindah percakapan

Skenario Chromium pada lebar 1.280 dan 390 piksel memulai balasan di
Mercusuar, langsung membuka Pelabuhan, dan menyelesaikan balasan Pelabuhan
sementara Mercusuar masih berjalan. Pembukaan ulang Mercusuar menampilkan
teks yang sudah diterima. Saat balasan selesai di luar sesi asal, daftar
percakapan mengganti **Sedang menjawab** dengan **Balasan baru**. Tanda
tersebut hilang setelah percakapan dibuka, dan balasan lengkap tampil hanya
di sesi asal.

Vitest memeriksa bahwa membatalkan giliran untuk sesi yang dihapus tidak
menghentikan giliran sesi lain atau menulis ulang percakapan yang dihapus.

Ketiga pemeriksaan lint lulus. Vitest lulus dengan 880 tes. Chromium lulus
dengan 13 skenario dari `e2e/assistantChat.spec.ts`. Pengujian memakai
balasan AI simulasi dan IndexedDB lokal.

## Header saat berganti percakapan

Sebelum perbaikan, skenario desktop menemukan dua tombol **Menu** setelah
berpindah dari sesi terbaru ke sesi arsip. Header dan daftar pesan sebelumnya
memakai key React yang sama. Seluruh tampilan percakapan kini memakai satu
key pada pembungkus sesi.

Skenario desktop dan layar kecil bergantian membuka kedua sesi dan memeriksa
judul yang aktif serta jumlah tombol **Menu** pada setiap perpindahan. Ketiga
pemeriksaan lint dan 13 skenario Chromium lulus setelah perbaikan.
