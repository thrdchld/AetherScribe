# Pemulihan saat membuka proyek atau bab · verifikasi A07

30 November 2026 · Windows · Node 24.15.0 · Chromium.

- **Coba lagi** mengulang tahap yang gagal dari layar aktif. Bootstrap
  mengulang transaksi penyiapan proyek, pencarian bab pertama tetap memakai
  proyek yang sama, dan editor membaca ulang bab yang dipilih. Proyek tanpa
  bab mendapat petunjuk untuk memilih atau menambah bab.
- Hasil pencarian pertama yang selesai setelah penulis memilih bab lain
  tidak menggantikan pilihan penulis. Percobaan ulang editor tetap memeriksa
  isi yang tersimpan sebelum menggunakan kembali sesi dan riwayat TipTap.
- Pembacaan tambahan untuk judul bab di Header dan Context Meter dapat gagal
  tanpa menutup navigasi. Pembacaan itu ikut dijalankan ulang saat penulis
  mencoba kembali pembacaan editor.

[Temuan A07](../audit-aplikasi-2026-11-30/temuan.md#a07) ·
[Kontrak bootstrap](../../database.md#bootstrap-proyek-atomik-l02)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Chromium terarah | 15 skenario lulus. Pengujian A07 membatalkan transaksi default sesudah IndexedDB dibuka, memeriksa rollback, lalu memastikan tepat satu proyek, bab, dan aturan Bible terbentuk. Pengujian lain menolak pembacaan bab pertama atau bab terpilih hingga percobaan ulang, memeriksa proyek kosong, dan memverifikasi identitas bab yang dibuka kembali. |
| Regresi Chromium terkait | Skenario terarah juga mencakup pemasangan baru, migrasi skema v17/v33/v34, rollback migrasi, Undo/Redo, kegagalan autosave, pergantian/penghapusan proyek, dan izin ringkasan otomatis. |
| `npm run test:run` | 918 tes lulus di 100 berkas, termasuk pilihan bab manual ketika percobaan ulang masih tertunda. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist. |
| `npm run test:startup` | Lulus. Build produksi membuka kembali editor lewat service worker saat offline. Worker lokal dan unduhan MD, PDF, serta EPUB juga berhasil. |

Pada putaran awal, 11 dari 12 skenario lulus. Penolakan baca bab terpilih masih
memicu layar galat global melalui Header dan Context Meter. Pembacaan
tambahan diperbaiki dan seluruh skenario terarah lulus pada putaran akhir.
Skenario pemulihan memakai data sintetis dan kegagalan yang disuntikkan pada
IndexedDB/Dexie di Chromium. Profil yang mengalami kerusakan database nyata
belum diuji.
