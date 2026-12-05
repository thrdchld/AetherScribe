# Audit aplikasi AetherScribe

30 November 2026 · Windows · commit `e7aa4bff8e42ed9590b5112727e5c1cf6bf4ff0a` · penggunaan pribadi pada localhost.

Seluruh 17 temuan telah ditangani. Lihat [hasil penanganan A01–A17](../../archive/2026-12-05-roadmap-selesai.md#audit-30-november-2026) untuk perbaikan dan batas verifikasi tiap paket. Temuan di bawah merekam kondisi pada commit audit.

## 1. Executive Summary

**Prioritas pertama ialah membatasi penghapusan otomatis di Google Drive.** Dalam simulasi sinkronisasi, aplikasi memilih file lain di folder cadangan untuk dihapus. Pada akun nyata, dampaknya bergantung pada file yang dapat dilihat dan dihapus oleh aplikasi. Sampai filter kepemilikan dan daftar versi diperbaiki, gunakan ekspor cadangan mandiri untuk salinan penting. [A03](temuan.md#a03) · [A05](temuan.md#a05)

**Dua masalah langsung memengaruhi keputusan penulis.** Papan Rencana menerima perubahan POV, target kata dan ringkasan, tetapi ketiganya hilang setelah muat ulang. Pada konfigurasi dengan kunci Groq hanya di sesi, pemilih provider mengubah pilihan efektif menjadi Google. Perubahan pilihan terbukti dalam fixture. Pengiriman teks ke provider lain memerlukan kredensial yang dapat dipakai dan belum diamati pada layanan sungguhan. [A01](temuan.md#a01) · [A02](temuan.md#a02)

Fondasi penyimpanan lokal layak dipertahankan. Terlihat perlindungan konflik simpan, transaksi pemulihan, ekspor portabel, dan pengujian native IndexedDB. Sebanyak **882/882 tes Vitest lulus**. Dari **152 tes browser, 151 lulus**. Uji ulang kasus gagal menghasilkan **satu lulus dan dua gagal**. Indikator inisialisasi model menutup tombol navigasi penyebutan Codex pada viewport ponsel. [Bukti pengujian](bukti.md) · [A17](temuan.md#a17)

## 2. Application Overview

Penulis mengelola proyek, menulis bab, merencanakan alur, memelihara kanon cerita, dan mengekspor naskah. Antarmuka berupa SPA web yang mendukung PWA. Proyek melekat pada origin dan profil browser. Mengganti port, browser atau profil dapat menampilkan workspace berbeda. Pemindahan proyek menggunakan arsip portabel. Express menyediakan aplikasi dan menjembatani permintaan AI. Mengetik, menyimpan, membuka Codex, dan membuat cadangan internal berlangsung di perangkat. [Entry browser](../../../src/main.tsx) · [Skema](../../../src/db.ts) · [Server](../../../server.ts#L343) · [Format backup](../../../docs/backup-format.md)

Koneksi opsional mencakup enam provider AI cloud, Ollama lokal, Google Identity Services dan Drive. Katalog publik OpenRouter dapat diambil langsung oleh browser. Pencarian semantik menghitung embedding lokal setelah aset model tersedia. Unduhan model pertama serta stylesheet Google Fonts mempunyai ketergantungan jaringan tersendiri. Memilih mode AI lokal mengatur pengiriman prompt. Akses aset dan metadata jaringan memiliki siklus berbeda. [Model semantik](../../../src/services/contextWorker.ts#L103) · [CSS](../../../src/index.css#L1) · [Katalog](../../../src/services/ai/modelService.ts#L48) · [Login Drive](../../../src/services/googleAuth.ts)

## 3. Technology Stack

| Lapisan | Teknologi yang terverifikasi | Peran |
| --- | --- | --- |
| Runtime dan build | Node 24.15.0, npm 11.12.1 pada host, TypeScript 5.8.3, Vite 6.4.2, esbuild 0.28.0 | Build SPA/worker dan bundle server CommonJS |
| UI dan editor | React 19.2.6, Tiptap 3.22.5 untuk pin langsung, Tailwind 4.2.4 | Studio, editor ProseMirror, gaya responsif |
| Penyimpanan dan pencarian | Dexie 4.4.2, IndexedDB, Orama 3.1.18, Transformers.js Xenova 2.17.2 | Transaksi lokal, indeks turunan, pencarian vektor |
| Visualisasi dan ekspor | React Flow 12.11.1, Leaflet 1.9.4, jsPDF 4.2.1, docx 9.6.1 | Graf, peta, PDF dan DOCX |
| Server dan offline | Express 4.22.1, vite-plugin-pwa 1.3.x, service worker | Proxy, aset produksi, cache offline |
| Verifikasi | Vitest 4.1.8, V8 coverage, Playwright 1.65.1 | Unit/integrasi, E2E Chromium, pengukuran startup dan jalur data |

Versi instalasi dirujuk ke lockfile. Entri konfigurasi Firebase dan deklarasi paket sendiri belum membuktikan pemakaian Firestore untuk naskah. [Manifest](../../../package.json) · [Lockfile](../../../package-lock.json) · [Build](../../../vite.config.ts) · [Adapter naskah](../../../src/adapters/dexieChapterStorage.ts)

## 4. Repository Structure

| Lokasi | Tanggung jawab dan entry |
| --- | --- |
| `index.html`, `src/main.tsx`, `src/App.tsx` | Memuat aplikasi, menyiapkan provider, menjalankan tugas latar dan merender shell utama |
| `src/features/`, `src/components/` | Alur per domain, panel studio, shell, editor, dialog dan komponen bersama |
| `src/contexts/`, `src/hooks/` | Proyek aktif, navigasi, panel editor, state UI dan lifecycle |
| `src/services/`, `src/adapters/`, `src/contracts/` | Operasi bisnis, penulisan lintas tabel, AI, backup, serta kontrak akses bab |
| `src/db.ts`, `src/types.ts`, `src/lib/` | Versi skema, model domain, validasi, serialisasi, katalog dan algoritme |
| `src/workers/` serta worker berdampingan dengan fitur | Pesan komputasi untuk pencarian, graf, konteks, backup, dan pekerjaan khusus domain |
| `serverDev.ts`, `serverProduction.ts`, `server.ts`, `src/server/` | Entry sesuai mode, konfigurasi host/port, middleware dan delapan rute proxy |
| `public/`, `scripts/`, `e2e/`, `.github/workflows/` | Aset, pengukuran dan pemeriksaan, interaksi browser, CI |
| `docs/`, `ROADMAP.md`, `contoh-proyek/`, `bahan-dunia/` | Panduan, status pengembangan, proyek contoh dan bahan kreatif. Isi bahan pribadi di luar audit |
| `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts` | Kompilasi, strict bertahap, pemisahan build dan konfigurasi verifikasi |

Inventaris Git memuat 588 file termasuk 448 di `src`. Produk memisahkan direktori domain, tetapi beberapa alur tetap membaca Dexie langsung di hook atau komponen. Mengubah satu model perlu memeriksa pemanggil UI, transaksi, remap impor, dan jalur backup. [Arsitektur proyek](../../../docs/architecture.md) · [Inventaris berbasis entry](fitur.md)

## 5. Architecture Overview

```mermaid
flowchart TD
    Writer[Penulis] --> Shell[Shell React dan navigasi studio]
    Shell --> Editor[Editor Tiptap dan panel fitur]
    Editor --> Domain[Layanan bab, lore, proyek dan backup]
    Editor --> Live[Live query dan hook UI]
    Live --> DB[(IndexedDB melalui Dexie)]
    Domain --> DB
    Domain --> Workers[Web Workers untuk pencarian, konteks, graf dan backup]
    Workers --> Domain
    Editor --> AI[Klien AI dan kebijakan provider]
    AI --> Proxy[Express pada loopback]
    Proxy --> Cloud[Provider AI cloud]
    Proxy --> Local[Ollama lokal]
    Domain --> File[Arsip portabel dan ekspor naskah]
    Domain --> Drive[Google Drive melalui browser]
    SW[Service worker produksi] --> Shell
```

Provider React memisahkan proyek aktif, navigasi dan UI. Perubahan data persisten terbaca kembali melalui live query. Enam studio memilih panel melalui state navigasi. Saat penulis berpindah, navigasi menunggu penyimpanan editor. Editor dipertahankan ketika berpindah panel dalam kondisi yang didukung, sedangkan identitas proyek/bab membatasi pemakaian ulang state. Panel Diskusi yang sudah dikunjungi dapat tetap hidup untuk menjaga sesi. Konsekuensinya, tugas asinkron harus selalu memeriksa proyek, bab atau sesi pemilik hasil. [Startup](../../../src/main.tsx) · [Aplikasi](../../../src/App.tsx) · [Navigasi](../../../src/contexts/NavigationContext.tsx#L94) · [Renderer](../../../src/components/layout/MainView.tsx)

Dua batas penting ialah origin penyimpanan dan layanan penulisan bab. Kegagalan membuka IndexedDB berdampak pada hampir semua fitur. DB mempunyai penanganan perubahan versi. Sebagian layar bootstrap masih dapat berhenti pada spinner saat promise gagal. Di batas UI–layanan, formulir Outline dapat mengirim field yang ditolak validator. Analisis terhadap 348 modul produksi dan 1.006 hubungan impor statis lokal tidak menemukan siklus antarmodul. Komunikasi dinamis, event dan worker berada di luar pengukuran graf tersebut. [Database](../../../src/db.ts#L305) · [A01](temuan.md#a01) · [A07](temuan.md#a07) · [Metode](bukti.md)

## 6. Feature Inventory

[Inventaris 35 kelompok fitur](fitur.md) mencatat tujuan penulis, entry, komponen dan layanan, tabel, jalur API, alur berhasil/gagal, serta tingkat verifikasi. Enam studio memuat 26 pilihan utama. Ekspor, pengelolaan proyek, Nova dan beberapa alat editor masuk dari dialog atau panel tambahan. [Pendaftaran studio](../../../src/lib/studioNavigation.ts#L28)

| Studio | Fungsi yang ditemukan | Keterbatasan penting |
| --- | --- | --- |
| Menulis | Editor, catatan, Outline, statistik dan progres | Tiga kolom Outline gagal disimpan. Navigasi penyebutan bisa terhalang di layar ponsel |
| Dunia & Lore | Codex, glosarium, Bible, faksi, timeline, kalender, kesehatan, lokakarya | Hubungan dan migrasi melintasi tabel. Pembuatan saran AI bergantung provider |
| Visual & Peta | Atlas, graf lore dan relasi karakter | Beban graf/peta nyata bergantung jumlah simpul, gambar dan geometri |
| Analisis & Naskah | Kontinuitas, konsistensi, tensi, janji plot, prosa dan pencarian semantik | Hasil heuristik serta kualitas model memerlukan penilaian penulis |
| Asisten AI | Diskusi, sesi, snippet dan tindakan | Simulasi menguji routing dan streaming. Kualitas dan biaya provider nyata belum diverifikasi |
| Sistem | Pengaturan, panduan, error log | Drive, katalog, kredensial dan kebijakan privasi memiliki jalur kegagalan berbeda |

## 7. Frontend Analysis

**Simpan dan navigasi.** Tiptap menghasilkan HTML, antrean autosave menunda tulis sekitar 1,5 detik, sedangkan navigasi meminta flush. Perbandingan isi sebelumnya di adapter dapat menghentikan penimpaan data yang lebih baru. Kegagalan harus mempertahankan draf dan menjelaskan mengapa editor masih terbuka. Sebaliknya, kontrol POV, target kata dan ringkasan Outline memberi kesan menerima masukan yang tidak dapat dipersistenkan. [Autosave](../../../src/features/editor/hooks/useEditorSave.ts#L39) · [Adapter](../../../src/adapters/dexieChapterStorage.ts#L107) · [A01](temuan.md#a01)

**State layar, aksesibilitas dan responsivitas.** UI memiliki modal konfirmasi, notifikasi, loading dan empty state di panel. Pada bootstrap tertentu, penolakan promise tidak berujung pada tindakan coba lagi. Pada dialog ekspor, Shift+Tab dari tombol tutup memindahkan fokus ke luar dialog di Chromium. Pada lebar 390 piksel, indikator unduhan model yang mengambang dapat menutupi tombol untuk berpindah penyebutan meskipun sorotan pertama sudah benar. [A07](temuan.md#a07) · [A10](temuan.md#a10) · [A17](temuan.md#a17)

**Render dan lifecycle.** Sejumlah panel dimuat saat diperlukan dan pekerjaan berat memakai worker. Pratinjau ganti lintas bab masih mengurai HTML pada thread UI. Mempertahankan panel yang pernah dibuka membantu menjaga draf, dengan konsekuensi penambahan objek dan listener yang hidup. Tidak ada profil heap sesi kerja berjam-jam dalam pengujian ini. Uji pindah proyek, pembatalan, dan pengembalian hasil asinkron lebih informatif daripada menyimpulkan kebocoran memori dari jumlah komponen. [Renderer](../../../src/components/layout/MainView.tsx) · [A08](temuan.md#a08) · [A13](temuan.md#a13)

## 8. Backend & API Analysis

Semua endpoint di bawah memakai POST lokal, pemeriksaan Host/Origin/Sec-Fetch-Site, JSON dengan batas 25 MB dan validasi objek. Tiap handler berinteraksi dengan provider dan **tidak menjalankan operasi database novel**. Server mendengarkan pada IPv4 loopback. Otorisasi cloud menggunakan kredensial provider dari header `x-api-key` atau environment proses, dengan header didahulukan. Otorisasi proyek dan kepemilikan baris berada di aplikasi lokal. [Middleware](../../../src/server/proxyBoundary.ts#L17) · [Urutan middleware](../../../server.ts#L23) · [Listener](../../../server.ts#L357)

| Endpoint POST | Request dan akses upstream | Respons, kegagalan, dan perhatian |
| --- | --- | --- |
| [/api/ai/proxy](../../../server.ts#L34) | `{provider, body, ollamaBaseUrl?}`. Tujuh provider yang diizinkan. Model dan tipe stream diperiksa. Cloud memakai kunci yang sesuai, Ollama memakai tujuan lokal yang dibatasi. | JSON generasi atau stream provider. Penutupan klien membatalkan upstream. Body salah menghasilkan 400, status provider dapat diteruskan. Pertimbangkan backpressure pada stream panjang karena hasil `res.write` tidak ditunggu. |
| [/api/ai/google-models](../../../server.ts#L168) | Objek JSON, umumnya `{}`. Butuh kunci Google. | Objek daftar Google dengan `models` bila berhasil. Status upstream diteruskan. Tidak mengambil halaman lanjutan. |
| [/api/ai/groq-models](../../../server.ts#L193) | `{}`, kunci Groq. | JSON katalog kompatibel OpenAI, umumnya `data[]`. Status upstream dan sebagian pesan error diteruskan. |
| [/api/ai/openai-models](../../../server.ts#L218) | `{}`, kunci OpenAI. | JSON katalog provider, umumnya `data[]`. Permintaan jaringan yang lama bisa tetap berjalan. |
| [/api/ai/openrouter-models](../../../server.ts#L242) | `{}`, kunci OpenRouter. Mengambil model teks yang tersedia untuk akun. | JSON daftar dengan `Cache-Control: no-store` saat sukses. Error provider diberi pesan generik, exception menghasilkan 502. Katalog publik punya jalur browser sendiri. |
| [/api/ai/huggingface-models](../../../server.ts#L260) | `{}`, kunci Hugging Face. | JSON router dengan daftar `data[]`, status provider diteruskan. |
| [/api/ai/claude-models](../../../server.ts#L285) | `{}`, kunci Claude. GET upstream membatasi halaman ke 1.000. | JSON daftar Anthropic diteruskan. Handler mengambil satu halaman. |
| [/api/ai/ollama-models](../../../server.ts#L311) | `{baseUrl?}`, tanpa kunci. Loopback HTTP port 11434, path root tanpa kredensial/query. | JSON tag dengan `models[]`. Timeout 504, tak terjangkau 503, upstream yang tidak sesuai 502. Batas waktu 8 detik. |

Katalog cloud menolak ketiadaan kunci dengan 400. Tidak ditemukan antrean server, penerimaan berkas naskah, rate limiter Express, atau endpoint REST untuk proyek. Penanganan retry dan penghentian stream di client membantu UX. Katalog cloud belum memiliki deadline yang seragam dan beberapa exception mengirim pesan error internal ke klien lokal. Logging server menyembunyikan detail sensitif pada helper. [Handler dan logging](../../../server.ts#L10) · [A15](temuan.md#a15)

## 9. Database Analysis

**22 tabel pada skema Dexie v39**, dengan **format arsip portabel v13**. [Katalog tabel, indeks dan ERD](database.md) memetakan sumber data, relasi logis, keputusan ekspor, penghapusan, dan pemulihan. Tabel kanon, seperti bab dan Codex, dibedakan dari indeks yang bisa dibangun kembali dan data lokal diagnostik. Snapshot internal yang mereferensikan aset dan arsip mandiri memiliki syarat pemulihan berbeda. [Skema](../../../src/db.ts) · [Katalog kebijakan](../../../src/lib/tableCatalog.ts)

Keunikan indeks tertentu dijamin IndexedDB. Relasi lintas tabel, kepemilikan proyek, dan referensi di dalam JSON diperiksa saat penulisan, impor atau penghapusan. Pemulihan workspace menyusun data dan titik pra-pemulihan lalu menggunakan transaksi penggantian. Saat mengurutkan ulang bab, jalur aplikasi membaca baris penuh dan memperbarui urutan per baris. Daftar bab biasa sudah menggunakan indeks ringkas. Pengukuran di §11 menguji jalur daftar, bukan pengurutan ulang. [Integritas](../../../src/services/writeIntegrity.ts) · [Mutasi bab](../../../src/services/chapterMutations.ts#L22) · [Restore](../../../src/services/backupService.ts#L322)

## 10. Security Audit

**Model paparan aktual.** Satu penulis pada profil OS/browser yang dipercaya. Aplikasi standar membatasi listener dan tujuan Ollama. Ekstensi, proses lokal dan pemegang arsip mempunyai batas kepercayaan berbeda dari situs web asing. Tidak ada pengujian terhadap LAN, akun nyata atau instalasi publik. Penilaian dan verifikasi tiap temuan tercantum di [register teknis](temuan.md).

| Kategori | Severity teknis dan prioritas | Paparan, kemungkinan, dan risiko bagi penulis | Mitigasi dan tingkat keyakinan |
| --- | --- | --- | --- |
| A. Must Fix · retensi Drive A03 | High / P1 | Praktis terjadi saat sinkronisasi dengan token berwenang dan file terlihat/deletable bercampur di folder. File lain bisa hilang. Scope `drive.file` membatasi himpunan yang terlihat. | Gunakan penanda kepemilikan arsip, lewati file lama yang meragukan. Tinggi pada pemilihan kandidat yang direproduksi. [A03](temuan.md#a03) |
| A. Must Fix · provider A02 | High / P1 | Pemilihan keliru terbukti untuk kunci sesi. Pengiriman naskah ke cloud yang berbeda hanya mungkin jika permintaan benar-benar dikirim dan kredensial provider efektif tersedia. | Pakai sumber kredensial tunggal, minta pilihan eksplisit bila provider hilang. Tinggi untuk pemilihan, kondisional untuk pengungkapan. [A02](temuan.md#a02) |
| A. Must Fix · keputusan konflik A05 | Medium / P1 | Gangguan saat enumerasi versi cukup untuk melewati dasar pemeriksaan konflik. Upload masih terjadi pada fixture 503. Halaman berikutnya juga terlewat. | Batalkan mutasi jika daftar belum lengkap atau gagal. Tinggi pada kedua fixture. [A05](temuan.md#a05) |
| B. Recommended · HTML impor/ekspor A04 | High / P1 jika menerima arsip luar | Jalur nyata menerima string HTML, meneruskannya ke pemrosesan PDF dan isi EPUB. Penanda HTML pasif bertahan di EPUB. Dampak aktif bergantung pada markup, parser dan aplikasi pembaca. | Normalisasi keluaran dengan serializer terbatas, pisahkan pemrosesan DOM dari dokumen aktif. Tinggi untuk propagasi struktur, dampak eksekusi belum terverifikasi. [A04](temuan.md#a04) |
| B. Recommended · ringkasan otomatis A11 | Medium / P2 | Kunci tersedia dan pemicu latar terpenuhi, sebagian teks bab dapat dikirim untuk ringkasan. Isi manual atau legacy juga bisa tergantikan. | Tampilkan pilihan latar, cegah penggantian ringkasan manual, pertahankan pembatas lokal. Tinggi dari source, pengiriman nyata tidak diuji. [A11](temuan.md#a11) |
| B. Recommended · error dan durasi katalog A15 | Low / P3 | Permintaan cloud lokal dapat tetap hidup dan beberapa pesan exception sampai ke UI. Dampak praktis terutama penantian atau diagnostik yang terlalu rinci. | Deadline, abort dan pesan konsisten. Tinggi berdasarkan perbedaan handler. [A15](temuan.md#a15) |
| C. Acceptable Risk · kepercayaan pada proses lokal | Medium / OPTIONAL selama akses pribadi loopback | Proses pada mesin yang sama dapat memakai proxy dengan header lokal yang sesuai. Akun OS bersama, tunnel atau bind ke LAN mengubah paparan dan penilaian. | Pertahankan bind/allowlist dan uji batas proxy setiap perubahan server. Tinggi untuk konfigurasi standar. [Batas akses](../../../src/server/proxyBoundary.ts#L17) |
| C. Acceptable Risk · penyimpanan kunci persisten pilihan pengguna | High jika origin/profil bocor / OPTIONAL pada perangkat pribadi tepercaya | Mode sesi tersedia. Mode persisten menyimpan Base64 yang dapat dibaca kembali oleh kode pada origin itu. Profil bersama atau konten aktif tak tepercaya menaikkan risiko. | Gunakan mode sesi untuk kredensial sensitif dan pertahankan keterangan tentang persistensi. Tinggi berdasarkan implementasi. [Credential store](../../../src/services/ai/credentialStore.ts#L16) |
| C. Acceptable Risk · arsip pribadi dapat dibaca | High jika dibagikan / OPTIONAL selama tujuan penyimpanan privat | Pembaca yang memperoleh file dapat mengakses naskah dan riwayat yang disertakan. Checksum membantu mendeteksi perubahan, bukan membuktikan siapa pembuat arsip. | Simpan arsip hanya di lokasi tepercaya. Nilai kembali jika berbagi atau menyimpan di penyedia pihak ketiga. Tinggi berdasarkan format. [Format backup](../../../docs/backup-format.md) |

**Pemeriksaan lain.** Pembatas origin dan Fetch Metadata mengurangi CSRF dari web lain. Allowlist provider, larangan redirect, dan batas URL Ollama mengurangi SSRF. Body besar dibatasi, namun penggunaan memori tetap bergantung pada ukuran data. Tidak ada query SQL atau API multi-tenant dengan ID proyek dari jaringan pada delapan rute tersebut. Risiko setara akses objek pada data lokal dinilai lewat pemeriksaan pemilik saat menautkan dan menghapus. Impor menerapkan batas jumlah record, ukuran data dan struktur. Penanganan HTML saat ekspor tetap menjadi temuan terpisah. Smoke produksi memakai secret sintetis untuk memeriksa distribusi, tanpa membaca nilai kunci pengguna. Status advisory dependensi terkini belum diverifikasi. [Validator proxy](../../../src/server/proxyBoundary.ts#L34) · [Validasi impor](../../../src/lib/backupValidation.ts) · [Batas ukuran](../../../src/lib/backupLimits.ts) · [Integritas database](database.md)

## 11. Performance Analysis

| Pengukuran baru | Hasil | Interpretasi |
| --- | --- | --- |
| Startup Chromium, lima konteks baru, fixture 3.000 kata, localhost tanpa throttle | Median editor siap 447,88 ms, script 196,43 ms, JS dimuat 1.500.153 byte | Mengukur host audit. Profil ponsel fisik dengan CPU/jaringan terbatas masih terbuka |
| Build produksi | Entry 1.326.218 byte, gzip 417.545 byte. Berkas context worker 5.756.144 byte. Precache 110 entri, sekitar 10,95 MiB | Worker dan seluruh precache mempunyai waktu pemuatan berbeda dari JS startup. Ada peringatan chunk melebihi 500 kB |
| Native IndexedDB, 500 bab, median lima sampel hangat | Daftar biasa 178,2 ms → indeks ringkas 7,5 ms. Query bab terkini 79,1 → 0,3 ms. Query adegan 390,0 → 414,8 ms | Manfaat terukur untuk daftar dan bab terakhir. Pada fixture ini, query adegan berindeks lebih lambat. Ukur bentuk query dan kardinalitas sebelum mengubahnya |
| Pencocokan lintas bab dengan HTML sederhana | Median sekitar 1,0 ms pada 50 × 1.000 kata dan 9,1 ms pada 500 × 1.000 kata | Pengukuran algoritme dengan satu literal dan paragraf sederhana. Waktu render pratinjau, tata letak dan I/O DB di luar angka |

**Indikasi dari source.** Satu bab yang diekspor meminta potret data proyek luas. Pratinjau cari/ganti lintas bab masih berjalan di UI. Retensi internal dan pengurutan ulang bab juga layak diukur pada arsip besar. Belum ada bukti ambang ukuran yang membuat salah satu operasi itu tidak dapat digunakan. **Bukti historis** DB08 tersedia terpisah untuk kapasitas restore, dan perlu dibaca bersama ukuran fixture serta kondisi host. [A08](temuan.md#a08) · [A09](temuan.md#a09) · [Benchmark DB08](../../../docs/reports/benchmarks/db08.md) · [Bukti saat ini](bukti.md)

## 12. Code Quality & Technical Debt

Kontrak penulisan dan worker sudah memiliki unit yang dapat diuji. Tiga lint lulus, termasuk strict bertahap serta pemeriksaan pemeliharaan. Cakupan strict bersifat selektif. Kontrak field UI yang longgar terbukti melewati pemeriksaan kompilasi pada A01, lalu ditolak di runtime. Duplikasi lain muncul pada pembacaan kredensial dan daftar model provider. Menyatukan kontrak pada batas tersebut memiliki alasan fungsional yang dapat diuji. [A01](temuan.md#a01) · [A02](temuan.md#a02) · [A15](temuan.md#a15) · [Konfigurasi strict](../../../tsconfig.strict.json)

AtlasPanel 1.347 baris, BiblePanel 1.124, WorldCalendarPanel 1.030. Pisahkan saat ada perubahan pada subalur yang jelas dan tes perilaku tersedia. Sepuluh dependensi langsung tidak menunjukkan impor runtime langsung pada graf yang diperiksa, termasuk Firebase, Yjs dan beberapa ekstensi Tiptap. Periksa peer, transitif, impor dinamis, dan biaya bundle aktual sebelum memutuskan penghapusan. Instalasi produksi juga menampilkan peringatan deprecation untuk `prebuild-install@7.1.3` transitif. Itu belum membuktikan kerentanan. [A13](temuan.md#a13) · [A14](temuan.md#a14) · [Manifest](../../../package.json)

## 13. Testing & Reliability

| Pemeriksaan | Hasil audit |
| --- | --- |
| Typecheck, strict, maintenance | Ketiganya lulus. Guard melaporkan 54 file, 44 pada cakupan strict dan 18 ekspor AI publik menurut pemeriksaannya |
| Vitest dan V8 coverage | 98 file, 882 tes lulus. Statements 34,93%, branches 27,54%, functions 25,32%, lines 35,40%. Coverage ini berasal dari Vitest |
| E2E Chromium satu suite | 151 lulus, satu gagal dari 152. Klik penyebutan berikutnya pada viewport 390 × 844 terhalang indikator model |
| Ulang kasus E2E yang gagal | Tiga eksekusi terpisah dari hasil suite, satu lulus dan dua gagal pada klik yang sama. Jangan mengabaikan kasus ini dengan retry otomatis |
| Lima fixture diagnostik | Lima observasi terkonfirmasi meliputi provider sesi, pemilihan file Drive, listing 503, pagination, dan cache rusak saat offline |
| Browser tambahan | Tiga input Outline hilang setelah reload, kontrol judul bertahan. Unduhan MD/PDF/DOCX/EPUB terbentuk. Fokus dialog ekspor bisa keluar |
| Build, produksi, startup/offline dan data paths | Lulus pada Windows dengan data sintetis. Reload yang dikontrol service worker, worker asli dan unduhan Markdown saat offline ikut diperiksa |

Upstream AI/Drive disimulasikan. Smoke memeriksa aplikasi produksi, aset, mode, port dan isolasi proxy. Percobaan awal konfigurasi isolasi jaringan E2E memblokir localhost secara keliru dan dihentikan. Angka 152 berasal dari eksekusi penuh setelah perbaikan konfigurasi pengujian sementara. Rincian ukuran fixture, kondisi instalasi, dan pengecualian tersedia dalam [catatan bukti](bukti.md).

## 14. DevOps & Deployment

Entry development memuat Vite, sedangkan entry produksi melayani aset hasil build dan fallback SPA dari Express. Vite membangun klien, worker dan service worker. esbuild membuat server CommonJS. Mode runtime, direktori kerja `.env`, port khusus, host, dan penolakan port sibuk diuji oleh smoke. Branch lokal `main` saat awal bersih dan enam commit di depan referensi lokal `origin/main`. Status server Git/CI tidak diambil. [Build](../../../package.json) · [Server development](../../../serverDev.ts) · [Server produksi](../../../serverProduction.ts) · [CI](../../../.github/workflows/critical-tests.yml)

**Konfigurasi.** `PORT` menentukan port lokal, default 3000, dan entry development atau production menetapkan `NODE_ENV` setelah memuat `.env` dari direktori kerja. `DISABLE_HMR` mengatur HMR. `GEMINI_API_KEY`, `CLAUDE_API_KEY`, `GROQ_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, serta `HF_API_KEY` atau `HUGGINGFACE_API_KEY` menyediakan kredensial opsional di server. `HAS_GEMINI_KEY` yang diinjeksi ke frontend ialah boolean ketersediaan. ID klien Google untuk Drive dikonfigurasi terpisah di browser. [Konfigurasi runtime](../../../src/server/runtimeConfig.ts) · [Build client](../../../vite.config.ts#L42) · [Proxy](../../../server.ts#L34)

Workflow CI mendefinisikan Windows dan Ubuntu, checkout, Node terpin, instalasi npm, lint, coverage, Chromium, data paths, smoke produksi dan startup. Job memiliki batas 20 menit per OS dan izin baca isi. Tidak ditemukan konfigurasi container, deployment otomatis, endpoint health khusus atau monitoring produksi terpusat pada jalur distribusi yang diaudit. Error klien dapat masuk ke log lokal. Untuk rollback aplikasi sesudah perubahan skema, siapkan arsip portabel dan verifikasi pemulihan di profil lain. Mengganti build tidak menurunkan versi IndexedDB. [Workflow](../../../.github/workflows/critical-tests.yml#L17) · [Versi DB](../../../src/db.ts) · [Strategi pemulihan](database.md)

## 15. Cross-Module Data Flow

| Aksi penulis | Dari UI sampai hasil | Validasi, biaya, risiko, dan pemulihan |
| --- | --- | --- |
| Menulis lalu ganti bab | Tiptap → antrean simpan per bab → flush navigasi → adapter bandingkan isi → transaksi → live query menampilkan bab berikut | Konflik menghentikan navigasi agar draf bisa dipulihkan. Tutup proses mendadak bergantung lifecycle browser. [Editor](../../../src/features/editor/hooks/useEditorSave.ts) · [Navigasi](../../../src/contexts/NavigationContext.tsx) |
| Mengisi kartu Outline | Input → callback perubahan → validator field → update bab → panel membaca hasil | Judul melewati semua tahap. Tiga field lain gagal pada validator sebelum persistensi. Verifikasi lewat reload. [A01](temuan.md#a01) |
| Menelusuri penyebutan Codex | Panel editor → pencocokan nama/alias → dekorasi dokumen → pindah posisi dan kembali ke detail | Sorotan pertama muncul. Indikator model dapat memotong interaksi sentuh berikutnya. [Panel bab](../../../src/features/editor/components/ChapterCodexPanel.tsx) · [A17](temuan.md#a17) |
| Menghapus entitas/proyek | Konfirmasi → layanan penghapusan → periksa pemilik → bersihkan referensi/tabel dalam transaksi → live query | Relasi JSON perlu dibersihkan bersama indeks. Biaya naik dengan relasi terkait. [Penghapusan](../../../src/services/entityDeletion.ts) · [Katalog](database.md) |
| Membuat backup dan memulihkan | Flush → baca snapshot → encode aset/manifest → unduh atau simpan internal → validasi saat impor → buat titik pulih dan transaksi | Ukuran, aset dan relasi diperiksa. Gagal membuat titik pengaman menghentikan penggantian. Salinan file memuat naskah. [Snapshot](../../../src/services/backupSnapshot.ts) · [Restore](../../../src/services/backupService.ts#L322) |
| Sinkronisasi Drive | Login di browser → cari folder → baca versi → cek konflik → upload → pilih file untuk rotasi → hasil UI | Listing parsial/gagal melemahkan cek konflik. Kandidat hapus dapat mencakup file lain yang terlihat. [A03](temuan.md#a03) · [A05](temuan.md#a05) · [A06](temuan.md#a06) |
| Mengirim Diskusi/Snippet | Pilih provider/konteks → klien AI menyiapkan pesan → kebijakan lokal/cloud → proxy → upstream → chunk/hasil → UI/draf sesi | Kuota, putus, pembatalan dan respons parsial ditangani pada sejumlah jalur. Routing kunci sesi A02 memengaruhi tujuan. [Proxy](../../../server.ts#L34) · [Inventaris AI](fitur.md) |
| Mencari adegan | Perubahan bab → pekerjaan indeks → worker menghitung embedding/indeks → simpan data turunan → query dan navigasi hasil | Model pertama perlu aset. Saat offline keadaan cache menentukan ketersediaan semantik. [Worker konteks](../../../src/services/contextWorker.ts) · [A17](temuan.md#a17) |
| Mengekspor bab terpilih | Dialog → flush → snapshot proyek → pilih dan urutkan bab → serializer → unduhan | Empat format terunduh. Biaya baca melampaui kebutuhan satu bab, dan markup dari impor memerlukan pembatasan pada ekspor. [A04](temuan.md#a04) · [A09](temuan.md#a09) · [Bukti](bukti.md) |

## 16. Critical Findings

Tidak ada temuan yang memperoleh **Critical/P0** berdasarkan bukti pada konfigurasi personal yang diuji. Tiga prioritas yang paling langsung bagi penulis ialah retensi Drive, provider sesi, dan persistensi Outline. Retensi bisa menghapus file, pemilihan provider memengaruhi kendali atas tujuan naskah, dan Outline terbukti gagal mempertahankan tiga masukan. Listing Drive perlu ditangani bersama retensi karena keputusan mutasi bergantung pada daftar yang lengkap. Untuk penulis yang mengimpor arsip pihak lain dan membagikan EPUB/PDF, tambahkan normalisasi markup pada prioritas pertama keluaran. [A01–A05](temuan.md)

## 17. Complete Issue Register

[Register 17 temuan](temuan.md) memuat severity, prioritas, modul, file dan baris, bukti, dampak, rekomendasi, estimasi effort, tingkat keyakinan, serta cara memverifikasi perbaikan. Empat temuan berseverity High, tujuh Medium, dan enam Low. Prioritas mempertimbangkan kemungkinan jalur itu benar-benar digunakan pada perangkat pribadi.

## 18. Improvement Recommendations

1. **Lindungi keputusan yang sulit dibatalkan.** Batasi rotasi Drive pada arsip milik aplikasi dan hentikan sinkronisasi jika pembacaan versi belum lengkap. Perlihatkan provider efektif sebelum mengirim jika pilihan penulis sudah tidak tersedia. [A02](temuan.md#a02) · [A03](temuan.md#a03) · [A05](temuan.md#a05)
2. **Pulihkan keandalan alur menulis.** Gunakan kontrak patch bertipe untuk Outline, pertahankan draf ketika gagal, dan bedakan ringkasan manual dari yang boleh diperbarui otomatis. Pertahankan indikator model yang dapat dibaca sambil menjaga tombol navigasi ponsel terjangkau. [A01](temuan.md#a01) · [A11](temuan.md#a11) · [A17](temuan.md#a17)
3. **Fokuskan perubahan arsitektur pada batas yang terukur.** Pertahankan Dexie, serialisasikan markup ekspor dengan aturan yang jelas, baca hanya data yang dibutuhkan saat mengekspor, dan lakukan profiling interaksi ganti lintas bab sebelum memindahkannya. [A04](temuan.md#a04) · [A08](temuan.md#a08) · [A09](temuan.md#a09)

## 19. Prioritized Roadmap

Usulan ini memakai rentang kalender sebagai urutan keputusan. Estimasi effort pada register adalah hari kerja satu pengembang. Beberapa butir dapat melebihi rentang pertama jika dikerjakan berurutan. Status tracker saat audit masih menyebut belum ada pekerjaan aktif yang dijadwalkan. [Roadmap proyek](../../../ROADMAP.md) · [Estimasi dan kriteria tiap temuan](temuan.md)

| Rentang | Sasaran dan modul | Dependensi dan risiko perubahan | Estimasi dan bukti selesai |
| --- | --- | --- | --- |
| Immediate · 0–2 hari | Mulai dari A03/A05 Drive agar kegagalan listing atau file di luar kepemilikan tidak menghasilkan mutasi. Berikutnya A02 pada pemilih provider | Tentukan penanda arsip baru dan cara aman memperlakukan arsip lama. Pilihan provider eksplisit harus menghormati mode lokal | Drive 1–2,5 hari gabungan indikatif, A02 0,5–1,5 hari. Fixture dua halaman, 503, file campuran, sesi/persisten dan provider hilang |
| Short Term · 3–14 hari | A01 Outline, A04 serializer, A17 layar ponsel, A06 retry login, A07 bootstrap, A10 modal, A11 kepemilikan ringkasan | A01/A11 berbagi kontrak ringkasan. Serializer perlu sampel format lama. Pertahankan keterbacaan status dan fokus editor | Sekitar 5–11 hari tergantung cakupan. Verifikasi reload tiga field, roundtrip format, fokus keyboard, model lambat/offline, pembacaan DB gagal dan retry |
| Medium Term · 2–6 minggu | A08 ukur cari/ganti, A09 baca sempit untuk ekspor, A12 fallback cache, A15 deadline katalog, A16 koreksi dokumentasi | Baseline UI/DB sebelum optimasi, jangan memecah konsistensi transaksi. Pastikan abort lama tidak menimpa hasil baru | Sekitar 2,5–5,5 hari ditambah profiling. Bandingkan hasil ekspor dan waktu, cache rusak/offline, pembatalan upstream, hitung tabel |
| Long Term · 1–3 bulan | A13 pisahkan subalur panel saat disentuh dan A14 evaluasi dependency, chunk dan precache | Memerlukan masalah pemeliharaan atau pengukuran biaya nyata. Pertahankan pin Tiptap, peer dependencies serta startup offline | Inventaris 0,5–1 hari dan 1–3 hari per subalur terpilih. Ulangi perbandingan build, uji studio terdampak dan instalasi offline |

## 20. Final Assessment

AetherScribe sudah mendukung pekerjaan menulis lokal dengan perlindungan simpan, backup dan pemulihan yang dapat ditelusuri dan diuji. Bukti saat ini mendukung mempertahankan arsitektur local-first. Area yang paling membutuhkan perhatian ialah keputusan otomatis yang melampaui tindakan yang terlihat oleh penulis, khususnya pemilihan file Drive, pemilihan provider, dan penggantian ringkasan. Perbaikan pada batas-batas ini dapat dikerjakan tanpa mengganti database atau menambah infrastruktur multi-user.

## 21. Unknowns & Verification Gaps

- **Layanan nyata.** Otorisasi dan visibilitas file pada akun Drive, latensi/kualitas/biaya AI, katalog model aktual, download GIS/model, kuota dan perilaku pembaca EPUB pihak ketiga belum diuji. Temuan Drive dan provider menggunakan fixture lokal.
- **Perangkat dan umur sesi.** Pengujian baru mencakup Windows dan Chromium dengan ukuran viewport ponsel. iOS/Safari, Android fisik, pembaca layar, Ubuntu dan CI remote pada SHA yang sama belum diverifikasi. Dampak pada sesi berjam-jam atau ruang disk kritis belum diukur.
- **Data dan pemulihan.** Pengujian hanya memakai data sintetis. Kombinasi seluruh versi skema lama, novel aktual berukuran besar, force-close saat flush, dan pemulihan saat kuota hampir habis belum dicakup menyeluruh. Benchmark data paths memakai fixture v34 sesuai desain skrip.
- **Keamanan.** Tidak mengakses data pribadi, mengambil advisory jaringan, menjalankan konten aktif, atau menguji endpoint produksi. Eksekusi skrip melalui EPUB/PDF dan pengungkapan data nyata belum dibuktikan. Penilaian menggunakan source, keluaran pasif, dan simulasi defensif.
- **Cakupan verifikasi.** Coverage Vitest sebesar 35,40% baris dan hasil E2E per kasus tidak menjamin semua kombinasi fitur. [Bukti dan kondisi](bukti.md) · [Inventaris fitur](fitur.md) · [Register](temuan.md)
