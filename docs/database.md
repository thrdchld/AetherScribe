# Dokumentasi Database — AetherScribe

## Skema aktif

Workspace AetherScribe tersimpan di IndexedDB melalui Dexie.
[Definisi `AetherScribeDB`](../src/db.ts) memakai **skema v40**.
[Format backup](backup-format.md) memiliki versi tersendiri. Data dasar ekspor
memakai **format v13** dan gambar Moodboard dikemas dalam kontainer biner
ketika disertakan pada ekspor.

| Versi Dexie | Perubahan penyimpanan |
| --- | --- |
| v34 | Menambah indeks metadata dan revisi bab serta indeks `[projectId+id]` untuk indeks adegan. Migrasi mengisi `listMetadata` satu bab per langkah. |
| v35 | Menambah `codexCovers` untuk sampul dan thumbnail. |
| v36 sampai v38 | Menambah atribut opsional untuk titik rute, batas area, dan pin lokasi penting dalam record `mapMarkers`. Ketiganya memakai indeks Atlas yang sama. |
| v39 | Menambah `novelNotes` dengan indeks `projectId`. |
| v40 | Menambah `moodboardImages`, `moodboardAssets`, dan `moodboardBackupAssets`. Ketiga tabel mulai kosong saat upgrade. |

---

## 1. Konvensi & Aturan Database

**Penghapusan domain F11:** `entityDeletion.ts` memusatkan kebijakan transaksi. Bab: hapus snapshot dan scene embeddings; lepaskan chapterId pada timeline, chapterId/activeChapterId chat, dan plantedChapterId janji plot, pertahankan teks. Peta: hapus marker miliknya dan lepaskan linkedMapId portal masuk (termasuk referensi lama lintas-proyek). Codex: hapus relasi/embedding, saring characterIds timeline, lepaskan codexId marker dan codexId/payoffCodexId janji plot. Sesi workshop entri diubah menjadi studio tanpa workshopKey agar teks tetap tersedia. Triage proyek direset saat bab/Codex dihapus karena identitas finding dapat berubah.

Hapus proyek membersihkan seluruh tabel domain project-scoped. Snapshot yang
terhubung ke bab proyek ikut dihapus. Snapshot lama yang kehilangan bab induk
dipertahankan dalam cadangan penuh. Setelah pemulihan, penanda `orphaned`
melindunginya dari pengaitan ulang dan penghapusan ketika ID bab dipakai lagi.
Backup dan log historis tetap disimpan. Cache konsistensi bab di
localStorage/memori/LRU dibersihkan setelah commit. Pemulihan memakai cadangan
yang sudah tersedia.

**F06/F07 (13 November 2026):** Normalisasi urutan ChapterList berlangsung dalam satu transaksi chapters, dengan tie-break ID untuk order lama yang sama. Triage memakai indeks projectId yang sudah ada, memfilter findingId dalam transaksi read-write untuk set/update/clear. Upsert bersamaan diserialisasi oleh transaksi; duplikat lama untuk pasangan proyek/finding yang disentuh dikonsolidasi. Tidak mengubah schema v33 atau menambah indeks. Hook membaca ulang state persisten melalui live query; round-trip ekspor triage F10 tetap terpisah.

**Flush sebelum pembaruan lintas-tab (F05):** Handler `versionchange` di `src/db.ts` mengembalikan `false` agar Dexie tidak otomatis menutup koneksi sebelum flush selesai. Koneksi ditutup dan halaman dimuat ulang hanya setelah `flushActiveEditor()` resolve. Jika flush reject, koneksi tetap terbuka dan isu DB ditampilkan agar draft editor dapat dicoba simpan ulang. Konsekuensinya, upgrade pada tab lain tetap terblokir sampai koneksi lama dapat ditutup dengan aman. Tidak ada perubahan skema untuk perbaikan ini.

1. **Skema Bersifat Append-Only:**
   - Dilarang mengedit atau menghapus blok `this.version(N)` yang sudah ada di `src/db.ts`. Setiap perubahan skema wajib menambahkan blok `this.version(N + 1).stores({...})` baru dengan migrasi `.upgrade()` bila ada transformasi data.
2. **Operasi data melalui layanan domain.** Tempatkan validasi, perubahan
   lintas tabel, dan batas transaksi di layanan. UI dan hook tetap bisa memakai
   live query untuk membaca data. Pertahankan flush editor, invalidasi cache,
   dan notifikasi sesuai urutan operasi yang berlaku.
3. **Kebijakan tabel dan relasi.** Saat menambah tabel, perbarui skema dan
   [katalog tabel](#katalog-tabel-dan-kebijakan-data-db04). Untuk tabel atau
   referensi yang ikut impor proyek, lengkapi pemetaan di
   [`importRemap.ts`](../src/lib/importRemap.ts) dan validasi cadangan. Periksa
   penghapusan melalui [`entityDeletion.ts`](../src/services/entityDeletion.ts)
   serta round-trip ekspor, impor, dan pemulihan sesuai kebijakan tabel.

### Desain penyimpanan fitur baru

| Kebutuhan | Pendekatan awal |
| --- | --- |
| Atribut kecil mengikuti umur record induk | Field opsional dengan bentuk dan default jelas |
| Data tumbuh banyak atau memiliki siklus hidup atau query sendiri | Tabel tersendiri dengan relasi eksplisit |
| Konfigurasi bertingkat atau field kustom | Objek JSON tervalidasi dengan versi bentuk jika diperlukan |
| Pengurutan atau pencarian berulang yang mahal | Indeks berdasarkan query dan pengukuran |
| Data turunan yang dapat dihitung ulang | Cache terpisah dengan aturan invalidasi dan retensi |
| Hubungan lintas entitas | Referensi terstruktur dengan aturan validasi, penghapusan, dan remap |

Untuk setiap fitur yang mengubah penyimpanan, jelaskan pemilik data, bentuk
record, validasi, query, transaksi, relasi, penghapusan, backup, dan perilaku
data lama. Field opsional tanpa indeks bisa mengikuti record induk tanpa
migrasi skema bila pembaca menangani nilai yang belum ada. Field yang membawa
relasi tetap perlu divalidasi dan dipetakan ulang bila ikut impor.

---

## 2. Rincian Skema Tabel

Daftar ini mencakup tabel yang terdaftar dalam [katalog dan kebijakan data](#katalog-tabel-dan-kebijakan-data-db04).

### projects
- **Fungsi tabel:** Menyimpan metadata proyek novel, target penulisan, kalender kustom dunia, dan kecepatan perjalanan.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `name` | `string` | Tidak | - | Nama judul proyek novel
  - `description` | `string` | Tidak | `""` | Sinopsis / deskripsi proyek
  - `wordGoal` | `number` | Ya | `undefined` | Target total kata novel
  - `dailyGoal` | `number` | Ya | `undefined` | Target kata harian
  - `createdAt` | `number` | Tidak | `Date.now()` | Timestamp pembuatan (ms)
  - `lastOpened` | `number` | Tidak | `Date.now()` | Timestamp terakhir dibuka (ms)
  - `dailyLog` | `Record<string, number>` | Ya | `undefined` | Log harian `YYYY-MM-DD` -> jumlah kata
  - `lastWordCount` | `number` | Ya | `undefined` | Total kata terakhir yang tercatat
  - `lastWordCountDate` | `string` | Ya | `undefined` | Tanggal observasi kata terakhir
  - `calendar` | `WorldCalendar` | Ya | `undefined` | Field inert: definisi kalender dunia kustom (era, bulan, musim, hari)
  - `travelSpeeds` | `TravelSpeedProfile[]` | Ya | `undefined` | Field inert: profil kecepatan perjalanan (Atlas)
- **Relasi:** Induk dari hampir semua data project-scoped.
- **Index penting:** `++id`, `name`, `lastOpened`
- **File migration terkait:** `src/db.ts` (v10 s/d v34)

---

### chapters
- `planPoints` menyimpan urutan kejadian sebagai daftar teks opsional tanpa indeks. Bab lama mulai dengan daftar kosong. Simpan memeriksa daftar sebelumnya di dalam transaksi untuk mendeteksi konflik.
- **Fungsi tabel:** Menyimpan naskah bab novel, ringkasan, urutan, POV, tensi, dan status pengerjaan.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `title` | `string` | Tidak | - | Judul bab
  - `summary` | `string` | Ya | `undefined` | Ringkasan isi bab (dihasilkan AI/manual)
  - `summaryUpdatedAt` | `number` | Ya | `undefined` | Waktu simpan manual, atau revisi sumber untuk ringkasan otomatis
  - `summarySourceHash` | `string` | Ya | `undefined` | SHA-256 sumber ringkasan otomatis. Simpan manual menghapus hash, termasuk saat ringkasan dikosongkan.
  - `content` | `string` | Tidak | `""` | Teks isi naskah bab (HTML TipTap)
  - `order` | `number` | Tidak | `0` | Urutan bab dalam novel
  - `lastModified` | `number` | Tidak | `Date.now()` | Timestamp terakhir diedit
  - `status` | `'outline'|'draft'|'edit'|'polish'|'done'` | Ya | `'draft'` | Status siklus hidup bab
  - `pov` | `string` | Ya | `undefined` | Tokoh sudut pandang utama (Point of View)
  - `wordGoal` | `number` | Ya | `undefined` | Target kata per bab. Papan Rencana menyimpan bilangan bulat aman nonnegatif, dengan 0 untuk target kosong.
  - `tension` | `1|2|3|4|5` | Ya | `undefined` | Field inert: tingkat tensi dramatik (1=tenang, 5=klimaks)
  - `act` | `'act-1'|'act-2a'|'act-2b'|'act-3'|'unassigned'` | Ya | `undefined` | Field inert: babak naratif bab
- **Relasi:** FK `projectId` -> `projects.id`
- **Indeks:** `++id`, `projectId`, `order`, `[projectId+listMetadata]`, `[projectId+lastModified]`.
- **Migrasi terkait:** [covering metadata v34](#f23-covering-metadata-dan-schema-v34).

---

### codex
- **Fungsi tabel:** Ensiklopedia dunia novel (*worldbuilding lore*: karakter, tempat, faksi, sihir, item, peristiwa).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `name` | `string` | Tidak | - | Nama entitas lore
  - `aliases` | `string[]` | Tidak | `[]` | Multi-entry alias untuk pencocokan konteks
  - `category` | `string` | Tidak | `'character'` | Kategori (bawaan atau slug kustom)
  - `description` | `string` | Tidak | `""` | Deskripsi umum entitas
  - `tags` | `string[]` | Tidak | `[]` | Tag klasifikasi bebas
  - `hidden` | `boolean` | Ya | `undefined` | Flag inert: disembunyikan dari ekspor, tetap masuk KB AI
  - `secret` | `string` | Ya | `undefined` | Catatan rahasia kanon yang disembunyikan dari pembaca
  - `namePalette` | `NamePalette` | Ya | `undefined` | Palet fonotaktik untuk Bengkel Nama
  - `worldStatus` | `'stub'|'partial'|'solid'` | Ya | `undefined` | Status kelengkapan entitas
  - `todo` | `string` | Ya | `undefined` | Catatan gap/TODO penulis untuk entitas ini
  - `customFields` | `CustomFieldValue[]` | Ya | `undefined` | Nilai field kustom terstruktur per kategori
  - `details` | `CodexDetail[]` | Ya | `undefined` | Detail per entri dengan izin AI dan riwayat opsional per bab
  - `factionTag` | `string` | Ya | `undefined` | Tag identitas faksi (bila entri ini adalah faksi)
  - `factionBoard` | `{x: number, y: number}` | Ya | `undefined` | Posisi koordinat kartu faksi di kanvas React Flow
- **Relasi:** FK `projectId` -> `projects.id`. `details[].revisions[].chapterId` menunjuk ke bab di proyek yang sama jika ada. Hapus bab melepaskan tautan dan menyimpan judul serta teks catatan. Catatan lepas tetap terbaca di Codex dan dikecualikan dari nilai aktif dan konteks AI.
- **Index penting:** `++id`, `projectId`, `name`, `category`, `*aliases` (multi-entry index). Detail opsional memakai record yang tersedia tanpa perubahan versi skema.
- **File migration terkait:** `src/db.ts`

### novelNotes

Dexie v39 menambahkan tabel `novelNotes` dengan indeks `projectId`. Catatan
menyimpan tautan ke bab sebagai `chapterIds`. Menghapus bab melepaskan tautan
secara atomik. Menghapus proyek juga menghapus catatannya. Cadangan mulai
format v12 menyimpan catatan, dan impor proyek memetakan ulang setiap tautan bab.

### codexCovers

- **Fungsi tabel:** Menyimpan `imageBlob` untuk varian `cover` dan `thumbnail`.
- **Relasi:** `projectId` menunjuk ke proyek pemilik dan `codexId` menunjuk
  ke entri di proyek yang sama. Indeks unik `[codexId+kind]` membatasi satu
  record per varian. Penulisan kedua varian dan entri berlangsung atomik.
- **Retensi:** Mengganti sampul menimpa pasangan sebelumnya. Penghapusan
  entri atau proyek membersihkan gambar terkait. Backup penuh membawa kedua
  varian. Impor novel memetakan `codexId` ke entri salinan.
- **Skema:** Ditambahkan pada v35. Tabel awal kosong untuk entri yang sudah ada.

### Moodboard Codex

Dexie v40 menambahkan tiga tabel yang awalnya kosong.

| Tabel | Data dan indeks |
| --- | --- |
| `moodboardImages` | Proyek, entri, urutan, keterangan, dan hash kedua varian. Indeks unik `[codexId+position]` menjaga urutan per entri. Indeks proyek membantu ekspor. Indeks hash membantu pembersihan aset. |
| `moodboardAssets` | Blob WebP dengan kunci SHA-256. Gambar besar dan thumbnail diambil dengan kunci masing-masing. Galeri dan snapshot dapat merujuk Blob yang sama. |
| `moodboardBackupAssets` | Kunci `[backupId+hash]` menautkan aset ke snapshot internal. Indeks `backupId` dan `hash` membantu retensi dan pembersihan. |

Tambah dan ganti gambar mengubah Blob dan metadata dalam satu transaksi.
Pembuatan entri dengan gambar memakai transaksi yang sama untuk entri,
sampul, dan referensi. Penghapusan gambar, entri, atau proyek melepas
metadata galeri. Blob tetap tersedia selama dirujuk oleh galeri lain atau
snapshot yang dipertahankan.

---

### bible
- **Fungsi tabel:** Aturan Story Bible proyek (nada narasi, tema, aturan sihir, pembatasan kanon).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `key` | `string` | Tidak | - | Kunci aturan (misal: "Tone", "Genre", "Rules")
  - `instruction` | `string` | Tidak | - | Petunjuk instruksi kanon untuk penulis & AI
  - `isVirtual` | `boolean` | Ya | `false` | Entri virtual/sistem
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`, `key`, `&[projectId+key]` (compound unique)
- **File migration terkait:** `src/db.ts` (v10 migrasi dedup, v11 compound unique)

---

### aiActions
- **Fungsi tabel:** Template tombol prompt AI kustom per proyek (misal: "Perdalam Dialog", "Deskripsikan Aroma").
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `label` | `string` | Tidak | - | Label nama aksi di UI
  - `prompt` | `string` | Tidak | - | Instruksi prompt kustom yang dieksekusi AI
  - `icon` | `string` | Ya | `undefined` | Nama ikon Lucide
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`, `label`
- **File migration terkait:** `src/db.ts`

---

### snapshots
- **Fungsi tabel:** Riwayat draf bab (versi cadangan manual atau otomatis pra-rewrite AI).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `chapterId` | `number` | Tidak | - | FK ke `chapters.id`
  - `content` | `string` | Tidak | - | Teks isi bab saat snapshot diambil
  - `label` | `string` | Tidak | - | Label draf (misal: "Pra-Rewrite AI", "Draf Awal")
  - `timestamp` | `number` | Tidak | `Date.now()` | Waktu pengambilan snapshot
  - `auto` | `boolean` | Ya | `false` | True bila diambil otomatis oleh jaring pengaman
- **Relasi:** FK `chapterId` -> `chapters.id`
- **Index penting:** `++id`, `chapterId`, `timestamp`
- **File migration terkait:** `src/db.ts`

---

### timeline
- **Fungsi tabel:** Peristiwa linimasa cerita kronologis dan tautan kalender dunia.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `chapterId` | `number` | Ya | `undefined` | FK ke `chapters.id` (bab tempat peristiwa terjadi)
  - `title` | `string` | Tidak | - | Judul peristiwa
  - `description` | `string` | Tidak | `""` | Deskripsi kejadian
  - `eventDate` | `string` | Ya | `undefined` | Label tanggal teks bebas ("Hari 3, Pagi")
  - `type` | `TimelineEventType` | Tidak | `'plot'` | Tipe: `'plot'|'character'|'world'|'subplot'|'reveal'|'other'`
  - `characterIds` | `number[]` | Ya | `[]` | Array ID entri Codex yang terlibat
  - `startDate` | `WorldDate` | Ya | `undefined` | Tanggal terstruktur kalender dunia kustom
  - `endDate` | `WorldDate` | Ya | `undefined` | Tanggal akhir untuk peristiwa rentang hari
  - `order` | `number` | Tidak | `0` | Urutan manual peristiwa di daftar timeline
- **Relasi:** FK `projectId` -> `projects.id`, FK opsional `chapterId` -> `chapters.id`, relasi array `characterIds` -> `codex.id`
- **Index penting:** `++id`, `chapterId`, `projectId`, `type`
- **File migration terkait:** `src/db.ts`

---

### relationships
- **Fungsi tabel:** Relasi sosial/politik dua arah atau satu arah antar entri Codex.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `sourceId` | `number` | Tidak | - | FK ke `codex.id` (entitas sumber)
  - `targetId` | `number` | Tidak | - | FK ke `codex.id` (entitas target)
  - `type` | `string` | Tidak | - | Jenis relasi (misal: "Musuh", "Keluarga", "Sekutu")
  - `description` | `string` | Ya | `undefined` | Deskripsi dinamika relasi
- **Relasi:** FK `projectId` -> `projects.id`, FK `sourceId` & `targetId` -> `codex.id`
- **Index penting:** `++id`, `projectId`, `sourceId`, `targetId`
- **File migration terkait:** `src/db.ts`

---

### errors
- **Fungsi tabel:** Log error dan peringatan aplikasi untuk diagnostik lokal.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `message` | `string` | Tidak | - | Pesan error
  - `stack` | `string` | Ya | `undefined` | Stack trace error
  - `timestamp` | `number` | Tidak | `Date.now()` | Waktu pencatatan
  - `type` | `'error'|'warning'|'info'` | Tidak | `'error'` | Tingkat keparahan
  - `source` | `string` | Ya | `undefined` | Modul asal error
  - `metadata` | `any` | Ya | `undefined` | Payload informasi tambahan
- **Relasi:** Tidak ada (global per instansi DB).
- **Index penting:** `++id`, `timestamp`, `type`
- **File migration terkait:** `src/db.ts`

---

### backups
- **Fungsi tabel:** Arsip cadangan rolling internal aplikasi (JSON atau gzip terkompresi).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `timestamp` | `number` | Tidak | - | Waktu pembuatan backup
  - `data` | `string | Uint8Array` | Tidak | - | String JSON atau byte array gzip terkompresi
  - `size` | `number` | Tidak | - | Ukuran payload dalam byte
  - `compressed` | `boolean` | Ya | `false` | True bila data dikompresi gzip
  - `kind` | `'auto'|'pre-restore'` | Ya | `'auto'` | Jenis titik pulih
- **Relasi:** Tidak ada (menyimpan cadangan multi-proyek).
- **Index penting:** `++id`, `timestamp`
- **File migration terkait:** `src/db.ts` (v12)

---

### chatSessions
- **Fungsi tabel:** Sesi percakapan interaktif dengan AI Studio, Scribble, atau Lokakarya.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `chapterId` | `number` | Ya | `undefined` | FK ke `chapters.id` (sesi terikat bab)
  - `archivedChapterTitle` | `string` | Ya | `undefined` | Judul bab asal untuk sesi Nova Editor yang diarsipkan saat bab dihapus
  - `activeChapterId` | `number` | Ya | `undefined` | Bab yang sedang dibuka saat chat berlangsung
  - `title` | `string` | Tidak | - | Judul sesi percakapan
  - `maxOutputTokens` | `number` | Opsional | 4096 | Batas keluaran per permintaan Diskusi AI, termasuk kelanjutan.
  - `messages` | `ChatMessage[]` | Tidak | `[]` | Riwayat pesan. `requestSnapshot` opsional menyimpan judul dan teks konteks bab serta hasil ekspansi dan nama lampiran manual.
  - `draft` | `ChatSessionDraft` | Ya | `undefined` | Teks, ID Codex proyek yang sama, dan revisi draf. Field opsional ini memakai record yang tersedia. Transaksi penyimpanan pertanyaan mengosongkan revisi yang dikirim.
  - `workshopDraft` | `WorkshopDraft` | Ya | `undefined` | Nama, kategori, deskripsi, alias, dan tag draf entri yang dibuka lewat ID sesi
  - `workshopAutoFill` | `boolean` | Ya | `true` untuk draf baru | Pilihan pengisian otomatis yang mengikuti sesi pembuatan entri saat sesi ditautkan ke Codex
  - `workshopSourceQuote` | `string` | Ya | `undefined` | Salinan kutipan yang dibawa dari Diskusi AI
  - `lastMessageAt` | `number` | Tidak | `Date.now()` | Timestamp pesan atau aktivitas draf Lokakarya terakhir
  - `mode` | `SessionMode` | Ya | `'brainstorm'` | Mode: `'prose-review'|'plot-check'|'brainstorm'`
  - `smartAutoEnabled` | `boolean` | Ya | `true` | Otomatis injeksi konteks relevan
  - `kind` | `'studio'|'scribble'|'workshop'` | Ya | `'studio'` | Jenis workspace chat
  - `workshopKey` | `string` | Ya | `undefined` | Kunci entri Lokakarya `entry:<id>` atau kunci literal untuk pintasan dari Diskusi AI dan Scribble
- **Relasi:** `projectId` menunjuk ke proyek, `chapterId`, `activeChapterId`, dan `draft.attachedChapterIds[]` ke bab, serta `draft.attachedCodexIds[]` ke entri Codex di proyek sesi. Penghapusan sumber melepas lampiran dari draf. Cuplikan yang sudah masuk riwayat disimpan sebagai teks.
- `draft.workshopReferences[]` menyimpan lampiran pesan Lokakarya. ID entri
  dan bab menunjuk ke proyek yang sama. Kutipan membawa revisi bab asal.
- `messages[].requestSnapshot.chapterReferences[].chapterId` menautkan
  cuplikan Nova Codex ke bab asal jika tersedia. Penghapusan bab melepas ID
  sambil mempertahankan judul dan cuplikan yang dikirim.
- Nova dapat menyimpan beberapa record `kind: 'scribble'` dalam satu lingkup.
  Nova Editor memakai `projectId` dan `chapterId`. Nova Codex memakai
  `projectId` dengan `chapterId` kosong. Sesi lama tanpa `kind` yang berjudul
  dengan akhiran `Scribble` tetap dikenali. Pembuatan sesi awal berlangsung
  dalam transaksi agar dua pembukaan panel bersamaan memakai record yang sama.
- **Index penting:** `++id`, `projectId`, `chapterId`, `activeChapterId`, `lastMessageAt`
- **File migration terkait:** `src/db.ts` (v11, v13, v14)

---

### embeddings
- **Fungsi tabel:** Cache vektor embedding semantik entri Codex untuk pencocokan RAG lokal.
- **Kolom:**
  - `id` | `string` | Tidak | - | Primary key (`projectId_codexId`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `codexId` | `number | string` | Tidak | - | FK ke `codex.id`
  - `contentHash` | `string` | Tidak | - | Hash MD5/SHA teks entri untuk deteksi perubahan
  - `embedding` | `Float32Array` | Tidak | - | Vektor dense 384-dimensi MiniLM
  - `lastUpdated` | `number` | Tidak | - | Waktu pembaharuan vektor
- **Relasi:** FK `projectId` -> `projects.id`, FK `codexId` -> `codex.id`
- **Index penting:** `id` (primary key unik teks), `projectId`, `codexId`
- **File migration terkait:** `src/db.ts` (v16)

---

### aiUsageLogs
- **Fungsi tabel:** Log penggunaan kuota token, biaya, dan performa cache prompt AI per-aksi.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `timestamp` | `number` | Tidak | `Date.now()` | Waktu eksekusi aksi
  - `promptTokens` | `number` | Tidak | `0` | Jumlah token prompt input
  - `completionTokens` | `number` | Tidak | `0` | Jumlah token output model
  - `totalTokens` | `number` | Tidak | `0` | Total token keseluruhan
  - `cachedTokens` | `number` | Ya | `0` | Jumlah token yang terlayani dari prompt cache provider
  - `provider` | `string` | Tidak | - | Nama provider (misal: "google", "claude")
  - `model` | `string` | Tidak | - | Nama model yang digunakan
  - `actionType` | `string` | Tidak | - | Tipe aksi (misal: "rewrite", "chat", "summarize")
- **Relasi:** Tidak ada (log analitik global).
- **Index penting:** `++id`, `timestamp`, `provider`, `actionType`
- **File migration terkait:** `src/db.ts` (v17)

---

### codexCategories
- **Fungsi tabel:** Definisi kategori kustom Codex yang dibuat oleh pengguna (slug, label, ikon, warna, dan field template).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `slug` | `string` | Tidak | - | Pengenal unik kategori dalam proyek (tidak boleh berubah)
  - `label` | `string` | Tidak | - | Label nama kategori di UI
  - `icon` | `string` | Tidak | - | Nama ikon dari registry kategori
  - `color` | `string` | Tidak | - | Nama warna dari registry kategori
  - `order` | `number` | Tidak | `0` | Urutan tampilan di tab/filter
  - `fields` | `CategoryFieldDef[]` | Ya | `[]` | Skema field kustom yang wajib diisi entri kategori ini
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`, `slug`, `&[projectId+slug]` (compound unique)
- **File migration terkait:** `src/db.ts` (v19)

---

### sceneEmbeddings
- **Fungsi tabel:** Vektor embedding potongan (*chunks*) naskah bab untuk fitur Pencarian Semantik adegan.
- **Kolom:**
  - `id` | `string` | Tidak | - | Primary key (`${projectId}_${chapterId}_${chunkIndex}`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `chapterId` | `number` | Tidak | - | FK ke `chapters.id`
  - `chunkIndex` | `number` | Tidak | - | Indeks urutan potongan dalam bab
  - `contentHash` | `string` | Tidak | - | Hash teks chunk untuk pembaruan inkremental
  - `snippet` | `string` | Tidak | - | Cuplikan teks prosa untuk pratinjau hasil
  - `embedding` | `Float32Array` | Tidak | - | Vektor dense representasi makna teks
  - `lastUpdated` | `number` | Tidak | - | Timestamp pembuatan embedding
- **Relasi:** FK `projectId` -> `projects.id`, FK `chapterId` -> `chapters.id`
- **Indeks:** `id` (primary key teks), `projectId`, `chapterId`, `[projectId+chapterId]`, `[projectId+id]`.
- **Migrasi terkait:** `src/db.ts` (v20 dan v34).

---

### plotPromises
- **Fungsi tabel:** Pelacak janji plot (*Chekhov's Gun* / *Foreshadowing*) dan hubungannya ke pengungkapan (*payoff/reveal*).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `title` | `string` | Tidak | - | Judul janji cerita / elemen misteri
  - `description` | `string` | Ya | `undefined` | Detail janji atau ramalan
  - `codexId` | `number` | Ya | `undefined` | FK ke `codex.id` (entitas yang menjadi janji)
  - `keywords` | `string[]` | Ya | `[]` | Kata kunci pelacak teks naskah untuk janji non-entitas
  - `plantedChapterId` | `number` | Ya | `undefined` | FK ke `chapters.id` tempat janji pertama kali ditebar
  - `payoffCodexId` | `number` | Ya | `undefined` | FK ke `codex.id` (entitas rahasia yang terbayar oleh janji ini)
  - `expectedBy` | `string` | Ya | `undefined` | Catatan target bab atau waktu terbayar
  - `importance` | `'high'|'medium'|'low'` | Ya | `'medium'` | Tingkat pentingnya janji
  - `status` | `'open'|'paid'|'abandoned'` | Tidak | `'open'` | Status penyelesaian janji
  - `createdAt` | `number` | Tidak | `Date.now()` | Timestamp pembuatan
  - `updatedAt` | `number` | Tidak | `Date.now()` | Timestamp pembaruan
- **Relasi:** FK `projectId` -> `projects.id`, FK opsional `codexId` -> `codex.id`, `plantedChapterId` -> `chapters.id`, `payoffCodexId` -> `codex.id`
- **Index penting:** `++id`, `projectId`, `codexId`
- **File migration terkait:** `src/db.ts` (v21)

---

### glossary
- **Fungsi tabel:** Glosarium istilah non-nama khusus dunia fiksi yang wajib konsisten ejaannya.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `term` | `string` | Tidak | - | Ejaan baku/resmi istilah
  - `definition` | `string` | Ya | `undefined` | Arti/definisi istilah
  - `variants` | `string[]` | Ya | `[]` | Daftar varian salah yang sengaja dibendera oleh detektor
  - `category` | `string` | Ya | `undefined` | Kategori istilah (misal: "satuan", "pangkat")
  - `createdAt` | `number` | Tidak | `Date.now()` | Timestamp pembuatan
  - `updatedAt` | `number` | Tidak | `Date.now()` | Timestamp pembaruan
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`
- **File migration terkait:** `src/db.ts` (v25)

---

### maps
- **Fungsi tabel:** Koleksi gambar peta dunia yang diunggah penulis untuk kanvas Atlas.
- **Backup F03/F04:** Skema tabel tetap v33. `imageDataUrl`, `imageAssetId`, dan `imageMissing` hanya milik representasi backup v8, dilepas sebelum insert. Auto internal mencocokkan hash gambar live; snapshot pra-restore menyimpan gambar penuh. Restore tidak clear workspace bila aset yang dibutuhkan atau snapshot pengaman gagal. Lihat [format backup](backup-format.md) untuk kompatibilitas legacy, validasi relasi, dan batas input.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `name` | `string` | Tidak | - | Nama peta (misal: "Benua Aethoria", "Ibukota")
  - `imageBlob` | `Blob` | Tidak | - | Objek Blob binary gambar peta di IndexedDB
  - `width` | `number` | Tidak | - | Dimensi lebar asli piksel
  - `height` | `number` | Tidak | - | Dimensi tinggi asli piksel
  - `createdAt` | `number` | Tidak | `Date.now()` | Timestamp unggah
  - `scale` | `{ distanceUnit: string, ratioToRelative: number }` | Ya | `undefined` | Kalibrasi skala jarak nyata
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`
- **File migration terkait:** `src/db.ts` (v32)

---

### mapMarkers
- **Fungsi tabel:** Titik penanda (pin), batas wilayah (poligon area), dan rute lurus atau melengkung di atas peta Atlas.
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `mapId` | `number` | Tidak | - | FK ke `maps.id` (peta pemilik)
  - `kind` | `'pin'|'area'|'route'` | Tidak | `'pin'` | Bentuk penanda
  - `geometry` | `MapPoint | RoutePoint[]` | Tidak | - | Koordinat relatif `0–1` (`{x, y}`). Titik area dan rute dapat menyimpan `pointId`. Titik area dapat menyimpan `sharp`, dan titik rute dapat menyimpan `visible`, `name`, serta satu referensi `pinId` atau `codexId`
  - `codexId` | `number` | Ya | `undefined` | FK ke `codex.id` (entitas yang ditautkan)
  - `title` | `string` | Ya | `undefined` | Judul bebas bila tidak ditautkan ke Codex
  - `note` | `string` | Ya | `undefined` | Catatan lokasi bebas
  - `color` | `string` | Ya | `undefined` | Kode hex warna penanda
  - `createdAt` | `number` | Tidak | `Date.now()` | Timestamp pembuatan
  - `linkedMapId` | `number` | Ya | `undefined` | FK ke `maps.id` untuk penanda portal sub-peta
  - `meta` | `Record<string, any>` | Ya | `undefined` | Metadata area dan rute, termasuk `areaStyle`, `routeStyle`, `importantLocations` (`{ pinId, role }[]`), `speedProfileId`, dan `showIntermediatePoints`
- **Relasi:** FK `projectId` -> `projects.id`, FK `mapId` -> `maps.id`, FK opsional `codexId` dan `geometry[].codexId` -> `codex.id`, `linkedMapId` -> `maps.id`, serta `geometry[].pinId` dan `meta.importantLocations[].pinId` -> pin pada peta dan proyek yang sama
- **Index penting:** `++id`, `projectId`, `mapId`, `codexId`
- **File migration terkait:** `src/db.ts` (v32, v36, v37, v38)

Nilai `meta.routeStyle` opsional. Rute lama memakai `straight`.
Jika `meta.showIntermediatePoints` kosong, rute lurus menampilkan titik
antara dan rute melengkung menampilkan titik awal dan akhir.
Operasi edit menerapkan perubahan metadata ke record terkini dalam transaksi.
Pada v36, titik lama memperoleh ID stabil saat pertama kali geometri disimpan.
Penyisipan, penghapusan, dan pemindahan memakai ID tersebut. Perpindahan pin
menyimpan koordinat pin dan titik tertaut dalam satu transaksi. Penghapusan
pin atau Codex melepas referensinya sambil mempertahankan koordinat titik.
Pada v37, area lama memakai batas lurus. Edit titik area memberi ID
stabil saat pertama kali geometri disimpan. Sudut tegas mengikuti ID titik
ketika titik lain disisipkan atau dihapus.
Pada v38, peran lokasi penting disimpan per area dan pin. Penulisan satu
peran memakai metadata terkini dalam transaksi. Penghapusan atau pemindahan
pin ke peta lain melepas relasinya.

---

### continuityTriage
- **Fungsi tabel:** Status triase temuan kontinuitas (apakah temuan diabaikan/disembunyikan oleh penulis).
- **Kolom:**
  - `id` | `number` | Ya (auto-increment) | auto | Primary key (`++id`)
  - `projectId` | `number` | Tidak | - | FK ke `projects.id`
  - `findingId` | `string` | Tidak | - | ID unik deterministik temuan kontinuitas
  - `status` | `'dismissed'|'acknowledged'` | Tidak | `'dismissed'` | Status triase
  - `timestamp` | `number` | Tidak | `Date.now()` | Waktu penandaan
- **Relasi:** FK `projectId` -> `projects.id`
- **Index penting:** `++id`, `projectId`, `findingId`
- **File migration terkait:** `src/db.ts` (v33)

## Impor Identitas Triage dan Workshop (F10)

Schema v33 tidak berubah. Transaksi importProjectData kini mencakup continuityTriage. ID timeline/relationships dikumpulkan dari hasil bulkAdd untuk remap findingId, selain chapterIdMap/codexIdMap/mapIdMap. Primary key triage lama dilepas, projectId diganti, status/timestamp dipertahankan. workshopKey entry:<id> mengikuti ID Codex baru; teks chat tetap literal. Format findingId yang tidak dikenal membatalkan seluruh transaksi, sedangkan finding lama dengan target yang sudah hilang dibuang. Tidak memodifikasi proyek sumber atau tabel proyek lain.

## Versi Konten Ringkasan (F29)

Chapter.summarySourceHash?: string adalah field JSON inert SHA-256 (64 hex), tanpa indeks atau migrasi v33. Ikut collect/restore/import seperti metadata Chapter lainnya dan divalidasi schema backup. summaryUpdatedAt mencatat lastModified sumber yang berhasil dirangkum. Conditional commit membandingkan record aktual dalam transaksi; edit saat request berlangsung tidak menghasilkan summary stale yang dianggap fresh. Legacy tanpa hash diregenerasi ketika pemicu auto-summary berikutnya berjalan.

## F23: covering metadata dan schema v34

Versi 10-33 tidak diubah. v34 menambah indeks chapters [projectId+listMetadata]
dan [projectId+lastModified], serta sceneEmbeddings [projectId+id]. listMetadata
adalah tuple turunan [order,title,status,countWords,lastModified]; bukan tabel
baru atau FK. `Collection.modify()` menghitung tuple dari HTML per bab. Pada
Dexie yang terkunci di proyek ini, metode itu mengumpulkan primary key lalu
membaca record per batch 200, tanpa `toArray()` seluruh manuskrip. Teks, status,
dan urutan asli dipertahankan.

Hooks creating/updating di AetherScribeDB menjaga tuple pada transaksi yang sama
dengan insert/update/put/bulkPut. Generated ID dibaca dari primary key cursor,
bukan dimasukkan ke tuple sebelum ID tersedia. Update tanpa perubahan content
memakai count lama; import/restore yang membuat record menghitung ulang dari HTML,
termasuk jika file membawa metadata palsu. Unknown metadata tidak dipercaya.

Delete/clear dan rollback otomatis menghapus/mengembalikan index key bersama
record. Hook membangun ulang tuple setelah impor atau restore. Ekspor sejak
DB06 melepas tuple dari bentuk serialisasi bab. Format backup tetap v8 dan
cadangan lama yang membawa tuple tetap diterima.

readChapterList hanya membaca index key, bukan record HTML. readLatestChapterModified
mengambil satu key tertinggi pada proyek. Scene search memakai getAll keyset batch
256 dalam transaksi readonly untuk snapshot/order yang konsisten. Lihat laporan
[performa F23](reports/benchmarks/f23.md) untuk angka, overhead index/tulis, batas dan tes.
Migrasi membutuhkan ruang untuk indeks tambahan; kegagalan transaksi tidak boleh
memicu clear database. Penulisan harus melalui instance Dexie aplikasi agar hook
berlaku; raw fixture native wajib menyediakan tuple yang valid.


## Bootstrap proyek atomik (L02)

ensureDefaultProject membaca keberadaan proyek dan membuat projects/chapters/bible
awal dalam satu transaksi readwrite. Pemanggilan bersamaan (termasuk StrictMode)
tidak membuat proyek ganda; kegagalan salah satu insert membatalkan semuanya.
Data proyek yang sudah ada tetap dipilih lewat lastOpened. Tidak mengubah schema
v34, migrasi lama atau membersihkan duplikat historis otomatis.
Jika bootstrap menolak, **Coba lagi** menjalankan percobaan baru. Koneksi
Dexie dibuka kembali jika diperlukan. Satu percobaan UI memakai satu janji
transaksi meski React StrictMode menjalankan ulang efek.
Tes browser dimulai dari IndexedDB kosong atau schema historis v17/v33 sebelum
React dimuat; lihat [bukti L02](reports/audits/2026-11-15-l02-installation.md).

## Validasi penulisan dan kebijakan relasi (DB03)

Layanan memvalidasi field runtime yang ditulis. Input pembuatan memerlukan
nilai wajib dan menerima ID dari Dexie. Patch memvalidasi field yang diberikan
dan menjaga identitas record serta kepemilikan proyek. Field opsional dapat
dilepas dengan `undefined`. Referensi baru harus menunjuk ke record yang ada
di proyek yang sama. Pemeriksaan dan penulisan berbagi transaksi IndexedDB.

| Induk yang dihapus | Anak yang dihapus | Referensi yang dilepas |
| --- | --- | --- |
| Proyek | Record milik proyek, termasuk snapshot yang babnya teridentifikasi | Tautan lama dari proyek lain ke bab, Codex, dan peta yang ikut terhapus |
| Bab | Snapshot milik bab dan embedding adegan | Tautan bab pada timeline, sesi dan draf AI, janji plot, catatan novel, dan riwayat detail Codex. Catatan, percakapan, dan teks revisi tetap tersedia. |
| Entri Codex | Relasi dengan ujung pada entri tersebut, embedding entri, sampul, thumbnail, dan metadata Moodboard | Peserta timeline, penanda dan titik rute, janji plot, serta referensi Codex pada draf AI. Percakapan lokakarya yang kehilangan entri asal menjadi sesi Studio. |
| Peta | Penanda yang memakai peta tersebut sebagai induk | Portal dari penanda yang masih ada. |
| Pin Atlas | Record pin | Referensi pin pada titik rute dan daftar lokasi penting area dilepas dalam transaksi yang sama. |
| Kategori Codex kustom | Definisi kategori | Entri dengan slug itu di proyek yang sama pindah ke kategori `other`. Field dan deskripsi entri dipertahankan |

Snapshot hanya dapat dipulihkan atau dihapus melalui bab pemiliknya. Hasil
embedding yang terlambat tiba akan dilewati bila induknya hilang atau berada di
proyek lain. Tautan berupa label, slug kategori, dan ID profil kecepatan bersifat
metadata. Validasi file cadangan dan pemetaan ID impor tetap berlaku pada jalur
masing-masing.

**Pengaturan → Data & Cadangan → Periksa Relasi Data** menjalankan pemeriksaan
baca-saja atas semua proyek. Laporan menampilkan tabel, ID record, dan field
untuk referensi invalid, hilang, atau lintas proyek, termasuk pada cache turunan.
Data lama tetap dapat dibaca. Patch yang tidak menyentuh tautan lama tetap
diterima, dan snapshot yatim yang tidak dapat diatribusikan ke proyek yang
dihapus dipertahankan. Pemeriksaan ini tidak memodifikasi data atau skema.

## Katalog tabel dan kebijakan data (DB04)

[Katalog tabel Dexie](../src/lib/tableCatalog.ts) mencatat setiap tabel beserta
jenis, cakupan, relasi, retensi, ekspor, impor proyek, pemulihan, dan penghapusan
proyek. Tes mencocokkan katalog dengan tabel Dexie dan memeriksa indeks
`projectId` untuk tabel yang disaring melalui indeks tersebut.

| Data | Ekspor dan impor proyek | Pemulihan workspace dan penghapusan proyek |
| --- | --- | --- |
| Tabel data utama, termasuk `novelNotes` | Masuk ekspor. Impor menetapkan ID baru dan memetakan ulang relasi. | Diganti saat pemulihan. Record proyek dihapus sesuai aturan relasi. |
| `maps` | File dan Drive memuat gambar lengkap. Cadangan otomatis internal menyimpan referensi hash. | Blob disiapkan sebelum transaksi pemulihan. Penghapusan peta menangani penanda dan portal. |
| `codexCovers` | File dan Drive memuat sampul dan thumbnail. Cadangan otomatis internal menyimpan referensi hash. | Pasangan gambar dipulihkan dalam transaksi yang sama dengan entri. Impor novel memetakan `codexId`. |
| `moodboardImages` | Arsip biner membawa metadata dan hash aset. Impor memetakan ID entri dan proyek. | Metadata galeri diganti saat pemulihan dan dihapus bersama proyek pemilik. |
| `moodboardAssets` | Arsip biner membawa Blob WebP yang dirujuk metadata. Pemulihan dan impor menyimpan aset berdasarkan hash. | Blob dipertahankan selama dirujuk oleh galeri atau cadangan internal. |
| `moodboardBackupAssets` | Tautan aset ke cadangan internal berlaku di workspace asal dan dikecualikan dari ekspor serta impor. | Tautan aset ke cadangan internal dipertahankan saat pemulihan workspace. Retensi cadangan menghapus tautan milik cadangan yang dipangkas. |
| `embeddings`, `sceneEmbeddings` | Dikecualikan dan dibangun ulang sesuai kebutuhan. | Dibersihkan saat pemulihan atau bersama proyek pemilik. |
| `backups`, `errors`, `aiUsageLogs` | Dikecualikan dari ekspor dan impor. | Riwayat lokal dipertahankan saat pemulihan dan penghapusan proyek. |

Urutan tabel lama dipertahankan saat tabel ekspor ditambahkan. Kebijakan di
katalog membentuk daftar tabel ekspor, impor, pemulihan, dan penghapusan proyek.
[Pemetaan impor](../src/lib/importRemap.ts) menangani ID dan referensi dalam
record. [Layanan penghapusan](../src/services/entityDeletion.ts) menangani
pembersihan relasi. Pengolahan aset Moodboard memakai
[jalur aset khusus](../src/services/moodboardOperations.ts).
Simpan kebijakan tabel baru di katalog bersama perubahan skemanya dan lengkapi
jalur remap jika tabel ikut impor proyek.

`AetherScribeHandles.kv` adalah object store IndexedDB terpisah yang menyimpan
handle folder backup lokal. Handle bertahan sampai dihapus atau diganti,
serta dikecualikan dari ekspor, impor, pemulihan workspace, dan penghapusan proyek.

## Kontrak akses bab dan riwayat versi (DB05)

Layanan bab dan snapshot menggunakan [kontrak penyimpanan bab](../src/lib/chapterStorage.ts).
[Adapter Dexie](../src/adapters/dexieChapterStorage.ts) menangani indeks,
transaksi, dan kegagalan penyimpanan. Daftar bab dan statistik kata tetap
membaca metadata dari indeks v34 tanpa memuat HTML. Kegagalan dari IndexedDB atau
Dexie dipetakan ke `ChapterStorageError` dengan jenis `quota` atau `failed`.

- `transact(scope, work)` memberikan repository sesuai operasi. Scope `history`
  mencakup bab dan snapshot untuk penggantian teks serta pemulihan versi. Scope
  `create` mencakup pemeriksaan proyek induk. Scope `remove` mencakup pembersihan
  referensi bab dan pengurutan ulang dalam transaksi yang sama. Reload editor dan
  notifikasi penghapusan berjalan setelah transaksi berhasil.
- `observe(query)` mengirim hasil awal dan menghitung ulang kueri yang terpengaruh
  oleh perubahan tersimpan. Adapter memakai Dexie live query, termasuk perubahan
  dari tab lain pada origin yang sama. [Hook React](../src/hooks/useChapterQueries.ts)
  melepas langganan saat ID berubah atau komponen ditutup. Editor aktif memuat
  isi awal saat membuka bab dan memuat ulang setelah pemulihan atau penggantian
  teks melalui editor bridge.
- Penulisan isi bab menaikkan `lastModified` untuk membedakan revisi meski jam
  perangkat belum maju. **Lanjutkan menulis** memakai nilai ini untuk memastikan
  posisi dari preferensi browser masih cocok dengan isi bab yang dibuka.
- Kontrak ini mencakup bab dan riwayat versi. Bootstrap proyek, impor/pemulihan
  cadangan, dan validasi referensi dari domain lain tetap memakai transaksi Dexie
  masing-masing. Versi skema dan format cadangan mengikuti definisi aktif
  di [Dexie](../src/db.ts) dan [format cadangan](backup-format.md).

## Kontrak data dan evolusi skema (DB06)

Bab menjadi cakupan pertama karena bentuk record IndexedDB berbeda dari data
yang dibutuhkan editor dan cadangan.

| Bentuk | Kontrak |
| --- | --- |
| `Chapter` | Bentuk domain. ID bisa belum ada saat menyiapkan bab. Adapter DB05 mengembalikan isi dan metadata penulis. |
| `ChapterCreateInput` / `ChapterPatch` | Input layanan DB03. ID dibuat saat insert, dan patch hanya memvalidasi field yang disertakan. |
| `ChapterRecord` | Record Dexie dengan ID dan `listMetadata` turunan untuk covering index v34. Migrasi dan hook penulisan mengisi tuple. |
| `ChapterExportRecord` | DTO JSON dengan ID sumber untuk restore atau remap relasi ketika mengimpor novel. Isinya mencakup metadata penulis. |

`status` yang absen dibaca sebagai `outline` pada daftar bab. Record bab
tetap dapat memiliki status absen. `tension` yang absen berarti otomatis dan
`act` yang absen berarti bab belum masuk babak. Ketiadaan metadata ringkasan,
termasuk hash sumber, tetap dipertahankan. Gunakan default pembacaan tanpa
menulisnya kembali bila nilai lama sudah punya makna. Pada patch, field
opsional yang tidak dikirim dipertahankan, sedangkan `undefined` eksplisit
menghapus nilainya. Field inti bab pada cadangan tetap tunduk pada validasi
struktur dan relasi. Cadangan historis dengan `listMetadata` diverifikasi
terhadap checksum asli sebelum tuple dilepas dan dibangun ulang.

Untuk perubahan berikutnya:

1. Identifikasi bentuk record yang sudah beredar. Tentukan field wajib,
   perbedaan antara absen dan nilai eksplisit, default saat membaca, serta
   penanganan data legacy yang tidak memenuhi kontrak baru. Perbarui validator
   penulisan, cadangan, dan kebijakan tabel bila relevan.
2. Gunakan skema yang ada untuk field opsional non-indeks jika default saat
   membaca cukup. Tambahkan versi berikutnya untuk perubahan tabel, indeks,
   atau backfill yang harus persist. Pertahankan blok versi yang sudah dirilis.
3. Kerjakan transformasi di transaksi upgrade. Gunakan cursor atau batch untuk
   tabel besar, batasi jumlah record besar yang ditahan, dan ukur waktu serta
   puncak memori pada fixture sintetis representatif sebelum rilis. Hindari
   operasi jaringan atau kerja async di luar IndexedDB selama transaksi.
   Biarkan error membatalkan transaksi. Penanganan gagal buka harus tetap
   menampilkan isu dan mempertahankan database untuk percobaan ulang.
4. Uji instalasi kosong dan migrasi dari versi historis yang terpengaruh.
   Simpan definisi fixture terpisah dari skema terkini. Periksa isi, ID, relasi,
   dan indeks sebelum/sesudah migrasi. Injeksi kegagalan setelah sebagian write
   selesai untuk memeriksa rollback perubahan data dan skema, lalu coba ulang.
   Gunakan browser nyata untuk perilaku upgrade dan koordinasi antartab.

Fixture Chromium di [installationFixture.ts](../e2e/installationFixture.ts)
mewakili v17 sebelum klasifikasi sesi lama dan v33 sebelum covering index.
Skenario gagal membatalkan transaksi native sesudah write bab pertama berhasil
dan memeriksa bahwa bahkan backfill sesi v18 ikut rollback. DB06 mempertahankan
skema v34 dan jalur upgrade yang sudah dirilis. Baseline working set kueri
tersedia pada [pengukuran F23](reports/benchmarks/f23.md).
