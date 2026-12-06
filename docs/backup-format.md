# Format Backup dan Pemulihan

Data dasar ekspor menggunakan **format v13**. Arsip yang memuat Moodboard
mengemasnya dalam kontainer biner tersendiri. Kedua versi ini independen
dari skema IndexedDB **v40**. Konstanta versi data dasar berada di
`src/lib/backupFormat.ts`.

Urutan kejadian di `chapters[].planPoints` ikut dalam backup dan impor proyek sebagai daftar teks opsional.

Versi 13 menyimpan draf Diskusi AI dan memetakan ulang ID lampiran bab dan Codex
ketika proyek diimpor. Cadangan lama yang tidak memiliki draf tetap terbaca.

Versi 12 mulai menyimpan `novelNotes` pada backup workspace dan ekspor proyek.
Impor proyek memetakan ulang `projectId` dan setiap ID dalam `chapterIds`.
Cadangan sebelum v12 tanpa tabel ini dipulihkan dengan daftar catatan kosong.

## Membaca dan mengonversi arsip portabel

`src/lib/portableBackup.ts` dapat digunakan dari skrip atau browser tanpa
Dexie. `readPortableBackup(blob, scope?)` membaca JSON UTF-8, gzip, atau
arsip Moodboard dengan
batas ukuran, memvalidasi record dan relasi, serta memeriksa checksum envelope
dan hash aset yang disertakan. `validatePortableBackup(input, scope?)` melakukan
pemeriksaan yang sama pada objek yang sudah dibaca. Jika `scope` tidak
diberikan, pembaca menggunakan nilai di envelope atau `all` untuk arsip lama
tanpa scope.

`convertPortableBackup(input)` menerima objek dari ekspor mandiri v3–v13.
Konverter memeriksa checksum asli, mengisi tabel legacy yang absen dengan
array kosong, menormalkan record seperti saat restore, dan membuat envelope
v13 dengan checksum baru. Scope, waktu, ID asal, dan metadata sumber
dipertahankan. Gambar inline legacy diberi hash jika belum memilikinya.
Konverter menolak gambar yang hanya bisa diambil dari database asal. Untuk
sumber semacam itu, gunakan ekspor lengkap dari workspace yang memiliki aset.

```ts
import { readBackupFile } from './src/lib/backupIO';
import { convertPortableBackup, serializePortableBackup } from './src/lib/portableBackup';

const input = await readBackupFile(file);
const portable = await convertPortableBackup(input);
const json = serializePortableBackup(portable, 2);
```

Hasilnya dapat disimpan sebagai `.json`, dibaca lagi oleh aplikasi, atau
diproses sebagai JSON oleh importer lain. File dan folder lokal serta Drive
menerapkan batas baca sebelum menerbitkan arsip. Folder dan Drive dapat
menggunakan gzip.

## Arsip Moodboard

Ekspor novel dan ruang kerja yang memiliki gambar referensi memakai
ekstensi `.aetherscribe`. File, cadangan folder, dan unduhan Drive
memakai pembaca yang sama. Header dimulai dengan `ASMB` dan nomor versi
kontainer. Header memuat panjang manifest dan checksum SHA-256 manifest.
Setelah manifest JSON, arsip menempatkan data dasar v13 dan Blob WebP
sesuai panjang yang tercatat. Manifest menyimpan metadata Moodboard,
urutan aset, dan hash setiap Blob.

Pembaca memeriksa cakupan cadangan, kepemilikan entri, urutan, panjang
arsip, format WebP, batas dimensi, dan checksum sebelum menulis database.
Arsip biner dibatasi hingga 512 MiB, manifest hingga 32 MiB, dan data
dasar JSON hingga 128 MiB. Gambar besar dibatasi 1.600 piksel dan 256 KiB
serta thumbnail 192 piksel dan 12 KiB. Jumlah gambar per entri mengikuti
kapasitas perangkat dan batas teknis arsip. Impor proyek memetakan
metadata ke entri salinan. File workspace JSON/gzip lama dipulihkan
sesuai cakupannya, dengan snapshot pra-pemulihan yang menjaga Moodboard
workspace aktif.

Cadangan internal otomatis dan pra-pemulihan menyimpan metadata
Moodboard dengan checksum serta tautan ke Blob lokal. Blob yang masih
dirujuk snapshot bertahan setelah gambar dihapus atau diganti. Rotasi
memangkas tautan bersama snapshot yang dihapus dan melepaskan aset ketika
semua rujukannya sudah hilang.

## Scope dan validasi

`restoreData(input)` hanya menerima cadangan seluruh workspace (`scope:'all'`). `importProjectData(input)` hanya menerima `scope:'project'` dengan tepat satu proyek dan menambahkan salinan baru melalui remap ID. UI memvalidasi sebelum konfirmasi; service memvalidasi lagi agar internal/Drive tidak dapat melewati pemeriksaan tersebut.

Pemulihan dari file menampilkan status pemeriksaan, lalu nama file, tanggal
arsip, dan jumlah novel setelah validasi. Konfirmasi memakai input asli agar
service bisa memverifikasi checksum kembali.

Schema memeriksa envelope, tipe field inti dan metadata yang dikenal, array, enum, ID positif/unik, kunci unik Bible/kategori/triage, serta referensi proyek, bab, Codex, dan peta. Referensi lintas-proyek ditolak. Metadata JSON tambahan pada record dipertahankan, tetapi tabel yang tidak dikenal, objek non-JSON, siklus, dan kunci prototype berbahaya ditolak. Validasi backup tidak menghapus markup pada teks sumber. Atlas memperlakukan judul marker/nama Codex sebagai teks saat render DOM, termasuk setelah impor (F01; lihat [katalog fitur](features.md)). Konten HTML modul lain mengikuti kebijakan modul masing-masing.

Versi 3–13 dapat dibaca. Scope yang tidak ditulis pada v3–v7 diperlakukan sebagai seluruh workspace. Setelah checksum data asli diverifikasi, tabel opsional yang absen dinormalisasi menjadi array kosong. Normalisasi tidak mengubah input atau checksum aslinya. Mulai v8, scope dan `imageMode` wajib. Cadangan penuh mewajibkan tabel sesuai versi. Ekspor per proyek memiliki tabel opsional sesuai cakupannya.

### Lokasi penting Atlas di v11

Peran lokasi penting tersimpan di `mapMarkers.meta.importantLocations`
sebagai daftar `{ pinId, role }` pada area. Impor proyek memetakan setiap
`pinId` ke pin salinan dan memvalidasi bahwa pin berada pada peta yang sama.

### Tempat singgah Atlas di v10

Atribut titik ada di `mapMarkers.geometry[]` untuk rute. Impor proyek
memetakan `codexId` titik ke entri salinan, lalu `pinId` setelah semua
penanda memperoleh ID baru. ID titik, nama, dan visibilitas ikut disalin.
Referensi pin hanya sah untuk pin pada peta dan proyek yang sama.
Area bisa menyimpan gaya batas di `meta.areaStyle` serta identitas dan
sudut tegas di `geometry[].pointId` dan `geometry[].sharp`. Semua atribut
ini opsional dan ikut tersalin saat impor.

### Sampul Codex di v9

Cadangan lengkap dan ekspor per novel membawa pasangan sampul dan thumbnail
beserta hash. Unduhan dengan sampul memakai gzip jika tersedia. Saat
mengimpor novel, pasangan mengikuti ID entri salinan.
Cadangan otomatis internal memakai referensi hash untuk menghindari duplikasi
gambar. Jika versi gambar yang dirujuk sudah diganti atau dihapus, pemulihan
otomatis itu memerlukan cadangan lengkap. Pemulihan berhenti sebelum mengubah
workspace jika aset yang dibutuhkan tidak tersedia.

Ekspor v8 sejak DB06 menyertakan ID sumber, naskah, dan metadata penulis untuk
bab. `listMetadata` disimpan di IndexedDB sebagai tuple indeks turunan.
Cadangan lama yang membawanya tetap dapat dibaca. Setelah checksum asli cocok,
impor dan restore melepas tuple tersebut. Dexie menghitungnya dari isi dan
metadata bab pada saat insert.

Checksum SHA-256, bila tersedia pada input, wajib cocok; ketidaktersediaan Web Crypto tidak lagi melewati verifikasi. Legacy tanpa checksum masih diterima setelah validasi struktur. Checksum mendeteksi kerusakan, bukan membuktikan asal/kepercayaan suatu file.

Cadangan seluruh workspace mempertahankan snapshot tanpa bab induk di
`data.snapshots`. Field opsional `orphaned: true` menandai bahwa `chapterId`
adalah ID historis. Teks, label, dan waktu tetap utuh. Saat membaca cadangan
lama, aplikasi memeriksa checksum asli sebelum menambahkan penanda untuk
snapshot yang induknya hilang. Snapshot bertanda tidak muncul di riwayat bab
meskipun ID lama dipakai kembali. Untuk mengambil teksnya, periksa field
`content` berdasarkan ID snapshot pada ekspor seluruh workspace.

Impor satu novel tetap mensyaratkan bab induk yang ada di file. Pengecualian
cadangan penuh berlaku khusus untuk relasi bab pada snapshot dan tetap
mewajibkan ID serta struktur record yang valid.

## Aset gambar Atlas

| Jalur | Isi gambar | Kebijakan pemulihan |
|---|---|---|
| File, folder, Drive, ekspor novel | `imageMode:'full'`, `imageDataUrl` dan `imageAssetId` | Gambar didekode tanpa jaringan; identitas hash diperiksa. |
| Auto internal | `imageMode:'references'`, hanya `imageAssetId` | Cocokkan SHA-256 dengan Blob yang masih tersedia di tabel maps; jika tidak ada, batalkan sebelum snapshot/clear. |
| Snapshot pra-restore | `imageMode:'full'` | Gambar lengkap untuk mengembalikan workspace meskipun gambar live telah diganti/dihapus oleh restore. |

`imageAssetId` adalah SHA-256 heksadesimal huruf kecil dari byte UTF-8 string
`imageDataUrl` secara persis, termasuk awalan MIME dan padding base64.
`maps.id` adalah ID record yang dipakai `mapMarkers`. Field khusus backup
dilepas sebelum baris peta dimasukkan ke IndexedDB.

Auto internal sengaja bukan cadangan gambar mandiri. Jika gambar lama sudah tidak tersedia, gunakan file/Drive lengkap. Untuk legacy tanpa hash maupun data URL, restore hanya mempertahankan Blob live dengan `id`, `projectId`, `createdAt`, `width`, dan `height` yang sama; jika tidak cocok, restore dibatalkan. Legacy tidak dapat membuktikan versi historis gambar ketika gambar pernah diganti dengan dimensi sama. Peta yang memang sudah tidak memiliki Blob saat dicadangkan diberi `imageMissing:true`; status tersebut dipertahankan secara eksplisit.

## Record, satuan waktu, dan identitas

Setiap tabel di `data` berisi array record JSON. ID berupa bilangan bulat aman
positif dan unik per tabel dalam satu arsip. Restore workspace mempertahankan
ID. Impor satu novel membuat ID baru dan memetakan ulang referensi. Pada tabel
yang punya `projectId`, referensi mengarah ke record dalam proyek yang sama.
Teks naskah, isi pesan, judul, dan slug kategori dipertahankan sebagai string.

| Record | Isi dan relasi penting |
| --- | --- |
| `projects` dan `chapters` | Proyek, naskah HTML, metadata penulis, dan urutan bab. Bab merujuk ke proyek lewat `projectId`. |
| `snapshots` | Isi historis dan `chapterId`. Pada cadangan penuh, `orphaned:true` menjadikan ID tersebut identitas historis. |
| `codex`, `codexCategories` | Entri dan definisi kategori kustom. `category` memakai slug bawaan atau slug kustom dalam proyek. |
| `codexCovers` | Satu pasangan sampul dan thumbnail per `codexId` di proyek yang sama. Cadangan lengkap menyimpan data URL dan hash untuk kedua varian. |
| `bible`, `aiActions`, `glossary` | Aturan cerita, prompt, dan istilah milik proyek. `bible.key` dan `codexCategories.slug` unik dalam proyek masing-masing. |
| `timeline`, `relationships` | Peristiwa dapat merujuk ke bab dan daftar ID Codex. Relasi merujuk ke dua ID Codex melalui `sourceId` dan `targetId`. |
| `chatSessions`, `plotPromises` | Pesan, batas keluaran per sesi opsional (`maxOutputTokens`, bilangan bulat positif), tautan bab aktif, target Workshop `entry:<id>`, serta janji plot dengan referensi bab/Codex opsional. `messages[].requestSnapshot` dapat menyimpan judul, cuplikan dan status bab rujukan, nama lampiran, serta ringkasan Linimasa. Untuk diskusi entri Lokakarya, `workshopEvidenceStatus` opsional mencatat apakah cuplikan disertakan, kosong, atau gagal dimuat. Judul dan teks sumber merupakan salinan saat pertanyaan dikirim. `sentContext` dan `continuationContext` pada balasan menyimpan rincian bahan yang dikirim sebagai teks. `draft` menyimpan teks, revisi, dan ID lampiran bab dan Codex yang dipetakan ulang saat impor proyek. Field bab rujukan bersifat opsional agar cadangan lama tetap terbaca. |
| `maps`, `mapMarkers` | Dimensi peta dalam piksel dan gambar inline untuk ekspor lengkap. Penanda memakai koordinat relatif 0–1 dengan `mapId`, `linkedMapId`, dan `codexId` sesuai jenis relasinya. Bentuk rute opsional disimpan di `meta.routeStyle` (`straight` atau `curved`), dengan lurus sebagai bawaan untuk data lama. Pilihan tampilkan titik antara disimpan di `meta.showIntermediatePoints` (boolean opsional). |
| `continuityTriage` | Status temuan kontinuitas. `findingId` unik dalam proyek dan ID yang termuat di dalamnya diremap ketika mengimpor. |

Untuk pertanyaan tentang hubungan, `requestSnapshot.workshopRecordedRelations`
menyimpan teks relasi langsung yang dikirim. String kosong menyatakan bahwa
tidak ada relasi tercatat saat itu. Field ini opsional pada riwayat lama dan
tetap berupa teks historis saat impor proyek.

Pada diskusi pengembangan, `chapterReferences[].workshopAttachment` bernilai
`true` untuk bab atau kutipan yang dipilih lewat **Lampirkan rujukan**. Field
opsional ini membantu menampilkan lampiran pada pesan.

`chatSessions.workshopDraft` menyimpan isi formulir entri baru.
ID bab opsional pada `chatSessions.messages[].requestSnapshot.chapterReferences[]`
dipetakan ulang saat impor proyek. Judul dan cuplikan tersimpan sebagai teks.
`chatSessions.archivedChapterTitle` menyimpan judul asal arsip Nova Editor
sebagai teks dan ikut dipertahankan saat pemulihan atau impor proyek.
`chatSessions.draft.workshopReferences` menyimpan lampiran Codex, bab, dan
kutipan untuk pesan yang belum dikirim. Impor memetakan ulang ID sumber.
`chatSessions.workshopAutoFill` menyimpan pilihan pengisian otomatis sesi
pembuatan, termasuk setelah sesi ditautkan ke entri. Draf yang belum
ditautkan memakai nilai aktif bila pilihan ini belum tersimpan.
`chatSessions.workshopSourceQuote` menyimpan teks kutipan dari Diskusi AI.
Ketiganya opsional dan ikut dalam cadangan sebagai data sesi. Saat draf
disimpan ke Codex, riwayat ditautkan lewat `workshopKey` berformat
`entry:<id>`, yang dipetakan ulang saat impor proyek.

`timestamp`, `createdAt`, `updatedAt`, `lastOpened`, `lastModified`,
`lastMessageAt`, dan waktu pesan memakai milidetik sejak epoch Unix.
`summaryUpdatedAt` menyimpan `lastModified` sumber untuk ringkasan otomatis
bertanda `summarySourceHash`. Ringkasan manual menyimpan waktu simpan dan
menghapus hash. Arsip mempertahankan waktu simpan ini ketika ringkasan
sengaja dikosongkan, sehingga perlindungannya tetap berlaku setelah impor.
`dailyLog` memakai kunci tanggal lokal `YYYY-MM-DD`. Tanggal dunia fiksi
memakai objek `WorldDate` dengan `era` (indeks mulai 0), `year`, `month`,
dan `day` (mulai 1). `eventDate` lama tetap berupa label bebas.
Untuk checksum envelope, gunakan SHA-256 atas UTF-8
`JSON.stringify(envelope.data)` dalam urutan properti yang dibaca dari file.

### Data turunan

- `chapters.listMetadata` dibangun ulang otomatis saat bab disimpan dalam
  proses restore atau impor.
- `embeddings` dibuat kembali oleh worker saat konteks Codex digunakan
  dan model embedding tersedia. Buka proyek dan jalankan fitur AI yang
  menelusuri konteks Codex untuk memicu pembaruan.
- Untuk `sceneEmbeddings`, buka **Cari Adegan** dan klik **Bangun indeks**
  setelah restore atau impor. Gunakan **Perbarui indeks** setelah mengedit.
- `backups`, `errors`, `aiUsageLogs`, dan handle folder tetap lokal sesuai
  [kebijakan tabel](database.md#katalog-tabel-dan-kebijakan-data-db04).

## Urutan restore dan kegagalan

1. Validasi schema, salin input, verifikasi checksum, lalu normalisasi tabel legacy.
2. Dekode gambar lengkap atau resolusi referensi di luar transaksi Dexie.
3. Kumpulkan workspace saat ini dan simpan snapshot pra-restore lengkap. Jika validasi, pembacaan, atau penyimpanan snapshot gagal, batalkan dan tampilkan pesan; jangan clear workspace.
4. Clear/refill tabel domain dalam satu transaksi atomik. Kegagalan insert mengembalikan seluruh perubahan transaksi; snapshot pengaman tetap tersedia. Cache embedding dibuang untuk regenerasi.

Snapshot lengkap memerlukan ruang tambahan. Saat kuota penuh, mekanisme eviksi auto lama tetap berlaku; jika snapshot masih tidak dapat disimpan, restore dibatalkan. Masalah struktur atau relasi lain pada workspace masih dapat membuat snapshot pra-pemulihan gagal validasi.

## Persiapan backup otomatis dan retensi internal

Pengumpulan cadangan menunggu simpan editor, lalu membaca tabel dalam satu
transaksi melalui [`backupSnapshot.ts`](../src/services/backupSnapshot.ts).
Ekspor manuskrip menunggu simpan editor, lalu mengambil proyek dan bab
terpilih melalui [`manuscriptExport.ts`](../src/services/manuscriptExport.ts).
Pengolahan Blob, checksum, dan kompresi dilakukan di luar transaksi IndexedDB.

Cadangan otomatis internal besar memakai worker saat Worker, Web Crypto dan
gzip tersedia. `internalBackupPreparation.ts` menyusun data ramping, checksum,
envelope sesuai versi cadangan dan gzip. Gunakan hasil serialisasi data untuk checksum dan envelope
agar data yang sama cukup diserialisasi sekali pada tahap persiapan. Jika worker
gagal mulai, mengirim respons invalid, crash, atau melewati batas waktu,
persiapan beralih ke main thread dengan algoritme yang sama. Jika kompresi
gagal, jalur persiapan dapat menyimpan JSON. Antrean persiapan, simpan, dan
retensi berlaku per tab. Kesalahan penyimpanan diteruskan ke status aplikasi.

Rotasi berjenjang hanya memangkas cadangan otomatis setelah penyimpanan
berhasil. Jika penyimpanan gagal karena kuota, buang cadangan otomatis tertua
yang boleh dieviksikan lalu coba lagi. Seluruh cadangan pengaman pra-restore
dan cadangan otomatis terbaru dilindungi. Laporkan kegagalan jika tidak ada
cadangan yang aman dibuang. [Bukti dan batas integrasi L06](reports/audits/2026-11-15-l06-backup-integration.md)

## Batas input

| Batas | Nilai |
|---|---|
| File/unduhan terkompresi atau mentah | 64 MiB |
| JSON hasil dekompresi / input internal mentah | 128 MiB |
| Satu string JSON, termasuk escaping | 16 MiB |
| Satu gambar raster yang didekode | 5 MiB |
| Record per tabel / seluruh tabel | 100.000 / 200.000 |
| Kedalaman JSON / node JSON | 32 / 2.000.000 |

File ditolak sebelum pembacaan jika ukurannya berlebihan. Unduhan Drive dihitung per chunk, termasuk bila Content-Length tidak ada. Dekompresi gzip dibatasi selama pembacaan dan stream dibatalkan saat melewati batas; gzip dikenali lewat magic bytes, bukan ekstensi. Objek langsung juga memiliki anggaran ukuran sebelum disalin. PNG, JPEG, WebP, dan GIF base64 diizinkan; SVG, URL eksternal, MIME lain, dan payload tidak valid ditolak tanpa fetch gambar.

## Verifikasi dan batasnya

`src/services/backupService.test.ts` dan `driveBackupService.test.ts` menguji DB sintetis terisolasi, auto/full/pre-restore, undo gambar, legacy v3–v7, scope/versi/schema/FK, checksum, rollback transaksi, kegagalan snapshot, batas ukuran/dekompresi, dan Drive dengan fetch mock. Tujuh probe regresi gagal pada kode sebelum perbaikan lalu lulus setelahnya.

Tes Chromium menggunakan unduhan JSON dari UI dan profil kosong untuk
membandingkan naskah, referensi, serta byte gambar. Akun Drive nyata dan file
novel pengguna berada di luar verifikasi lokal. Fixture legacy menggunakan
data sintetis yang mewakili versi envelope.

## Retensi Drive (F20)

Di **Data & Cadangan**, klik kembali **Login Google** jika layanan login
gagal dimuat. Aplikasi membuang skrip yang gagal, termasuk jika pemuatan
belum selesai dalam 15 detik. Setelah login berhasil, **Titik Pulih Google
Drive** memuat daftar cadangan dari seluruh halaman.

Daftar titik pulih dan pemeriksaan konflik memakai daftar yang sama. Aplikasi
membaca semua halaman sebelum mengambil keputusan. Jika suatu halaman gagal
atau hasilnya tidak valid atau tidak lengkap, sinkronisasi berhenti sebelum
mengunggah arsip atau menghapus versi, termasuk ketika pengguna memilih
melanjutkan setelah konflik. [Drive API files.list](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list)

Unggahan baru memiliki penanda privat `aetherScribeBackup=workspace-v1`
pada `appProperties`. Arsip tanpa penanda dengan pola nama lama yang lengkap
`AetherScribe_Backup_<timestamp>.json[.gz]` tetap muncul sebagai titik pulih
dan ikut diperiksa saat mendeteksi konflik. Berkas lain tetap tersedia di Drive
dan arsip valid bisa diunduh lalu dipulihkan melalui impor manual.
[Properti berkas Drive](https://developers.google.com/workspace/drive/api/reference/rest/v3/files)

Rotasi otomatis hanya mempertimbangkan arsip bertanda dan baru dijalankan
setelah respons unggah berhasil serta memuat ID file. Arsip tanpa penanda
tetap tersimpan. Kegagalan menghapus versi lama dilaporkan terpisah pada
sinkronisasi manual, dengan unggahan tetap tercatat berhasil. Konfirmasi
unggahan memakai respons Drive.

## Round-trip F10

Triage yang ikut ekspor dipulihkan dengan projectId/primary key baru. gap-/unused- memetakan Codex, rel- memetakan relasi, tl- dan chrono-invalid-range-/same-chapter-/retro-chap- memetakan timeline. Format rel-source-target legacy ditangani sebagai pasangan Codex. Target yang tidak tersedia berarti status basi dan tidak diimpor; format asing ditolak agar tidak menerapkan status ke temuan yang keliru.

Kunci Workshop `entry:<id>` harus menunjuk ke entri Codex di proyek yang sama.
Penulisan dan remap impor menormalkan bentuk lama seperti `entry:01`. Validasi
berkas memeriksa sintaks dan target sebelum konfirmasi impor. Jika workspace lama
memiliki rujukan ke entri yang sudah dihapus, ekspor menyimpan salinan sesi sebagai
chat Studio dengan pesan lengkap. Pemulihan workspace dari cadangan penuh lama
menerapkan aturan yang sama setelah memeriksa checksum asli. Kunci `new:<seed>`,
kunci kutipan `quote:<panjang>:<hash>`, dan teks pesan tetap literal.

## Detail tambahan Codex

Detail tambahan Codex ikut dalam cadangan penuh dan ekspor per novel bersama
izin AI dan catatan per bab. Pemulihan penuh mempertahankan ID. Impor novel
memetakan `codex.details[].revisions[].chapterId` ke ID bab di salinan proyek.
Catatan dengan `detachedChapterTitle` disimpan tanpa tautan bab. Arsip lama
dapat tidak memuat `details`. Ekspor Markdown Codex tidak memuat detail ini.
