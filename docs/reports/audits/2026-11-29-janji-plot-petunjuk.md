# Verifikasi urutan petunjuk Janji Plot

Kartu Pembayaran menampilkan bab pertama setiap petunjuk tertaut
terdeteksi relatif terhadap bab pengungkapan yang dipilih sementara.
Analisis memakai urutan baca dan hasil pencocokan lokal yang sudah tersedia.
Keputusan tentang makna petunjuk dan urutan adegan dalam satu bab tetap
di tangan penulis.

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus |
| `npm run test:run` | 880 tes lulus di 98 berkas |
| `npm run build` | Build produksi lulus |
| Chromium Janji Plot pada 1280 dan 390 piksel | Kedua skenario lulus setelah tes ponsel menutup sidebar yang terbuka saat pemuatan |
| Chromium Atlas | Dua skenario regresi lulus, untuk perubahan batas area dan perpindahan proyek |

Fixture Chromium menguji petunjuk dari alias Codex dan kata kunci, keempat
hasil peninjauan, kilas balik setelah pengungkapan, serta penyebutan
berulang di bab lain. Setelah bab dipindahkan melewati pengungkapan, hasil
berubah dan pilihan bab tetap mengacu pada bab yang sama. Tes juga
memeriksa pengosongan pilihan saat peninjauan diakhiri dan pembukaan bab
kemunculan pertama di editor.

Uji manfaat dengan satu rahasia dari naskah penulis masih tercatat di
[Verifikasi terbuka](../../../ROADMAP.md#verifikasi-terbuka).
