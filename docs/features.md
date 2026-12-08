# Katalog Fitur — AetherScribe

Referensi fitur AetherScribe, file implementasi, tabel database, dan kontrak teknis.
Penghapusan istilah glosarium, janji plot, peristiwa linimasa, hubungan karakter, isi kolom Story Bible, dan cache semantik memakai dialog aplikasi dengan fokus awal pada **Batal**. Konfirmasi juga berlaku saat menghapus snapshot, hubungan dari detail Codex, deklarasi hubungan faksi, dan penanda Atlas.


---

## Editor Manuskrip (TipTap 3)

Pemulihan langsung dari kartu Riwayat Versi meminta persetujuan di dialog aplikasi sebelum menyimpan snapshot pengaman dan mengganti naskah.
- **Deskripsi:** Editor kaya fitur berbasis TipTap 3 yang dioptimalkan untuk penulisan novel panjang dengan penghitung kata langsung, mode fokus, dan jaring pengaman autosave anti kehilangan data.
- **File terkait:** `src/features/editor/components/NovelEditor.tsx`, `src/features/editor/components/EditorToolbar.tsx`, `src/features/editor/hooks/useEditorSave.ts`, `src/features/editor/editorBridge.ts`, `src/hooks/useGlobalEvents.ts`
- **Tabel DB:** `chapters`, `snapshots`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Seluruh paket `@tiptap/*` WAJIB dipin tepat ke versi `3.22.5`. Autosave memakai debounce 1,5 detik; flush membaca HTML terbaru termasuk konten kosong. `flushActiveEditor(): Promise<void>` hanya resolve setelah update tepat satu bab, dan reject pada error DB, ID invalid, atau update nol baris. Tanpa editor aktif, flush tetap no-op.
- **Penanganan gagal simpan (F05):** Status menjadi `Gagal menyimpan`, draft tetap di editor, dan reload melalui bridge ditolak sampai save berhasil. Find & Replace membatalkan penggantian/snapshot/reload ketika flush gagal; klik ulang mencoba flush lagi. Edit berikutnya juga mencoba autosave kembali. Timer status sukses sebelumnya tidak boleh menghapus pesan kegagalan. Rejection autosave dan lifecycle ditangani agar tidak menjadi unhandled rejection.
- **Lifecycle:** `pagehide` dan `visibilitychange` mencoba flush, tetapi penyelesaian IndexedDB saat browser menutup halaman tidak dijamin. Pembaruan skema dari koneksi lain hanya menutup DB dan memuat ulang setelah flush sukses; kegagalan mempertahankan tab/koneksi dan menampilkan pesan. Menutup paksa tab setelah save gagal tetap dapat menghilangkan draft yang hanya ada di memori.
- **Verifikasi F05:** Tes hook, Find & Replace, dan penanganan versi memakai fixture terisolasi. Skenario simpan, retry dan perilaku antartab tercantum di [panduan pengujian](testing.md#inventaris-alur-kritis).
- **Ganti di Seluruh Naskah** memindai bab tersimpan di Web Worker. Kueri
  atau opsi baru menonaktifkan penggantian sampai pratinjau baru selesai.
  Cuplikan dan penggantian memakai batas node teks HTML yang sama. Tindakan
  ganti menyimpan edit tertunda dan membuat snapshot bab yang berubah.

---

## Penulisan Draf Bab dengan AI

- **Tulis Poin Ini** menghasilkan satu bagian berdasarkan poin rencana yang dipilih. **Tulis Semua Poin** memproses seluruh poin secara berurutan; hasil poin sebelumnya langsung masuk ke draf dan menjadi sambungan untuk poin berikutnya. Panel penulisan tampil di area Editor pada desktop dan ponsel. Jika keluaran model terpotong karena batas token, bagian parsial tetap dimasukkan dan proses berurutan berhenti pada poin itu agar penulis dapat melanjutkannya secara terarah.
- Konteks penulisan memakai penyusun konteks AI yang sama dengan fitur lain: Story Bible, Codex, relasi, serta pemilihan lore relevan. Pemanggil juga menyertakan ringkasan maksimal delapan bab terdahulu, akhir bab sebelumnya, cuplikan awal (1.800 karakter) dan akhir (5.000 karakter) draf aktif, serta urutan seluruh poin rencana bab. Ringkasan AI yang sumber babnya sudah berubah tidak dikirim sampai diperbarui; ringkasan manual tetap dipakai. Ringkasan diperlakukan sebagai referensi padat, bukan pengganti teks naskah atau catatan kanon.
- Jika indeks semantik naskah sudah pernah dibangun, fitur mencari hingga 40 kandidat cuplikan adegan yang relevan **hanya dari bab aktif** melalui indeks database gabungan proyek+ bab, sehingga tidak perlu memindai vektor bab lain dan adegan serupa dari bab lain tidak menggeser kandidat bab ini keluar dari top-K (maksimal enam cuplikan dipakai). Pencarian tidak memulai unduhan model jika indeks belum ada; kegagalan pencarian tidak menghentikan penulisan. Indeks diperbarui otomatis setelah simpan jika fitur indeks semantik pernah diaktifkan. Cuplikan indeks yang tidak lagi muncul persis di teks bab aktif dibuang sebagai data usang; awal dan akhir draf tetap dikirim langsung. Query pencarian mengambil sampel dari bagian awal draf (maks. 1.000 karakter), akhir draf (1.400 karakter), dan poin aktif (600 karakter), agar detail pembuka tidak terbuang pada bab panjang.
- Instruksi kontinuitas menempatkan draf yang ada sebagai sumber utama, mengikuti perubahan keadaan paling akhir, membedakan fakta narator dari pengetahuan tokoh, dan memperlakukan cuplikan semantik sebagai petunjuk yang harus diperiksa terhadap urutan kejadian. Jika keadaan tidak pasti, AI diarahkan untuk tidak mengarang detail spesifik.
- Hasil ditambahkan ke posisi akhir naskah, bukan mengganti isi bab. Sebelum penambahan pertama pada bab yang sudah berisi teks, aplikasi wajib membuat snapshot otomatis. Jika snapshot gagal, penulisan dibatalkan. Dalam mode semua poin, bagian yang sudah berhasil ditulis tetap dipertahankan jika permintaan berikutnya gagal.
- Fitur ini tidak memperbarui Codex, Story Bible, relasi, atau kanon secara otomatis. Penulis tetap memutuskan apakah fakta baru perlu dicatat.
- **File:** `src/features/editor/components/ChapterDraftWriter.tsx`, `src/services/ai/chapterDraft.ts`, `src/services/ai/chapterDraft.test.ts`, integrasi di `src/features/editor/components/NovelEditor.tsx`.

## Kontrak editor dan analitik naskah

- Undo dan Redo tetap tersedia saat kembali ke Editor pada bab yang sama.
  Riwayat berlaku selama sesi halaman untuk bab aktif. Riwayat dimulai ulang
  saat mengganti bab atau proyek, memuat ulang halaman, atau kembali setelah
  isi bab di penyimpanan berubah dari panel lain.
- **Lanjutkan menulis** di Dashboard membuka bab terakhir yang isi naskahnya
  berhasil disimpan di perangkat ini, lalu mengembalikan kursor ke titik edit.
  Membaca bab lain atau menggeser kursor saja tidak mengubah titik kerja.
  Jika versi isi berubah, termasuk setelah pemulihan snapshot, bab terbuka
  seperti biasa. Posisi per bab disimpan di preferensi browser.
- Di **Catatan Revisi → Catatan Teks**, pilih jumlah catatan terbuka untuk
  menyaring daftar. Pilih **Semua** untuk menampilkan kembali seluruh catatan.
  Urutan kutipan mengikuti naskah dan setiap kutipan tetap bisa dipilih untuk
  melompat ke teksnya.

- Heading 1–3 di naskah tampil lebih ringkas pada layar sempit dan lebar,
  dengan ukuran yang berbeda untuk tiap level.
- Menu seleksi mengambang menjaga jarak dari seluruh blok teks. Menu dipasang
  di atas seleksi jika muat, atau di bawahnya saat ruang di atas terbatas.
  Jika ruang di kedua sisi terlalu sempit, bilah aksi muncul kembali setelah editor digulir.
- Pertahankan draf ketika simpan gagal. Transisi yang memerlukan simpan
  menunggu flush, termasuk perpindahan panel atau bab dan pengambilan
  snapshot cadangan. [Perlindungan dan pengujian simpan](testing.md#inventaris-alur-kritis)
- Peta Kontinuitas, Lensa Karakter, Janji Plot, dan Atlas berbagi
  `PresenceIndex`. Gunakan `buildPresenceIndexAsync` untuk scan on-demand dan
  `usePresenceIndex` untuk hitung ulang otomatis. Fungsi murni `buildPresenceIndex`
  dipakai oleh worker dan tes.
- `ConsistencyUnderline` menggabungkan kutipan AI, Buku Gaya, dan Glosarium. Temuan AI berasal dari cache per paragraf dan bab. Jaga
  invalidasi saat teks berubah, batas cache, dan kunci pembatalan inline.
- Metrik prosa berbagi `proseAnalysis.ts` dan `pacingHeatmap.ts`. Jika
  `Chapter.tension` kosong, tampilkan perkiraan tanpa menyimpannya. Janji
  Plot memakai entri yang dideklarasikan penulis, lalu menurunkan status
  kemunculan lewat `plotPromises.ts`.

## Manajemen Bab & Papan Babak (Kanban Act)
- **Rencana Bab.** Susun satu kejadian per baris pada kartu Outline, simpan, lalu gunakan panah untuk mengubah urutan. Di desktop, Tulis membuka tab Rencana pada sidebar Rencana dan Judul Bagian jika bab memiliki poin. Tab Judul Bagian menampilkan heading dan akses Intip bab lain. Pilihan panel dan tab mengikuti penulis saat berganti bab. Daftar yang sama dapat dilipat dan disunting sambil menulis. Di ponsel rencana muncul di atas naskah.
- **A01:** Judul, POV, target kata, dan ringkasan disimpan saat diedit di
  Papan Rencana. Target menerima bilangan bulat aman dan kolom kosong
  menghapus target. Saat simpan gagal, draf tetap dapat disunting dan
  disalin di Papan Rencana, termasuk setelah berpindah antara Grid dan Papan.
- **F11:** Penghapusan pada ChapterList dan papan outline memakai service domain yang sama. Snapshot/indeks bab ikut dihapus; timeline, chat dan janji plot tetap ada dengan tautan bab dilepas. Urutan sisa bab tetap dinormalisasi atomik. Penghapusan peta, Codex, dan proyek juga memakai `entityDeletion.ts`; kebijakan retensi/unlink lengkap ada di [database](database.md).
- **Perbaikan F06:** ChapterList memakai tipe metadata tanpa content. Duplikasi melakukan flush editor sebelum membaca entitas lengkap dari DB, menyalin HTML/metadata ke ID baru dan menempatkannya sesudah sumber. Operasi daftar memakai `chapterOperations.ts`: urutan awal order lalu ID, dinormalisasi 0..N-1 dalam transaksi pada tambah/hapus/duplikasi/perpindahan. Kegagalan transaksi rollback; kegagalan flush membatalkan duplikasi dan ditampilkan melalui toast. Relasi/snapshot/chat bab tidak ikut digandakan; cleanup referensi saat delete ditangani service F11.
- **Deskripsi:** Pengorganisasian bab naskah dengan drag-and-drop reordering, penetapan status draf, target kata per bab, dan visualisasi babak naratif (Act I, II-A, II-B, III).
- **File terkait:** `src/features/chapters/components/OutlinePanel.tsx`, `src/features/chapters/components/ChapterList.tsx`, `src/features/chapters/hooks/useChapterManagement.ts`
- **Tabel DB:** `chapters`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Field `act` menumpang objek `Chapter` sebagai field JSON inert (non-indeks) sehingga tidak memerlukan migrasi tabel baru.

---

## Story Bible & Aturan Dunia
- **Deskripsi:** Tempat mendeklarasikan aturan kanon novel (Tone, Genre, Aturan Sihir, Larangan Narasi) yang otomatis diumpankan ke AI sebagai pondasi pengetahuan stabil.
- **File terkait:** `src/features/lore/components/BiblePanel.tsx`, `src/lib/storyBible.ts`
- **Tabel DB:** `bible`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Blok Story Bible diumpankan via `cachedContext` terpisah pada prompt caching AI agar perbaikan pada teks bab tidak membatalkan cache instruksi Bible.

---

## Catatan Novel dan sidebar editor

Panel **Menulis → Catatan** menampilkan catatan proyek dengan pencarian judul
atau isi, filter bab dan tag, serta arsip. Formulir menyediakan pilihan tag
yang sudah ada dalam novel dan kolom untuk mengetik tag baru. Catatan boleh
tanpa tautan bab.
Di sidebar editor, **Catatan Bab** menampilkan catatan aktif yang terkait
bab saat ini. **Cari catatan novel** mencari judul dan isi catatan aktif
termasuk yang belum tertaut. Buka hasil untuk membaca isinya. Aksi
**Tautkan ke bab ini** menambahkan bab aktif ke catatan dan mempertahankan
tautan lain. **Pilih semua bab saat ini** menyimpan pilihan bab pada saat
aksi dilakukan. **Catatan Teks** masih dibuat melalui seleksi di naskah.
Catatan Novel disimpan di luar konten naskah.

Panel **Codex di Bab Ini** memindai isi editor melalui worker menggunakan
nama dan alias entri Codex yang terlihat. Klik nama entitas untuk membaca
deskripsi, alias, dan detailnya langsung di sidebar editor. Semua penyebutan
yang cocok secara pasti disorot di bab aktif. **Lihat di naskah** dan
tombol panah berpindah antarpenyebutan. Pada layar sempit, panel meringkas
ke tepi bawah saat penulis melihat naskah. Indikator pemuatan atau kegagalan
model menempati baris tersendiri di bawah area kerja sehingga tombol panah
dan detail tetap terjangkau. Kembali ke daftar atau tutup panel
untuk menghapus sorotan sementara. Alias yang cocok dengan beberapa entri
tetap tampil di daftar penyebutan ambigu. Cuplikan dalam daftar memilih
teks sumber. **Cari di Codex novel** mencari nama atau alias di seluruh Codex
novel aktif. Hasil bisa dibaca meskipun entri belum disebut di bab aktif.

**Cari di novel lain** membuka referensi baca-saja dari proyek lain di ruang
kerja. Pilih novel sumber lalu cari nama, alias, atau deskripsi. Pencarian
mengabaikan entri tersembunyi. Detail memakai kategori dan riwayat bab novel
sumber, dengan nilai terkini sebagai acuan awal. **Kembali menulis** menutup
panel dan mengembalikan fokus ke posisi edit. Membaca referensi tidak menyalin
entri atau menambahkannya ke konteks AI novel aktif.

Pada desktop, tab **Judul Bagian** memuat navigasi heading. Di ponsel, ikon **Kerangka Bab** membukanya langsung. **Intip bab lain** memberi akses cepat ke bab sebelumnya
menurut urutan naskah dan menyediakan pencarian judul bab. Bab terpilih
ditampilkan sebagai teks baca-saja dengan jeda baris dan paragraf. Aksi
**Kembali menulis** dari ketiga alur referensi menutup panel dan mengembalikan
fokus ke kursor atau seleksi editor aktif.

## Codex & Ensiklopedia Lore
- **Deskripsi:** Ensiklopedia komprehensif untuk mencatat karakter, tempat, item, sihir, dan lore dengan dukungan alias multi-kata untuk deteksi teks instan.
- **File terkait:** `src/features/codex/components/CodexPanel.tsx`, `src/features/codex/components/CodexDetailModal.tsx`, `src/features/codex/components/CodexForm.tsx`, `src/lib/codexKeywords.ts`
- **Tabel DB:** `codex`, `codexCategories`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Multi-entry index `*aliases` di Dexie memungkinkan pencarian cepat. Ekstraksi kata kunci untuk Aho-Corasick disatukan di `src/lib/codexKeywords.ts`.

---

## Kategori Kustom & Field Template Codex
- **Deskripsi:** Pembuat kategori entri fleksibel (misal: Bestiari, Artefak) dengan template field terstruktur (teks, angka, select) yang otomatis ter-denormalisasi.
- **File terkait:** `src/lib/codexFields.ts`, `src/lib/codexCategories.ts`, `src/features/codex/components/CategoryManagerModal.tsx`
- **Tabel DB:** `codexCategories`, `codex`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Nilai field disimpan di `CodexEntry.customFields` dengan snapshot `label` agar jalur baca (ekspor & AI) mandiri tanpa perlu join tabel.
- Menghapus kolom dari templat atau memindahkan entri ke kategori lain
  mempertahankan nilai lama. Formulir menampilkannya di **Detail dari templat
  sebelumnya** dan menyediakan aksi hapus per nilai yang berlaku saat disimpan.
- Dialog Kelola Kategori tampil di atas navigasi aplikasi. Pada desktop,
  formulir ada di kiri, kategori bawaan dan kustom di kanan. Daftar kustom
  memiliki area gulir sendiri. Pada layar sempit, isi ditumpuk dalam satu area
  gulir dengan judul dan tombol tutup tetap terlihat.

---

## Kontrak Codex dan graf lore

- Formulir Codex memisahkan alias dan tag berdasarkan koma saat entri
  disimpan. Spasi di dalam nilai dipertahankan dan bagian kosong diabaikan.
- Pada proyek dengan Kalender Dunia, formulir karakter memuat tanggal lahir
  yang tersimpan. Penulis dapat menetapkan, mengubah, atau menghapusnya.
  Perubahan berlaku setelah entri disimpan.

- Entri dapat memuat satu sampul gambar JPG, PNG, atau WebP. Gambar lokal
  diperkecil hingga 1200 piksel pada sisi terpanjang dan 96 KiB. Daftar hanya
  membaca thumbnail hingga 192 piksel dan 12 KiB. Sampul yang lebih besar
  baru dibaca saat tombol **Lihat sampul** dibuka di dialog. Formulir entri
  mengunggah, mengganti, atau menghapus sampul. Gambar digunakan sebagai
  referensi visual lokal.

- Tab **Gambar** di detail Codex membuka kisi gambar referensi menurut urutan
  penambahan. Thumbnail dimuat saat masuk area galeri yang terlihat. Memilih
  gambar membuka varian besar dan keterangan lengkap, dengan tombol untuk
  berpindah ke gambar berikutnya atau sebelumnya. Gambar panjang tetap
  proporsional dan berada di tengah. Gulir area pratinjau untuk membaca
  bagian bawah gambar dan keterangannya.
- **Perbesar gambar**, **Perkecil gambar**, dan **Pas ke layar** mengatur
  skala gambar di penampil. Persentase mengikuti ukuran awal pratinjau.
  Gambar yang lebih lebar dari area pratinjau bisa digulir ke samping.
  Gambar berikutnya dibuka pada ukuran awal.
- Pada entri baru, **Gambar referensi (opsional)** menampung beberapa file
  sebelum penulis menekan **Buat Entri**. Pada entri yang sudah ada,
  **Gambar → Tambah gambar** menambah koleksi. Gambar bisa diganti atau
  dihapus satu per satu dan keterangannya bisa terdiri dari beberapa
  paragraf. **Perluas** dan **Perkecil** mengatur jendela detail di desktop.
  Saat diperluas, deskripsi satu kolom sejajar dengan tepi kiri area Codex
  dan memakai lebar baca terbatas. Keterangan singkat muncul di bawah
  gambar. Keterangan panjang tampil di samping gambar jika ruang cukup.
  Ponsel membuka detail dalam layar penuh dan menampilkan keterangan di
  bawah gambar.

- Judul, aksi, filter, formulir, dan daftar entri berbagi area gulir di
  bawah navigasi studio. Jumlah kolom mengikuti lebar panel. Virtualisasi
  mengukur tinggi per baris sehingga kartu dengan isi berbeda dapat
  menyesuaikan tingginya. Tombol Asisten AI berada di deretan aksi Codex.
  Indikator pengindeksan aktif mendapat ruang di bawah panel.
- Kartu menampilkan pratinjau hingga tiga alias dan tiga tag. Dialog detail
  menampilkan daftar lengkap di atas navigasi aplikasi. Entri ringkas
  memakai satu kolom dan tinggi mengikuti tab aktif. Bagian detail
  muncul jika berisi sesuatu. Di layar lebar, entri dengan cukup isi
  di kedua bagian menampilkan deskripsi dan identitas di kiri dan detail
  di kanan. Tata letak ini berlaku dari Codex dan Graf Lore.
  Deskripsi, nilai detail, dan riwayat yang panjang memiliki area gulir
  sendiri. Di layar sempit, kedua bagian ditumpuk. Judul dan tombol tutup
  tetap terlihat saat membaca entri.
  Bilah gulir dialog disembunyikan. Di layar lebar, alias, tag, dan tanggal
  lahir tampil di atas deskripsi agar teks bisa mengisi kolom sampai bawah.
  Tab **Keterkaitan** memuat Hubungan, Kemunculan, dan Disebut oleh. Beralih
  tab mempertahankan posisi baca deskripsi dan field.
- **Cek Kemunculan di Chapter** pada kartu membuka tab **Keterkaitan**,
  langsung menuju bagian **Kemunculan**, dan mencari bab secara otomatis.
  Pilih judul hasil untuk membuka bab di editor.
- Label kategori dan tag yang dipilih pada filter dapat tampil dalam beberapa
  baris. Kontrol memakai pilihan bawaan browser dan bisa digunakan lewat papan ketik.
- Pencarian di panel Codex juga mencocokkan label dan nilai detail terkini
  serta kolom kustom yang tersimpan. Kartu menunjukkan alasan kecocokan,
  misalnya **Pangkat · Panglima**.
- Di formulir entri, **Tambah detail** menambahkan kolom dengan nama dan
  nilai pilihan penulis. Detail dapat menyimpan satu nilai atau nilai awal
  beserta satu catatan per bab. Ringkasan mengambil nilai terakhir menurut
  urutan naskah, dan tampilan detail menyediakan riwayat yang bisa dibuka.
  **Sertakan dalam konteks AI** dinonaktifkan saat detail dibuat. Jika
  diaktifkan, AI memakai nilai yang berlaku di bab aktif. Audit batch dan
  audit Codex mendalam dapat memakai riwayat sesuai anggaran konteks.
- **Lihat sampai bab…** tersedia pada entri dengan riwayat tertaut. Dialog
  Codex membuka nilai terkini. **Codex di Bab Ini** memakai bab aktif sebagai
  acuan awal. Pilihan bab mengikuti urutan baca dan membatasi nilai serta
  riwayat yang ditampilkan. Untuk kilas balik, pilih bab yang mewakili
  keadaan tokoh pada adegan itu. Nilai awal berlaku sebelum revisi pertama.
- Gunakan `useCodexCategories`, `getCategoryDef`, dan `CategoryIcon` untuk
  kategori per proyek. Nilai field kustom menyimpan label saat entri
  disimpan agar format AI dan ekspor dapat membaca entri secara mandiri.
  Gunakan `codexFields.ts` pada form, tampilan, AI, dan ekspor.
- Pertahankan daftar Codex khusus highlight dan mention yang menyaring
  entri `hidden`. Konsistensi dan konteks AI memakai data lengkap sesuai
  kebijakan provider. Ekspor Markdown menyaring `hidden` secara default
  dan selalu mengecualikan `secret`.
- `namePalette`,
  `worldStatus`, dan `todo` adalah metadata alur kerja yang ikut
  cadangan. Saran kelengkapan dihitung saat dibaca dan tidak dipersist.
- Kembangkan derivasi graf di `loreGraph.ts` dan jalankan graf visual
  melalui worker. `LoreGraphPanel` memakai `graph2ScreenCoords` untuk
  klik dan hover. Hit-test bawaan pernah hanya menjangkau satu node
  pada render kanvas kustom. Pertahankan callback ref untuk memasang
  observer ukuran ketika kanvas muncul setelah data termuat.
- Workshop memakai `chatSessions.kind = 'workshop'` dan kunci per target
  untuk melanjutkan diskusi. Mode buat dapat mengisi draf melalui
  `codexDraft.ts`. Pada diskusi entri yang sudah ada, formulir hanya
  menerima edit penulis, termasuk ketika sesi lama dibuka kembali.
  Simpan entri lewat aksi pengguna dan
  pertahankan instruksi tambahan Workshop di luar cache pengetahuan.

## Hubungan Karakter & Entitas (Relationship Mapper)
- **Deskripsi:** Pemetaan jejaring hubungan sosial dan politik antar entitas Codex (Musuh, Keluarga, Sekutu, Bawahan) yang dapat dianalisis oleh AI.
- **File terkait:** `src/features/lore/components/RelationshipMapper.tsx`, `src/features/codex/relationshipTypes.ts`, `src/lib/loreFormat.ts`
- **Tabel DB:** `relationships`, `codex`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Format hubungan diubah menjadi graf teks ringkas oleh `buildRelationshipGraph` saat diumpankan ke prompt AI.

---

## Kebenaran Tersembunyi (Hidden Truth & Secrets)
- **Deskripsi:** Fitur pemisah antara kanon publik dan rahasia penulis; entri atau catatan bertanda rahasia disuntikkan ke AI untuk pencegahan kebocoran plot namun disaring dari ekspor pembaca.
- **File terkait:** `src/features/codex/components/CodexForm.tsx`, `src/lib/loreFormat.ts`
- **Tabel DB:** `codex` (`hidden`, `secret`)
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Entri berstatus `hidden` tidak muncul di highlight editor pembaca dan ekspor buku, namun disaring secara khusus ke dalam Knowledge Base AI.

---

<a id="pelacak-janji-plot-chekhovs-gun--rekomendasi-kata-kunci"></a>

## Janji Plot (Chekhov's Gun & Payoff)
- Topik Janji Plot di Panduan mengikuti contoh surat Raka dari pencatatan hingga pengungkapan. Pertanyaan yang dapat dibuka membahas pilihan detail, cara kerja pencocokan, jeda penyebutan, dan urutan petunjuk.
- **Cara menggunakan** di kepala panel tersedia juga setelah daftar terisi. Buka **Baca panduan lengkap Janji Plot** untuk langsung membaca topiknya di Panduan. Pilih **Buka** di kartu panduan untuk kembali ke formulir dengan isian yang sama.
- **Deskripsi:** Catatan untuk hal yang ingin dilanjutkan di bab lain. Pilih **Catat janji plot**, tulis satu kalimat, lalu simpan. Panel membuka daftar **Yang masih terbuka**. Penulis memilih **Tandai selesai** ketika cerita sudah memberi jawaban dan dapat membuka kembali catatan melalui daftar **Ditutup**.
- **Pelacakan opsional:** Buka **Atur pelacakan dan detail** untuk memilih bab awal, kata kunci atau entri Codex. Filter **Lama tanpa penyebutan** menampilkan catatan terbuka yang dilacak dan belum pernah cocok atau sudah beberapa bab tanpa kecocokan.
- **File terkait:** `src/features/consistency/components/PlotPromisePanel.tsx`, `src/lib/plotPromises.ts`
- **Tabel DB:** `plotPromises`, `chapters`, `codex`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Pelacakan kemunculan bekerja secara deterministik nol-token menggunakan `PresenceIndex`. Kata kunci non-Codex dicari dengan Aho-Corasick. `extractKeywordCandidates` menyarankan frasa kapital, istilah penting, dan istilah glosarium dari judul/deskripsi. Penulis dapat menautkan `payoffCodexId` ke entri rahasia.

Di kartu rahasia pada bagian **Pembayaran**, buka **Tinjau urutan petunjuk**
dan pilih **Bab pengungkapan**. Setiap petunjuk tertaut menampilkan bab
pertama yang cocok, dengan posisi sebelum, di, atau sesudah bab pilihan.
Petunjuk tanpa kecocokan tetap terlihat. Klik nama bab hasil deteksi untuk
membukanya di editor.

Urutan baca mengikuti susunan naskah terkini, termasuk bab berisi kilas balik.
Penulis menilai konteks kecocokan dan memeriksa urutan paragraf bagi
petunjuk yang pertama terdeteksi di bab pengungkapan. Pilihan bab berlaku
selama peninjauan dan berakhir saat ditutup atau saat meninggalkan panel.

---

Dari detail rahasia Codex, penulis dapat meminta AI menyarankan petunjuk pertama atau berikutnya berdasarkan seluruh janji yang menunjuk rahasia itu. Bab penanaman mengikuti urutan baca. Pilihan membuka formulir yang bisa disunting, dan Catat menyimpan kait ke rahasia.

## Cari ide nama

Saat membuat atau mengubah entri Codex, **Cari ide nama** menampilkan enam pilihan lokal dengan gaya awal **Lembut**. Memilih **Keras** mengganti gaya, sementara **Cari lagi** mengacak pilihan dalam gaya aktif. Memilih nama mengisi draf. Penulis dapat mengeditnya sebelum menyimpan entri.

Komponen `NameIdeas.tsx` memakai generator bunyi di `src/lib/nameForge.ts`. Entri lama dengan `namePalette` tetap dapat membuka palet tersimpan dari detail entri.

---

<a id="glosarium-istilah-in-world--mode-strictmatch"></a>

## Glosarium Istilah In-World
- **Deskripsi:** Kamus istilah dunia fiksi non-nama (satuan, gelar, istilah sihir) dengan deteksi salah-eja otomatis di editor yang ditandai garis bawah teal.
- **File terkait:** `src/features/consistency/components/GlossaryPanel.tsx`, `src/lib/glossary.ts`, `src/features/editor/extensions/ConsistencyUnderline.ts`
- **Tabel DB:** `glossary`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Algoritma mencakup pencocokan varian salah yang dideklarasikan serta deteksi kesalahan ketik serupa dengan jarak Levenshtein. Mode `strictMatch` mencocokkan varian dengan memperhatikan kapitalisasi dan mengecualikan entri dari deteksi typo berbasis kemiripan.

---

## Peta Kontinuitas (Continuity Dashboard & Triase)
- **Cara menggunakan** menjelaskan kapan memindai, cara membaca temuan, dan pilihan setelah meninjau bab. **Baca panduan lengkap Kontinuitas** langsung membuka contoh dan pertanyaan terkait. Tombol **Buka** pada topik itu mengembalikan penulis ke hasil pemindaian yang sama.
- Kartu temuan menyebut bukti dari naskah, Codex, atau Linimasa. Untuk jeda penyebutan, tombol membuka kedua bab yang mengapit jeda. Pada relasi, tombol membuka bab pertama dengan kecocokan untuk masing-masing tokoh. Penulis dapat menandai pola yang disengaja atau mengabaikannya.
- **Deskripsi:** Dasbor audit konsistensi naskah komprehensif yang memvalidasi kemunculan karakter, urutan waktu linimasa, janji plot tertidur, dan entitas yatim piatu.
- **File terkait:** `src/features/consistency/components/ContinuityDashboard.tsx`, `src/lib/continuity.ts`, `src/hooks/usePresenceIndex.ts`
- **Tabel DB:** `continuityTriage`, `chapters`, `codex`, `timeline`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Pemindaian naskah didelegasikan ke Web Worker (`buildPresenceIndexAsync`). Penulis dapat menyembunyikan temuan yang disengaja via tabel `continuityTriage`.

---

## Lensa Karakter (Character Arc)
- **Deskripsi:** Visualisasi frekuensi kemunculan karakter di sepanjang bab, sebaran adegan bersama antar tokoh, dan audit sudut pandang (POV).
- **File terkait:** `src/features/consistency/components/CharacterArcPanel.tsx`, `src/lib/characterArc.ts`
- **Tabel DB:** `chapters`, `codex`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Menggunakan hasil komputasi bersama `PresenceIndex` untuk efisiensi pemrosesan naskah tebal.

---

## Kalender Dunia (World Calendar & Era)
- **Deskripsi:** Sistem penanggalan in-world multi-era dengan kustomisasi jumlah hari per bulan, nama hari per minggu, pita musim, festival/hari libur tahunan berulang (*recurring holidays*), pelacak usia karakter dinamis (*dynamic age tracker*), navigasi visual tahunan (*bird's-eye heatmap view*), kalkulator selisih & durasi perjalanan berbagai moda, serta deteksi deterministik anomali urutan tanggal mundur antar-bab.
- **File terkait:** `src/features/timeline/components/WorldCalendarPanel.tsx`, `src/lib/worldCalendar.ts`, `src/lib/chronologyAudit.ts`, `src/features/timeline/components/CalendarCalculatorModal.tsx`, `src/features/timeline/components/ChronologyAuditModal.tsx`, `src/features/timeline/components/CalendarEditorModal.tsx`, `src/features/timeline/components/CalendarEventModal.tsx`, `src/features/codex/components/CodexForm.tsx`, `src/features/codex/components/CodexDetailModal.tsx`
- **Tabel DB:** `projects` (`calendar`), `timeline` (`startDate`, `endDate`), `codex` (`birthDate`)
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Kronologi ditentukan oleh urutan array `eras` di mana tiap era mulai dari Tahun 1. Tautan karakter menggunakan ulang field `characterIds` tanpa FK baru. Menggunakan meta-pola field inert JSON sehingga penambahan `holidays` pada kalender dan `birthDate` pada Codex bekerja tanpa migrasi skema Dexie. Perhitungan usia karakter (`calculateCharacterAge`) dan hari libur (`holidaysOnDate`) berjalan murni deterministik di client-side (0 token AI). Tampilan tahunan (Heatmap View) memetakan ritme pacing seluruh bulan dalam setahun dengan navigasi zoom 1-klik ke tampilan bulan dan kartu detail. Antarmuka menggunakan arsitektur 2-kolom bersih: Kalender lega di sisi kiri dan Panel Samping Terpadu (*Collapsible Inspector*) di sisi kanan dengan tab "Detail Tanggal" & "Agenda/Cari" yang dapat disembunyikan kapan saja untuk memaksimalkan ruang pandang. Seluruh modal pop up (Kalkulator, Audit, Editor, Peristiwa) menggunakan `createPortal` ke `document.body` dengan pembatas ketinggian responsif (`max-h-[85vh]` dan `my-auto`) sehingga tidak terpotong atau tertutup oleh header atas aplikasi, serta disempurnakan pewarnaan tema gelapnya (*dark mode*) agar kontras dan serasi.

---

## Timeline Cerita
Linimasa menampilkan peristiwa menurut tanggal dunia cerita. Gunakan **Lihat seluruh linimasa** untuk merangkum seluruh periode, lalu pilih periode atau tanggal untuk membaca detail. Saat panel dibuka, semua tanggal tersusun dari kiri ke kanan. Gunakan roda mouse di atas garis waktu, seret, tekan panah geser, atau usap di ponsel. Panah dinonaktifkan saat mencapai ujung. Filter bab dan periode berada dalam satu kelompok. Pilih **Telusuri linimasa** untuk kembali dari ringkasan ke deretan tanggal. Tanggal yang sama berbagi satu titik. Kartu dan titik terpilih ditandai saat detail terbuka. Tutup detail untuk melanjutkan dari posisi gulir yang sama. Gunakan Naik/Turun dalam detail hari untuk mengurutkan kejadian.

**Tambah peristiwa** di Linimasa, aksi tanggal di Kalender, dan **Catat ke Linimasa** pada seleksi teks editor membuka formulir yang sama. Nama wajib; penjelasan, tanggal atau rentang, bab, dan entitas Codex lintas kategori opsional. Seleksi editor mengisi judul dan bab. Tanpa kalender, simpan dulu di **Belum bertanggal** atau atur kalender melalui formulir. Label waktu bebas dari data lama tetap tersedia. Tautan bab menunjukkan tempat peristiwa diceritakan dan tidak menentukan kemunculan pertama karakter.

---

## Kontrak Linimasa dan kalender

Kalender dan Timeline Cerita berbagi tabel `timeline`. Tanggal terstruktur
disimpan di `startDate` dan `endDate`, catatan bebas di `eventDate`.
Event tanpa tanggal terstruktur tetap tampil di Timeline Cerita. Gunakan
`characterIds` untuk referensi Codex dan pertahankan remap saat impor.

Gunakan `worldCalendar.ts` untuk pengurutan, format, offset hari, rentang
musim, dan selisih tanggal. Indeks era berbasis nol, bulan dan hari berbasis
satu, dan hitung selisih hanya dalam satu era. Analitik konsistensi yang
berbasis urutan bab memakai `chapterId` dan `characterIds`.

[Tampilan tahunan](../src/features/timeline/components/CalendarYearHeatmap.tsx)
memakai aturan rentang yang sama dengan grid bulanan dan detail tanggal.
Tanggal mulai dan selesai ikut dihitung, termasuk ketika peristiwa melintasi
pergantian tahun atau era. Total tahunan dan kartu bulan menghitung setiap
peristiwa sekali per periode yang dicakup.

## Atlas Dunia (Peta Interaktif Leaflet)
- **Deskripsi:** Kanvas peta interaktif berbasis Leaflet CRS.Simple untuk mengunggah peta, menandai pin, poligon batas wilayah, rute perjalanan, kalibrasi skala jarak, deteksi wilayah yatim, dan navigasi sub-peta bertingkat.
- **File terkait:** `src/features/atlas/components/AtlasPanel.tsx`, `src/features/atlas/components/MapCanvas.tsx`, `src/features/atlas/components/atlasMarkerIcons.ts`, `src/lib/atlasColors.ts`, `src/lib/mapGeometry.ts`, `src/lib/atlasAnalytics.ts`, `src/lib/atlasHierarchy.ts`
- **Tabel DB:** `maps`, `mapMarkers`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Menggunakan Leaflet murni (bukan wrapper React). Koordinat disimpan dalam rasio relatif 0–1. File/Drive/ekspor novel dan snapshot pra-restore menyertakan gambar lengkap. Auto internal v8 menyimpan referensi SHA-256 untuk mencocokkan gambar live, bukan menghapus Blob saat restore; referensi yang tidak tersedia membatalkan pemulihan. Kebijakan legacy dan batasnya dijelaskan di [format backup](backup-format.md).
- **Keamanan label (F01, 13 November 2026):** Ikon dibangun lewat DOM; judul marker dan nama Codex dimasukkan dengan `textContent`. Tooltip dinamis diberikan ke Leaflet sebagai HTMLElement, sehingga markup dari data tersimpan/impor tampil harfiah. SVG dekoratif hanya memakai atribut konstan. Nilai data tidak diinterpolasi ke string HTML.
- **Warna:** Hanya hex `#RGB`/`#RRGGBB` (case-insensitive) diterima. Override invalid diabaikan dan resolver melanjutkan ke warna faksi/kategori/jenis. Boundary render, termasuk SVG path dan handle edit, memvalidasi lagi; callback warna invalid memakai fallback `#64748b`. Data sumber tetap disimpan tanpa perubahan.
- **Verifikasi F01:** Tes Leaflet di jsdom memeriksa label, tooltip, warna, handle edit, dan interaksi klik. Verifikasi F28.5 juga menguji label yang berisi markup di Chromium. [Cakupan pengujian](testing.md#inventaris-alur-kritis)

---

## Kontrak Atlas

- Klik penanda membuka detail. Klik ruang kosong, Esc dalam mode lihat,
  atau Tutup Detail melepas seleksi dan membuka Daftar Wilayah. Esc saat
  mengedit geometri mengakhiri mode edit; Esc saat menggambar mengosongkan draf.
- Pusatkan di peta menggeser kamera ke penanda terpilih. Seleksi baru
  menggeser kamera otomatis hanya jika penanda berada di luar tampilan.
- Kepala panel detail tetap terlihat saat isi digulir. Wilayah
  mengutamakan isi wilayah, rute menampilkan tempat singgah dan informasi
  perjalanan, dan pin menampilkan ringkasan Codex serta rute terhubung.
  Tautan Codex, sub-peta, judul, catatan, warna, dan aksi hapus tersedia
  di Pengaturan penanda.

- Pakai konversi `mapGeometry.ts` antara koordinat ternormalisasi 0–1
  dan Leaflet `CRS.Simple`. Sumbu Y gambar dan lintang bergerak berlawanan.
  Pertahankan callback/data terbaru pada listener imperatif melalui ref.
- Samakan `selectedMapId` dengan peta aktif untuk query penanda. Edit
  geometri memakai layer terpisah dan disimpan saat drag selesai atau
  struktur berubah. Pertahankan batas minimum tiga vertex area dan dua
  vertex rute.
- Rute tersimpan menampilkan titik awal dan titik akhir. Titik antara tampil
  secara bawaan pada rute lurus dan bisa diatur melalui detail rute.
  Rute terpilih menomori titik yang terlihat sesuai urutan. Saat menggambar rute, opsi
  Lurus dan Melengkung memperbarui pratinjau; Hapus titik terakhir atau
  Backspace membatalkan satu titik. Kurva membutuhkan minimal tiga titik.
- Simpan pilihan bentuk rute di `meta.routeStyle`. Rute lama menggunakan
  bentuk lurus. Pratinjau, render, edit, dan kalkulator jarak/waktu memakai
  sampel lintasan yang sama, sedangkan `geometry` menyimpan titik asli.
  `meta.showIntermediatePoints` mengatur tampilan titik antara. Mode edit
  tetap menampilkan semua titik pembentuk rute.
- Di Ubah posisi/bentuk, pilih titik di peta atau di daftar untuk mengatur
  visibilitas dan nama, lalu tautkan ke entri Codex atau pin pada peta yang
  sama. Titik tertaut mengikuti pin dan memakai tautan Codex dari pin.
  Detail rute menampilkan tempat singgah berurutan. Detail pin menampilkan
  rute terhubung dan posisi pin pada rute tersebut.
- Area memiliki pilihan Bentuk batas Lurus dan Melengkung. Pratinjau
  menutup batas setelah tiga titik. Tombol Hapus titik terakhir atau
  Backspace membatalkan satu titik draf. Pada batas melengkung, gunakan
  Sudut tegas di titik terakhir saat menggambar, atau pilih titik batas
  di mode Ubah posisi/bentuk dan aktifkan Sudut tegas.
- Shift+klik pada titik batas mengubah sudutnya. Selama menggambar atau
  mengedit area, Atlas memakai gestur Shift untuk penyuntingan titik.
  Dobel-klik biasa menyelesaikan draf area.
- Gunakan sampel batas tertutup dari `sampleAreaBoundary` pada pratinjau
  draf, edit, render Leaflet, dan analitik pin di dalam wilayah. Worker
  menandai persilangan pertama pada pratinjau. `meta.areaStyle` menyimpan
  bentuk batas, dan `geometry[].sharp` menyimpan sudut tegas.
- Detail area menampilkan nama pin di dalam batas dan kawasan yang seluruh
  batasnya tercakup pada peta yang sama. Klik nama penanda untuk membuka
  detailnya. Daftar wilayah memakai batas yang terlihat, termasuk area
  cekung dan melengkung. Aktivitas di Wilayah Ini menampilkan bab terkait.
- Lokasi penting menautkan pin pada peta yang sama dengan satu peran
  buatan penulis. Peran juga muncul pada daftar pin di dalam wilayah.
  Jika pin berada di luar batas, detail menandainya Di luar batas.
- Bentuk label/tooltip Leaflet sebagai DOM dengan `textContent`. Validasi
  warna dengan allowlist Atlas pada resolusi dan render, termasuk handle
  edit. Gunakan pengolahan raster yang ada untuk upload dan backup gambar.
- `useAtlasSelection` mengelola seleksi dan mode edit, `useAtlasFilters`
  mengelola filter, dan `useAtlas` memasok live query. Penghapusan peta
  mengikuti layanan domain, termasuk pelepasan portal. Gunakan
  `usePresenceIndex` untuk kemunculan bab dan `openCodexEntry` untuk deep-link.
  [Arsitektur Atlas](architecture.md#pemisahan-atlas-f285) ·
  [Aset cadangan](backup-format.md#aset-gambar-atlas)

## Papan & Hubungan Faksi (React Flow)
- **Deskripsi:** Visualisasi hierarki dan relasi politik antar kelompok faksi di kanvas interaktif React Flow dengan pewarnaan otomatis dan pemetaan wilayah.
- **File terkait:** `src/features/lore/components/FactionsPanel.tsx`, `src/features/lore/components/faction-board/FactionBoardCanvas.tsx`, `src/lib/factions.ts`
- **Tabel DB:** `codex` (`factionTag`, `factionBoard`), `relationships`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** ⚠️ Pewarnaan garis edge React Flow WAJIB menggunakan inline `style: { stroke: ... }`, bukan atribut `stroke`.

---

## Kontrak Story Bible, relasi, dan faksi

- Detail Faksi menampilkan maksimal tiga catatan hubungan anggota per bagian
  hingga daftar diperluas. Hubungan internal dan lintas faksi memakai catatan
  relasi Codex dengan arah aslinya. Nama entri membuka pratinjau Codex.
  Label garis Kanvas membuka bagian hubungan terkait. Angka pada label
  relasi anggota menghitung jenis yang tertulis pada label.

- Gunakan `storyBible.ts` untuk label slug dan format prompt, termasuk
  batas per bidang. Sinkronisasi dari database perlu menghormati edit
  yang tertunda. Draf AI baru disimpan lewat aksi pengguna.
- Label dan arah hubungan berasal dari `relationshipTypes.ts`. Gunakan
  tabel relasi yang ada dan turunkan keanggotaan faksi dari tag Codex.
- **Faksi & Kelompok** membuat entri Codex berkategori **Lore Lainnya**
  cukup dengan nama atau mengaktifkan entri yang sudah ada pada ID yang
  sama. **Daftar** dan detail **Kanvas** memakai pemilih anggota lintas
  kategori yang sama. Detail di Codex menautkan ke faksi yang tepat.
- Warna penanda faksi konsisten di Daftar, Kanvas, dan minimap. Kartu
  hubungan menampilkan **Status yang ditetapkan** dan **Relasi
  antar-anggota**. Di area lebar, detail Kanvas tampil di samping
  papan. Di area sempit, detail dibuka dari bawah.
- **Cari faksi** memakai nama dan alias Codex. Di Kanvas, memilih hasil
  mengarahkan kamera ke kartu dan membuka detail. Filter jenis hubungan
  memilih garis utama dari deklarasi dan relasi anggota yang masih tampil.
  Semua kartu dan isi detail tetap dapat dibuka.
- Potret di bagian **Anggota** dan lambang faksi memakai thumbnail
  sampul Codex. Lambang muncul di Daftar, kartu Kanvas, dan kepala detail.
  Entri tanpa sampul menampilkan ikon kategori atau penanda warna.
- Nama atau potret anggota dan tombol **Lihat detail Codex** membuka
  detail entri di atas panel Faksi. **Kembali ke faksi** mengembalikan
  pilihan, filter, kamera, serta panel anggota dengan posisi gulirnya.
  Penulis dapat memilih **Buka di Codex** dari detail untuk menyunting.
- Kunci keanggotaan internal dibuat unik di proyek dan tetap sama saat nama
  faksi berubah. Penyimpanan formulir Codex mempertahankan keanggotaan
  terkini. Atlas memakai nama entri untuk label dan kunci lama untuk warna
  serta filter. Backup menyimpan data melalui entri Codex dan tabel relasi
  yang sudah ada, sehingga struktur penyimpanannya tetap kompatibel.
- Jika dua faksi lama berbagi tag, panel meminta konfirmasi sebelum
  menambah atau melepas anggota karena perubahan berlaku untuk keduanya.
  **Lepas status faksi** mempertahankan entri dan catatan hubungan.
- Komputasi tampilan faksi memakai `factions.ts`, termasuk
  `buildFactionBoard`. React Flow mengelola posisi selama drag dan
  menyimpan posisi pada `onNodeDragStop`. Di `FloatingEdge`, terapkan
  warna dengan inline `style: { stroke: color }` agar CSS bawaan React
  Flow tidak menimpa warna.

## Heatmap Tensi & Pacing
- **Deskripsi:** Grafik heatmap visual untuk memantau ritme ketegangan cerita bab demi bab, dengan nilai pilihan penulis atau perkiraan dari panjang kalimat, dialog, dan tanda baca. Kartu Pola antar bab membuka bab pertama dalam rangkaian. Cara menggunakan menautkan contoh revisi di Panduan.
- **File terkait:** `src/features/consistency/components/PacingHeatmapPanel.tsx`, `src/lib/pacingHeatmap.ts`
- **Tabel DB:** `chapters` (`tension`)
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Estimasi otomatis `estimateTension` diturunkan dari rasio dialog terhadap narasi dan rata-rata panjang kalimat secara deterministik.

---

## Graf Lore Visual Interaktif (Force Graph)
- **Deskripsi:** Graf jaringan fisika interaktif yang memvisualisasikan bagaimana setiap karakter, faksi, lokasi, dan item saling terhubung di dalam cerita.
- Klik node membuka dialog detail di atas graf, termasuk deskripsi, detail, dan keterkaitan. Menutup dialog mengembalikan fokus ke graf dengan posisi kanvas dan filter yang sama. Tombol **Buka di Codex** membuka entri untuk dikelola.
- **Cari node** memakai nama dan alias dari proyek aktif. Pilih hasil untuk memusatkan kamera dan menyorot node. Jika filter menyembunyikannya, **Tampilkan di graf** menampilkan node itu sementara sambil mempertahankan filter.
- **Fokus hubungan langsung** menampilkan node terpilih dan tetangga yang terhubung melalui tautan yang lolos filter. **Kembali ke graf** memulihkan posisi dan zoom kamera sebelumnya.
- **File terkait:** `src/features/codex/components/LoreGraphPanel.tsx`, `src/lib/loreGraph.ts`, `src/workers/loreGraphWorker.ts`
- **Tabel DB:** `codex`, `relationships`, `plotPromises`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** ⚠️ Hit-test hover dan klik node dilakukan secara manual via koordinat kanvas matematis, JANGAN menggunakan API hit-test bawaan force-graph yang rawan bug.

---

## Pelacak Kelengkapan Worldbuilding
- **Deskripsi:** Dasbor manajemen mutu worldbuilding yang menampilkan tingkat kematangan setiap entri lore (Rangka, Sebagian, Lengkap) dan daftar gap/TODO penulis.
- Tab Kelengkapan Dunia dan Saran Entitas (Yatim) berada di atas konten dan ikut bergulir bersama panel.
- **File terkait:** `src/features/codex/components/CodexHealthDashboard.tsx`, `src/lib/worldCompleteness.ts`
- **Tabel DB:** `codex` (`worldStatus`, `todo`)
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Bersifat metadata alur kerja internal; tidak diumpankan ke AI dan tidak disertakan dalam ekspor pembaca.

---

## Lokakarya Codex (Codex Workshop)

### Akses, beranda, dan riwayat

Dari panel Codex, pilih **Buat entri dengan AI** untuk langsung membuka draf
dan obrolan Lokakarya, atau **Buat entri manual** untuk membuka formulir Codex.
Sidebar **Dunia & Lore → Lokakarya** membuka beranda Lokakarya.

Halaman awal **Lokakarya Codex** menampilkan jumlah entitas dengan riwayat
dan draf belum selesai. Pilih ringkasan atau filter untuk menyaring aktivitas.
Kolom **Cari entitas, draf, atau topik** juga menerima alias dan menemukan
entri Codex yang belum dibahas. Pilih nama entitas untuk membuka tab
**Percakapan**, atau **Lanjutkan diskusi** untuk langsung membuka topik
terakhir. Pilih **Buat entri baru** untuk membuka draf, lalu atur kategori
dari formulir entitas.

Bagian **Entitas dengan riwayat** dan **Draf belum selesai** menampilkan aktivitas
terbaru proyek di atas. Pilih entitas untuk melihat daftar percakapannya
atau pilih draf untuk membuka percakapan draf tersebut. Judul draf tanpa nama
menggunakan cuplikan pesan pembuka saat tersedia. Jika sesi lama berasal dari
kutipan Diskusi AI, Lokakarya memberi tahu saat kutipan asal perlu ditempel ulang.

Halaman entitas menampilkan kategori, alias, tag, dan cuplikan deskripsi.
**Lihat profil di Codex** membuka detail lengkap. Kartu di tab **Percakapan**
menampilkan topik serta tanggal aktivitas terakhir, terbaru di atas. Di tab
**Kemunculan di naskah**, buka bab yang menyebut nama atau alias entitas
untuk membaca ringkasan dan kutipan aslinya. Pemindaian berlangsung secara
lokal dan tersedia sebelum penulis memulai percakapan.

Dari detail entri, pilih **Kembangkan [nama entri] di Lokakarya**. Jika sudah
ada riwayat, pilih topik berdasarkan cuplikan pertanyaan pertama atau pilih
**Mulai diskusi baru** untuk membuka percakapan terpisah. Jika belum ada
riwayat, Lokakarya langsung membuka obrolan. Riwayat tetap tersedia setelah
penulis menyimpan perubahan pada entri.

Ikon tempat sampah di **Draf belum selesai** menghapus formulir draf beserta
percakapannya setelah konfirmasi. Di tab **Percakapan** pada halaman entitas,
ikon yang sama menghapus topik yang dipilih setelah konfirmasi.

### Formulir dan draf percakapan

Setiap **Buat entri baru** membuka draf tersendiri. Lokakarya menyimpan
percakapan dan formulir draf secara lokal. Draf dengan formulir terisi bisa
dibuka kembali dari **Draf belum selesai** sebelum ada pesan. Saat memilih
**Simpan ke Codex**, ruang obrolan tetap terbuka dan formulir menampilkan
profil entri yang baru disimpan. Percakapannya bisa dibuka lagi dari riwayat
entri baru, termasuk bila belum ada pesan.

Teks yang belum dikirim dan pilihan dari **Lampirkan rujukan** disimpan
per percakapan. Buka lagi topik atau draf dari beranda untuk melanjutkan
setelah berpindah atau memuat ulang aplikasi. Draf yang hanya berisi pesan
belum terkirim juga muncul di beranda. Kolom pesan dan lampiran dikosongkan
setelah pertanyaan tersimpan. Suntingan yang lebih baru tetap tersedia.

Sakelar **Isi draf otomatis** di panel kanan aktif secara bawaan untuk setiap
draf baru. Matikan untuk berdiskusi sambil menjaga isi formulir. Penulis tetap
bisa menyuntingnya sendiri atau memilih **Tarik dari diskusi** saat menyiapkan
entri baru. Pilihan sakelar mengikuti percakapan pembuatan, termasuk setelah
entri disimpan dan topiknya dibuka lagi dari riwayat. Bila pilihan lama sudah
terhapus dan sesi pembuatannya masih bisa dikenali, sakelar dibuka dalam
keadaan mati. Jika sakelar dimatikan di tengah balasan, balasan tersebut tetap
masuk ke percakapan dan isi formulir tetap utuh.

Pada tampilan dua panel, diskusi dan **Profil** dapat dibuka bersamaan.
Di ponsel, gunakan **Diskusi** dan **Draf Entitas** untuk berpindah. Formulir
mendahulukan nama, kategori, dan deskripsi. Buka **Alias dan tag** untuk
melihat atau menyunting detail tambahan.

Pilih **Audit** untuk membuka **Audit lore**, yang membandingkan draf dengan
Codex, Story Bible, dan relasi, atau **Audit naskah**, yang memakai kutipan
bab yang menyebut entri. Hasil audit tampil di obrolan. Untuk menyimpan edit,
pilih **Simpan perubahan**, periksa nilai sebelumnya dan sesudahnya, lalu
pilih **Terapkan & Simpan**. Ruang obrolan tetap terbuka setelah perubahan
disimpan.

### Rujukan dan konteks permintaan

Saat membuat atau mengembangkan entri, pilih **Lampirkan rujukan** untuk menambahkan profil
Codex, bab, atau kutipan yang kamu cari dalam bab. Misalnya, lampirkan Raka
saat merancang gurunya. Formulir di kanan ditujukan untuk sang guru.
Setelah mengirim pesan, buka **Konteks permintaan** di bawah pertanyaan.
Bagian ini memuat **Rujukan terlampir**, profil, sumber proyek, dan model
yang tercatat saat permintaan diterima. Kamu juga bisa langsung bertanya
dengan konteks bawaan proyek. Pada pesan lama, rincian mengikuti data yang
tersimpan. Balasan yang dilanjutkan memiliki **Konteks sambungan terakhir**.

Saat mengembangkan Raka, misalnya, lampirkan profil Mira atau bab yang
menyebut Raka secara tersirat. Rujukan eksplisit berlaku untuk pesan itu.
Profil Raka, relasi tercatat, dan cuplikan naskah tetap dipakai sesuai
cakupan. **Regenerasi** memakai salinan sumber dari pesan semula.

**Kemunculan di naskah** mencari nama dan alias entri di bab proyek. Kamu bisa
membuka bab yang ditemukan, membaca kutipan asli, dan melihat ringkasan yang
diambil dari kalimat naskah. Pemeriksaan ini berjalan lokal dan bisa digunakan
sebelum mengirim pertanyaan.

Saat membahas entri yang sudah ada di tampilan dua panel, pilih tab **Naskah**
di sebelah **Profil**. Gunakan **Gunakan sebagai rujukan** untuk menaruh
kutipan di kolom pesan sambil membiarkan bab tetap terbuka. Pada tampilan ringkas,
buka **Lihat kemunculan** dari obrolan. Menutup dialog memulihkan posisi obrolan
dan teks yang sedang diketik. Kutipan pilihan dapat dilepas dari kolom pesan.
Untuk adegan yang menyebut Raka sebagai “murid itu”, gunakan **Tambahkan
bab rujukan** dan cari kutipan di bab pilihan.

Jawaban memakai cuplikan bersama profil dan relasi yang tercatat. Buka
**Bab yang dipakai** di dalam **Konteks permintaan** untuk memeriksa kutipan yang dikirim.
**Regenerasi** memakai sumber pertanyaan semula.

Untuk menelusuri hubungan, tanyakan misalnya “Bagaimana hubungan Raka dengan
karakter lain?” atau sebutkan tokoh yang ingin dibahas. Lokakarya mencari
kutipan yang memperlihatkan kemungkinan interaksi, termasuk dengan karakter
yang belum ditautkan di Codex. AI diminta menyebut tindakan atau dialog beserta
kutipan dan judul babnya, lalu menandai tafsir yang masih terbuka. Dua nama
dalam satu bab saja belum cukup untuk menyimpulkan hubungan.

Di dalam **Konteks permintaan**, buka **Relasi tercatat saat dikirim** untuk
melihat data Codex yang dipakai dan **Bab yang dipakai** untuk membaca adegannya.
Pembahasan hubungan tidak menambahkan relasi ke Codex.

### Navigasi dan pemulihan balasan

Gunakan **Riwayat** di ruang obrolan untuk mencari topik entitas, membuka
percakapan tersimpan, atau memulai diskusi baru. Riwayat tampil di kiri pada
ruang yang lebar dan sebagai dialog pada ruang yang lebih sempit. Lokakarya
meminta konfirmasi sebelum berpindah topik jika masih ada suntingan profil
atau pilihan dari tab **Naskah**.

Jika jawaban mencapai batas panjang atau sambungan terputus setelah ada teks,
Lokakarya menyimpan bagian yang diterima dan menampilkan **Lanjutkan jawaban**.
Sambungan ditambahkan pada pesan yang sama dan memakai rujukan awal, termasuk
saat percakapan dibuka kembali. Isi otomatis diterapkan setelah balasan
selesai. Bila pertanyaan belum mendapat balasan, gunakan **Coba Lagi**. Jika
penyedia sedang dijeda setelah beberapa kegagalan, kolom obrolan menampilkan
sisa waktu tunggu.

Di header ruang obrolan, pilih **Atur panjang jawaban**. Pilihan **Ringkas**
(2.048 token), **Standar** (4.096), **Panjang** (8.192), atau **Khusus**
tersimpan per percakapan dan berlaku untuk kirim, **Coba Lagi**, **Regenerasi**,
dan **Lanjutkan jawaban**. Percakapan baru memakai **Standar**. Percakapan
lama tanpa setelan memakai **Ringkas**. Bila kapasitas model yang dikenali
lebih rendah, pengaturan menampilkan batas model yang dipakai.

Lokakarya mengikuti balasan baru saat kamu berada dekat bagian bawah obrolan.
Jika sedang membaca pesan sebelumnya, posisi baca dipertahankan. Gulir kembali
ke bawah untuk mengikuti balasan terbaru.

### Perbarui dari naskah

Dari detail entri yang sudah ada, buka **Perbarui dari naskah**. Lokakarya mencari nama dan alias di seluruh naskah secara lokal, menampilkan jumlah bab yang ditemukan, dan menyiapkan cuplikan yang bisa dipilih. Pemilihan dibatasi hingga delapan cuplikan per analisis. Kamu juga bisa menempelkan kutipan persis dari bab pilihan. Relasi langsung dipakai sebagai konteks dan rahasia penulis bersifat opsional.

Tinjau judul bab dan kutipan untuk setiap usulan. Sunting usulan bila perlu, centang yang akan dipakai, lalu lihat pratinjau dan pilih **Simpan ke Codex**. Alur ini menambahkan pilihan ke deskripsi entri. **Diskusi bebas** membuka alur chat Lokakarya.

### Referensi teknis

- **Deskripsi:** Ruang diskusi interaktif khusus bersama AI untuk menggali dan merancang detail entri lore baru atau menyempurnakan entri yang sudah ada.
- **File terkait:** `src/features/codex-workshop/components/CodexWorkshopPanel.tsx`, `src/features/codex-workshop/hooks/useCodexWorkshop.ts`
- **Tabel DB:** `chatSessions` (`kind: 'workshop'`, `workshopKey`), `codex`
- **Endpoint:** `POST /api/ai/proxy`
- **Catatan:** Sesi chat diisolasi dengan kunci `workshopKey` sehingga sesi diskusi untuk entri yang berbeda tidak bercampur.

---

## Asisten AI & Studio Brainstorming
- **Deskripsi:** Panel obrolan multi-sesi dengan AI yang dilengkapi pemahaman penuh atas Story Bible dan entri Codex terkait dengan dukungan streaming mulus.
- **File terkait:** `src/features/assistant/components/AIAssistantPanel.tsx`, `src/services/ai/index.ts`, `src/hooks/useChatSession.ts`
- **Tabel DB:** `chatSessions`, `aiUsageLogs`
- **Endpoint:** `POST /api/ai/proxy`
- Diskusi AI menyesuaikan jawaban dengan mode sesi dan bahasa pertanyaan.
  Penulis bisa meminta bahasa lain. **Review Prosa** mengutip bagian yang
  dikritik, menjelaskan efeknya bagi pembaca, dan memberi satu contoh revisi
  bila berguna. AI meminta cuplikan bila diperlukan. **Plot & Konsistensi**
  meminta AI membuka penilaian konsistensi dengan **Konsisten**, **Kontradiksi**,
  atau **Belum bisa dipastikan**, lalu memberi sumber yang mendukung statusnya.
  Saat bukti kurang, AI diminta menyebut fakta yang perlu diperiksa. Pertanyaan
  plot terbuka memakai format sesuai kebutuhan. **Tanya Bebas** menandai
  ide baru sebagai usulan. Sesi lama tanpa mode memakai **Tanya Bebas**.
- Balasan Diskusi AI berjalan saat penulis berpindah ke panel lain dalam proyek
  yang sama. Setelah selesai, balasan tersimpan di percakapan asal. Kembali ke
  Diskusi AI memulihkan percakapan yang sedang dibuka.
- Saat penulis berpindah percakapan, permintaan yang sedang berjalan tetap
  terikat ke sesi asal. Daftar menampilkan **Sedang menjawab** selama proses
  berjalan dan **Balasan baru** saat jawaban selesai di luar sesi yang sedang
  dibaca. Membuka percakapan menghapus tanda **Balasan baru**.
- Pilih panjang jawaban per sesi melalui menu di header. Ringkas (2.048), Standar (4.096), Panjang (8.192), atau nilai khusus berlaku untuk pengiriman, regenerasi, dan kelanjutan berikutnya.
- Secara bawaan Diskusi AI meminta hingga 4.096 token per balasan. Tombol
  **Lanjutkan jawaban** menyambung pesan yang mencapai batas atau putus setelah
  sebagian teks diterima, termasuk setelah sesi dibuka kembali. Jika
  penyambungan gagal, teks yang sudah tersimpan tetap dapat dibaca.
- **Coba Lagi** mengirim ulang pertanyaan terakhir yang tersimpan tanpa balasan
  atau mendapat pesan kesalahan. Pertanyaan tetap muncul satu kali di riwayat.
  **Buat Ulang** mempertahankan balasan sebelumnya sampai pengganti selesai.
  Posisi baca dipertahankan saat penulis menggulir ke atas.
- Draf pertanyaan dan lampiran Codex tersimpan di IndexedDB per percakapan.
  Buka kembali percakapan setelah muat ulang untuk mengambil draf. Draf yang
  dikirim dikosongkan setelah pertanyaan tersimpan. Jika penyimpanan pertanyaan
  gagal, draf tetap tersedia.
- Daftar awal Diskusi AI menampilkan 50 sesi terbaru. Pencarian judul mencakup seluruh riwayat Diskusi AI proyek aktif. Kosongkan pencarian untuk kembali ke daftar awal.
- Seleksi teks dalam satu balasan lalu klik **Bawa ke Lokakarya**. Kutipan
  terlihat di Lokakarya dan menjadi konteks saat penulis mengirim pesan.
  Penulis dapat memberi nama pada draf dan meninjaunya sebelum menyimpan ke
  Codex. Di layar kecil, gunakan tombol **Draf Entitas** untuk membuka formulir.
  **Kembali** membuka sesi Diskusi AI yang sama.
- **Lampirkan Lore** menampilkan nama lengkap entri Codex yang dipilih. Klik
  lampiran di draf untuk melepasnya. Smart Auto memilih cuplikan dari pertanyaan
  dan bab saat penulis menekan **Kirim**. **Umum · tanpa bab terpilih** memulai
  dari konteks proyek dan percakapan. Dropdown bab menunjukkan apakah cuplikan
  otomatis aktif, belum disertakan, atau dilampirkan untuk pesan saat ini.
  Untuk sekali kirim, pilih bab dari dropdown lalu pilih **Sertakan cuplikan
  untuk pesan ini** atau **Sertakan ringkasan untuk pesan ini** jika tersedia.
  Mengganti bab melepas lampiran bab untuk pesan yang belum dikirim.
  **Buat Ulang** dan **Coba Lagi** memakai cuplikan dan lampiran yang tersimpan
  pada pesan asal.
- Cuplikan aktif, bab rujukan, entri Codex, dan Linimasa tampil di satu area
  lampiran di bawah pertanyaan. Lepas lampiran dari chip terkait. Baris kontrol
  menempatkan pilihan bab dan tombol kirim pada baris yang sama.
- **Tambah bab rujukan** pada dropdown yang sama memungkinkan kamu memilih
  beberapa bab untuk satu pertanyaan. Pilihan tersimpan bersama draf. Sistem
  mengambil cuplikan relevan dari bab pilihan dalam urutan naskah, hingga
  3.000 karakter per bab dan 12.000 karakter total untuk bab rujukan. Saat bab
  aktif juga dipilih sebagai rujukan, cuplikan rujukan menggantikan konteks
  Smart Auto dari bab aktif. Konteks permintaan menampilkan cuplikan tiap bab
  dan menandai bab yang dipotong, kosong, atau melewati batas.
- Buka **Konteks permintaan** di pertanyaan yang sudah menerima respons untuk
  melihat penyedia, model, cuplikan atau ringkasan bab, rujukan yang dilampirkan,
  Codex, Buku Cerita, relasi, Linimasa, dan riwayat yang ikut dikirim.
  Rincian mengikuti hasil seleksi dan batas ukuran saat permintaan dikirim.
  Riwayat lama tetap menampilkan cuplikan dan lampiran yang sempat tersimpan.
  **Konteks sambungan terakhir** tersedia pada balasan yang dilanjutkan.
- Di mode **Plot & Konsistensi**, buka **Lampirkan Lore → Lampirkan Linimasa** untuk menyertakan ringkasan peristiwa proyek sampai 6.000 karakter pada satu pertanyaan. Lampiran berlaku juga pada percakapan umum. Lepas melalui chip **Linimasa**. Bagian **Linimasa** di **Konteks permintaan** menampilkan teks yang dikirim dan dipakai kembali saat **Buat Ulang**, **Coba Lagi**, atau melanjutkan jawaban itu.

---

<a id="scribble--aksi-rewrite-prosa"></a>

## Nova Editor dan Nova Codex

Gunakan **Percakapan baru** untuk memulai topik lain dan **Riwayat** untuk
membuka kembali topik sebelumnya. Nova Editor menampilkan percakapan bab
aktif, sedangkan Nova Codex menampilkan percakapan Codex proyek aktif.
Judul diambil dari pertanyaan pertama. Saat panel dibuka kembali, Nova
memilih percakapan yang terakhir dibuka di bab atau proyek tersebut. Untuk
menghapus satu percakapan, buka menu opsinya di **Riwayat**, pilih
**Hapus percakapan**, lalu konfirmasi.

Saat browser mendukung kunci lintas tab, Nova memberi tahu jika
percakapan yang sama masih dijawab di tab lain. Pertanyaan yang kamu
ketik tetap ada di kolom pesan untuk dikirim setelah balasan selesai.

Di Nova Editor, **Riwayat** terbuka pada **Bab ini**. Pilih **Semua bab**
untuk melihat percakapan Nova Editor dari bab lain dalam proyek aktif.
Pencarian mencakup judul dan isi pesan. Klik percakapan dari bab lain
untuk membacanya sambil mempertahankan bab dan posisi edit saat ini.
Pilih **Lanjutkan di [nama bab]** untuk membuka bab asal beserta
percakapannya sebelum mengirim pertanyaan berikutnya.

Saat bab dihapus, obrolan Nova Editor tetap bisa dibaca melalui
**Riwayat → Semua bab** dengan label **Bab dihapus** dan judul bab asal.

Nova Editor dan Nova Codex dapat memakai relasi yang tersimpan di graf
proyek. Misalnya, tanyakan hubungan dua tokoh dengan menyebut kedua nama.
Relasi yang dikirim mengikuti pengaturan dan pemilihan konteks AI.

Gunakan **Atur panjang jawaban** di header Nova untuk memilih batas per
sesi. Balasan yang mencapai batas dapat disambung di pesan yang sama.

Tombol **? Cara kerja Nova** di kedua panel menjelaskan penggunaan konteks
dan pintasan kolom pesan. Di Nova Codex, sebut nama tokoh, lokasi, atau
faksi dalam pertanyaan. Ketik `@` di awal pesan atau setelah spasi untuk
memilih entri Codex atau aturan Buku Cerita secara eksplisit. Klik contoh
pertanyaan untuk mengisinya ke kolom pesan, lalu ganti nama contoh sebelum
mengirim.

Di bawah balasan baru Nova Editor dan Nova Codex, buka **Konteks permintaan**
untuk melihat model dan sumber yang dikirim. Bagian **Codex** dan **Relasi**
muncul saat informasi tersebut disertakan. Saat memakai `@`, buka
**Pertanyaan dengan rujukan yang diperluas** untuk melihat informasi
entri atau aturan yang dimasukkan ke pertanyaan.

Di Nova Editor, buka **Naskah · Cuplikan bab**, lalu pilih **Sorot di
editor** untuk menggulir ke cuplikan dan menyorotnya sementara tanpa
memindahkan kursor. Jika cuplikan sudah berubah atau muncul lebih dari
sekali, teks yang dikirim tetap bisa dibaca di panel.

Di Nova Codex, **Tambah bab rujukan** menyertakan cuplikan dari satu bab
untuk pertanyaan yang akan dikirim. Pilihan bab dikosongkan setelah
pertanyaan tersimpan. Buka **Konteks permintaan → Naskah · [judul bab] →
Sorot di editor** untuk membuka bab sumber dan menyorot teksnya sementara.
Jika lokasi cuplikan sudah berubah atau tidak bisa dipastikan, editor
menampilkan pemberitahuan dan salinan yang dikirim tetap tersedia.

Di Nova Editor, pilih **Tambah bab rujukan** untuk mencari dan memilih satu bab lain dari proyek. Daftar bergulir di dalam panel. Nova menyiapkan cuplikan berdasarkan pertanyaan, lalu mengosongkan pilihan setelah pertanyaan tersimpan. **Konteks permintaan** menampilkan cuplikan bab aktif dan bab rujukan secara terpisah. Tombol sorot tersedia pada cuplikan bab aktif. Saat mencoba ulang atau melanjutkan balasan, Nova memakai cuplikan rujukan yang sama.

**Coba Lagi** tersedia pada balasan terakhir yang gagal atau terputus. Nova mengirim ulang pertanyaan pada giliran itu dan mengganti balasannya pada riwayat sesi.

## Snippet dan penulisan ulang prosa

Di panel Snippet, tombol **Opsi** pada setiap kartu selalu terlihat dan
menyediakan aksi **Ubah** dan **Hapus**.

- **Deskripsi:** Fitur penyuntingan dan penulisan ulang teks langsung dari seleksi editor (Tulis Ulang, Perpanjang, Cek Dialog, dll) dengan opsi preview perbandingan.
- **File terkait:** `src/features/editor/components/ActionsPanel.tsx`, `src/services/ai/index.ts`, `src/lib/cleanRewriteOutput.ts`
- **Tabel DB:** `aiActions`, `chapters`, `snapshots`
- **Endpoint:** `POST /api/ai/proxy`
- **Catatan:** Otomatis mengambil snapshot pelindung sebelum teks ditimpa; membersihkan pembungkus format markdown berlebih pada hasil rewrite.
- Pratinjau Snippet mengaktifkan **Ganti Teks** dan **Sisipkan di Bawah**
  setelah balasan lengkap dan berisi teks. Hasil diterapkan sebagai teks
  sesuai pratinjau. Balasan yang terpotong tetap terlihat di pratinjau
  dengan kedua aksi terkunci. Sasaran mengikuti edit di luar
  kutipan. Jika kutipan berubah, pilih teks di editor lalu tekan
  **Gunakan Seleksi Ini** sebelum menerapkan hasil. Pratinjau berpindah ke
  bawah layar saat posisi kutipan tidak lagi bisa dipakai untuk menampilkannya.
- Pratinjau menunjukkan status saat menunggu balasan, menerima teks,
  mencoba ulang, dan siap diterapkan. Penulis bisa membatalkan permintaan
  dari pratinjau dan tetap bekerja di editor selama AI merespons.
- Sorot kutipan dan buka **Tanya AI → Beri masukan** untuk meminta komentar.
  Kolom instruksi bisa diisi dengan pertanyaan seperti “Mengapa dialog ini
  terasa kaku?” atau dikosongkan untuk masukan umum. Pratinjau menampilkan
  kutipan yang dikirim bersama komentar AI. **Salin** menyalin komentar,
  dan **Tutup** menutup pratinjau serta membatalkan permintaan yang masih
  berjalan. Penulis menerapkan revisi sendiri di editor.
- **Sisipkan di Bawah** menggulir ke teks baru dan menyorot sisipannya di
  editor. Sorotan mengikuti edit di luar sisipan dan hilang saat sisipan
  disunting, bab ditinggalkan, atau hasil lain disisipkan. Sorotan hanya
  tampil di editor dan tidak ikut disimpan atau diekspor.
- Snippet meminta 4.096 token output sebagai batas awal dan dapat meminta hingga
  8.192 untuk kutipan panjang. Jika provider menolak karena batas model yang
  disebutkan dalam respons, Snippet mencoba lagi dengan batas tersebut.

---

## Pencarian Semantik & Federated Search
- **Deskripsi:** Mesin pencari adegan naskah berdasarkan makna (cosine similarity vektor MiniLM) yang dipadukan secara paralel dengan pencarian teks leksikal BM25 Orama untuk entri Codex.
- **File terkait:** `src/features/search/components/SemanticSearchPanel.tsx`, `src/services/contextEngine.ts`, `src/services/rag/oramaStore.ts`
- **Tabel DB:** `sceneEmbeddings`, `codex`, `chapters`
- **Endpoint:** Tidak ada (lokal di worker)
- **Catatan:** Indeks naskah diperbarui secara otomatis di latar belakang oleh daemon `useAutoSemanticIndex` saat bab mengalami perubahan.

### Pencarian global (Ctrl+K)

- Memilih hasil Codex langsung membuka dialog detail entri. Memilih hasil
  isi bab menggulir ke frasa pada cuplikan dan menyorotnya selama lima detik.
  Hasil judul saja membuka bab. Jika lokasi cuplikan sudah berubah dan tak
  dapat dipastikan, aplikasi tetap membuka bab dan memberi tahu penulis.
- Kecocokan persis pada judul atau nama diprioritaskan. Bab dengan jenis
  kecocokan yang sama mengikuti urutan manuskrip. Pencarian isi memakai teks
  yang terlihat di bab tersimpan dan berjalan lokal di Web Worker.

---

## Laporan Kualitas Prosa (Prose Report)
- **Deskripsi:** Analitik gaya penulisan naskah tanpa token, mengukur keterbacaan (Flesch-Kincaid adaptif), proporsi kalimat panjang, rasio dialog, dan kata pasif.
- **File terkait:** `src/features/consistency/components/ProseReportPanel.tsx`, `src/lib/proseAnalysis.ts`
- **Tabel DB:** `chapters`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Karakter elipsis disanitasi sebelum penghitungan kalimat agar jeda dialog dramatis tidak membiaskan statistik keterbacaan.

---

## Ekspor Manuskrip Multi-Format
- **Deskripsi:** Pengekspor naskah novel ke format EPUB (XHTML standar), DOCX (hierarki dokumen rapi), PDF, dan Markdown utuh.
- **File terkait:** `src/components/modals/ExportManager.tsx`, `src/services/manuscriptExport.ts`, `src/lib/exportProse.ts`, `src/lib/manuscriptPdf.ts`, `src/lib/epub.ts`
- **Tabel DB:** `chapters`, `projects`
- **Endpoint:** Tidak ada (lokal di browser)
- Daftar pilihan memakai metadata bab. Saat ekspor dimulai, aplikasi
  menyimpan edit tertunda, lalu membaca proyek dan isi bab terpilih dalam
  satu transaksi baca. Bab ditulis sesuai urutan naskah. Pilihan yang
  sudah tidak tersedia saat transaksi dimulai menghentikan ekspor.
- **A04:** PDF dan EPUB membaca HTML sebagai data melalui `parse5` dan
  membangun ulang keluaran dari elemen prosa yang diizinkan. Format dasar
  seperti tajuk, paragraf, tebal, miring, daftar, kutipan, dan pindah baris
  dipertahankan. EPUB juga menyimpan perataan teks yang didukung dan tautan
  web absolut HTTP atau HTTPS. Tautan lain dipertahankan sebagai teks.
  Gambar, kontrol, media, markup nonprosa, dan atribut catatan revisi
  disaring. HTML naskah di penyimpanan tetap tersedia dalam bentuk asli.
- **Catatan:** PDF dan DOCX memberi waktu kembali ke browser berkala tiap
  delapan bab selama perakitan. Cakupan karakter PDF mengikuti font yang tersedia.

---

## Snapshot & Visual Diff Revisi
- **Deskripsi:** Sistem versioning draf naskah bab per-titik waktu dengan modal perbandingan visual kata-demi-kata (LCS diff) berwarna hijau/merah.
- **File terkait:** `src/features/editor/components/SnapshotPanel.tsx`, `src/features/editor/components/SnapshotDiffModal.tsx`, `src/lib/textDiff.ts`
- **Tabel DB:** `snapshots`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Algoritma diff beroperasi di level kata dengan fallback cerdas per-baris untuk dokumen masif guna mencegah kehabisan memori.

---

## Pencadangan Otomatis & Google Drive Sync

Konflik dengan cadangan Drive yang lebih baru perlu persetujuan di dialog aplikasi sebelum mengirim versi lokal. Login dengan Google Client ID kosong menampilkan pemberitahuan di Pengaturan.

- **Data & Cadangan** menampilkan titik pulih terakhir dan aksi unduhan di awal tab. Pemulihan file menampilkan nama file, tanggal arsip, dan jumlah novel setelah validasi. Perlindungan penyimpanan, pemeriksaan relasi, dan cache semantik tersedia di **Pemeliharaan data**.
- **F19/F20:** Backup penuh dan per-proyek menunggu simpan editor lalu membaca snapshot cadangan dalam satu transaksi readonly. Serialisasi Blob dan kompresi dilakukan di luar transaksi. Drive memulai retensi setelah unggahan mengembalikan ID. Kegagalan retensi dilaporkan terpisah. [Kontrak backup](backup-format.md)
- **A03/A05:** Daftar Drive dibaca sampai halaman terakhir sebelum cek konflik dan rotasi. Jika daftar gagal dimuat, sinkronisasi berhenti. Retensi hanya berlaku untuk cadangan bertanda. Arsip dengan pola nama lama yang dikenali tetap tersedia sebagai titik pulih. [Retensi Drive](backup-format.md#retensi-drive-f20)
- **Deskripsi:** Sistem cadangan berkala ke file terkompresi gzip, retensi kuota otomatis, dan integrasi opsional ke folder Google Drive pribadi via GIS token.
- **File terkait:** `src/services/backupService.ts`, `src/services/driveBackupService.ts`, `src/lib/backupValidation.ts`, `src/lib/backupIO.ts`, `src/lib/backupLimits.ts`, `src/lib/backupRetention.ts`, `src/hooks/useAutoBackup.tsx`
- **Tabel DB:** `backups`
- **Endpoint:** Tidak ada (langsung ke IndexedDB & Google Drive API)
- **Catatan:** Format keluaran v8; legacy v3–v7 diterima melalui normalisasi eksplisit. Service membedakan restore seluruh workspace dengan impor novel baru, memeriksa schema/ID/FK/checksum, membatasi file/dekompresi/record, dan hanya menerima data URL raster yang diizinkan. Kegagalan snapshot pengaman membatalkan restore; transaksi restore tetap atomik. UI menampilkan pesan penolakan dari service. Kontrak lengkap, keterbatasan auto internal, dan cakupan tes terdapat pada [format backup](backup-format.md).

---

## Dashboard Statistik & Progres Menulis
- **Deskripsi:** Dasbor ringkasan eksekutif novel: total kata, target harian, distribusi status bab, kuota penyimpanan browser, dan audit token AI.
- **File terkait:** `src/components/panels/DashboardPanel.tsx`, `src/lib/dailyProgress.ts`, `src/hooks/useDailyProgress.ts`
- **Tabel DB:** `projects`, `chapters`, `aiUsageLogs`
- **Endpoint:** Tidak ada (lokal)
- **Catatan:** Perhitungan delta kata harian menggunakan tanggal lokal pengguna tanpa ketergantungan timezone server.

---

## Navigasi Studio & Footer Utilitas Sistem
- **Deskripsi:** Navigasi 5 studio kerja utama (Menulis, Dunia & Lore, Visual & Peta, Analisis & Naskah, Asisten AI) dengan footer dock minimalis untuk utilitas sistem (Pengaturan, Panduan Pengguna, Log Error).
- Klik nama studio atau panah untuk membuka atau menutup submenu. Sidebar
  membuka satu submenu pada satu waktu. Studio aktif tetap ditandai saat
  submenu studio lain terbuka. Pilih item submenu untuk pindah panel. Di
  ponsel, sidebar tetap terbuka saat menelusuri submenu dan menutup setelah
  memilih panel selain Editor.
- **File terkait:** `src/components/layout/Sidebar.tsx`, `src/lib/studioNavigation.ts`
- **Tabel DB:** Tidak ada (state navigasi lokal)
- **Endpoint:** Tidak ada
- **Catatan:** Footer sistem menggunakan dock bar ringkas berbasis ikon dengan label kategori proporsional untuk mengoptimalkan ruang vertikal daftar bab dan menghindari kepadatan teks.

---

---

## Pengecek Kontinuitas & Audit Konsistensi Batch (Prompt Caching)
- Buku Cerita menampilkan **Aturan tambahan** selama ada aturan khusus yang berisi teks. Mengosongkan isi lalu menyimpannya menyembunyikan aturan dari panel dan mengecualikannya dari pembanding Cek AI.
- Pada pratinjau, **Lihat di Buku Cerita** membuka sumber proyek. Bagian **Aturan tambahan** menampilkan aturan di luar kolom bawaan, termasuk aturan dari impor. **Simpan aturan** lalu **Kembali ke Cek AI** memperbarui pratinjau. Hitungan isian memakai penyaringan nilai yang sama dengan konteks AI, termasuk mengabaikan pilihan genre atau nada yang kosong. Hasil pemeriksaan lama tetap merujuk pada konteks saat pemeriksaan dijalankan.
- Cek AI menampilkan panjang teks dan data proyek yang tersedia. Tiap permintaan membaca satu bab, maksimal 48.000 karakter awal. Kartu membedakan kutipan yang cocok dengan teks permintaan dari kutipan yang belum cocok. Tombol untuk membuka kutipan tersedia saat cocok. Pembanding ditampilkan bersama jenis sumber jika kutipannya ditemukan di bagian konteks yang sesuai. Kecocokan teks tetap memerlukan penilaian penulis atas maknanya.
- **Cara menggunakan** membuka contoh dan topik Cek AI di Panduan. Tombol **Buka** pada topik mengembalikan hasil yang sedang ditinjau.
- **Deskripsi:** Pengecekan konsistensi naskah dengan AI terhadap Story Bible, Codex Lore, Relasi Karakter, dan Linimasa Peristiwa. Menyediakan mode pemeriksaan bab tunggal dan mode **Audit Batch** (antrian berurutan untuk banyak bab sekaligus).
- **File terkait:** `src/features/consistency/components/ConsistencyPanel.tsx`, `src/services/ai/index.ts`, `src/lib/timelineSummary.ts`
- **Tabel DB:** `chapters`, `codex`, `bible`, `relationships`, `timeline`
- **Endpoint:** Provider AI (`openrouter`, `google`, `claude`, `groq`, dll.)
- **Catatan:** Mode Batch memproses bab secara sekuensial dengan bilah progres real-time dan opsi pembatalan aman. Segmen pengetahuan yang identik antar-bab dapat memakai cache prompt pada provider yang mendukungnya. Besarnya penghematan bergantung pada cache hit dan aturan provider. Hasil disajikan dalam akordeon ringkas per bab dengan deep link langsung ke kutipan terkait di editor manuskrip.


## Round-trip Proyek (F10)

Ekspor/impor per-proyek menyertakan continuityTriage. Impor menetapkan ID baru lalu memetakan workshopKey entry:<id> serta findingId gap/unused (Codex), rel (relasi), tl dan chrono (timeline). Pesan chat, HTML naskah, dan new:<seed> tidak diubah. Referensi triage yang sudah tidak punya target dibuang sebagai status basi; format finding asing atau target workshop invalid membatalkan impor secara atomik. Backup lama tanpa triage tetap diterima.

## Pencarian Orama (F08/F09)

Panel gabungan memakai oramaSync.searchWithScores(projectId, query, limit), bukan singleton Orama main-thread. Worker memastikan proyek terinisialisasi dan memproses INIT/mutasi/search secara berurutan. Skor BM25 tetap dinormalisasi sebelum digabung dengan hasil adegan. Codex dapat dicari tanpa indeks adegan; pergantian proyek membatalkan tampilan hasil lama. Error pencarian worker diteruskan ke panel.

Hook creating memakai generated key dari onsuccess dan menjadwalkan pembacaan record final hanya sesudah commit. Mutasi per key dalam transaksi digabung; search menunggu pembacaan post-commit, rollback tidak diindeks. Setup hook idempotent; indexEntry bersifat upsert agar tidak menghasilkan dokumen duplikat. Update/delete tetap melalui worker.

## Streaming, Retry, dan Rewrite Lifecycle (F12/F14/F15)

Parser sse.ts memproses frame SSE lintas-chunk/CRLF/multiline dan buffer akhir, serta protokol OpenAI-compatible, Gemini dan Claude. Error frame, JSON rusak, teks kosong dan terminasi tak lengkap menggagalkan operasi; output parsial tidak dianggap sukses. Stream tanpa onChunk tetap dapat dikonsumsi. Reader dibatalkan/dilepas saat selesai/error/abort; timeout idle dan AbortError tetap diteruskan. Penanda sukses: [DONE]/finish_reason, finishReason Gemini, atau message_stop Claude. Batas max-token provider tetap diperlakukan sebagai terminasi sesuai respons provider.

Facade meneruskan onRetry untuk chat/rewrite, termasuk fallback. Consumer mengosongkan buffer pada retry; hasil final attempt sukses menjadi sumber utama, sehingga teks percobaan lama tidak menempel pada hasil baru. Callback chat yang bukan sesi aktif diabaikan. Penghentian chat manual tetap mempertahankan output parsial sesuai perilaku sebelumnya. Rewrite memakai identitas run, ref timer dan cleanup finally/unmount/ganti bab; request dibatalkan dan callback terlambat diabaikan. Preview gagal dibuang agar teks parsial tidak diterima sebagai rewrite sukses.

## Privasi Provider dan Fallback AI (F17)

Pengaturan AI menyediakan mode hanya lokal (ai_local_only) dan daftar izin fallback (ai_fallback_providers). Default fallback lintas-provider kosong, termasuk instalasi lama yang sudah menyimpan key cloud. Provider utama cloud yang dipilih eksplisit tetap dapat dipakai saat mode lokal mati. Ollama gagal tidak berpindah ke cloud kecuali target dicentang dan memiliki key. Mode lokal menolak semua inferensi cloud termasuk override per aksi dan pemanggilan langsung callProxy; pilih Ollama sebagai provider utama. Daftar izin tetap tersimpan tetapi tidak aktif selama mode lokal menyala.

Diskusi AI, Nova, Snippet, dan Lokakarya Codex memakai penyedia yang dipilih
penulis. Kunci sesi, kunci persisten, atau konfigurasi kunci di server lokal
membuat penyedia cloud tersedia selama mode lokal mati. Jika akses hilang,
pulihkan kunci atau pilih penyedia dari pilihan yang tersedia untuk melanjutkan.

Izin langsung dipersist lewat useAISettings dan dibaca ulang sebelum setiap dispatch/retry; pencabutan selama retry memblokir request berikutnya. Storage tidak tersedia atau nilai local-only rusak bersifat fail-closed. Request yang sudah dikirim tidak dapat ditarik kembali. Indikator global menampilkan tujuan request inferensi terakhir (lokal/cloud); error karena kebijakan tidak dihitung sebagai kegagalan koneksi provider. Ini mengatur inferensi yang membawa naskah, bukan download model lokal, daftar model, Drive, atau autentikasi layanan. Pemilihan provider adalah pilihan pengguna; tidak ada perpindahan default utama secara otomatis.

## Ringkasan Otomatis dan Metrik AI (F29/F13)

**Pengaturan → Konfigurasi AI → Preferensi → Ringkasan bab otomatis**
nonaktif secara bawaan dan berlaku langsung untuk browser ini. Setelah
penulis meninggalkan bab selama delapan detik, proses mengirim seluruh HTML
bab. Naskah hingga 12.000 karakter diringkas dalam satu permintaan. Naskah
lebih panjang dibagi menjadi bagian maksimal 12.000 karakter dengan tumpang
tindih 600 karakter; setiap bagian diringkas lalu catatannya disatukan menjadi
ringkasan akhir. Ini menambah permintaan AI untuk bab panjang. Kembali ke bab
sebelum timer berjalan membatalkannya. Bab dengan HTML kurang dari 50 karakter,
ringkasan manual, atau ringkasan otomatis yang masih sesuai sumber dilewati.
Ringkasan lama yang tidak lagi cocok dengan isi bab dibuat ulang dari seluruh bab.

Daemon memakai penyedia utama dari pengaturan, tanpa penyedia cadangan.
Cloud memerlukan kunci browser. Dalam mode lokal, Ollama harus dipilih dan
diaktifkan. Mematikan ringkasan membatalkan antrean dan membatalkan permintaan
di browser. Permintaan yang sudah diterima penyedia dapat berlanjut di sana.

Ringkasan otomatis menyimpan `summarySourceHash` (SHA-256 seluruh HTML sumber)
dan mencatat revisi sumber di `summaryUpdatedAt`. Ringkasan manual menghapus
hash dan mencatat waktu simpan, termasuk saat penulis mengosongkannya.
Ringkasan lama berisi teks tanpa hash yang valid dipertahankan sebagai
ringkasan manual. Bab dengan ringkasan manual dilewati sebelum panggilan AI.
Setelah respons, transaksi `chapters` memeriksa kepemilikan ringkasan lagi
serta mencocokkan proyek, konten, revisi, dan metadata ringkasan dari awal
permintaan. Bab yang berubah atau dihapus membuat hasil dibuang.
Permintaan bersamaan untuk bab yang sama ditahan oleh `inFlight`. Perpindahan
bab berikutnya dapat memperbarui ringkasan AI bertanda hash.

F13: temperature 0 dipertahankan pada payload Claude, Gemini, dan OpenAI-compatible; hanya null/undefined memakai default 0,7. Usage Claude digabung oleh parser SSE dari message_start hingga message_stop; perhitungan prompt menjumlah input + cache-read + cache-creation, dan angka token nol tidak diganti estimasi. Pemeriksaan parameter ini tidak menggantikan batas model/provider; belum memakai provider nyata.

## Pembatalan Context Worker (F16)

contextProtocol.ts mendefinisikan union pesan task/CANCEL/indexing. Timeout idle contextEngine mengirim { type: CANCEL, payload: { cancelId } } yang sama dengan receiver. Worker hanya menandai ID aktif; cancel terlambat/tidak dikenal diabaikan dan state request dibersihkan pada finally. Hasil/error dari request yang dibatalkan tidak dipost ke pemanggil yang sudah timeout.

Checkpoint dilakukan sebelum pekerjaan, setelah pemuatan model dan embedding, serta di jalur preview DB. Scan chunk Codex memberi kesempatan event loop setiap 16 chunk agar cancel dapat diterima. Pembatalan kooperatif: operasi sinkron tunggal atau embedding yang sedang berlangsung tidak dipreempt di tengah instruksi. Unduhan model bersama dan indexing latar fire-and-forget dapat tetap berjalan karena tidak eksklusif milik request yang timeout.

## Privasi Kredensial dan Log (F27)

Pengaturan AI memiliki pilihan **Selama sesi tab ini** dan **Ingat di browser ini**,
berlaku sesudah **Simpan Pengaturan AI**. Instalasi baru memakai sesi; key lama yang
sudah permanen tetap tersedia sampai pengguna menyimpan pilihan lain. Mode sesi
menulis hanya ke sessionStorage dan membuang salinan localStorage; reload tetap
mempertahankan sesi, dan browser dapat menyalin/memulihkan sesi saat membuka atau
memulihkan tab. Pilihan permanen memakai Base64 legacy yang dapat dibalik, bukan
enkripsi. Script pada origin yang sama atau akses profil browser tetap dapat
membaca key. Pembacaan hook dan facade memakai credentialStore yang sama.

**Hapus semua API key dari browser ini** langsung menghapus salinan permanen,
sesi dan isian tab aktif; tab lain dapat masih memiliki sesi/isian sendiri.
Penghapusan tidak mencabut key pada provider, key .env server, atau membatalkan
request/retry yang sedang berjalan. Tidak ada key lama yang dihapus otomatis
saat membuka pengaturan/upgrade. Kegagalan storage ditampilkan sebagai error.

Log Sistem mengutamakan privasi: hanya source/kode/provider yang dikenal serta
diagnostik angka/boolean yang diizinkan. Prompt, respons mentah, key, model/nama
bebas dan stack tidak masuk log baru. Log lama disaring saat ditampilkan; salinan
asli di DB tetap sampai pengguna memilih Hapus Log Manual atau retensi 30 hari.
Pesan error langsung untuk pengguna tidak dihapus; detail debugging pada log
menjadi lebih terbatas. Tidak ada schema/dependency baru untuk perubahan ini.

## Dialog Konfirmasi dan Navigasi Legacy (F25/F26)

ConfirmDialog pada impor/restore memakai dialog native dengan showModal, role
alertdialog dan label/deskripsi yang terhubung ke judul/isi. Fokus awal memilih
Batal; Tab dan Shift+Tab berputar di kontrol dialog. Bagian aplikasi di belakang
menjadi inert; top-layer menangani modal bertingkat. Escape/backdrop meminta
pembatalan ketika tidak busy. Saat busy kedua aksi dinonaktifkan, dismissal ditahan
dan fokus tetap di modal. Sesudah close/unmount, fokus kembali ke pemicu bila
masih terhubung. Browser harus mendukung HTMLDialogElement.showModal; kontrak
keyboard/nesting diuji pada Chromium, belum screen reader manual.

Dialog ekspor dan pemilih proyek memakai dialog native yang sama. Fokus
awal memilih **Tutup**, Tab tetap di dialog, dan Escape atau penutupan
mengembalikan fokus ke pemicu. Operasi yang masih berjalan menahan
penutupan. Pesan kegagalan tampil di dalam dialog agar bisa dibaca dan
ditindaklanjuti sebelum kembali ke editor.

Preferensi navigasi lama dipulihkan ke panel aktif: arc membuka Peta Kontinuitas,
orphans membuka Kesehatan Codex (tempat tab Saran Entitas/Yatim tersedia), nilai
asing kembali ke Editor. Mode workshop tanpa target membuka halaman Lokakarya.
openWorkshop dengan target membuka Lokakarya dan Kembali memulihkan panel
asal. Mode canonical ditulis kembali ke preferensi panel aktif. Riwayat tab studio
menormalisasi legacy dan tidak menyimpan workshop. MainView memberi fallback
untuk mode yang tidak valid; proyek/bab dan deep link Codex/Atlas tetap utuh.
Pemetaan legacy membuka panel induk, tanpa merekonstruksi karakter atau subtab
lama yang tidak tersimpan. Tidak ada migrasi data novel.

## Pemuatan Awal dan Offline (F22)

Dialog ekspor memuat kode DOCX ketika dibuka. Renderer PDF, EPUB, dan parser
prosa bersama dimuat saat penulis memilih dan membuat ekspor terkait.
Registry ikon menu aksi berdiri sendiri sehingga panel Snippet tetap lazy.
Worker konteks memuat transformers ketika fitur embedding memerlukannya; tugas
token/eksak tidak mengimpor runtime model. Tokenizer tetap ada di entry worker.

Aset lazy tetap diprecache agar tersedia sesudah instalasi offline selesai.
Smoke production membuktikan reload editor, worker token baru dan unduhan Markdown
melalui dialog ekspor saat jaringan offline. Model semantik eksternal tetap butuh
unduhan/cache tersendiri. Hasil pengukuran dan batas ada di [laporan F22](reports/benchmarks/f22.md).

## Query Naskah Besar (F23)

Daftar bab, statistik header dan dashboard memakai indeks metadata (judul, status,
urutan, jumlah kata dan waktu edit), sehingga tidak membaca ulang seluruh HTML
setiap simpan. Metadata diperbarui otomatis dalam transaksi penulisan bab; impor,
restore, duplikasi, rollback dan penghapusan tetap konsisten. Auto-index membaca
satu key waktu edit terbaru. Schema naik append-only ke v34, tanpa tabel baru.

Pencarian adegan umum tetap menilai semua vektor proyek dengan skor exact dan urutan
seri yang sama, tetapi membacanya per batch dan mempertahankan hanya top-k hit.
Pencarian yang dibatasi ke satu bab, seperti konteks penulisan Draf Bab AI,
memakai indeks gabungan proyek+ bab agar tidak memindai vektor bab lain.
Memori dibatasi; latency pencarian tidak dijanjikan selalu turun. Analisis yang
memerlukan isi bab tetap membaca teks. Metodologi/hasil: [F23](reports/benchmarks/f23.md).


Pilihan bab di Gaya Prosa mengikuti daftar bab proyek. Memilih bab yang belum tercakup memperbarui laporan otomatis. Gaya Prosa menampilkan lima temuan per langkah, dengan pilihan seluruh naskah atau satu bab dan batas 40 temuan untuk masing-masing pilihan. Panel mendahulukan pasangan kata berdekatan dengan cuplikan dan tautan ke naskah. Cara menggunakan membuka panduan revisi.
