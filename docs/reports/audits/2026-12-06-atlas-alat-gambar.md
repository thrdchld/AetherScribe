# Verifikasi pemilihan alat gambar Atlas

Pada 6 Desember 2026, aturan klik **Pin**, **Area**, dan **Rute** dipindahkan
dari `AtlasPanel` ke `toggleDrawingTool` di `useAtlasSelection`. Fungsi ini
mengelola alat yang aktif, pilihan penanda, mode edit bentuk, dan tampilan
panel samping saat penulis memilih alat gambar.

Skenario di [atlasUi.spec.ts](../../../e2e/atlasUi.spec.ts) menguji bahwa
menekan **Rute** saat mengedit pin melepas pilihan, menutup edit bentuk, dan
membuka kembali **Katalog Wilayah**. Skenario yang sama memeriksa pembatalan
dengan menekan **Rute** lagi dan perpindahan langsung dari **Pin** ke **Area**.
Dua percobaan awal gagal pada cara tes mencari elemen. Tes kemudian memeriksa
sorotan sebelum masuk mode edit dan memilih tombol toolbar yang namanya sama
dengan tombol filter. Skenario lulus pada kode awal setelah kedua koreksi itu.

| Pemeriksaan lokal di Windows | Hasil |
| --- | --- |
| `npm run test:e2e -- e2e/atlasUi.spec.ts -g "drawing tools clear"` sebelum perubahan kode Atlas | 1 lulus |
| `npm run test:e2e -- e2e/atlasUi.spec.ts` sesudah perubahan | 12 lulus, termasuk seleksi penanda, penggambaran rute dan area, serta pergantian proyek |
| `npm run test:run -- src/features/atlas` | 32 lulus |
| `npm run lint`, `npm run lint:strict`, dan `npm run lint:maintenance` | Semua lulus |
