# Verifikasi kutipan Diskusi AI ke Lokakarya Codex

Skenario di `e2e/assistantChat.spec.ts` memakai Chromium pada lebar 1.280 dan
390 piksel. Seleksi teks dibuat pada paragraf balasan yang mengandung Markdown.
Tes mengaktifkan tombol lewat klik pada desktop dan tap pada layar kecil.

- Aksi **Bawa ke Lokakarya** muncul sesudah ada seleksi. Lokakarya menampilkan
  kutipan yang dipilih dan kolom nama dapat diisi oleh penulis.
- Proxy AI simulasi menerima kutipan dan nama draf saat penulis mengirim pesan.
  Komentar di luar kutipan tidak ikut terkirim. Membuka Lokakarya sendiri tidak
  memicu permintaan AI.
- **Kembali** memulihkan sesi dan draf pertanyaan Diskusi AI. Membuka kutipan
  yang sama memulihkan riwayat Lokakarya. IndexedDB tetap kosong dari entri Codex
  sampai penulis memilih **Simpan ke Codex**.

Percobaan pertama yang mencakup pembukaan ulang menemukan riwayat Lokakarya
kosong pada desktop. Pembukaan ulang kini membaca riwayat terbaru dari
IndexedDB, dan Lokakarya menunggu pembaruan IndexedDB sebelum menampilkan
balasan akhir. Satu tes lama untuk melanjutkan jawaban mencapai batas waktu
pada percobaan berikutnya saat tombol Menu terlepas dari DOM. Pengulangan
seluruh `e2e/assistantChat.spec.ts` lulus dengan 11 skenario.

`npm run lint`, `npm run lint:strict`, dan `npm run lint:maintenance` lulus.
Vitest lulus dengan 878 tes. Provider AI nyata dan perangkat sentuh fisik
belum diuji.
