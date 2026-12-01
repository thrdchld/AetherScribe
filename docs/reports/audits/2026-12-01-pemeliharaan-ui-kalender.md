# Verifikasi pemeliharaan UI Kalender Dunia

1 Desember 2026 · A13

Sebelum perubahan, sel hari di era tujuan menampilkan 1 peristiwa dari
rentang lintas era, sementara total tahun menampilkan 0. Tes Chromium
mereproduksi selisih itu. Skenario yang menyunting peristiwa yang sama
dari Kalender Dunia dan Timeline Cerita lulus pada baseline.

Tampilan tahunan dipisah ke [CalendarYearHeatmap](../../../src/features/timeline/components/CalendarYearHeatmap.tsx)
dan masuk cakupan strict. Panel utama menyusut dari 1.030 menjadi 840 baris.
Tampilan tahunan, grid bulanan, dan detail tanggal memakai perbandingan
rentang inklusif yang sama. Total tahun dan bulan mengambil irisan dengan
periode kalender, sehingga peristiwa lintas era masuk hitungan di era
tujuan. [Aturan rentang](../../../src/lib/worldCalendar.ts)

## Verifikasi

- Tiga tes baru di `worldCalendar.test.ts` memeriksa kedua ujung rentang,
  peristiwa satu hari, peristiwa tanpa tanggal, dan rentang terbalik.
- Skenario Chromium A13 lulus setelah perbaikan. Skenario memeriksa total
  tahun dan bulan, hari terakhir dan hari sesudahnya, festival, serta
  pembukaan detail tanggal dari heatmap. Skenario berbagi data Kalender dan
  Timeline juga lulus kembali.
- 943 tes Vitest, tujuh skenario Chromium di `timelineUi.spec.ts`, ketiga
  lint, dan build produksi lulus. Pengujian memakai peristiwa sintetis dan
  konteks browser terisolasi.
