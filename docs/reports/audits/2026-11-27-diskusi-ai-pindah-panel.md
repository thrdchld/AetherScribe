# Verifikasi balasan Diskusi AI saat pindah panel

- Chromium memulai balasan simulasi di Diskusi AI, menerima beberapa kata,
  lalu berpindah ke editor. Potongan terakhir diterima saat Diskusi AI
  tersembunyi. Pemeriksaan IndexedDB memastikan jawaban tersimpan di sesi
  asal, dan membuka Diskusi AI kembali memulihkan sesi serta posisi baca.
- Vitest memeriksa bahwa menutup atau menghentikan satu instans chat memakai
  kunci pembatalannya sendiri. Pemeriksaan ini mencakup Diskusi AI dan Nova.

Ketiga pemeriksaan lint lulus, begitu pula 879 tes Vitest. Percobaan awal
Chromium menemukan satu kegagalan di skenario regenerasi dengan lampiran
cuplikan; skenario pindah panel lulus. Pengulangan seluruh
`e2e/assistantChat.spec.ts` lulus dengan 11 skenario. Pengujian memakai proxy
AI simulasi dalam Chromium di Windows.
