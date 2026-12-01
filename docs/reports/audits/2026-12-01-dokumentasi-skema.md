# Verifikasi dokumentasi skema

1 Desember 2026 · A16

Pemeriksaan membandingkan judul tabel di [panduan database](../../database.md#2-rincian-skema-tabel),
kunci [katalog](../../../src/lib/tableCatalog.ts), nama dari `db.tables`, dan
`objectStoreNames` setelah membuka [Dexie](../../../src/db.ts) v39 di
`fake-indexeddb` kosong. Keempat daftar memuat 22 nama yang sama. Katalog
mencakup 15 tabel data utama, 2 aset, 2 cache, 1 cadangan, dan 2 log.

Panduan merujuk katalog untuk cakupan tabel dan definisi aktif untuk versi
skema serta format cadangan. Pada pemeriksaan ini, format cadangan aktif
adalah v13. [Definisi format](../../../src/lib/backupFormat.ts)

`npm run test:run -- src/services/backupService.test.ts` lulus 60 tes,
termasuk pencocokan nama tabel dan pemeriksaan indeks relasi DB04.
