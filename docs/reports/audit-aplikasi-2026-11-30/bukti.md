# Cakupan dan bukti audit

Audit 30 November 2026 pada `e7aa4bff8e42ed9590b5112727e5c1cf6bf4ff0a`, Windows, Node 24.15.0, npm 11.12.1. Basis perbandingan ialah pohon Git lokal. Status awal `main` bersih dan enam commit di depan referensi lokal `origin/main`. Referensi remote tidak dihubungi.

| Fase | Objek dan hasil penelusuran |
| --- | --- |
| 1. Discovery | 588 file tercatat, 448 di `src`. Inventaris nama mencakup keseluruhan repo. Konfigurasi build, entry, CI, definisi skema, rute, katalog tabel dan pendaftaran panel dibaca. Isi manuskrip pribadi, proyek pengguna dan nilai kredensial di luar cakupan. |
| 2. Arsitektur | Pemetaan dependensi pada 348 modul TS/TSX aplikasi dan server. Setelah penghapusan tipe oleh TypeScript, 1.006 hubungan impor/re-ekspor statis lokal teresolusi. Algoritme komponen terhubung kuat tidak menemukan kelompok siklik berisi lebih dari satu modul. Worker via URL, impor dinamis, event, urutan transaksi, entry uji dan siklus sebuah modul dengan dirinya sendiri di luar perhitungan ini. |
| 3. Fitur | Pendaftaran enam studio di `src/lib/studioNavigation.ts`, pemilihan renderer di `MainView.tsx`, komponen, hook, layanan dan tes dipetakan dalam inventaris. Bukti tes suatu algoritme dibedakan dari bukti interaksi melalui layar. |
| 4. Frontend | Editor, dialog, boot, pencarian, lifecycle navigasi, pemilihan provider, worker, panel berat dan kondisi kegagalan ditelusuri dari entry. |
| 5. Backend | Delapan handler POST dan middleware bersama ditelusuri dari `server.ts` ke validator, pemilihan kredensial, fetch, respons, dan pemanggil. |
| 6. Database | Skema v10–39, 22 tabel di katalog, transaksi bootstrap, editor, penghapusan, snapshot, impor, ekspor dan restore. Verifikasi runtime memakai fixture. |
| 7. Keamanan | Pemeriksaan statis batas kepercayaan, sanitasi output, batas arsip, kebijakan provider, lingkungan, scope Drive, posisi log, serta penghapusan otomatis. Seluruh integrasi eksternal dinilai tanpa mengakses akun atau layanan. |
| 8. Performa | Build Vite terpisah, data startup dan beban sintetis sesuai hasil eksekusi. Angka historis diberi identitas terpisah. Pemindaian DOM dan biaya baca arsip diperiksa dari source. |
| 9. Kualitas | Graf modul, ukuran file, cakupan strict, calon paket tanpa impor langsung, guard pemeliharaan, kontrak yang terduplikasi dan penanganan error. |
| 10. Reliabilitas | Lint di checkout pengguna. Vitest, coverage, build dan Chromium di salinan sementara dari commit yang sama. Profil tes dan data sintetis diisolasi. Lima observasi terarah di bawah memakai fixture tambahan di salinan sementara. |
| 11. Operasi | Workflow dua OS, build klien/server, precache, file konfigurasi runtime, cek produksi dan pengujian offline ditinjau. Tidak ada tindakan deploy. |
| 12. Lintas modul | Ikuti simpan, navigasi, ekspor, penghapusan, backup/restore, pemilihan AI, indeks pencarian, dan sinkronisasi Drive sampai hasil yang terlihat oleh penulis. |
| 13–14. Prioritas | Register memisahkan dampak teknis, kondisi paparan, prioritas, biaya dan kriteria pengujian. Roadmap usulan tidak menjadwalkan perubahan di tracker proyek. |

## Lima observasi dengan fixture audit

Pengujian tambahan menggunakan Vitest, JSDOM, hook React asli, implementasi pemilihan retensi asli, stub token/arsip dan fetch dalam proses. Seluruh lima ekspektasi tentang **perilaku saat ini** lulus. Ini bukti adanya masalah pada input tersebut. Tidak ada permintaan sungguhan atau file yang dihapus.

| Skenario sintetis | Hasil yang diamati |
| --- | --- |
| Simpan hanya kunci Groq memakai mode sesi, pilih Groq, mount `useAvailableProviders` | Pembaca kredensial mengenali Groq. Hook UI menghilangkan Groq dari daftar dan mengubah pilihan efektif menjadi Google. |
| Daftar delapan file bertanggal berdekatan, salah satu file lama bernama `Unrelated.txt`, unggahan simulasi berhasil | ID file tersebut masuk ke panggilan DELETE simulasi. Otorisasi Drive terhadap file nyata bergantung pada scope, kepemilikan, dan akses akun. |
| Pencarian folder berhasil, listing isi membalas 503 dengan objek JSON error, jalankan sync biasa | Fungsi mencoba satu upload dan mengembalikan sukses. Konfirmasi konflik tidak dapat diandalkan saat listing gagal seperti ini. |
| Listing halaman pertama mengandung `nextPageToken` | Pemilih titik pulih mengembalikan halaman pertama saja. |
| Cache katalog publik OpenRouter berisi JSON rusak, fetch gagal karena offline | Fallback melempar `SyntaxError` ketika membaca ulang cache. |

## Batas interpretasi

Keberadaan source, indeks atau satu assertion tidak membuktikan seluruh UX. Hasil E2E mewakili Chromium, fixture, versi dependensi yang tersedia, serta kondisi host pada eksekusi ini. Coverage V8 mencakup Vitest saja. Bahan kreatif dan isi data pengguna tidak dinilai. Analisis keamanan berbasis source dan pengujian defensif yang sudah tersedia. Tidak ada pengujian eksploit atau pemindaian sistem luar.

## Hasil eksekusi pada commit audit

| Pemeriksaan | Kondisi | Hasil |
| --- | --- | --- |
| `npm run lint`, `lint:strict`, `lint:maintenance` | Dependensi lokal | Lulus ketiganya |
| `npm run test:coverage` | Salinan commit, fixture unit/integrasi, V8 | 882 lulus dari 882 di 98 file dalam 32,56 detik. Statements 34,93%, branches 27,54%, functions 25,32%, lines 35,40% |
| `npm run build` | Build sementara, Vite dan esbuild | Lulus, peringatan ukuran chunk, precache 110 entri / 11.208,22 KiB |
| Playwright suite penuh | 12 spec, konteks Chromium terpisah, akses eksternal diblokir. Pengujian pertama berhenti karena resolver harness memblokir loopback. Setelah koreksi, seluruh 152 dijalankan | 151 lulus, satu gagal dalam 10,1 menit. [Kasus ponsel](../../../e2e/critical.spec.ts#L226) |
| Playwright uji ulang terarah | Kasus gagal dijalankan tiga kali tanpa mengubah aplikasi | Satu lulus, dua gagal. Pada klik “Penyebutan berikutnya”, elemen status inisialisasi model menghalangi pointer. Sorotan pertama dan isi Codex sudah tampil. [Temuan A17](temuan.md#a17) |
| `npm run test:production` | Build ulang dan instalasi dependensi produksi dari cache npm offline, lifecycle script pemasangan dinonaktifkan | Lulus. 516 paket ditambahkan. Smoke memeriksa aset, SPA, port khusus/sibuk/tidak valid, mode, isolasi proxy, dan absennya secret sintetis di dist |
| `npm run test:startup` | 5 konteks baru, 3.000 kata, localhost tanpa throttle. SW diblokir untuk timing dan diaktifkan pada cek offline tersendiri | Median editor siap 447,88 ms, script 196,43 ms. Reload terkontrol offline lulus, token worker native mengembalikan 2, checksum backup worker cocok, ekspor Markdown lazy berhasil diunduh |
| `npm run test:data-paths` | Chromium 159.0.8154.6, IndexedDB native di halaman terisolasi, data setara v34, 5 sampel hangat per variasi | Lulus. Median di tabel berikut. Tiap pasangan menunjukkan baseline dan jalur berindeks dalam milidetik |

| Bab × kata, jumlah adegan | Daftar bab | Bab terkini | Adegan |
| --- | --- | --- | --- |
| 10 × 1.000, 100 | 1,1 → 0,7 | 0,7 → 0,3 | 4,2 → 4,9 |
| 100 × 2.000, 1.000 | 16,6 → 2,1 | 7,2 → 0,3 | 44,4 → 41,2 |
| 500 × 5.000, 10.000 | 178,2 → 7,5 | 79,1 → 0,3 | 390,0 → 414,8 |

## Pemeriksaan UI dan dokumen keluaran

- Pada Papan Rencana, edit POV, target kata, ringkasan dan judul sebagai kontrol pada bab sintetis. Setelah reload, hanya perubahan judul bertahan. Hasil cocok dengan allowlist mutasi bab. [A01](temuan.md#a01)
- Melalui UI ekspor yang sama, Chromium mengunduh Markdown 64 byte dengan konten fixture, PDF 3.807 byte dengan header dan penutup PDF, DOCX 8.680 byte dengan teks di `word/document.xml`, dan EPUB 2.394 byte dengan MIME dan isi bab yang dapat diurai. Pada EPUB, penanda HTML pasif di fixture bertahan sebagai struktur di XHTML. Pemeriksaan PDF bersifat struktural. Layout pembaca pihak ketiga belum diverifikasi. [A04](temuan.md#a04)
- Shift+Tab dari tombol tutup pada dialog ekspor mengalihkan fokus ke elemen di luar dialog. Temuan pada dialog proyek didasarkan pada struktur komponen. [A10](temuan.md#a10)
- Profil browser sementara dan database tes berisi data sintetis. Aplikasi, manifest dependensi, tracker roadmap, profil pengguna serta data novel pribadi berada di luar perubahan audit.
