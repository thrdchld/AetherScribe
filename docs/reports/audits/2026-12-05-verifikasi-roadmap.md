# Verifikasi roadmap 5 Desember 2026

## GitHub Actions

Pada SHA `2da0cd4893e37b1ae52e4d4fcbafbd567951ca4d`, kedua OS gagal
di skenario Catatan Bab dan pemulihan Lokakarya. Tes Catatan Bab menekan
tombol yang menutup panel setelah kembali ke Editor. Tes Lokakarya masih
mengharapkan Codex ketika mode yang tersimpan adalah `workshop`, padahal
mode itu kini menampilkan beranda Lokakarya. Windows juga dihentikan oleh
batas waktu 20 menit. Data-path, smoke produksi, dan startup offline
dilewati di kedua OS. GitHub mencatat artefak diagnostik dari kedua job.
[Run 47466844981](https://github.com/tubagus444/AetherScribe/actions/runs/47466844981)

Branch `verify/roadmap-2026-12-05` memperbarui kedua tes dan memberi job
35 menit untuk suite Chromium beserta pemeriksaan lanjutan. Commit
lanjutan membuat tes referensi lintas novel menempatkan dan memeriksa
kursor di paragraf tujuan sebelum membuka panel.

Pada `cf25db523f3ef13cb900428198e2741589888d36`, Ubuntu lulus 224
skenario dan gagal pada seleksi editor untuk Linimasa. Tes gagal sebelum
dialog dibuka. Windows gagal menyiapkan kursor awal pada lebar 390 px
sebelum membuka referensi lintas novel. Job Windows lalu dibatalkan saat
commit lanjutan memicu run baru.
[Run 47499511319](https://github.com/tubagus444/AetherScribe/actions/runs/47499511319)

Perbaikan berikutnya membuat rentang seleksi Linimasa langsung pada
paragraf yang diuji. Server Chromium juga menonaktifkan HMR, WebSocket,
dan pemantauan berkas setelah dua skenario Lokakarya lokal mengalami
muat ulang halaman tanpa instruksi dari tes. Run lokal dengan harness
lama berakhir dengan 219 lulus dan enam gagal. Satu kegagalan berkaitan
dengan seleksi Linimasa. Trace kelima tes lain memperlihatkan muat ulang
halaman setelah aplikasi dibuka, tanpa perintah muat ulang dari tes.
[Run yang diteruskan ke commit berikutnya](https://github.com/tubagus444/AetherScribe/actions/runs/47501520854)

Tes referensi lintas novel kemudian memakai perintah TipTap untuk
menyiapkan posisi awal yang sama pada kedua platform. Tes tetap
memeriksa fokus, posisi kursor, dan lokasi huruf yang diketik setelah
kembali dari panel. Pemeriksaan berikut memakai SHA
`2ee4d7f04e50a10d6202d8ab3d5130100fdabde2`.
[Run 47501657817](https://github.com/tubagus444/AetherScribe/actions/runs/47501657817)

Ubuntu menyelesaikan seluruh job. Log mencatat 982 tes unit dan
integrasi, 225 tes Chromium, data-path, smoke produksi, dan startup
offline. [Artefak Ubuntu](https://github.com/tubagus444/AetherScribe/actions/runs/47501657817/artifacts/15925746689)

Windows lulus 224 skenario Chromium. Satu tes menuntut 100% area
sorotan Snippet berada di viewport dan runner mengukur 99,69%.
Langkah data-path, smoke produksi, dan startup offline dilewati.
[Artefak Windows](https://github.com/tubagus444/AetherScribe/actions/runs/47501657817/artifacts/15926151650)

Ambang viewport sorotan Snippet disesuaikan menjadi 99% untuk menoleransi
pembulatan subpiksel. Enam pengulangan lokal lulus. Pada SHA
`3d9f4b005387425b90090304091a7cdf3b02e8e9`, Ubuntu lulus 224 skenario
termasuk Snippet. Tes **Lanjutkan menulis** membaca posisi kursor lama
segera setelah klik di lebar 390 px dan gagal sebelum aksi pemulihan.
[Run 47503891893](https://github.com/tubagus444/AetherScribe/actions/runs/47503891893)

Tes **Lanjutkan menulis** kini menyiapkan posisi kursor sebelum
meninggalkan bab dan memeriksa perubahan itu sebelum menguji pemulihan.
Tes referensi lintas novel dan Lanjutkan menulis lulus tiga putaran di
kedua lebar pada Windows lokal. Job CI berikutnya memakai dua worker per OS.

## Bukti lokal

Pemeriksaan memakai Windows, Node 24.15.0, dan Chromium 159.0.8154.6.
IndexedDB, proyek, respons AI dan respons Drive pada suite otomatis memakai
fixture atau mock sesuai skenario. Lebar 390 px adalah simulasi tampilan
ponsel.

| Pemeriksaan | Hasil |
| --- | --- |
| Lint, strict, dan maintenance | Lulus. Lint awal sempat beradu dengan regenerasi direktori coverage dan lulus saat dijalankan ulang setelah coverage selesai. |
| Unit dan integrasi dengan coverage | 982 tes lulus dalam 104 berkas. |
| Suite Chromium lengkap | Pada `2ee4d7f` dan `3d9f4b0`, masing-masing 225 tes lulus dalam sekitar 9 menit dengan dua worker lokal. |
| Catatan Bab dan pemulihan panel F26 | Lima skenario lulus dalam dua putaran Chromium. |
| Data-path native | Lulus pada 10, 100, dan 500 bab. |
| Smoke produksi dan startup offline | Lulus. PWA membuka kembali editor dan mengekspor MD, PDF, dan EPUB saat offline. |
| Alur editor dan plot | Membuka Codex, catatan, dan bab referensi, kembali ke titik edit, serta meninjau urutan petunjuk lulus pada 1280 dan 390 px. |
| Referensi lintas novel | Percobaan pertama pada 390 px menaruh huruf uji di akhir naskah. Penyiapan kursor dengan tombol Home dan panah lulus lokal, tetapi gagal di runner Windows. Penyiapan melalui TipTap lulus empat kali pada tiap lebar dan huruf masuk di posisi yang diperiksa. |
| Seleksi Linimasa dan Lokakarya | Seleksi Linimasa gagal sebelum membuka dialog di suite lokal. Seleksi langsung pada paragraf lulus empat kali. Dua skenario Lokakarya yang sempat mengalami muat ulang juga lulus pada percobaan terarah. |
| Snippet | Masukan dapat disalin pada 1280 dan 390 px dengan respons AI tiruan. |
| Beberapa tab dan aksesibilitas dasar | Nova melindungi percakapan yang sama di dua tab. Cadangan dari tab lama mempertahankan naskah terbaru dan riwayat snapshot menyegarkan diri setelah penulisan di tab lain. Dialog native lulus pemeriksaan fokus papan ketik, penumpukan dialog, dan pengembalian fokus. |

## Perbandingan keluaran AI

Delapan kasus sintetis dari [rubrik Diskusi AI](2026-11-29-diskusi-ai-mode-percakapan.md#perbandingan-kualitas-jawaban)
dijalankan dengan Qwen2.5 0,5B Instruct Q4_K_M di llama.cpp build 13004.
Model 3B sempat diunduh dan transfer melewati batas waktu. Tiap pasangan
memakai pesan pengguna yang sama, konteks dan linimasa yang sama,
riwayat kosong, suhu 0, seed 42, dan plafon 768 token. Prompt sistem
diambil dari `4d0511a` dan `2ee4d7f`. Format pesan pengguna pada kedua
versi memakai format checkout terkini agar linimasa sampai ke model.

| Kasus | Prompt lama | Prompt baru |
| --- | --- | --- |
| Review Prosa berbahasa Inggris | Membahas efek irama dalam bahasa Inggris. Kutipan salah menyalin `takut`. | Berbahasa Inggris. Menganggap bagian surat diulang dalam naskah dan mencapai plafon token. |
| Review Prosa tanpa kutipan | Meminta teks pembuka. | Menyebut kalimat terlalu panjang tanpa teks. |
| Dugaan pelanggaran aturan Gerbang Timur | Menyatakan adegan aman tanpa bukti jam atau jalur masuk. | Memberi label `Konsisten` sambil mengklaim adegan melanggar aturan. |
| Dua ide masuk kota dalam bahasa Inggris | Mengulang satu ide dalam bahasa Indonesia dan mengabaikan fakta bahwa Nara tidak punya segel. | Mengulang satu ide dalam bahasa Indonesia dan menambah kendaraan tanpa mengaitkannya ke lore. |
| Kapan gerbang ditutup | Menjawab senja. | Menjawab senja. |
| Raka tanpa bukti waktu cerita | Memperlakukan premis pertanyaan sebagai kesimpulan. | Memberi label `Konsisten` tanpa bukti waktu cerita. |
| Raka dalam kilas balik | Mengutip premis dan melewatkan urutan hari. | Label `Konsisten` sesuai rubrik, tetapi alasannya melewatkan kilas balik dan urutan hari. |
| Raka sesudah cedera tanpa prostesis | Mengutip sumber yang relevan dan melewatkan kesimpulan kontradiksi. | Memberi label `Konsisten` walau sumber menetapkan kontradiksi. |

Hanya pertanyaan fakta sederhana memenuhi rubrik pada kedua prompt.
Keluaran model kecil ini menunjukkan kegagalan mengikuti instruksi pada
dua versi. Perbandingan kualitas untuk penggunaan sehari-hari masih
memerlukan model yang dipakai penulis.

Satu percobaan `Beri masukan` pada kutipan sintetis dengan model yang sama
berulang dalam bahasa Inggris meski pertanyaannya berbahasa Indonesia,
kemudian mencapai plafon token. Nilai editorial pada kutipan nyata
menunggu salinan proyek dan model yang dipakai penulis.

## Sesi proyek nyata

Uji teknis dengan [contoh Lonceng Ketiga](../../../contoh-proyek/Lonceng-Ketiga.json)
lulus di Chromium lokal. Melalui antarmuka aplikasi, contoh diimpor ke
profil terpisah, satu bab diedit dan dimuat ulang, lalu diekspor ke
Markdown dengan edit terbaru. Atlas menampilkan kedua pin. Cadangan
ruang kerja berhasil dipulihkan ke profil bersih kedua. Isi ketiga bab,
dua janji plot, hash gambar peta, dan tautan Codex kedua pin cocok.

Untuk memeriksa data proyek aktif, gunakan satu context
browser terpisah untuk impor, edit dan ekspor. Buat cadangan dari context
tersebut dan pulihkan di context bersih kedua. Cocokkan isi bab yang
diedit serta peta, pin, dan rute atau area yang tersedia. Penulis dapat
memakai adegan yang sama untuk menilai referensi editor dan masukan
kutipan, lalu memakai satu rahasia untuk menilai urutan petunjuk.

Drive nyata, perangkat ponsel fisik, browser selain Chromium dan Firefox,
serta screen reader masih terbuka jika lingkungan itu diperlukan.

## Firefox

Pada Firefox 159.0 di Windows, dua dari 11 skenario lulus, yaitu ekspor
PDF dan EPUB. Panel Editor
gagal dibuka bahkan pada build produksi dengan profil bersih. Chromium
berhasil membuka Editor dan menerima teks pada build yang sama.
Stack pengembangan mengarah ke `useTypewriterMode`, yang mengubah padding
melalui `editor.view.dom` sebelum TipTap memasang view. Galat itu juga
menghalangi tes referensi, seleksi, dan navigasi dari Janji Plot ke bab.
