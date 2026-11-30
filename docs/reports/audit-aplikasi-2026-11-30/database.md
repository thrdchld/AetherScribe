# Database lokal dan relasi

Skema aktif dibaca melalui `db.tables` sesudah membuka Dexie dalam fake-indexeddb kosong. Jumlahnya **22 tabel**. Setiap baris berikut menggabungkan primary key dan indeks runtime dengan kebijakan siklus data dari katalog versi audit. Awalan `++` berarti ID auto-increment, `&` berarti unik, `*` berarti indeks multi-entry dan kurung siku menyatakan indeks gabungan. [Skema](../../../src/db.ts#L13) · [Katalog](../../../src/lib/tableCatalog.ts#L48)

| Tabel | Primary key dan indeks sekunder | Relasi logis | Ekspor / impor proyek / restore penuh | Retensi |
| --- | --- | --- | --- | --- |
| `bible` | PK `++id`. `projectId`, `key`, `&[projectId+key]` | projectId → projects · key unik dalam proyek | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `projects` | PK `++id`. `name`, `lastOpened` | Global ke workspace | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `chapters` | PK `++id`. `projectId`, `order`, `[projectId+listMetadata]`, `[projectId+lastModified]` | projectId → projects | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `codex` | PK `++id`. `projectId`, `name`, `category`, `*aliases` | projectId → projects · category → slug kategori dalam proyek atau kategori bawaan · details[].revisions[].chapterId → chapters | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `aiActions` | PK `++id`. `projectId`, `label` | projectId → projects | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `snapshots` | PK `++id`. `chapterId`, `timestamp` | chapterId → chapters, atau ID historis bila orphaned | `records` / `remap` / `replace` | 12 snapshot otomatis per bab. Snapshot manual bertahan sampai dihapus, bab pemilik dihapus, atau workspace dipulihkan. Snapshot tanpa bab induk dipertahankan dalam cadangan penuh. |
| `timeline` | PK `++id`. `chapterId`, `projectId`, `type` | projectId → projects · chapterId → chapters · characterIds[] → codex | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `relationships` | PK `++id`. `projectId`, `sourceId`, `targetId` | projectId → projects · sourceId dan targetId → codex | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `errors` | PK `++id`. `timestamp`, `type` | Global ke workspace | `exclude` / `skip` / `preserve` | Dibersihkan manual melalui panel log. |
| `chatSessions` | PK `++id`. `projectId`, `chapterId`, `activeChapterId`, `lastMessageAt` | projectId → projects · chapterId dan activeChapterId → chapters · workshopKey entry:<id> dan draft.attachedCodexIds[] → codex | `records` / `remap` / `replace` | Sampai dihapus atau dipulihkan. Sesi lokakarya dihapus setelah entri disimpan. |
| `backups` | PK `++id`. `timestamp` | Global ke workspace | `exclude` / `skip` / `preserve` | Otomatis memakai rotasi 5 terbaru, 7 harian, dan 4 mingguan. Titik pra-pemulihan dikecualikan dari rotasi dan eviksi kuota. |
| `embeddings` | PK `id`. `projectId`, `codexId` | projectId → projects · codexId → codex | `exclude` / `regenerate` / `clear` | Dapat dibersihkan dan dibangun ulang dari Codex. Dihapus bersama entri pemilik. |
| `aiUsageLogs` | PK `++id`. `timestamp`, `provider`, `actionType` | Global ke workspace | `exclude` / `skip` / `preserve` | Entri lebih lama dari 30 hari dibersihkan saat aplikasi dibuka. |
| `codexCategories` | PK `++id`. `projectId`, `slug`, `&[projectId+slug]` | projectId → projects · slug unik dalam proyek | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `sceneEmbeddings` | PK `id`. `projectId`, `chapterId`, `[projectId+chapterId]`, `[projectId+id]` | projectId → projects · chapterId → chapters | `exclude` / `regenerate` / `clear` | Chunk basi dipangkas ketika indeks adegan dibangun ulang. Dihapus bersama bab pemilik. |
| `plotPromises` | PK `++id`. `projectId`, `codexId` | projectId → projects · plantedChapterId → chapters · codexId dan payoffCodexId → codex | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `glossary` | PK `++id`. `projectId` | projectId → projects | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `maps` | PK `++id`. `projectId` | projectId → projects · imageBlob tersimpan bersama record peta | `map-assets` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `mapMarkers` | PK `++id`. `projectId`, `mapId`, `codexId` | projectId → projects · mapId dan linkedMapId → maps · codexId dan geometry[].codexId → codex · geometry[].pinId serta meta.importantLocations[].pinId → mapMarkers (pin pada peta yang sama) | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `continuityTriage` | PK `++id`. `projectId`, `findingId` | projectId → projects · findingId memuat identitas codex, relationships, atau timeline | `records` / `remap` / `replace` | Sampai status dilepas, data diganti, atau penghapusan bab/Codex membatalkan triase proyek. |
| `codexCovers` | PK `++id`. `projectId`, `codexId`, `&[codexId+kind]` | projectId → projects · codexId → codex · [codexId+kind] unik | `cover-assets` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |
| `novelNotes` | PK `++id`. `projectId` | projectId → projects · chapterIds[] → chapters | `records` / `remap` / `replace` | Sampai dihapus atau diganti saat pemulihan. |

## ERD inti

Relasi di bawah menunjukkan referensi aplikasi yang valid. Snapshot yatim legacy dapat disimpan terpisah dari bab aktif. Satu janji dapat merujuk ke Codex sebagai subjek maupun payoff. Daftar semua referensi termasuk yang tertanam dalam array, serta kebijakan lintas proyek, ada pada tabel di atas.

```mermaid
erDiagram
    PROJECTS ||--o{ CHAPTERS : memiliki
    PROJECTS ||--o{ CODEX : memiliki
    PROJECTS ||--o{ BIBLE : memiliki
    PROJECTS ||--o{ MAPS : memiliki
    PROJECTS ||--o{ NOVELNOTES : memiliki
    NOVELNOTES }o--o{ CHAPTERS : chapterIds
    CHAPTERS o|--o{ SNAPSHOTS : chapterId
    CHAPTERS o|--o{ TIMELINE : chapterId
    CODEX }o--o{ TIMELINE : characterIds
    CODEX ||--o{ RELATIONSHIPS : sourceId
    CODEX ||--o{ RELATIONSHIPS : targetId
    CODEX ||--o{ CODEXCOVERS : codexId
    CODEX o|--o{ PLOTPROMISES : payoffCodexId
    CHAPTERS o|--o{ PLOTPROMISES : plantedChapterId
    MAPS ||--o{ MAPMARKERS : mapId
    CODEX o|--o{ MAPMARKERS : codexId
    CHAPTERS ||--o{ SCENEEMBEDDINGS : chapterId
```

**Integritas.** IndexedDB menegakkan keunikan indeks, sedangkan layanan aplikasi memeriksa kepemilikan proyek dan relasi di dalam transaksi. Contohnya, menautkan catatan membaca bab serta catatan lalu memeriksa kedua pemilik. Menghapus Codex mengurai referensi lintas tabel. Menghapus proyek mengikuti kebijakan katalog. Penghapusan bab/Codex umumnya fisik, catatan novel dapat diarsipkan, riwayat snapshot dan titik pemulihan disimpan tersendiri. Tidak ditemukan jurnal perubahan yang mencakup seluruh tabel. Log error dan pemakaian AI memiliki tujuan diagnostik. [Penulisan](../../../src/services/writeIntegrity.ts) · [Catatan](../../../src/services/novelNotes.ts) · [Penghapusan](../../../src/services/entityDeletion.ts)

**Normalisasi dan query.** Vektor dan sampul dipisahkan dari data utama. Isi bab berupa HTML, detail/lampiran, geometri, riwayat serta konfigurasi kalender sebagian berupa JSON tertanam. Remap ID harus menjangkau struktur ini. Daftar bab menggunakan covering index sehingga daftar ringkas tidak perlu mengambil HTML. Pengurutan/duplikasi di `changeChapters` membaca bab penuh lalu `resequence` memanggil satu update per baris, termasuk urutan yang sama. Ini biaya O(n) baca dan tulis yang bisa diukur tersendiri bila pengurutan mulai lambat. `backupService` juga membaca deretan record backup penuh untuk retensi, termasuk payload. Belum ada pengukuran khusus untuk dua operasi tersebut di sini. [Adapter bab](../../../src/adapters/dexieChapterStorage.ts#L38) · [Pengurutan](../../../src/services/chapterMutations.ts#L22) · [Retensi](../../../src/services/backupService.ts#L169)

**Migrasi.** Definisi versi yang ada di checkout dimulai pada v10. Upgrade historis mendeduplikasi Bible sebelum menerapkan indeks unik, menandai sesi lama di v18 dan mengisi metadata daftar bab pada v34. Sejumlah versi mencatat evolusi bentuk JSON tanpa mengubah indeks. v35 menambah sampul dan v39 menambah catatan novel. Handler perubahan versi mencoba flush sebelum menutup koneksi, menangani upgrade terblokir dan menampilkan masalah DB. Variasi semua jalur versi lama, kuota dan kombinasi tab ril belum terbukti oleh satu instalasi. [Migrasi](../../../src/db.ts#L42) · [Pembukaan dan perubahan versi](../../../src/db.ts#L305) · [Fixture migrasi native](../../../e2e/installation.spec.ts)

**Cadangan.** Format portabel v13 dapat membaca v3–v13 sesuai scope dan ketersediaan aset. Batas input meliputi berkas 64 MiB, JSON hasil buka 128 MiB, gambar 5 MiB, string 16 MiB, 100.000 record per tabel, 200.000 total, kedalaman 32. Validasi ukuran berjalan juga pada pembacaan/dekompresi. Ekspor proyek membuat salinan dengan remap, restore workspace menyiapkan aset dan titik pra-pemulihan penuh, lalu mengganti data di transaksi yang sama. Gagal membuat titik pengaman membatalkan restore. Internal berbasis referensi aset membutuhkan aset asli yang cocok. Untuk pindah profil gunakan arsip mandiri. Hash mendeteksi perubahan pada data yang diverifikasi. Arsip yang disalin tetap memuat konten terbaca oleh pemegang file. [Batas](../../../src/lib/backupLimits.ts) · [Pembaca](../../../src/lib/backupIO.ts) · [Restore](../../../src/services/backupService.ts#L322) · [Spesifikasi portabel](../../../docs/backup-format.md)
