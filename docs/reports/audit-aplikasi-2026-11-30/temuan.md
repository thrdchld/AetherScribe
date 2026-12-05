# Register temuan

Nomor baris mengacu ke commit audit. **High/Medium/Low** menyatakan akibat teknis. **P1–P3** mempertimbangkan jalur yang benar-benar digunakan penulis. Biaya ialah estimasi satu pengembang, termasuk tes terarah. Kategori dan paparan keamanan dibahas pada §10 laporan utama.

Seluruh 17 temuan telah ditangani. Lihat [hasil penanganan A01–A17](../../archive/2026-12-05-roadmap-selesai.md#audit-30-november-2026) untuk perbaikan dan batas verifikasi tiap paket. Temuan di bawah merekam kondisi pada commit audit.

| ID | Severity | Modul | Temuan | Bukti | Dampak | Rekomendasi | Effort |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [A01](#a01) | High / P1 | Papan Rencana | Tiga kolom menerima input yang ditolak kontrak penyimpanan. | [src/features/chapters/components/OutlinePanel.tsx:691,721,754](../../../src/features/chapters/components/OutlinePanel.tsx#L691) | POV, target kata, dan ringkasan tidak bertahan. | Satukan kontrak patch UI/layanan untuk tiga field yang memang didukung skema, tampilkan penolakan dengan draf tetap dapat disalin. | 0,5–1,5 hari |
| [A02](#a02) | High / P1 | Pemilihan provider AI | Kunci yang disimpan dalam sesi tidak ikut menentukan provider tersedia. | [src/hooks/useAvailableProviders.ts:13,19,23](../../../src/hooks/useAvailableProviders.ts#L13) | Groq terpilih dengan key sesi sah menjadi Google pada hook. | Gunakan credentialStore pada pemilih dan sinkronkan perubahan pengaturan di tab aktif. | 0,5–1,5 hari |
| [A03](#a03) | High / P1 | Rotasi Drive | Retensi dapat memilih file terlihat yang tidak diidentifikasi sebagai arsip AetherScribe. | [src/services/driveBackupService.ts:69,151,160](../../../src/services/driveBackupService.ts#L69) | Kandidat berasal dari semua file non-folder yang terlihat di folder yang ditemukan. | Tandai unggahan baru dengan properti aplikasi. | 0,5–1,5 hari |
| [A04](#a04) | High / P1 | HTML impor dan ekspor | Kebijakan output PDF/EPUB terlalu longgar untuk konten dari arsip luar. | [src/lib/backupValidation.ts:102](../../../src/lib/backupValidation.ts#L102) | Chapter.content lulus sebagai string. | Normalisasi untuk keluaran melalui skema prosa/serializer allowlist dan parser inert. | 1–3 hari |
| [A05](#a05) | Medium / P1 | Konflik dan pagination Drive | Listing gagal bisa dianggap kosong. Daftar versi berhenti setelah satu halaman. | [src/services/driveBackupService.ts:70,74,77,82,186,196](../../../src/services/driveBackupService.ts#L70) | Listing 503 dengan JSON masih diikuti unggahan dan hasil sukses pada fixture. | Hentikan sinkronisasi saat daftar tak tepercaya. | 0,5–1 hari |
| [A06](#a06) | Medium / P2 | Login Google Drive | Percobaan login kedua dapat menggantung setelah skrip GIS gagal dimuat. | [src/services/googleAuth.ts:20,26,34](../../../src/services/googleAuth.ts#L20) | Tag script yang telah gagal tetap di DOM. | Gunakan promise loader bersama, bersihkan tag/promise saat gagal, izinkan retry. | 0,25–0,5 hari |
| [A07](#a07) | Medium / P2 | Bootstrap dan baca bab | Promise yang ditolak dapat meninggalkan spinner tanpa tindakan pemulihan lokal. | [src/contexts/ProjectContext.tsx:31](../../../src/contexts/ProjectContext.tsx#L31) | Loading dibersihkan hanya pada keberhasilan bootstrap. | Bedakan pending, kosong dan gagal pada bootstrap serta pembacaan bab. | 0,5–1 hari |
| [A08](#a08) | Medium / P2 | Pratinjau ganti lintas bab | Semua HTML proyek diurai pada thread UI setiap query terdebounce. | [src/components/modals/CrossChapterReplace.tsx:60,68,74](../../../src/components/modals/CrossChapterReplace.tsx#L60) | Debounce menunda pekerjaan. | Ukur interaksi pada markup representatif. | 1–3 hari setelah pengukuran |
| [A09](#a09) | Medium / P2 | Ekspor dan biaya pembacaan | Mengekspor satu bab mengambil potret sub-sistem proyek secara menyeluruh. | [src/components/modals/ExportManager.tsx:81,343](../../../src/components/modals/ExportManager.tsx#L81) | Pemilihan ID baru diterapkan setelah potret atas tabel proyek dibaca, termasuk sesi, snapshot, dan referensi Blob. | Sediakan pembacaan ekspor naskah yang melakukan flush dan satu transaksi read proyek + bab terpilih. | 0,5–1 hari |
| [A10](#a10) | Low / P2 | Aksesibilitas dialog | Modal ekspor dan pemilih proyek tidak memperoleh perilaku keyboard dialog konfirmasi. | [src/components/modals/ExportManager.tsx:371](../../../src/components/modals/ExportManager.tsx#L371) | Overlay div tidak mengatur modalitas native, pemulihan fokus, atau pembatasan Tab yang tersedia di ConfirmDialog. | Terapkan mekanisme dialog aksesibel pada dua alur itu dan kembalikan fokus ke tombol pemicu. | 0,5–1 hari |
| [A11](#a11) | Medium / P2 | Ringkasan bab dan privasi | Aksi latar meringkas awalan bab dan menulis ke kolom ringkasan yang juga dipakai penulis. | [src/hooks/useAutoSummarizer.tsx:39,69,96,106,118](../../../src/hooks/useAutoSummarizer.tsx#L39) | Hash meliputi seluruh bab, prompt hanya awalan HTML. | Terangkan pemicu dan cakupan pada pengaturan, izinkan kontrol ringkasan latar. | 1–2 hari |
| [A12](#a12) | Low / P3 | Katalog OpenRouter | Fallback offline membaca ulang cache yang sudah diketahui gagal diparse. | [src/services/ai/modelService.ts:48,52,74,78](../../../src/services/ai/modelService.ts#L48) | Cache rusak dan jaringan gagal menghasilkan SyntaxError pada fixture, sehingga fallback tidak menghasilkan daftar aman. | Parse, validasi sekali dan simpan hasil sah. | kurang dari 0,25 hari |
| [A13](#a13) | Low / P3 | Pemeliharaan UI | Orkestrasi dan rendering domain besar terkumpul di beberapa file panjang. | [src/features/atlas/components/AtlasPanel.tsx:1](../../../src/features/atlas/components/AtlasPanel.tsx#L1) | Masing-masing 1.347, 1.124, dan 1.030 baris. | Pisahkan saat perubahan fitur berikut menyentuh subalur yang jelas. | 1–3 hari per subalur bila diperlukan |
| [A14](#a14) | Low / P3 | Distribusi dan dependensi | Sebagian dependency langsung tidak memiliki import runtime langsung yang ditemukan. Cache PWA juga besar. | [package.json:27](../../../package.json#L27) | Calon peninjauan meliputi firebase, yjs, y-indexeddb dan textarea-caret. | Periksa npm explain, kegunaan transitif, peer, cache offline dan ukuran paket sebelum menghapus apa pun. | 0,5–1 hari inventaris |
| [A15](#a15) | Low / P3 | Katalog cloud dan proxy | Enam handler katalog cloud tidak meneruskan deadline atau keputusan putus dari klien ke fetch upstream seperti jalur Ollama. | [server.ts:168,193,218,242,260,285,314](../../../server.ts#L168) | Pemilih dapat membatalkan state klien. | Satukan fetch katalog dengan deadline dan abort saat klien putus. | 0,5–1 hari |
| [A16](#a16) | Low / P3 | Dokumentasi skema | Judul rincian database masih menyebut 20 tabel. | [docs/database.md:56](../../../docs/database.md#L56) | Saat memeriksa kelengkapan backup atau menambah tabel, pembaca bisa mengira dua tabel berada di luar cakupan. | Hilangkan angka statis dari judul atau turunkan dari katalog pada pengecekan dokumentasi. | kurang dari 0,25 hari |
| [A17](#a17) | Medium / P2 | Editor pada ponsel | Indikator model menutupi tombol penyebutan berikutnya. | [Posisi indikator](../../../src/components/common/IndexingIndicator.tsx#L64) · [Klik gagal](../../../e2e/critical.spec.ts#L249) | Penulis terhenti pada penyebutan pertama. | Tempatkan status di luar area kontrol. | 0,25–1 hari |

<a id="a01"></a>

### A01 · Papan Rencana

**Finding ID** A01 · **Severity** High · **Priority** P1 · **Module** Papan Rencana

**File / Line** [src/features/chapters/components/OutlinePanel.tsx:691,721,754](../../../src/features/chapters/components/OutlinePanel.tsx#L691) · [src/features/chapters/hooks/useChapterManagement.ts:9](../../../src/features/chapters/hooks/useChapterManagement.ts#L9) · [src/services/chapterMutations.ts:28](../../../src/services/chapterMutations.ts#L28) · [src/lib/backupValidation.ts:152](../../../src/lib/backupValidation.ts#L152)

**Description** Tiga kolom menerima input yang ditolak kontrak penyimpanan.

**Evidence / Impact** POV, target kata, dan ringkasan tidak bertahan. Judul sebagai kontrol positif bertahan. Callback dengan field string dan nilai any membuat ketidakcocokan lolos tsc.

**Recommendation** Satukan kontrak patch UI/layanan untuk tiga field yang memang didukung skema, tampilkan penolakan dengan draf tetap dapat disalin. Tentukan kepemilikan ringkasan bersama A11.

**Confidence / Verification Method** Tinggi · Chromium, UI sampai DB sesudah reload.

**Verifikasi perbaikan** Isi empat kolom, uji batas angka dan input kosong, reload, periksa kartu dan IndexedDB. **Effort** 0,5–1,5 hari.

<a id="a02"></a>

### A02 · Pemilihan provider AI

**Finding ID** A02 · **Severity** High · **Priority** P1 · **Module** Pemilihan provider AI

**File / Line** [src/hooks/useAvailableProviders.ts:13,19,23](../../../src/hooks/useAvailableProviders.ts#L13) · [src/services/ai/credentialStore.ts:16](../../../src/services/ai/credentialStore.ts#L16) · [src/features/assistant/components/AIAssistantPanel.tsx:102](../../../src/features/assistant/components/AIAssistantPanel.tsx#L102) · [src/features/editor/components/SelectionFloatingMenu.tsx:279](../../../src/features/editor/components/SelectionFloatingMenu.tsx#L279) · [src/services/ai/execution.ts:56](../../../src/services/ai/execution.ts#L56)

**Description** Kunci yang disimpan dalam sesi tidak ikut menentukan provider tersedia.

**Evidence / Impact** Groq terpilih dengan key sesi sah menjadi Google pada hook. Permintaan bisa gagal, atau memilih tujuan cloud berbeda bila kredensial tujuan tersedia. Kebijakan local-only tetap diperiksa oleh callProxy. Tidak ada pengiriman nyata dalam pengujian.

**Recommendation** Gunakan credentialStore pada pemilih dan sinkronkan perubahan pengaturan di tab aktif. Pertahankan pilihan eksplisit. Bila tujuan tidak siap, minta pilihan sebelum mengirim.

**Confidence / Verification Method** Tinggi untuk pemilihan · fixture hook asli. Dampak jaringan kondisional.

**Verifikasi perbaikan** Pilih setiap penyedia dengan mode sesi/persisten dan hanya kredensial server. Tangkap tujuan mock pada chat, Snippet dan Workshop. **Effort** 0,5–1,5 hari.

<a id="a03"></a>

### A03 · Rotasi Drive

**Finding ID** A03 · **Severity** High · **Priority** P1 · **Module** Rotasi Drive

**File / Line** [src/services/driveBackupService.ts:69,151,160](../../../src/services/driveBackupService.ts#L69) · [src/services/googleAuth.ts:9](../../../src/services/googleAuth.ts#L9) · [src/lib/backupRetention.ts:37](../../../src/lib/backupRetention.ts#L37)

**Description** Retensi dapat memilih file terlihat yang tidak diidentifikasi sebagai arsip AetherScribe.

**Evidence / Impact** Kandidat berasal dari semua file non-folder yang terlihat di folder yang ditemukan. Kebijakan retensi memakai waktu lalu mengirim DELETE. ID file sintetis biasa terpilih. Scope drive.file membatasi dampak, tetapi identitas folder saja tidak membuktikan kepemilikan arsip.

**Recommendation** Tandai unggahan baru dengan properti aplikasi. Untuk arsip lama gunakan pengenal konservatif dan pertahankan file ambigu. Gunakan penyaringan yang sama saat daftar, cek konflik dan rotasi.

**Confidence / Verification Method** Tinggi untuk pilihan kandidat · fixture fetch. Akses akun aktual tidak diketahui.

**Verifikasi perbaikan** Folder campuran, file tak bertanda, arsip legacy, nama mirip, kegagalan upload. Hanya arsip yang teridentifikasi boleh masuk permintaan hapus simulasi. **Effort** 0,5–1,5 hari.

<a id="a04"></a>

### A04 · HTML impor dan ekspor

**Finding ID** A04 · **Severity** High · **Priority** P1 · **Module** HTML impor dan ekspor

**File / Line** [src/lib/backupValidation.ts:102](../../../src/lib/backupValidation.ts#L102) · [src/lib/editorUtils.ts:21](../../../src/lib/editorUtils.ts#L21) · [src/components/modals/ExportManager.tsx:52,183,327,345](../../../src/components/modals/ExportManager.tsx#L52) · [src/lib/epub.ts:101](../../../src/lib/epub.ts#L101)

**Description** Kebijakan output PDF/EPUB terlalu longgar untuk konten dari arsip luar.

**Evidence / Impact** Chapter.content lulus sebagai string. Untuk PDF markup ditulis ke elemen milik document aktif sebelum dijelajahi. Pada EPUB, penghapusan gambar dan mark revisi masih menyisakan elemen/atribut di luar format prosa. Dampak dapat berupa pemuatan resource tak diinginkan atau dokumen aktif tergantung mesin pembaca/browser dan input. Tidak ada eksekusi kode yang dikonfirmasi.

**Recommendation** Normalisasi untuk keluaran melalui skema prosa/serializer allowlist dan parser inert. Pertahankan HTML asli naskah. Izinkan hanya elemen, atribut dan tujuan tautan yang memang difasilitasi produk.

**Confidence / Verification Method** Tinggi untuk propagasi markup. XHTML hasil unduhan EPUB mempertahankan elemen dan atribut pasif dari fixture. Dampak aktif di pembaca eksternal belum diverifikasi.

**Verifikasi perbaikan** Fixture pasif dengan atribut/elemen di luar kontrak → inspeksi XHTML sebagai data dan hasil PDF. Pastikan daftar, tebal, miring dan karakter Unicode sah tetap lolos. **Effort** 1–3 hari.

<a id="a05"></a>

### A05 · Konflik dan pagination Drive

**Finding ID** A05 · **Severity** Medium · **Priority** P1 · **Module** Konflik dan pagination Drive

**File / Line** [src/services/driveBackupService.ts:70,74,77,82,186,196](../../../src/services/driveBackupService.ts#L70)

**Description** Listing gagal bisa dianggap kosong. Daftar versi berhenti setelah satu halaman.

**Evidence / Impact** Listing 503 dengan JSON masih diikuti unggahan dan hasil sukses pada fixture. File baru menambah versi, sehingga ini bukan bukti isi file versi lama ditimpa. Versi pada halaman berikut tidak muncul di pemilih atau perhitungan rotasi.

**Recommendation** Hentikan sinkronisasi saat daftar tak tepercaya. Jadikan pencarian arsip satu fungsi yang memproses page token dan memvalidasi respons sebelum mengecek konflik atau rotasi.

**Confidence / Verification Method** Tinggi · dua fixture fetch.

**Verifikasi perbaikan** Simulasikan 403/429/503, JSON salah bentuk, konflik di halaman lanjutan. Harus nol upload/rotasi saat listing gagal, semua versi sah tampil. **Effort** 0,5–1 hari.

<a id="a06"></a>

### A06 · Login Google Drive

**Finding ID** A06 · **Severity** Medium · **Priority** P2 · **Module** Login Google Drive

**File / Line** [src/services/googleAuth.ts:20,26,34](../../../src/services/googleAuth.ts#L20) · [src/hooks/useDriveSync.ts:36](../../../src/hooks/useDriveSync.ts#L36)

**Description** Percobaan login kedua dapat menggantung setelah skrip GIS gagal dimuat.

**Evidence / Impact** Tag script yang telah gagal tetap di DOM. Pemanggil berikutnya memasang listener pada tag yang sudah menyelesaikan event error. UI menunggu promise sebelum melepas status login.

**Recommendation** Gunakan promise loader bersama, bersihkan tag/promise saat gagal, izinkan retry. Opsional batasi waktu tunggu jika SDK tak memberi callback.

**Confidence / Verification Method** Tinggi untuk alur source · tanpa GIS nyata.

**Verifikasi perbaikan** Batalkan pemuatan SDK tiruan, coba lagi di halaman yang sama, sediakan SDK tiruan berhasil pada permintaan kedua. **Effort** 0,25–0,5 hari.

<a id="a07"></a>

### A07 · Bootstrap dan baca bab

**Finding ID** A07 · **Severity** Medium · **Priority** P2 · **Module** Bootstrap dan baca bab

**File / Line** [src/contexts/ProjectContext.tsx:31](../../../src/contexts/ProjectContext.tsx#L31) · [src/App.tsx:78](../../../src/App.tsx#L78) · [src/features/editor/components/NovelEditor.tsx:65](../../../src/features/editor/components/NovelEditor.tsx#L65) · [src/hooks/useDbIssueListener.ts:21](../../../src/hooks/useDbIssueListener.ts#L21)

**Description** Promise yang ditolak dapat meninggalkan spinner tanpa tindakan pemulihan lokal.

**Evidence / Impact** Loading dibersihkan hanya pada keberhasilan bootstrap. Bila transaksi gagal sesudah DB sempat dibuka, notifikasi khusus gagal open belum tentu terjadi. Baca bab juga hanya memasang then. Global error logger tidak mengubah state layar.

**Recommendation** Bedakan pending, kosong dan gagal pada bootstrap serta pembacaan bab. Sediakan coba lagi dan pertahankan identitas workspace.

**Confidence / Verification Method** Tinggi untuk cabang Promise · pemeriksaan statis.

**Verifikasi perbaikan** Tolak satu transaksi setelah open berhasil, lalu izinkan percobaan kedua. Layar error harus dapat kembali ke editor tanpa membuat proyek ganda. **Effort** 0,5–1 hari.

<a id="a08"></a>

### A08 · Pratinjau ganti lintas bab

**Finding ID** A08 · **Severity** Medium · **Priority** P2 · **Module** Pratinjau ganti lintas bab

**File / Line** [src/components/modals/CrossChapterReplace.tsx:60,68,74](../../../src/components/modals/CrossChapterReplace.tsx#L60) · [src/lib/findReplace.ts:100,111](../../../src/lib/findReplace.ts#L100) · [src/hooks/usePlainChapters.ts:29](../../../src/hooks/usePlainChapters.ts#L29)

**Description** Semua HTML proyek diurai pada thread UI setiap query terdebounce.

**Evidence / Impact** Debounce menunda pekerjaan. Loop sinkron tetap menahan thread selama pencarian. Fixture ringan 500 bab mencatat median 9,1 ms untuk loop murni. Pengaruh dokumen kompleks dan jeda mengetik belum diukur.

**Recommendation** Ukur interaksi pada markup representatif. Pindahkan pratinjau ke worker bila durasi melampaui anggaran interaksi. Samakan semantik text node pada preview dan penggantian.

**Confidence / Verification Method** Tinggi untuk lokasi kerja; sedang untuk dampak · mikrobenchmark dan source.

**Verifikasi perbaikan** Uji query cepat yang saling menyusul, batalkan hasil lama dan bandingkan hit serta snapshot dengan jalur tulis. **Effort** 1–3 hari setelah pengukuran.

<a id="a09"></a>

### A09 · Ekspor dan biaya pembacaan

**Finding ID** A09 · **Severity** Medium · **Priority** P2 · **Module** Ekspor dan biaya pembacaan

**File / Line** [src/components/modals/ExportManager.tsx:81,343](../../../src/components/modals/ExportManager.tsx#L81) · [src/services/backupSnapshot.ts:30,35](../../../src/services/backupSnapshot.ts#L30) · [src/lib/tableCatalog.ts:109](../../../src/lib/tableCatalog.ts#L109)

**Description** Mengekspor satu bab mengambil potret sub-sistem proyek secara menyeluruh.

**Evidence / Impact** Pemilihan ID baru diterapkan setelah potret atas tabel proyek dibaca, termasuk sesi, snapshot, dan referensi Blob. Seluruh aset tidak otomatis didekode. Keberadaan baca berlebih pasti, tambahan RAM/waktu aktual belum diisolasi.

**Recommendation** Sediakan pembacaan ekspor naskah yang melakukan flush dan satu transaksi read proyek + bab terpilih. Pertahankan snapshot lengkap untuk format backup.

**Confidence / Verification Method** Tinggi · penelusuran transaksi.

**Verifikasi perbaikan** Ekspor satu dari 500 bab pada proyek dengan banyak aset; cek urutan, versi draf, jumlah tabel disentuh, ukuran dan durasi. **Effort** 0,5–1 hari.

<a id="a10"></a>

### A10 · Aksesibilitas dialog

**Finding ID** A10 · **Severity** Low · **Priority** P2 · **Module** Aksesibilitas dialog

**File / Line** [src/components/modals/ExportManager.tsx:371](../../../src/components/modals/ExportManager.tsx#L371) · [src/components/modals/ProjectManagerModal.tsx:58](../../../src/components/modals/ProjectManagerModal.tsx#L58) · [src/components/common/ConfirmDialog.tsx:46](../../../src/components/common/ConfirmDialog.tsx#L46)

**Description** Modal ekspor dan pemilih proyek tidak memperoleh perilaku keyboard dialog konfirmasi.

**Evidence / Impact** Overlay div tidak mengatur modalitas native, pemulihan fokus, atau pembatasan Tab yang tersedia di ConfirmDialog. Risiko fokus pindah ke elemen belakang saat mengetik atau menavigasi dengan keyboard.

**Recommendation** Terapkan mekanisme dialog aksesibel pada dua alur itu dan kembalikan fokus ke tombol pemicu.

**Confidence / Verification Method** Tinggi untuk dialog ekspor. Shift+Tab dari tombol tutup memindahkan fokus ke luar dialog pada Chromium. Pemilih proyek diperiksa dari source. Pembaca layar belum diuji.

**Verifikasi perbaikan** Uji Tab/Shift+Tab, Escape, fokus awal/akhir, status sibuk, label, dan viewport sempit. **Effort** 0,5–1 hari.

<a id="a11"></a>

### A11 · Ringkasan bab dan privasi

**Finding ID** A11 · **Severity** Medium · **Priority** P2 · **Module** Ringkasan bab dan privasi

**File / Line** [src/hooks/useAutoSummarizer.tsx:39,69,96,106,118](../../../src/hooks/useAutoSummarizer.tsx#L39) · [src/services/chapterMutations.ts:67](../../../src/services/chapterMutations.ts#L67) · [src/features/chapters/components/OutlinePanel.tsx:753](../../../src/features/chapters/components/OutlinePanel.tsx#L753) · [src/services/ai/proxy.ts:21](../../../src/services/ai/proxy.ts#L21)

**Description** Aksi latar meringkas awalan bab dan menulis ke kolom ringkasan yang juga dipakai penulis.

**Evidence / Impact** Hash meliputi seluruh bab, prompt hanya awalan HTML. Ringkasan lama tanpa hash dapat diganti jika nilainya tidak berubah selama permintaan. Kunci browser dan perpindahan bab dapat memicu pengiriman tanpa klik Kirim pada saat itu. Manual baru terhambat A01, ringkasan lama/impor tetap relevan.

**Recommendation** Terangkan pemicu dan cakupan pada pengaturan, izinkan kontrol ringkasan latar. Lindungi ringkasan manual sebelum membuka kembali penulisan A01. Beri penanda untuk ringkasan parsial atau gunakan strategi pemecahan konten yang terukur.

**Confidence / Verification Method** Tinggi untuk alur, kondisional untuk nilai ringkasan dan konsekuensi · source dan uji legacy/hash.

**Verifikasi perbaikan** Ringkasan manual, bab panjang dengan akhir berbeda, cloud dimatikan, provider lokal, request terlambat dan perubahan bab. **Effort** 1–2 hari.

<a id="a12"></a>

### A12 · Katalog OpenRouter

**Finding ID** A12 · **Severity** Low · **Priority** P3 · **Module** Katalog OpenRouter

**File / Line** [src/services/ai/modelService.ts:48,52,74,78](../../../src/services/ai/modelService.ts#L48)

**Description** Fallback offline membaca ulang cache yang sudah diketahui gagal diparse.

**Evidence / Impact** Cache rusak dan jaringan gagal menghasilkan SyntaxError pada fixture, sehingga fallback tidak menghasilkan daftar aman.

**Recommendation** Parse, validasi sekali dan simpan hasil sah. Perlakukan cache lama tak terbaca sebagai cache kosong.

**Confidence / Verification Method** Tinggi · fixture offline.

**Verifikasi perbaikan** Cache salah format + offline → daftar kosong atau pesan sesuai konteks. Cache sah kedaluwarsa + offline → daftar lama. **Effort** kurang dari 0,25 hari.

<a id="a13"></a>

### A13 · Pemeliharaan UI

**Finding ID** A13 · **Severity** Low · **Priority** P3 · **Module** Pemeliharaan UI

**File / Line** [src/features/atlas/components/AtlasPanel.tsx:1](../../../src/features/atlas/components/AtlasPanel.tsx#L1) · [src/features/lore/components/BiblePanel.tsx:1](../../../src/features/lore/components/BiblePanel.tsx#L1) · [src/features/timeline/components/WorldCalendarPanel.tsx:1](../../../src/features/timeline/components/WorldCalendarPanel.tsx#L1)

**Description** Orkestrasi dan rendering domain besar terkumpul di beberapa file panjang.

**Evidence / Impact** Masing-masing 1.347, 1.124, dan 1.030 baris. Angka adalah ukuran file. Risiko biaya perubahan timbul ketika state peta, event UI dan operasi data perlu diubah bersama. Strict berlaku pada lingkup pilihan.

**Recommendation** Pisahkan saat perubahan fitur berikut menyentuh subalur yang jelas. Mulai dari kontrak field lintas UI/service yang terbukti bocor pada A01. Hindari pemecahan massal.

**Confidence / Verification Method** Tinggi untuk ukuran, sedang untuk biaya · AST dan guard lokal.

**Verifikasi perbaikan** Pertahankan tes perilaku sebelum/sesudah serta cakupan strict dan guard pemeliharaan. **Effort** 1–3 hari per subalur bila diperlukan.

<a id="a14"></a>

### A14 · Distribusi dan dependensi

**Finding ID** A14 · **Severity** Low · **Priority** P3 · **Module** Distribusi dan dependensi

**File / Line** [package.json:27](../../../package.json#L27) · [vite.config.ts:35](../../../vite.config.ts#L35) · [src/services/googleAuth.ts:1](../../../src/services/googleAuth.ts#L1) · [src/features/editor/hooks/useEditorSetup.ts:55](../../../src/features/editor/hooks/useEditorSetup.ts#L55)

**Description** Sebagian dependency langsung tidak memiliki import runtime langsung yang ditemukan. Cache PWA juga besar.

**Evidence / Impact** Calon peninjauan meliputi firebase, yjs, y-indexeddb dan textarea-caret. StarterKit/peer dapat memakai paket tanpa impor langsung aplikasi. Build precache 110 entri, 11.208,22 KiB. Install bersih mengeluarkan peringatan prebuild-install 7.1.3 deprecated.

**Recommendation** Periksa npm explain, kegunaan transitif, peer, cache offline dan ukuran paket sebelum menghapus apa pun. Tunda perubahan chunk sampai ada target perangkat yang terukur.

**Confidence / Verification Method** Tinggi untuk inventaris/build, sedang untuk penghematan · AST dan npm.

**Verifikasi perbaikan** Install bersih, produksi, offline, editor/IME, tooltip dan seluruh format ekspor. Ukur byte sebelum/sesudah. **Effort** 0,5–1 hari inventaris.

<a id="a15"></a>

### A15 · Katalog cloud dan proxy

**Finding ID** A15 · **Severity** Low · **Priority** P3 · **Module** Katalog cloud dan proxy

**File / Line** [server.ts:168,193,218,242,260,285,314](../../../server.ts#L168) · [src/components/common/ModelSelect.tsx:71](../../../src/components/common/ModelSelect.tsx#L71) · [src/services/ai/modelService.ts:106](../../../src/services/ai/modelService.ts#L106)

**Description** Enam handler katalog cloud tidak meneruskan deadline atau keputusan putus dari klien ke fetch upstream seperti jalur Ollama.

**Evidence / Impact** Pemilih dapat membatalkan state klien. Request katalog cloud di server dapat terus menunggu jaringan. Handler umum mengirim pesan error asli ke klien pada sebagian cabang dan format error provider berbeda-beda.

**Recommendation** Satukan fetch katalog dengan deadline dan abort saat klien putus. Pertahankan status berguna dan sanitasi pesan diagnostik keluar.

**Confidence / Verification Method** Tinggi untuk perbedaan handler · inspeksi statis.

**Verifikasi perbaikan** Upstream mock lambat, disconnect, JSON invalid, 401 dan 429 harus memiliki durasi dan pesan yang terprediksi. **Effort** 0,5–1 hari.

<a id="a16"></a>

### A16 · Dokumentasi skema

**Finding ID** A16 · **Severity** Low · **Priority** P3 · **Module** Dokumentasi skema

**File / Line** [docs/database.md:56](../../../docs/database.md#L56) · [src/db.ts:13](../../../src/db.ts#L13) · [src/lib/tableCatalog.ts:48](../../../src/lib/tableCatalog.ts#L48)

**Description** Judul rincian database masih menyebut 20 tabel.

**Evidence / Impact** Saat memeriksa kelengkapan backup atau menambah tabel, pembaca bisa mengira dua tabel berada di luar cakupan. Katalog aktif berisi 22 tabel.

**Recommendation** Hilangkan angka statis dari judul atau turunkan dari katalog pada pengecekan dokumentasi.

**Confidence / Verification Method** Tinggi · hitung katalog/skema.

**Verifikasi perbaikan** Cocokkan daftar judul tabel dengan nama katalog. **Effort** kurang dari 0,25 hari.

<a id="a17"></a>

### A17 · Navigasi penyebutan di ponsel

**Finding ID** A17 · **Severity** Medium · **Priority** P2 · **Module** Editor dan indikator indeks

**File / Line** [IndexingIndicator.tsx:64](../../../src/components/common/IndexingIndicator.tsx#L64) · [ChapterCodexPanel.tsx:219](../../../src/features/editor/components/ChapterCodexPanel.tsx#L219) · [critical.spec.ts:249](../../../e2e/critical.spec.ts#L249)

**Description** Saat indikator model mengambang di pojok bawah, penulis bisa terhalang ketika berpindah penyebutan Codex pada viewport 390 × 844.

**Evidence / Impact** Dalam suite penuh dan dua dari tiga uji ulang, sorotan pertama sudah tampil. Tombol berikutnya terlihat dan aktif. Playwright mencatat indikator menangkap klik hingga timeout 30 detik. Snapshot uji ulang menampilkan teks “Initializing AI models...”. Satu uji ulang berhasil. Lingkungan memblokir pengambilan model eksternal. Frekuensi pada perangkat dengan model terpasang belum diukur.

**Recommendation** Tempatkan progres di area yang menyisakan ruang bagi kontrol pada layar sempit. Pertahankan pengumuman progres untuk pembaca layar.

**Confidence / Verification Method** Tinggi pada overlap di Chromium, berdasarkan log hit-test berulang dan posisi elemen di source.

**Verifikasi perbaikan** Tahan model dalam keadaan memuat dengan fixture deterministik. Pastikan kedua penyebutan bisa diketuk, indikator terbaca, dan detail bisa dibuka kembali. Ulangi setelah gagal/offline dan sesudah model siap. **Effort** 0,25–1 hari.
