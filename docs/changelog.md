# Changelog — AetherScribe

Catatan riwayat perubahan arsitektur, fitur, perbaikan bug, dan dokumentasi di repositori AetherScribe. Entri terbaru selalu berada di bagian teratas.

---

## 2026-12-08

- **Ringkasan bab otomatis** kini mencakup seluruh isi bab. Bab panjang dibagi menjadi bagian 12.000 karakter dengan tumpang tindih 600 karakter, diringkas satu per satu, lalu disatukan. Bab hingga 12.000 karakter tetap memakai satu permintaan AI.

- **Konteks antar-bab** tidak lagi memakai ringkasan AI yang tertinggal dari revisi isi bab. Ringkasan manual tetap dipertahankan, dan prompt menegaskan bahwa ringkasan terdahulu adalah referensi padat, bukan sumber keadaan terkini.

- **Tulis Bab dengan AI** menyeimbangkan query pencarian adegan dari pembuka draf (maks. 1.000 karakter), ekor draf (1.400 karakter), dan poin aktif (600 karakter). Detail awal tidak lagi terbuang hanya karena ekor draf panjang.

- **Tulis Bab dengan AI** memperjelas prioritas kontinuitas: draf yang ada menjadi sumber utama, perubahan keadaan terbaru mengalahkan detail lama, cuplikan semantik tidak otomatis dianggap sebagai keadaan terkini, dan pengetahuan narator dibedakan dari pengetahuan tiap tokoh. Jika fakta penting tidak cukup didukung konteks, AI diarahkan untuk tidak mengarang detail spesifik.

- **Tulis Bab dengan AI** membatasi pencarian adegan terkait ke bab aktif melalui indeks gabungan proyek+ bab di IndexedDB. Pencarian hanya membaca vektor bab tersebut sebelum pemeringkatan top-40; pencarian umum seluruh proyek tetap memakai jalur pemindaian per batch. Hingga enam cuplikan yang masih cocok dengan draf aktif dapat dikirim sebagai referensi kontinuitas.

- **Tulis Bab dengan AI** menambahkan penulisan berdasarkan poin rencana bab, baik satu poin maupun seluruh poin secara berurutan. Panel tersedia di area Editor pada desktop dan ponsel. Setiap permintaan memakai Story Bible, Codex dan relasi melalui mesin konteks AI, ringkasan hingga delapan bab terdahulu, akhir bab sebelumnya, serta draf bab aktif sebagai sambungan. Sebelum draf yang sudah berisi teks diubah, aplikasi membuat snapshot otomatis; jika snapshot gagal, penulisan dibatalkan. Hasil tiap poin langsung ditambahkan ke Editor sehingga bagian yang sudah selesai tetap ada jika proses berikutnya gagal. Jika model mencapai batas keluaran, bagian parsial tetap dimasukkan dan urutan otomatis dihentikan agar penulis dapat melanjutkan poin itu tanpa melompat ke poin berikutnya.
- Konteks bab terdahulu kini dimuat lewat metadata daftar bab, ringkasan bab sebelumnya, dan isi lengkap hanya untuk bab tepat sebelumnya. Permintaan AI dibatalkan saat penulis meninggalkan Editor; jika naskah diedit selama AI bekerja, hasil yang sudah dibuat tidak dimasukkan agar perubahan bersamaan tidak tertimpa.
- **File baru:** `src/services/ai/chapterDraft.ts`, `src/features/editor/components/ChapterDraftWriter.tsx`.
- **File diperbarui:** `src/features/editor/components/NovelEditor.tsx`, `docs/features.md`, `ROADMAP.md`, `docs/changelog.md`.

## 2026-12-07

- **Faksi & Kelompok** menampilkan nama anggota yang terlibat dalam hubungan internal dan lintas faksi. Label hubungan Kanvas membuka bagian terkait di detail faksi, dan nama anggota membuka pratinjau Codex.

- **Faksi & Kelompok** membuka detail entri Codex di tempat. Menutup detail mengembalikan posisi Kanvas atau Daftar dan panel anggota di ponsel.

- **Faksi & Kelompok** menambahkan pencarian nama atau alias, filter jenis hubungan di Kanvas, serta potret anggota dan lambang dari sampul Codex.

- **Faksi & Kelompok** memperjelas Daftar dan Kanvas dengan warna identitas yang konsisten, dua bagian untuk status dan relasi anggota, serta pemilih anggota yang dapat dibuka dari Kanvas. Detail Kanvas tampil di samping papan pada ruang lebar dan dari bawah pada ruang sempit.

## 2026-12-06

- **Faksi & Kelompok** dapat membuat faksi langsung dengan nama, menggunakan entri Codex lama, dan menambahkan beberapa anggota sekaligus. Codex dan Kanvas membuka faksi yang tepat. Atlas memakai nama faksi sebagai label, dan perubahan tag biasa di Codex menjaga keanggotaan terkini.

- Atlas memusatkan aturan pemilihan alat gambar Pin, Area, dan Rute di `useAtlasSelection` dan menambahkan uji Chromium untuk perpindahan dari edit penanda ke mode gambar.

- Panduan database menyelaraskan ringkasan skema Dexie v40, indeks bab dan adegan, serta kebijakan penghapusan dan pencadangan aset.

- Penghapusan snapshot, hubungan dari detail Codex, deklarasi hubungan faksi, dan penanda Atlas kini meminta konfirmasi.

- Pemulihan versi bab dan konflik cadangan Google Drive memakai dialog aplikasi. Google Client ID kosong memunculkan pemberitahuan di Pengaturan.

- Enam alur penghapusan kini memakai dialog aplikasi, termasuk pengosongan kolom Story Bible dan pembersihan cache semantik.

- Mode **Perluas** membatasi lebar area Codex dan menyejajarkan deskripsi satu kolom dengan sisi kiri tab. Penampil menempatkan keterangan singkat di bawah gambar dan memakai kolom samping untuk keterangan panjang jika ruang cukup.
- Penampil Moodboard menambahkan kontrol perbesar, perkecil, dan **Pas ke layar**. Skala berlaku pada gambar yang sedang dibuka.
- Penampil Moodboard menempatkan gambar di tengah dan memungkinkan gambar panjang digulir sampai ke keterangan.
- Moodboard Codex menambahkan tab **Gambar** untuk referensi visual dan keterangan beberapa paragraf. Penulis dapat menyertakan gambar saat membuat entri atau menambahkannya ke entri yang sudah ada. Detail entri dapat diperluas di desktop dan memakai layar penuh di ponsel.
- Dexie v40 menyimpan aset Moodboard berdasarkan hash. Arsip biner `.aetherscribe` membawa koleksi saat ekspor, impor, dan pemulihan. Snapshot internal mempertahankan gambar yang masih dirujuk setelah gambar itu dihapus dari galeri.

## 2026-12-05

- Formulir Codex menyediakan **Cari ide nama** dengan gaya **Lembut** dan **Keras**. Nama pilihan dapat disunting sebelum disimpan. Palet lama tetap dapat dibuka dari detail entri.

- Cuplikan Nova Codex mempertahankan tanda baca di sekitar teks miring dan tebal. **Sorot di editor** juga dapat mencocokkan cuplikan lama dengan spasi tambahan pada batas format.
- Percakapan Nova Editor dari bab yang dihapus tetap tersedia di **Riwayat → Semua bab** sebagai arsip berlabel **Bab dihapus**.
- Nova melindungi percakapan yang dibuka dari dua tab. Tab kedua mempertahankan pesan yang belum terkirim, dan transaksi penyimpanan menolak balasan yang memakai versi riwayat lama.
- Nova Codex dapat menyertakan satu bab rujukan. **Sorot di editor** pada catatan konteks membuka bab asal dan menyorot cuplikan yang dikirim.
- Nova Codex menambahkan **? Cara kerja Nova**, sambutan sesuai proyek, dan contoh pertanyaan yang dapat diedit sebelum dikirim. Balasan Nova Codex melepas tombol **Salin** dan saran pintasan Lokakarya untuk nama yang baru terdeteksi.
- Nova Codex menampilkan **Konteks permintaan** di bawah balasan baru. Penulis dapat memeriksa lore, relasi, dan rujukan eksplisit yang dikirim.
- Nova Editor dan Nova Codex meneruskan relasi dari graf proyek saat menyusun konteks AI.
- Riwayat Nova Editor menyediakan **Bab ini** dan **Semua bab** dengan pencarian judul serta isi pesan. Percakapan bab lain bisa dibaca sambil mempertahankan posisi menulis dan dilanjutkan dari bab asal.
- Nova Editor dan Nova Codex menyediakan **Percakapan baru** dan **Riwayat**. Judul berasal dari pertanyaan pertama, panel membuka kembali percakapan terakhir, dan penghapusan satu sesi tersedia di menu riwayat dengan konfirmasi.
- Penyimpanan Nova Editor dan Nova Codex mendukung beberapa percakapan per bab atau proyek. Percakapan lama tetap terbaca dan permintaan yang berjalan menyimpan balasan ke sesi asal saat penulis berganti sesi dalam panel.

- Beranda Lokakarya memakai satu tombol **Buat entri baru** dan memberi lebar penuh pada daftar riwayat dan draf.

- **Konteks permintaan** di Lokakarya menyatukan rujukan, profil, relasi, penyedia, dan model pada pesan terkait.

## 2026-12-04

- Sidebar membuka beranda Lokakarya dengan pencarian entitas, draf, dan topik. Panel Codex menyediakan **Buat entri manual** dan **Buat entri dengan AI**. Riwayat dikelompokkan per entitas, dengan penghapusan draf dan topik melalui konfirmasi.
- Formulir mendahulukan nama, kategori, dan deskripsi. Alias, tag, serta audit dikelompokkan. Penyimpanan menautkan sesi pembuatan ke entri baru dan mempertahankan ruang obrolan serta setelan **Isi draf otomatis**.
- Tab **Naskah** menampilkan kemunculan di desktop. Pada ponsel, gunakan **Lihat kemunculan** dari ruang obrolan. Kedua alur mendukung lampiran Codex, bab, dan kutipan. Draf pesan beserta lampirannya dipulihkan per percakapan.
- Teks balasan yang terputus atau mencapai batas panjang dapat dilanjutkan. Panjang jawaban tersimpan per sesi, hitung mundur tampil saat penyedia dijeda, dan posisi baca dipertahankan saat balasan masuk.

- Pertanyaan tentang hubungan di Lokakarya Codex memakai relasi langsung dan cuplikan adegan bersama karakter lain, termasuk karakter yang belum ditautkan. Penulis bisa memeriksa relasi tercatat dan kutipan yang menyertai jawaban.

## 2026-12-03

- Diskusi entri di Lokakarya Codex memakai kutipan naskah yang dapat diperiksa. Penulis bisa membaca kemunculan nama dan alias, membatasi bab untuk pertanyaan berikutnya, atau menambahkan rujukan dari bab yang menyebut tokoh secara tersirat.

- Detail entri Codex kini membuka diskusi pengembangan langsung dari tombol **Kembangkan [nama entri] di Lokakarya**. Penulis mengedit formulir sendiri dan meninjau perubahan sebelum menyimpan. **Perbarui dari naskah** tetap tersedia untuk meninjau cuplikan.

- Lokakarya Codex dapat memperbarui deskripsi entri yang sudah ada dari cuplikan naskah. Usulan AI menyertakan kutipan yang dapat diperiksa dan dipilih sebelum disimpan.


- Nova di sidebar editor memiliki tombol bantuan **?** dan petunjuk `@` di bawah kolom pesan untuk merujuk entri Codex atau aturan Buku Cerita.

- Header Nova menjaga tombol tutup sejajar dengan kontrol lain di dalam panel. Pilihan penyedia tampil di bawah judul.

- Balasan Nova di sidebar editor berfokus pada jawaban, rincian konteks, dan tindakan untuk melanjutkan atau mencoba lagi. Tombol Salin, Masukkan ke editor, dan saran Belum di Codex dihapus dari sidebar editor.

- Pemilih bab rujukan Nova bisa dicari dan membatasi tinggi daftar di dalam sidebar. Teks di bawah pemilih menjelaskan kapan cuplikan bab lain digunakan.

## 2026-12-02

- Heatmap memperjelas asal nilai tensi, menjelaskan pola antar bab, dan menautkan panduan membaca grafik.
- Pilihan bab di Gaya Prosa mengikuti daftar bab proyek. Memilih bab yang belum tercakup memperbarui laporan otomatis. Gaya Prosa menampilkan lima temuan per langkah, dengan pilihan seluruh naskah atau satu bab dan batas 40 temuan untuk masing-masing pilihan. Panel mendahulukan pengulangan berdekatan dan menyediakan panduan membaca hasil.

- Nova dapat menyertakan cuplikan satu bab rujukan untuk satu pertanyaan. Rinciannya tampil di bawah balasan tanpa berpindah bab di editor.

- Nova di sidebar editor menampilkan konteks yang dikirim pada balasan. Cuplikan dapat disorot sementara di naskah melalui tombol **Sorot di editor**.

- Kolom obrolan Diskusi AI menampilkan semua lampiran dalam satu area dan menempatkan tombol kirim pada baris kontrol yang sama di desktop dan ponsel. Tooltip rincian token mengikuti tema aktif.

- Diskusi AI dapat menyertakan cuplikan beberapa bab rujukan per pertanyaan. Pilihan tersimpan dalam draf, dan Konteks permintaan menampilkan cuplikan serta status cakupan tiap bab.

- Diskusi AI menampilkan bahan yang dikirim ke model lewat Konteks permintaan. Satu dropdown memilih bab dan bisa menyertakan cuplikan atau ringkasan per pesan. Status cuplikan tampil di sebelah nama bab.

- Mode Plot & Konsistensi meminta AI membuka penilaian dengan satu status yang didukung bukti dan menanyakan fakta penentu ketika bukti belum cukup.

- Mode Plot & Konsistensi di Diskusi AI dapat melampirkan Linimasa per pertanyaan, menampilkan teks yang dikirim, dan memakai lampiran yang sama saat balasan dicoba ulang atau dilanjutkan.

- Buku Cerita menyembunyikan aturan tambahan kosong, termasuk isian lama seperti “Tone”. Jika aturan terakhir dikosongkan lalu disimpan, bagiannya ikut hilang.

- Pratinjau Cek AI menghitung isian Buku Cerita yang berisi nilai dan menyediakan tautan ke sumbernya. Di Buku Cerita, aturan tambahan dari proyek atau impor dapat dibaca dan dikoreksi.

- Cek AI menampilkan cakupan teks sebelum pemeriksaan. Kartu mencocokkan kutipan dengan bab dan pembanding dengan konteks pemeriksaan. Panduan menjelaskan cara menilai hasil serta kembali ke bab yang sedang ditinjau.

## 2026-12-01

- Peta Kontinuitas memiliki petunjuk singkat dan panduan lengkap tentang jeda penyebutan, relasi, tanggal, dan keputusan pada kartu. Penulis bisa kembali dari Panduan untuk melanjutkan peninjauan.

- Kartu Kontinuitas menampilkan dasar temuan dan tautan ke bab yang dibandingkan. Jeda penyebutan nama dan alias ditampilkan sebagai pengamatan dengan rentang bab.

- Panduan Janji Plot mengikuti contoh surat Raka dari pencatatan sampai pengungkapan. Penulis dapat membuka pertanyaan tentang kecocokan, jeda penyebutan, dan urutan petunjuk sesuai kebutuhan.

- Tombol **Cara menggunakan** di Janji Plot menampilkan contoh singkat dan membuka topik terkait di Panduan. Tombol **Buka** di topik tersebut mengembalikan penulis ke catatan yang sedang diisi.

- Janji Plot memperkenalkan alurnya dengan contoh. Penulis dapat menyimpan satu kalimat, kembali ke daftar yang masih terbuka, lalu menandainya selesai. Pelacakan kata kunci dan Codex tersedia di detail opsional.

- Outline dan editor berbagi Rencana Bab. Penulis dapat menyusun urutan kejadian sebelum mulai menulis dan membacanya kembali di sidebar kanan bersama tab Judul Bagian pada desktop atau di atas naskah pada ponsel.

- Nama dan panah studio di sidebar membuka submenu. Perpindahan panel terjadi
  saat memilih item submenu, dan studio yang sedang aktif tetap ditandai.
- Kalender Dunia memakai aturan rentang inklusif yang sama untuk total
  tahun, kartu bulan, sel hari, dan detail tanggal. Ringkasan tahunan
  ikut menghitung peristiwa lintas era.
- Instalasi produksi Windows pada pengujian bersih berkurang 139,3 MiB
  setelah lima dependensi yang tidak terpakai dihapus. Ukuran bundle
  browser dan precache PWA tetap sama.
- Panduan database merujuk katalog aktif untuk cakupan tabel dan kebijakan
  data. Seluruh 22 nama tabel pada skema v39 telah dicocokkan.
- Pemilih model utama OpenRouter tetap bisa dipakai saat offline dengan
  cache lama yang valid atau ID model yang diketik. Enam katalog cloud
  lewat proxy memakai batas 8 detik, dibatalkan saat klien terputus, dan
  menampilkan pesan untuk waktu habis, akses ditolak, atau pembatasan penyedia.
- **Ganti di Seluruh Naskah** memindai pratinjau di Web Worker. Kueri baru
  membatalkan pemindaian lama dan mengaktifkan penggantian saat hasil baru siap.
- Dialog ekspor dan pemilih proyek menjaga fokus keyboard dan mengembalikannya
  ke tombol pemicu. Ekspor membaca isi bab terpilih setelah menyimpan edit
  tertunda.
- Login Google Drive bisa dicoba lagi dari halaman yang sama setelah skrip
  login gagal dimuat. Login yang berhasil langsung membuka daftar cadangan.

## 2026-11-30

- Pembukaan proyek dan bab menampilkan **Coba lagi** jika penyimpanan gagal
  dibaca. Editor membedakan kondisi memuat, proyek kosong, dan bab yang
  sudah tidak tersedia.
- Ringkasan bab otomatis memerlukan izin di Konfigurasi AI. Pengaturan
  menjelaskan pemrosesan seluruh isi bab, termasuk pemecahan bab panjang.
  Mode lokal hanya mengizinkan
  Ollama, dan Papan Rencana menandai ringkasan parsial.
- Navigasi penyebutan Codex di ponsel tetap bisa diketuk saat model semantik
  memuat atau gagal. Status model memakai ruang tersendiri di bawah area kerja.
- Ekspor PDF dan EPUB membangun ulang prosa dari HTML dengan parser non-DOM.
  Format dasar dan teks dipertahankan, sementara gambar, atribut privat,
  dan markup di luar format prosa disaring dari berkas unduhan.
- Papan Rencana menyimpan POV, target kata, dan ringkasan. Draf yang gagal
  disimpan tetap bisa disunting dan dicoba lagi. Ringkasan manual, termasuk
  yang sengaja dikosongkan, terlindung dari pembaruan otomatis.
- Diskusi AI, Nova, Snippet, dan Lokakarya mengikuti pilihan penyedia penulis
  dengan kunci sesi, persisten, atau server lokal. Jika akses hilang, aplikasi
  meminta penulis memilih penyedia atau memulihkan akses sebelum mengirim.
- Cadangan Google Drive yang baru mendapat penanda privat. Rotasi otomatis
  hanya menghapus arsip bertanda. Cadangan dengan pola nama lama tetap bisa
  dipilih sebagai titik pulih. Sinkronisasi membaca seluruh halaman daftar
  dan berhenti jika daftar gagal dimuat atau tidak lengkap. [Retensi Drive](backup-format.md#retensi-drive-f20)

## 2026-11-29

- Diskusi AI memilih konteks Smart Auto saat **Kirim** dan menampilkan teks bab
  pada pertanyaan. **Coba Lagi** memulihkan pertanyaan yang belum dijawab.
  **Lanjutkan jawaban** juga tersedia pada balasan yang terputus. Draf dan
  lampiran Codex pulih setelah muat ulang dan dikosongkan saat pertanyaan
  tersimpan. Backup v13 memetakan ulang ID lampiran draf saat impor proyek.
- Diskusi AI mengarahkan **Review Prosa** untuk mengutip naskah dan menjelaskan
  efeknya, **Plot & Konsistensi** untuk menyebut sumber dan menandai dugaan,
  serta **Tanya Bebas** untuk menandai ide baru sebagai usulan. Bahasa dan
  struktur jawaban mengikuti pertanyaan penulis.
- **Beri masukan** di menu **Tanya AI** menampilkan komentar AI bersama
  kutipan pilihan, dengan aksi **Salin** dan **Tutup**.
- Kartu rahasia di Janji Plot bisa meninjau bab pertama setiap petunjuk
  terdeteksi relatif terhadap bab pengungkapan yang dipilih sementara.
- Sidebar editor bisa mencari Codex novel aktif, membaca dan menautkan
  Catatan Novel, serta mengintip bab lain dari Kerangka Bab. **Kembali menulis**
  mengembalikan fokus ke titik edit.
- Dari **Codex di Bab Ini**, penulis bisa mencari dan membaca Codex novel lain
  di ruang kerja, lalu kembali mengetik di posisi semula.

## 2026-11-27

- Diskusi AI menampilkan satu header sesuai percakapan yang aktif saat
  penulis membuka beberapa sesi secara berurutan.
- Berpindah percakapan Diskusi AI mempertahankan balasan yang sedang berjalan.
  Daftar percakapan menampilkan **Sedang menjawab** dan **Balasan baru**.
- Balasan Diskusi AI terus diproses saat penulis pindah panel dalam proyek
  yang sama. Percakapan yang sama tampil saat kembali ke Diskusi AI.
- Diskusi AI mengganti chip **Belum di Codex** dengan **Bawa ke Lokakarya**
  pada teks balasan yang dipilih. Lokakarya menampilkan kutipan sebagai
  konteks diskusi dan menyediakan akses ke draf di layar kecil.
- Kartu **Penyedia utama** menjelaskan bahwa pilihan yang disimpan dipakai
  saat pengguna meminta bantuan AI tanpa memilih penyedia lain.

## 2026-11-26

- Konfigurasi AI memakai baris terpisah untuk penyedia, kredensial, serta
  kedua model. Kontrol lebih besar di layar sentuh dan daftar penyedia
  cadangan dapat dibuka dari Preferensi.
- Pengaturan AI mempertahankan draf saat pindah tab dan menampilkan tombol
  **Simpan Pengaturan AI** ketika ada perubahan. Koneksi dan model utama
  serta model tugas ringan dihimpun di kartu **Penyedia aktif**.
- Tombol **Pulihkan** selalu terlihat pada titik pulih lokal dan Google Drive
  serta memiliki tinggi sasaran sentuh minimal 44 px.
- Tab **Data & Cadangan** mendahulukan titik pulih terakhir dan unduhan
  cadangan mandiri. Pemulihan file menampilkan kemajuan pemeriksaan dan
  ringkasan arsip sebelum konfirmasi.
- Uji Ollama membedakan alamat ditolak, layanan tidak terjangkau, dan daftar
  model kosong sebelum menguji model utama.
- **Model Tugas Ringan** menyediakan daftar model teks yang dapat dicari per
  penyedia cloud, dengan opsi kembali ke default dan memuat ulang daftar.
- Pencarian panel Codex mencocokkan label dan nilai fakta terkini, termasuk
  kolom kustom. Kartu menampilkan alasan kecocokan.
- **Lihat sampai bab…** menampilkan fakta Codex sesuai urutan baca.
  Sidebar editor memulai dari bab aktif dan penulis bisa memilih acuan lain
  untuk kilas balik.
- **Lanjutkan menulis** di Dashboard kembali ke titik edit terakhir yang
  tersimpan di perangkat. Membaca bab referensi tetap mempertahankan tujuan.
- **Catatan Revisi** dapat difilter untuk menampilkan catatan terbuka sambil
  mempertahankan urutan dan aksi lompat ke kutipan.
- Kartu Codex langsung membuka **Kemunculan** dan memuat daftar bab saat
  penulis memilih **Cek Kemunculan di Chapter**.
- Kartu Snippet menampilkan tombol **Opsi** untuk mengubah dan menghapus aksi,
  termasuk di layar sentuh.
- Diskusi AI memulihkan draf pertanyaan dan lampiran Codex saat berpindah sesi.
- Pencarian judul Diskusi AI mencakup seluruh riwayat proyek. Daftar awal
  menampilkan 50 sesi terbaru.
- **Coba Lagi** di Nova mengirim ulang pertanyaan pada giliran terakhir yang
  gagal atau terputus, lalu memperbarui balasan pada giliran yang sama.
- **Lampirkan Lore** di Diskusi AI memilih entri Codex berdasarkan ID dan
  menampilkan nama lengkapnya. **Buat Ulang** memakai isi lampiran manual
  dari pesan asal, termasuk setelah sesi dibuka kembali.
- Alias dan tag Codex menerima koma dan spasi selama pengetikan. Daftar
  dipisahkan saat entri disimpan.
- Formulir karakter Codex memuat tanggal lahir dari Kalender Dunia dan
  menyimpan penetapan, perubahan, serta penghapusannya.

## 2026-11-25

- Undo dan Redo tetap tersedia setelah berpindah panel dan kembali ke bab
  yang sama. Isi awal bab dimuat tanpa menambah aksi ke riwayat Undo.
- Snippet menunggu hasil lengkap dan mengikuti sasaran saat naskah disunting.
  Penulis dapat menetapkan ulang sasaran yang berubah dari pratinjau.
- Snippet meminta 4.096–8.192 token output dan menyesuaikan permintaan jika
  model melaporkan batas yang lebih rendah.
- Aksi **Sisipkan di Bawah** menggulir ke hasil baru dan memberi sorotan
  sementara pada sisipan.
- Pratinjau Snippet menampilkan status sejak permintaan dimulai sampai
  hasil siap diterapkan.
- Codex mempertahankan nilai kolom setelah kolom dihapus dari templat atau
  entri dipindahkan ke kategori lain. Nilai lama bisa dihapus dari formulir entri.
- Pencarian global membuka detail Codex yang dipilih atau melompat ke cuplikan
  bab. Urutan hasil deterministik dan pemindaian isi bab berjalan di Web Worker.

## 2026-11-23

- Ukuran dan jarak Heading 1–3 di editor diperkecil agar lebih proporsional dengan teks naskah.

- Memilih entri dari **Codex di Bab Ini** membuka detail di sidebar editor dan menyorot semua kemunculan nama dan alias yang cocok di bab aktif. Tombol panah memudahkan berpindah antarpenyebutan.

- Menu seleksi editor kini muncul di atas atau di bawah blok teks sesuai ruang yang tersedia, sehingga kalimat yang disorot tetap terbaca.

- Graf Lore dapat mencari node menurut nama atau alias, memusatkan dan menyorot hasil, serta menampilkan hubungan langsung dari node pilihan.

- Dialog Codex dan Graf Lore menyesuaikan lebar dengan isi. Entri ringkas memakai satu kolom, sementara entri dengan deskripsi dan detail yang padat tetap memakai dua kolom di desktop.

- Klik node di Graf Lore membuka detail entri di atas graf. Menutup detail menjaga posisi kanvas dan filter, dengan opsi **Buka di Codex** untuk mengelola entri.

- Kronologi Cerita merapikan toolbar, kartu, dan bagian Belum Bertanggal. Garis penghubung sejajar dengan titik tanggal, kedua ujung garis waktu memiliki ruang, dan panah geser mengikuti batas gulir.

## 2026-11-22

- Bilah gulir horizontal Linimasa disembunyikan. Garis waktu bisa digeser dengan roda mouse, gestur, dan tombol panah.

- Kartu Linimasa menampilkan judul hingga dua baris dan label bab tersendiri. Tanggal aktif ditandai, detail dapat ditutup tanpa menggeser garis waktu, dan filter bab di ponsel bisa dilipat.

- Linimasa kini langsung membuka deretan tanggal yang bisa digulir horizontal melintasi bulan dan tahun pada desktop dan ponsel. Tombol Lihat seluruh linimasa membuka ringkasan satu layar.

- Linimasa dan Kalender memakai formulir peristiwa yang sama. Penulis bisa mencatat dari teks terpilih, menautkan entitas Codex, melihat seluruh rentang waktu dan membuka kejadian per tanggal. Editor mengizinkan tokoh disebut sebelum bab peristiwa pertamanya di Linimasa.

## 2026-11-21

- Formulir Catatan Novel dan Catatan Bab bisa memilih tag yang sudah ada di novel dari dropdown.

- Catatan Novel menyediakan pencarian, tag, warna, arsip, dan tautan ke bab yang tampil di sidebar editor. Backup v12 menyertakan catatan dan tautannya.
- Panel Codex di Bab Ini menampilkan penyebutan nama dan alias, termasuk kecocokan ambigu, dengan akses langsung ke teks atau detail entitas.

- Nova Assistant menyimpan pilihan panjang jawaban per sesi dan dapat menyambung balasan yang mencapai batas.

- Nova Assistant memuat kembali riwayat per bab saat panel editor dibuka ulang.

- Kolom pesan Diskusi AI membesar mengikuti teks dan pengaturan panjang jawaban pindah ke menu sesi.

- Diskusi AI mempertahankan pilihan Umum (Seluruh Cerita) saat editor sedang membuka bab.

- Panjang jawaban Diskusi AI dapat diatur dan disimpan per sesi, termasuk batas token khusus.
- Diskusi AI meminta hingga 4.096 token per balasan. Tombol **Lanjutkan jawaban** menyambung pesan yang mencapai batas, termasuk setelah sesi dibuka kembali.
- Diskusi AI menandai balasan yang terpotong atau terhenti, mempertahankan posisi baca saat streaming, dan menjaga jawaban sebelumnya bila regenerasi gagal. Riwayat mengirim pertanyaan aktif satu kali.

- Codex dapat menyarankan petunjuk untuk menumbuhkan kecurigaan pembaca berdasarkan rahasia dan petunjuk terkait. Penulis memilih dan menyunting ide sebelum mencatatnya di Janji Plot.

### [UI] Seleksi dan detail penanda Atlas

- Lepas sorotan lewat klik ruang kosong, Esc, atau Tutup Detail. Pisahkan
  aksi Pusatkan di peta dari seleksi.
- Pertahankan kepala panel saat menggulir, urutkan isi menurut jenis
  penanda, dan kelompokkan aksi sekunder di Pengaturan penanda.

### [Fitur] Isi wilayah dan lokasi penting Atlas

- Tampilkan daftar pin dan area di dalam batas wilayah. Klik nama untuk
  membuka detail penanda. Bagian aktivitas menampilkan bab terkait.
- Tetapkan peran pin pada area, termasuk pin di luar batas. Skema Dexie
  v38 dan cadangan v11 menyimpan tautan lokasi penting.

### [Perbaikan] Shift+klik pada sudut area Atlas

- Cegah zoom Leaflet saat Shift+klik pada titik batas. Klik cepat dengan
  Shift mengubah sudut sekali dan draf tetap dapat dilanjutkan.

### [Fitur] Batas melengkung dan sudut tegas pada area Atlas

- Tambahkan pilihan Lurus dan Melengkung dengan pratinjau batas tertutup,
  sudut tegas per titik, serta hapus titik terakhir saat menggambar.
- Tandai persilangan batas pada pratinjau dan gunakan lintasan yang sama
  untuk menentukan pin di dalam wilayah. Skema Dexie v37 menyimpan bentuk
  batas dan sudut tegas. [Kontrak Atlas](features.md#kontrak-atlas)

### [Fitur] Tempat singgah dan pin terhubung di Atlas

- Atur tampilan tiap titik rute, beri nama, dan tautkan ke Codex atau pin
  pada peta yang sama. Detail rute dan pin menampilkan hubungan dua arah.
- Simpan identitas dan tautan titik di skema Dexie v36. Cadangan v10
  memetakan tautan pin dan Codex saat impor novel.

### [Fitur] Titik dan kurva rute Atlas

- Tampilkan titik awal dan akhir pada rute tersimpan. Tambahkan opsi
  Tampilkan titik antara di detail rute, dengan titik antara tersembunyi
  secara bawaan pada rute melengkung. Nomori titik yang terlihat saat
  rute dipilih.
- Tambahkan mode Lurus dan Melengkung pada draf dan detail rute, serta aksi
  untuk menghapus titik terakhir pada draf. Pratinjau, edit, jarak, dan
  estimasi waktu mengikuti lintasan yang dipilih. [Kontrak Atlas](features.md#kontrak-atlas)

## 2026-11-20

### [UI] Perbaikan gulir panel Kelengkapan Dunia

- Tab Kelengkapan Dunia dan Saran Entitas (Yatim) ikut bergulir bersama isi panel sehingga judul dan ringkasan tidak tertutup.

### [Fitur] Gambar sampul Codex

- Tambahkan satu sampul opsional per entri, kompresi lokal, thumbnail daftar,
  dan pratinjau besar di dialog. Simpan pasangan gambar di skema Dexie v35.
- Gunakan cadangan v9 untuk menyimpan sampul dan thumbnail. Impor novel
  memasangkan gambar dengan ID entri baru. Arsip v3 hingga v8 tetap didukung.

### [Fitur] Detail tambahan Codex dan riwayat per bab

- Tambahkan detail opsional per entri, nilai awal, dan catatan per bab.
  Ringkasan mengikuti urutan naskah. AI menerima detail yang diizinkan
  sesuai bab target atau sebagai riwayat dalam audit lintas bab.
- Validasi tautan bab di proyek yang sama dan remap saat impor novel.
  Catatan dari bab yang dihapus tetap tersimpan di riwayat penulis.

### [UI] Perluas ruang kartu di panel Codex

- Satukan gulir judul, filter, formulir, dan kartu dalam ruang panel yang
  tersedia. Jumlah kolom mengikuti lebar panel dan baris menyesuaikan tinggi
  kartu. Pindahkan tombol Asisten AI ke deretan aksi dan beri ruang khusus
  untuk indikator pengindeksan aktif. [Kontrak Codex](features.md#kontrak-codex-dan-graf-lore)
- Tampilkan label filter kategori dan tag yang panjang dalam beberapa baris
  agar tetap terbaca pada panel sempit.
- Perlebar dialog Kelola Kategori dan tampilkan di atas navigasi aplikasi.
  Daftar kategori kustom dapat digulir sendiri pada desktop.
- Tampilkan detail Codex di atas header aplikasi, dengan judul tetap terlihat
  saat isi digulir. Ringkas jumlah alias dan tag pada kartu.
- Susun dialog detail Codex dalam dua kolom pada layar lebar. Konten panjang
  pada deskripsi dan field dapat digulir di areanya masing-masing.
- Perlebar dialog detail, sembunyikan bilah gulir, dan gunakan ruang kolom
  sampai bawah untuk deskripsi pada desktop.
- Pindahkan Hubungan, Kemunculan, dan Disebut oleh ke tab Keterkaitan pada
  dialog detail Codex.

## 2026-11-19

### [Docs] Tata ulang panduan agen dan dokumentasi

- Pusatkan aturan lintas agen di [`AGENTS.md`](../AGENTS.md). Claude Code
  mengimpornya dan memakai aturan berbasis path untuk membuka referensi teknis
  yang relevan.
- Kelompokkan audit, verifikasi, benchmark, dan data mentah di
  [indeks laporan](reports/README.md). Panduan pengujian menautkan snapshot
  berdasarkan tanggal atau commit.
- Ringkas [roadmap](../ROADMAP.md) dan simpan rincian DB01–DB08 di
  [laporan penutupan](reports/audits/2026-11-19-db01-db08.md).

### [Data] Kontrak bab, cadangan portabel, dan pengukuran kapasitas

- Pisahkan domain bab, record Dexie, dan DTO ekspor. Tambahkan bukti rollback
  upgrade dan pembangunan kembali metadata bab. [Kontrak data](database.md#kontrak-data-dan-evolusi-skema-db06)
- Sediakan pembaca dan konversi arsip mandiri v3–v8. Kurangi alokasi saat
  validasi JSON cadangan besar. [Format backup](backup-format.md) · [Benchmark DB08](reports/benchmarks/db08.md)

## 2026-11-18

### [Data] Perlindungan naskah dan kebijakan data

- Lindungi simpan draf dan pemulihan. Pusatkan mutasi di layanan domain serta
  validasi relasi dan kebijakan tabel. Tempatkan akses bab dan snapshot
  di balik kontrak penyimpanan. [Verifikasi DB01–DB05](reports/audits/2026-11-19-db01-db08.md#db01)

## 2026-11-15

### [Docs] Rapikan Penutupan F01-F29 dan L01-L06

- Ringkas roadmap menjadi status selesai, bukti terbaru, batas verifikasi dan pilihan tindak lanjut; pindahkan catatan pelaksanaan bertahap ke arsip tanpa menghapus riwayat.
- Jadikan laporan integrasi L06 rujukan kondisi worker saat ini, tandai laporan eksperimen sebagai historis, dan selaraskan README, indeks serta panduan tes dengan commit 4816258.
- Perubahan hanya dokumentasi; periksa tautan lokal dan whitespace tanpa menjalankan ulang suite runtime atau mengklaim run CI baru.

### [Perf/Fix] L06 - Integrasi Worker Backup Internal

- Pindahkan persiapan auto internal besar ke worker native, dengan algoritme bersama fallback main, timeout/cleanup dan antrean save per tab. Snapshot/flush, format v8, folder/Drive dan schema v34 tetap kompatibel.
- Lindungi pre-restore lama dari rotasi auto normal. Tambahkan tes UI save/restore, konkurensi, kegagalan worker, timeout, recovery antrean dan retensi; perluas strict/maintenance untuk tiga modul baru tanpa menambah budget escape lama.
- Perluas pemeriksaan production/offline untuk memuat worker backup dari PWA dan memverifikasi isi/checksum. Hasil regresi dan batas dicatat di docs/testing.md serta laporan integrasi L06.
- Verifikasi lokal lulus: typecheck umum/strict/maintenance, 91 berkas/792 tes beserta coverage, 55 tes Chromium, build/clean production dan startup/offline. Tidak mengklaim run GitHub atau benchmark integrasi baru.

### [Test] L06 - Kegagalan Fasilitas Browser dan Penyimpanan

- Enam tes Chromium memakai service backup dan IndexedDB native: kompresi hilang/gagal, crypto hilang, kuota sementara/permanen serta kegagalan snapshot pra-pemulihan dan retry.
- Periksa round-trip seluruh data/gambar, pelestarian auto terbaru/pre-restore, serta workspace/riwayat yang tetap saat restore ditolak. Error kuota diinjeksi melalui hook Dexie; tidak memenuhi disk nyata.
- Typecheck umum/strict/maintenance, enam tes terarah dan seluruh 49 tes Chromium lulus lokal. Run ulang dilakukan setelah inspector timeout saat workspace berubah; diagnosis/batas di laporan storage. Tidak mengubah runtime, schema atau dependensi dan tidak mengintegrasikan worker.

### [Perf/Test] L06 - Editor Aktif dan Heap Saat Kompresi

- Tambahkan tes TipTap aktif pada dataset besar tanpa delay buatan, enam run main/worker bergantian dan sampling V8 heap kedua thread selama pekerjaan. Verifikasi seluruh 120 karakter tersimpan setelah reload.
- Snapshot terarah: perintah ketik terburuk 407/48 ms main/worker, sampled heap 88.5/112.3 MiB. Jelaskan IPC/otomatisasi, sampling dan batas peak RSS; tidak menetapkan threshold CI atau mengklaim worker lebih hemat RAM.
- Typecheck umum/strict/maintenance, 787 tes unit/integrasi dan 43 browser tests lulus lokal. Perbarui status/bukti tanpa mengintegrasikan worker atau mengubah schema/dependensi; build/coverage tidak diulang.

### [Test] L06 - Pengaman Kegagalan dan Kesiapan Eksperimen Worker

- Tambahkan client khusus e2e dengan timeout, penolakan respons invalid, cleanup worker/listener dan fallback main; tanpa mengintegrasikan worker ke aplikasi.
- Tujuh tes native mencakup startup/crash/timeout/invalid response, fallback offline, snapshot saat mengetik dan enam siklus berulang dengan inspeksi heap main/worker. Dokumentasikan status lulus/belum teruji, terutama peak RAM dan typing latency saat CPU penuh.
- Verifikasi lokal: typecheck umum/strict/maintenance, 90 berkas/787 tes dan 42 browser tests lulus. Tanpa perubahan schema/dependensi; build/coverage tidak diulang. Semua data sintetis, bukan proyek pengguna.

### [Perf] L06 - Eksperimen Worker Persiapan Backup

- Tambahkan mode --worker dan helper/worker khusus e2e untuk membandingkan persiapan auto-backup identik pada main thread dan worker, dengan clone/transfer ikut pengukuran. Simpan empat pasangan per workload, ringkasan memakai tiga pasangan warm.
- Cocokkan payload dengan service produksi, uji penolakan input lalu recovery dan restore seluruh bab/byte gambar. Typecheck umum/strict/maintenance dan semua eksperimen integritas lulus.
- Kasus 2.5 juta kata + empat gambar: median persiapan 1282/1307 ms main/worker, jeda timer 209/14 ms. Dokumentasikan keterbatasan memori/startup/fallback. Tidak mengintegrasikan worker ke aplikasi atau mengubah schema/dependensi.

### [Perf] L06 - Profiling CPU Backup Besar

- Tambahkan flag --profile pada harness backup untuk sampling CPU CDP, simpan frame self-time tertinggi per sampel dan snapshot profiling terpisah.
- Empat dataset kembali lulus checksum dan restore seluruh bab/gambar. Identifikasi encoding/digest/Blob sebagai kandidat biaya; dokumentasikan waktu native yang belum teratribusi, overhead profiler dan rancangan eksperimen worker berikutnya.
- Perbarui roadmap/laporan tanpa mengubah implementasi backup, schema atau dependency. Pengukuran/profiling selesai; optimasi belum diimplementasikan. Sintaks script dan integritas benchmark lulus; suite aplikasi tidak diulang.

### [Perf] L06 - Ukur Backup Besar Sebelum Optimasi

- Tambahkan harness manual measure:backup dengan native IndexedDB/gzip/Blob, empat workload sintetis dan tiga sampel tiap ukuran. Ukur collect, JSON, gzip, auto-save, timer delay dan sampled heap; verifikasi checksum/restore seluruh bab dan byte gambar.
- Simpan laporan/raw JSON. Kasus 200 ribu kata: estimasi auto 132 ms; 2.5 juta kata + empat PNG: 1.67 detik, jeda timer terburuk 222 ms. Ini bukan pengukuran latensi editor aktif atau atribusi CPU stack.
- Tanpa perubahan implementasi backup/dependensi/schema; optimasi belum diputuskan. Typecheck umum/strict/maintenance dan semua pemeriksaan integritas benchmark lulus; unit/browser/coverage tidak diulang pada harness ini. Perubahan L05 yang belum di-commit tetap dipertahankan.

### [Chore] L05 - Perluas TypeScript Strict ke Helper Backup dan Atlas

- Tambahkan delapan root helper, empat import transitif dan pengaman tipe compile-only: cakupan menjadi 28 root/41 source. Jaga hasil parse unknown, nullability, koordinat dan nullable centroid.
- Perluas maintenance policy dari 38 menjadi 51 berkas tanpa menaikkan budget lama; dokumentasikan 11 explicit any dan assertion legacy pada helper tambahan. Strict global/opsi tambahan belum diaktifkan; tidak mengubah implementasi runtime.
- Probe implicit any/null, explicit any baru dan penyusutan scope ditolak; source/config dipulihkan. Typecheck umum/strict/maintenance, 90 berkas/787 tes dan build lulus lokal; browser/coverage tidak diulang. Perbarui roadmap dan dokumentasi cakupan/pengecualian L05.

### [Test] L04 - Interaksi Atlas Native Melalui UI

- Tambahkan enam skenario panel Atlas produksi: upload PNG/penolakan SVG/reload, edit vertex area dan rute beserta minimum/persistence, portal induk-anak/unlink, deep-link Codex, serta pergantian proyek dan cleanup URL Blob.
- Verifikasi pin baru tersimpan pada proyek/peta yang benar tanpa mengubah geometri proyek lain. Gunakan Leaflet, File API dan IndexedDB native; tidak mengubah source aplikasi, schema atau dependency.
- Typecheck umum/strict/maintenance, 90 berkas/787 tes dan 35 browser tests lulus lokal. Perbarui roadmap, testing, README dan bukti L04; build/coverage tidak diulang pada perubahan tes/dokumentasi.

### [Test] L03 - Pengujian Alur Data Melalui UI

- Tambahkan delapan skenario browser melalui tombol, download/filechooser dan dialog produksi: impor novel/restore penuh, cancel, scope/format invalid, kegagalan tulis dan rollback, serta delete bab/Codex/proyek dengan cleanup referensi dan isolasi proyek lain.
- Gunakan database native terisolasi; kegagalan disuntik lewat hook Dexie, tanpa mock service. Daftar model dimock dan request eksternal diblokir. Tidak mengubah kode aplikasi, schema atau dependency.
- Verifikasi lokal: typecheck umum/strict/maintenance, 90 berkas/787 tes dan 29 browser tests lulus. Perbarui roadmap/testing/README/indeks dan bukti L03; build/coverage tidak diulang untuk perubahan tes/dokumentasi.

### [Fix/Test] L02 - Bootstrap Atomik dan Pengujian Instalasi/Migrasi

- Tes browser tanpa seed menemukan dua proyek bawaan pada instalasi kosong. Jadikan ensureDefaultProject atomik pada projects/chapters/bible agar panggilan bersamaan tidak membuat duplikat dan kegagalan insert melakukan rollback; data/migrasi lama tidak diubah.
- Tambahkan spec native instalasi kosong dan upgrade schema historis v17/v33 sebelum React/current db dimuat, lalu edit/reload naskah. Tambahkan tes concurrency, rollback storage failure dan retry.
- Perbarui roadmap, database, testing, README dan indeks; schema tetap v34/dependensi tetap. Verifikasi lokal: typecheck umum/strict/maintenance, 90 berkas/787 tes, build dan 21 browser tests lulus. Belum mengklaim run GitHub L02 atau semua versi/data legacy.

### [Docs] L01 - Verifikasi CI GitHub Windows dan Ubuntu

- Verifikasi run 43696531716 pada commit 7527305: job Ubuntu/Windows dan seluruh step completed/success. Periksa log coverage/browser/maintenance/production serta metadata artefak.
- Catat bukti run/job dan batas SHA; commit lokal b9a9437 hanya berbeda pada dokumentasi dan tidak diklaim diuji oleh run tersebut. Tidak melakukan push, dispatch/rerun atau perubahan workflow.
- Tandai L01 selesai di ROADMAP; perbarui testing dan indeks dokumentasi. Tidak ada bug CI yang perlu diperbaiki; L02-L06 tetap belum dimulai.

### [Docs] Rapikan Roadmap Setelah Penutupan Audit

- Ringkas tracker menjadi status terkini, enam prioritas lanjutan L01-L06, batas verifikasi, pekerjaan bersyarat dan ide diparkir. Pertahankan seluruh 29 status selesai serta anchor audit untuk tautan lama.
- Pindahkan bukti pelaksanaan lama ke arsip dengan penanda historis; catatan "masih terbuka" dan jumlah tes lama tidak lagi menjadi status aktif. Selaraskan ringkasan dengan verifikasi F28.6 dan bedakan CI terkonfigurasi dari runner yang sudah diverifikasi.
- Perbarui indeks dokumentasi dan tautan relatif; tidak mengubah kode, fitur atau hasil pengujian. Validasi struktur dan tautan lokal, tanpa menjalankan ulang suite aplikasi.

### [Chore] F28.6 - Pengaman CI dan Review Akhir

- Tambahkan npm run lint:maintenance: budget any/assertion/non-null/directive per-file pada 38 berkas, minimum cakupan strict, 18 ekspor publik AI serta larangan import internal kembali ke facade. Detektor memakai AST/scanner/type checker dan diuji dengan probe negatif yang dipulihkan sesudahnya.
- Perluas strict ke settings/resultParsing (19 root/28 source), hapus empat import yang dibuktikan tidak digunakan dan tambahkan step CI Windows/Ubuntu. Tidak menghapus paket tanpa bukti; schema/dependency/lockfile tetap.
- Tambahkan snapshot AST akhir dan review acceptance dibanding baseline: any non-test 247 menjadi 218; non-null tetap 220. Dokumentasikan budget/pengecualian, batas guard dan gap tes lanjutan; F28.1-F28.6 serta F28 induk ditutup untuk lingkup bertahap yang ditinjau.
- Verifikasi lokal: typecheck umum/strict/maintenance, 89 berkas/785 tes dengan coverage, 18 Chromium tests, data-path correctness/benchmark, build/clean production smoke dan startup/offline lulus. Coverage 32.11% baris; belum memverifikasi runner GitHub atau integrasi provider/Drive nyata.

### [Refactor] F28.5 - Rapikan Tanggung Jawab Atlas

- Pisahkan state seleksi/mode edit, filter/lookup Codex, serta thumbnail/kontrol filter ke hook dan komponen tersendiri. useAtlas fokus live-query; operasi map/marker dipindahkan ke atlasOperations dengan penghapusan tetap melalui cleanup domain F11.
- Pertahankan Leaflet/propsRef, geometri relatif, label DOM teks, presence worker, navigasi/deep-link dan format data. Tanpa perubahan skema/dependensi.
- Tambahkan tes filter kategori/faksi, reset edit dan operasi persistence/unlink; fixture browser memakai komponen/service produksi untuk draw pin/area/rute, drag pin, filter tanpa delete, label inert dan cleanup URL Blob. Batas fixture/UI lengkap dicatat di arsitektur/testing.
- Skenario panel produksi membuat/reload/menghapus pin lulus pada source baseline 827c36b dan sesudah ekstraksi. Verifikasi: typecheck umum/strict, 89 berkas/785 tes, build dan 18 browser tests lulus lokal. F28.5 selesai; F28 induk tetap terbuka.

### [Refactor] F28.4 - Pisahkan Tanggung Jawab Layanan AI

- Ekstrak settings, penyusunan konteks, dispatch/retry/fallback, lifecycle abort dan parsing hasil ke modul internal terpisah. Pertahankan ekspor publik melalui facade index.ts, identitas AIError, state circuit breaker/controller dan dedup rewrite.
- Pertahankan kebijakan provider/kredensial, pemisahan cachedContext, formatter lore bersama, parameter nol, callback retry dan cleanup pembatalan. Tanpa perubahan skema/dependensi.
- Perbarui arsitektur dan roadmap; validasi memakai typecheck umum/strict, suite regresi dan build. Cakupan strict tetap bertahap; pemisahan ini tidak menyatakan seluruh layanan AI sudah strict.

### [Refactor] F28.3 - Pemeriksaan TypeScript Strict Bertahap

- Tambahkan tsconfig.strict.json dan npm run lint:strict; aktifkan strict pada 17 root/26 berkas termasuk dependensi transitif kontrak/helper. Typecheck umum tetap terpisah; belum mengaktifkan strict seluruh aplikasi.
- Tambahkan assertion tipe strict untuk null/undefined dan callback opsional; assertion gagal jika strict dimatikan. Hapus dua cast any pada error SSE dan perkuat tes kode error tanpa mengubah perilaku retry/streaming.
- Jalankan check strict sebagai step CI Windows/Ubuntu. Dokumentasikan cakupan, skipLibCheck, any/non-null lama dan opsi ketat yang belum diaktifkan. Tanpa perubahan skema/dependensi.
- Typecheck umum/strict, 87 berkas/782 tes dan build lulus lokal. Probe implicit any/null/undefined/catch ditolak strict, serta probe strict=false menggagalkan pengaman. Browser/production/offline tidak diulang pada tahap ini; runner GitHub belum diverifikasi. F28.3 selesai, F28 induk tetap terbuka.

### [Refactor] F28.2 - Kontrak Data Worker, AI dan Bab

- Definisikan payload/result setiap task context serta pesan/result/error Orama; sender dan receiver memakai kontrak bersama. Periksa input sebelum komputasi dan hasil/progress sebelum diterima, pertahankan cancellation, cleanup timer, antrean, retry serta Map/Set native.
- Respons JSON/SSE provider masuk sebagai unknown; validasi teks, usage finite nonnegatif (termasuk nol), nama provider dan field error. Parser array model serta callback retry memakai unknown dan narrowing.
- Bedakan metadata daftar ber-ID, entitas tersimpan dan input pembuatan bab tanpa ID/metadata turunan. Duplikasi membentuk input baru tanpa menyalin identitas. Tambahkan pengaman tipe negatif dan tes boundary; facade publik tetap tersedia.
- Verifikasi lokal: typecheck, 87 berkas/782 tes, build, 16 Chromium tests dan startup/offline lulus. Dua probe pada source dec2940 gagal sesuai ekspektasi lalu lulus dengan guard. Dokumentasikan kontrak/batasnya; DB v34/dependensi tetap. F28.2 selesai, F28 induk dan F28.3-F28.6 masih terbuka.

### [Docs] F28.1 - Inventaris Kode, Kontrak dan Tes

- Tambahkan inventory-f28.mjs berbasis AST TypeScript serta snapshot per-file dan detail 19 modul fokus. Catat any/assertion/non-null/directive, konfigurasi compiler, import/konsumen dan ekspor publik; bukan bukti dead code atau jumlah bug.
- Petakan batas DB/worker/AI/Atlas, pengaman yang tersedia dan gap tes sebelum ekstraksi. Rekomendasikan kontrak worker, lalu boundary AI/DTO sebelum strict dan pemisahan modul besar. Pertahankan fondasi F11/F16/F23 serta facade publik.
- Baseline dec2940: 82 berkas/738 tes, 16 browser tests, typecheck dan build lulus lokal; peringatan build lama tetap ada. Tidak mengubah runtime/schema/dependency/strict; F28.1 selesai, F28 induk dan tahap lanjutan tetap terbuka. Rencana dokumentasi yang belum di-commit sebelumnya tetap dipertahankan.

## 2026-11-14

### [Docs] Prioritas Pelaksanaan F28

- Uraikan F28 menjadi enam tahap di ROADMAP: inventaris/pengaman, kontrak data, strict bertahap, ekstraksi layanan AI, pemisahan Atlas, lalu guard CI dan review acceptance.
- Tentukan lingkup serta syarat selesai per tahap; mulai F28.1/F28.2 sebelum strict/refactor besar. Gunakan fondasi F11/F16/F23 yang sudah ada dan pertahankan perilaku aplikasi. F28 tetap terbuka; tidak mengubah runtime atau konfigurasi TypeScript.


### [Perf] F23 — Metadata Terindeks dan Bounded Exact Ranking

- Tambahkan schema v34 append-only: covering metadata/timestamp index bab dan scene keyset index. Migrasi cursor tidak mengumpulkan seluruh manuskrip; creating/updating hook menjaga tuple dalam transaksi yang sama, menghitung kata hanya jika content berubah. Import/restore tidak mempercayai tuple file; rollback/delete tidak meninggalkan cache terpisah. Tidak menambah tabel/FK/dependency; backup tetap v8.
- ChapterList, WritingStats dan Dashboard memakai key metadata tanpa HTML; latest-modified auto-index membaca satu key. Ganti JSON stringify comparison dengan structural equality, konservatif untuk objek non-data. Preserve ID/order/status/count dan last-chapter tie berdasarkan ID.
- Exact semantic search membaca batch 256 dalam readonly snapshot dan menyimpan stable top-k; skor/tie/project isolation dan cancel tetap diuji. Tidak mengklaim semua pencarian lebih cepat atau menghindari seluruh vector scoring.
- Benchmark native IndexedDB kecil/sedang/besar mempertahankan hasil. Fixture 500 bab: list 193,3 ke 7 ms, timestamp 79,5 ke 0,4 ms, working-set full rows 12,59 MB ke metadata 32,2 KB (+5,4 KB backing); bukan peak heap seluruh app. Scene 10.000: 416 ke 427 ms, dengan bounded memory. Raw/metodologi/tradeoff ada di docs/reports/benchmarks/f23.md; test:data-paths ditambahkan ke CI.
- Guard tanpa serialisasi gagal pada source baseline 1c693f8 lalu lulus. 82 berkas/738 tes, 16 Chromium tests, typecheck/build/diff-check dan startup/offline smoke lulus. Migration v33 diuji di fake-indexeddb dan browser native; data/HTML serta statistik header/dashboard utuh. Peringatan build lama tetap ada; GitHub/Linux, multi-tab upgrade/quota, browser lain dan model nyata belum diverifikasi.


### [Perf] F22 — Pisahkan Dependency Berat dari Startup

- Lazy-load ExportManager sehingga library PDF/DOCX tidak dievaluasi saat editor dibuka. Pisahkan actionIcons dari ActionsPanel untuk menghilangkan import statis panel melalui menu seleksi; peringatan mixed import ActionsPanel hilang.
- Impor transformers hanya di getEmbedder; worker ES module mendukung chunk dinamis. Promise bersama/retry, konfigurasi model dan checkpoint cancel tetap dipertahankan. Tokenizer masih statis. Precache seluruh aset lazy dipertahankan untuk offline; tidak menambah dependency/schema atau mengurangi cakupan offline.
- Tambahkan measure-startup.mjs/test:startup dan langkah CI: lima sample context sintetis baru, ukuran entry/gzip/worker, Resource Timing dan CDP ScriptDuration; lalu production PWA offline reload, native token worker dan unduhan ekspor Markdown lazy. Laporan/batas ada di docs/reports/benchmarks/f22.md beserta raw sebelum/sesudah.
- Hasil lokal: entry JS 2.026.553 ke 1.251.421 byte; median editor terlihat 474 ke 408 ms, script 220 ke 174 ms. Precache sekitar 10,8 MiB hampir tetap; bukan klaim percepatan universal. Guard import transformer gagal pada source baseline 786cc5d lalu lulus. 76 berkas/723 tes, 14 browser tests, typecheck/build/diff-check dan production startup/offline smoke lulus. Peringatan bundle/ONNX/Browserslist lama tetap ada; GitHub/Linux dan model embedding nyata belum diverifikasi.


### [Fix] F25/F26 — Fokus Dialog dan Pemulihan Navigasi Legacy

- Gunakan native dialog/showModal untuk ConfirmDialog: role alertdialog, nama/deskripsi, top-layer/inert, fokus awal Batal, Tab/Shift+Tab berputar dan fokus kembali ke pemicu yang masih ada. Busy menahan Escape/backdrop dan menonaktifkan aksi; keyboard tidak meneruskan shortcut ke aplikasi di belakang. Penutupan dikendalikan prop open; fokus/nesting diuji di browser native.
- Normalisasikan mode melalui definisi studio: arc ke continuity, orphans ke completeness (panel induk Kesehatan Codex), unknown ke write, workshop tersimpan/tanpa target ke codex. Terapkan pada pemuatan preferensi, setter, riwayat studio dan fallback MainView. Workshop dengan target tetap valid; deep link Codex/Atlas dan ID bab dipertahankan.
- Dua tes browser pada source baseline df1f875 gagal pada migrasi arc dan role/deskripsi dialog. Sesudah fix, 12 tes baru komponen/helper/context dan enam browser skenario lulus; total 76 berkas/722 tes, 14 Chromium tests, typecheck, build serta diff-check lulus. Peringatan build lama tetap ada.
- Tidak menambah dependency atau mengubah schema DB. Dokumentasi fitur, arsitektur, testing, README dan ROADMAP diperbarui. Verifikasi lokal Windows/Chromium; belum screen reader manual, Firefox/Safari atau workflow GitHub. Dialog membutuhkan dukungan showModal native; mode lama diarahkan ke panel induk, bukan memulihkan target karakter/tab yang tidak tersimpan.


### [Fix] F27 — Pilihan Penyimpanan Key dan Minimisasi Log

- Pusatkan read/write key di credentialStore: default instalasi baru sesi, preferensi legacy permanen tetap dipakai sampai pengguna memilih dan menyimpan perubahan. Mode sesi tidak fallback ke key lokal; target ditulis sebelum salinan lama dibuang. Storage failure tampil tanpa klaim sukses.
- Pengaturan menyediakan pilihan sesi/ingat browser dan hapus key langsung. Jelaskan penyimpanan tidak terenkripsi, reload/tab restore, serta batas clear terhadap sesi tab lain, env server dan request/retry berjalan. Key/model/naskah pengguna tidak dihapus otomatis saat upgrade; tidak mengubah schema DB atau dependency.
- Hapus promptPreview/rawMessage dari log facade; raw error console pada AI, koneksi, model listing, summarizer, rewrite/chat dan proxy server diganti pesan statis. ErrorService hanya menyimpan diagnostik allowlist (source, provider, kode, angka lokasi/ID, networkError); pesan/stack/metadata bebas dibuang sebelum DB/console. Log lama disaring pada getRecent/panel, record aslinya tetap sampai clear manual/retensi.
- Tiga probe baseline 2d50625 gagal, lalu sepuluh tes baru hook/UI/facade/IndexedDB sintetis lulus. Suite akhir 73 berkas/710 tes, delapan Chromium tests, typecheck, build dan diff-check lulus. Tes browser baru memakai native storage dan model listing mock, tanpa key/provider nyata. Peringatan build lama tetap ada; workflow GitHub belum dieksekusi.
- Dokumentasi fitur, arsitektur, API, testing, README dan aturan AI/settings diperbarui. Base64 tetap kompatibel untuk key permanen, bukan enkripsi atau mitigasi XSS; log lebih minim mengurangi detail debugging. Tidak mengklaim semua console di seluruh aplikasi tersanitasi atau menghapus salinan historis dari perangkat/provider.


### [Test] F24 — Harness Integrasi Kritis, Browser dan CI

- Pisahkan discovery Vitest dari Playwright; tambahkan test:run, test:coverage dan test:e2e. Coverage V8 melaporkan seluruh src/entry server, termasuk area tanpa tes, dengan HTML dan JSON summary; tidak menggabungkan coverage browser/child process.
- Tambahkan tujuh tes Chromium: persist/reload editor, failed-save/flush/retry, duplikasi draft aktif, round-trip triage/invalid restore, sinkronisasi worker Orama lintas proyek, Blob/gzip Atlas dengan snapshot pengaman, serta context worker native. Context baru, DB fixture sebelum React, local-only, env key kosong dan request eksternal diblokir; cache/HMR uji terpisah dari dev.
- Browser failed-save terbukti gagal pada source sebelum fix F05 (6237f1e, parent 270b5f2): flush resolve alih-alih reject. Source saat ini dipulihkan lalu suite browser lulus. Tidak memakai profil/data/key pengguna.
- Workflow critical-tests.yml untuk push/PR/manual menyiapkan Node 24.15.0, menjalankan typecheck, unit/integrasi+coverage, Chromium dan build/clean production smoke di Windows/Ubuntu. Coverage dan trace/screenshot kegagalan disimpan tujuh hari; workflow tidak memakai repository secrets.
- Verifikasi lokal Windows: 70 berkas/700 tes, tujuh browser tests, typecheck, build/production smoke dan diff-check lulus. Coverage: baris 29.38%, statements 29.24%, branches 22.19%, functions 17.80%. Build masih memberi peringatan lama; CI GitHub/Linux belum dieksekusi. Inventaris/gap dan prosedur ada di docs/testing.md; belum mengklaim seluruh UI, browser lain, provider/Drive nyata, native XSS atau offline teruji.


### [Fix] F21 — Startup Production Deterministik

- Pisahkan serverDev.ts (Vite dinamis) dan serverProduction.ts (bundle CJS tanpa dependency dev). Server app tidak otomatis listen saat diimpor; npm start selalu production. File statis dicari relatif bundle, termasuk jika cwd berbeda.
- Muat .env cwd via dotenv tanpa menimpa env proses; validasi PORT 1-65535/default 3000 dan gunakan port yang sama pada Host/Origin proxy. Binding tetap 127.0.0.1; port 80 memakai normalisasi URL browser. Build hilang, port invalid/terpakai menghasilkan exit 1.
- Tambahkan engines Node sesuai lockfile (22.22.2 pada seri 22, 24.15.0 pada seri 24 atau >=26), petunjuk PowerShell, distribusi npm ci --omit=dev, dan koreksi dokumentasi APP_URL yang tidak digunakan.
- Tambahkan empat tes konfigurasi dan npm run test:production: build memakai secret sintetis lalu scan dist, clean install production di direktori sementara tanpa Vite/tsx, SPA/deep-link/aset, .env/key mock/mode/port/cwd, penolakan origin, dan kegagalan startup. Upstream mock; tidak memakai key/provider nyata.
- Baseline 9b57e73 terbukti gagal exit 1 (Cannot find module 'vite') pada dependency production bersih; sesudah perbaikan smoke production dan smoke development lulus di Windows/Node 24.15.0. 70 berkas/700 tes, typecheck, build dan diff-check lulus; peringatan build lama tetap ada. Belum memverifikasi Linux/versi Node lain.


### [Fix] F16 — Kontrak Cancel Context Worker dan Checkpoint

- Gunakan envelope CANCEL dengan payload.cancelId bersama antara sender/receiver melalui union contextProtocol.ts. Lacak request aktif, abaikan cancel terlambat, bersihkan state akhirnya, dan jangan post hasil/error request batal.
- Tambahkan checkpoint sebelum tugas, setelah model siap dan pembacaan preview DB; scan chunk yield setiap 16 chunk untuk menerima cancel. Model bersama/indexing latar tetap terpisah dari request timeout; tidak mengklaim preemption operasi sinkron atau embedding in-flight.
- Tes timeout gagal pada baseline 0a4e930 karena cancelId dikirim di root, lalu lulus setelah perbaikan. Lima tes baru memakai facade/handler asli dengan transport, tokenizer, model, dan DB mock: timeout/pending cleanup, isolasi request, model loading, scan kooperatif dan late cancel. Belum Worker browser native/model nyata.
- Verifikasi akhir: 69 berkas/696 tes lulus; `npm run lint`, `npm run build`, dan `git diff --check` lulus. Peringatan build lama tentang ukuran bundle, import ActionsPanel, eval ONNX, dan data Browserslist tetap ada.


### [Fix] F29/F13 ? Kesegaran Ringkasan dan Parameter/Metrik AI

- Tambahkan hash sumber ringkasan sebagai metadata Chapter inert. Conditional commit dalam transaksi menolak respons jika bab berubah/dihapus atau summary diedit saat request berlangsung. Timestamp freshness memakai versi sumber; legacy tanpa hash diregenerasi saat eligible. Tidak menambah schema DB atau loop retry otomatis.
- Gunakan nullish default untuk temperature agar nol tetap diteruskan. Usage stream Claude yang sudah digabung sejak F12 diverifikasi hingga message_stop, termasuk cache-read/cache-creation dan output nol; angka usage nol kini dihormati pada kalkulasi token.
- Lima probe gagal pada baseline de55cd9 (entry point summarizer diekspor sementara hanya untuk tes): race konten, temperature nol pada tiga keluarga provider, dan output-token nol. Verifikasi: 67 berkas/691 tes lulus; typecheck, build dan diff-check lulus (peringatan build lama tetap ada). Dua belas tes baru memakai IndexedDB sintetis dan provider mock, mencakup stale/version/deletion/manual-summary, concurrency, legacy, timestamp nol dan payload/usage. Belum provider/browser nyata; prompt ringkasan tetap dibatasi 15.000 karakter seperti sebelumnya.

## 2026-11-13

### [Fix] F17 ? Izin Fallback dan Mode Inferensi Lokal

- Default fallback lintas-provider menjadi kosong. Provider cadangan harus diizinkan eksplisit dan memiliki key; penyimpanan key saja tidak mengizinkan pengiriman naskah. Mode lokal memblokir semua inferensi cloud termasuk override per aksi dan callProxy langsung.
- Kontrol privasi dipersist langsung melalui useAISettings dan dibaca ulang sebelum setiap request/retry. Nilai lokal rusak/storage tidak tersedia menolak cloud. Tampilkan provider tujuan inferensi terakhir; jangan menambah hitungan circuit-breaker untuk penolakan kebijakan.
- Dua probe gagal pada baseline d093244 (callAI diekspor sementara hanya untuk akses tes): fallback Ollama ke cloud tanpa izin dan override cloud dalam mode lokal. Verifikasi: 65 berkas/679 tes lulus; typecheck, build dan diff-check lulus (peringatan build lama tetap ada). Tiga belas tes baru mencakup facade, direct proxy, izin/revokasi, storage, kontrol UI/persistensi serta indikator provider dengan mock jaringan. Belum provider/browser nyata; request yang sudah dikirim tidak dapat ditarik kembali. Tidak menambah dependensi atau schema DB.


### [Fix] F12/F14/F15 ? Error Streaming, Isolasi Retry, dan Cleanup Rewrite

- Parser SSE provider-aware menolak error frame/JSON rusak/teks kosong/EOF tanpa terminasi, memproses CRLF/multiline dan buffer akhir, serta meneruskan error callback. Reader dibatalkan/dilepas; stream tanpa callback dan abort body macet ditangani.
- Teruskan onRetry pada facade chat/rewrite. Reset buffer pada retry/fallback dan pakai hasil final sukses sebagai sumber utama; callback chat sesi lama diabaikan. Rewrite memakai run guard, ref timer, cleanup finally/unmount/ganti bab, pembatalan request dan penghapusan preview gagal.
- Empat reproduksi gagal pada source 2a42ceb: error SSE HTTP 200 dianggap sukses, buffer chat/rewrite bercampur dan timer gagal tertinggal. Verifikasi: 62 berkas/666 tes lulus; typecheck, build dan diff-check lulus (peringatan build lama tetap ada). Delapan belas tes baru memakai stream sintetis dan mock hook/provider, tanpa key/data pengguna. Belum provider/browser nyata; variasi protokol di luar fixture belum diverifikasi. F17 kebijakan fallback lokal/cloud tetap terbuka; F13 tidak ditutup meskipun usage stream kini digabung oleh parser.


### [Fix] F08/F09 ? Jalur Worker Pencarian dan Generated Key Codex

- Panel memakai pencarian berskor melalui facade worker dengan projectId eksplisit; worker mengantrekan INIT/mutasi/search. Codex bisa dicari sebelum indeks adegan tersedia dan hasil lama dibatalkan saat ganti proyek. Error worker tampil sebagai kegagalan, bukan hasil kosong.
- Creating hook menangkap generated key melalui onsuccess, membaca record final setelah commit, dan menggabungkan mutasi key sama dalam satu transaksi. Search menunggu pembacaan post-commit; rollback tidak diindeks. Hook idempotent dan store upsert mencegah dokumen duplikat.
- Verifikasi: 58 berkas/648 tes lulus; typecheck, build dan diff-check lulus (peringatan build lama tetap ada). Sembilan tes baru mencakup facade/handler/store Orama asli dengan transport Worker emulasi, DB terisolasi, serta panel React dengan facade mock. Batas: belum browser dengan Worker native atau embedding nyata; tidak memakai data pengguna. Skema/dependensi tidak berubah.


### [Fix] F10 ? Round-trip Triage dan Sesi Workshop

- Lengkapi import continuityTriage dalam transaksi proyek baru. Petakan findingId Codex/relasi/timeline/kronologi setelah ID dependen tersedia; pertahankan status/timestamp, lepas primary key sumber.
- Remap workshopKey entry:<id> melalui Codex baru; biarkan new:<seed>, pesan chat, dan HTML tetap literal. Format finding asing/target workshop tidak valid membatalkan impor atomik; triage dengan target yang sudah hilang tidak diimpor.
- Verifikasi: 56 berkas/639 tes lulus; typecheck dan build lulus (peringatan build lama tetap ada). Tes round-trip gagal pada baseline e17b932 karena hasil triage impor kosong, lalu lulus setelah perbaikan. Lima tes DB/pure mencakup ekspor/impor dua kali, semua bentuk finding yang dipakai consumer, ID baru, sumber tidak berubah, rollback dan legacy tanpa triage. Batas: fixture sintetis, belum browser native/file pengguna.


### [Fix] F19/F20 ? Snapshot Konsisten dan Retensi Drive Setelah Upload

- Pusatkan pembacaan backup dalam transaksi readonly setelah flush editor tervalidasi, termasuk backup per-proyek dan metadata ekspor manuskrip. Blob/checksum/kompresi di luar transaksi; save gagal menghentikan operasi dengan pesan error.
- Upload Drive wajib sukses dan mengembalikan ID sebelum prune. Error upload/network/missing ID tidak menghapus cadangan lama. Error prune menjadi warning terpisah; keberhasilan upload tetap dipertahankan.
- Verifikasi: 55 berkas/634 tes lulus; typecheck dan build lulus (peringatan build lama tetap ada). Sembilan tes regresi memakai DB terisolasi dan Drive mock: flush/gagal save, konsistensi penulisan bersamaan, scope proyek, urutan upload/delete dan kegagalan retensi. Belum browser/Drive nyata; perubahan setelah snapshot tidak termasuk hasil backup. F10 tetap terbuka meskipun koleksi per-proyek kini juga mencakup tabel triage.


### [Fix] F11 — Penghapusan Entitas dan Integritas Referensi

- Pusatkan penghapusan bab/peta/Codex/proyek dalam transaksi domain. Bersihkan snapshot/embedding, lepaskan referensi terstruktur dan portal masuk; pertahankan teks timeline/chat/janji plot. Workshop entri yang dihapus menjadi sesi studio. Triage proyek terkait direset.
- Satukan jalur ChapterList dan outline. Penghapusan proyek membersihkan snapshot legacy tanpa parent, mempertahankan snapshot bab hidup serta riwayat backup. Cache konsistensi bab dibersihkan setelah commit dan hasil request lama tidak menulis ulang map cache yang telah dilepas.
- Verifikasi: 54 berkas/625 tes lulus; typecheck dan build lulus (peringatan build lama tetap ada). Sembilan tes DB sintetis mencakup isolasi proyek, unlink, snapshot orphan, retensi backup dan rollback semua jenis delete. Belum verifikasi browser native atau penulisan lintas-tab bersamaan. F10/F19 tetap terbuka.

### [Fix] F06/F07 — Duplikasi Bab, Urutan Atomik, dan Persistensi Triage

- Duplikasi ChapterList membaca entitas lengkap setelah flush editor, bukan metadata list dengan content kosong. Pisahkan tipe metadata; normalisasi urutan add/delete/duplicate/move dalam transaksi dengan tie-break ID. Error operasi ditampilkan ke pengguna.
- Ganti query compound-index triage yang tidak tersedia dengan query projectId/filter findingId. Set/update/clear transaksional, terisolasi proyek dan mengonsolidasi duplikat pasangan yang disentuh. Schema DB tetap v33.
- Verifikasi: 53 berkas/616 tes lulus, typecheck dan build lulus (peringatan bundle/ActionsPanel/ONNX/Browserslist lama tetap ada). Tujuh tes regresi DB terisolasi mencakup salinan HTML/metadata, urutan, rollback, kegagalan flush, concurrency, isolasi proyek dan persistensi setelah koneksi dibuka ulang. Batas: belum pengujian UI/browser native; F10/F11 tetap terbuka.

### [Fix] F02/F18 — Batas Localhost dan Validasi Proxy

- Bind server ke 127.0.0.1; periksa Host/Origin/Sec-Fetch-Site sebelum parser/akses key. Batasi Ollama ke loopback HTTP port 11434 dan tolak redirect pada semua request upstream.
- Validasi objek request, provider, model, stream, dan URL sebelum handler async. Tambahkan wrapper rejection untuk semua POST serta error JSON parser/oversize terstruktur. Ekspor factory app agar HTTP dapat diuji tanpa startup Vite.
- Tambahkan 26 tes boundary dan HTTP loopback dengan upstream mock. Seluruh 609 tes lulus; typecheck dan build lulus (peringatan build lama tetap ada). Tidak menggunakan key/data pengguna. Kebijakan dan batas kompatibilitas Ollama remote didokumentasikan di docs/api.md; F21 tetap terbuka.

### [Fix] F01 — Stored XSS pada Label Atlas

- Mengganti string HTML ikon dengan DOM dalam `atlasMarkerIcons.ts`. Judul marker/nama Codex pada pin, area, route, dan portal menggunakan `textContent`; tooltip dinamis Leaflet menerima HTMLElement. SVG dekoratif memakai atribut konstan, tanpa parsing markup dari data pengguna.
- Menambahkan allowlist warna hex `#RGB`/`#RRGGBB` di resolver dan boundary render, termasuk polygon/polyline serta handle edit. Override invalid memakai fallback tanpa mengubah data tersimpan; tidak menambah dependensi atau mengubah skema DB.
- Menambahkan 49 tes regresi memakai Leaflet asli di jsdom dan fixture JSON sintetis. Pada source awal `c12bc43`, tes DOM mereproduksi 27 kegagalan/1 lulus (markup menjadi node/handler dan warna dapat menyisipkan HTML). Setelah perbaikan, 50 berkas/583 tes lulus; `npm run lint`, `npm run build`, dan `git diff --check` lulus. Peringatan build tetap terkait bundle besar, import ActionsPanel, eval ONNX, dan Browserslist lama.
- Memperbarui katalog fitur, kontrak backup terkait label, aturan Atlas, dan roadmap. Tidak mengubah snapshot laporan audit. Belum ada pengujian visual atau eksekusi payload di browser native; verifikasi jsdom memastikan payload tidak menjadi elemen/atribut handler.

## 2026-11-10

### [Fix] F03/F04 — Restore Atlas dan Validasi Backup

- Format backup v8 menandai gambar lengkap/referensi secara eksplisit. Auto internal tetap ramping melalui SHA-256 dan mempertahankan Blob live yang cocok; aset tidak tersedia membuat restore dibatalkan. File/Drive/ekspor/pre-restore menyimpan gambar lengkap; gambar yang memang sudah hilang ditandai eksplisit.
- Semua jalur restore/impor memakai schema terpusat: scope, versi 3–8, record/metadata, ID/kunci unik, dan FK termasuk batas proyek. Legacy v3–v7 dinormalisasi setelah verifikasi checksum data asli. Scope project tidak dapat mengganti seluruh workspace.
- Batas file/unduhan 64 MiB, JSON dekompresi 128 MiB, string 16 MiB, gambar 5 MiB, record 100.000/tabel dan 200.000 total. Dekompresi/unduhan dihitung per chunk. Decoder hanya menerima data URL PNG/JPEG/WebP/GIF dan tidak melakukan fetch gambar.
- Snapshot pra-restore wajib lengkap dan berhasil sebelum clear; kegagalan ditampilkan di UI dan membatalkan restore. Transaksi clear/refill tetap atomik. Skema DB tetap v33; tidak menambah dependensi.
- Menambahkan 49 tes pada service backup dan Drive mock. Tujuh reproduksi regresi gagal pada source `270b5f2` sebelum perbaikan. Verifikasi akhir: 48 berkas/534 tes lulus; typecheck dan build lulus. Peringatan build tetap terkait bundle besar, import ActionsPanel, eval ONNX, dan Browserslist lama.
- Memperbarui katalog fitur, dokumentasi DB, keputusan arsitektur, aturan modul, dan [format backup](backup-format.md). Batas: DB browser native/Drive nyata belum diuji; fixture legacy sintetis; legacy tanpa hash tidak dapat membuktikan versi gambar lama. Konsistensi snapshot bersamaan F19 dan round-trip F10 tetap terbuka.

### [Fix] F05 — Flush editor meneruskan kegagalan simpan

- Save konten hanya dianggap berhasil bila update memengaruhi tepat satu bab; error DB, ID invalid, dan update nol baris membuat flush reject serta menampilkan `Gagal menyimpan`. Konten kosong tetap dapat disimpan.
- Draft tetap di editor saat gagal. Find & Replace berhenti sebelum membaca/mengubah bab, membuat snapshot, atau reload; klik ulang mencoba flush kembali. Bridge reload menolak setelah save gagal sampai penyimpanan berhasil.
- Handler `versionchange` menahan auto-close Dexie dan hanya menutup/reload setelah flush sukses; kegagalan ditampilkan melalui isu DB. Rejection autosave/unmount/pergantian bab/pagehide ditangani; timer status lama dibersihkan agar pesan gagal tetap terlihat.
- Menambahkan dev dependencies `@testing-library/react`, `jsdom`, dan `fake-indexeddb` untuk tes React serta IndexedDB terisolasi. Lima tes gagal pada implementasi awal, lalu lulus setelah perbaikan; 12 tes regresi F05 mencakup kegagalan, retry, konten kosong, pembatalan replace/reload, dan `versionchange`.
- Verifikasi: `npx vitest run` — 46 berkas/485 tes lulus; `npm run lint`, `npm run build`, dan `git diff --check` lulus. Peringatan build terkait ukuran bundle, import ActionsPanel, eval ONNX, dan Browserslist dicatat di ROADMAP.
- Batas: belum ada verifikasi browser native/upgrade lintas-tab nyata; flush saat penutupan paksa tetap bersifat best effort. Data/key pengguna dan layanan eksternal tidak dipakai.

## 2026-11-09

### [Docs] Audit Aplikasi dan Backlog Perbaikan Berdasarkan Prioritas

- Menambahkan [indeks dokumentasi](README.md), [laporan audit 21 bagian](reports/audits/2026-11-09-application-audit.md), dan [register 29 temuan F01–F29](reports/audits/2026-11-09-findings.md).
- Menyimpan bukti source/baris, severity, metode dan batas verifikasi, rekomendasi, effort, dependensi, risiko perubahan, serta kriteria penerimaan tiap temuan.
- Saat audit dibuka, roadmap mencatat 29 temuan terbuka menurut prioritas P1–P3. [Riwayat pelaksanaan F01–F29](archive/2026-11-15-roadmap-audit-completed.md)
- Menjelaskan perbedaan temuan baseline sekarang dengan klaim/keputusan dokumentasi historis tanpa mengubah arsip atau menyatakan keputusan baru sudah diterapkan.
- Hasil 43 berkas/473 tes, typecheck, build dan probe mock berasal dari sesi audit; penulisan dokumentasi ini tidak menjalankan ulang pengujian aplikasi atau layanan eksternal.
- **Cakupan perubahan:** hanya dokumentasi dan roadmap; tidak ada perubahan source, schema, fitur, API, atau implementasi mitigasi.

## 2026-10-09

### [Fitur] Glosarium strictMatch, Janji Plot Rekomendasi Kata Kunci, & Audit Konsistensi Batch
- **Glosarium: Mode strictMatch Opt-In per-Entri**:
  - Menambahkan field `strictMatch?: boolean` pada `GlossaryEntry` di `src/types.ts`.
  - Memperbarui `findGlossaryIssues` di `src/lib/glossary.ts` untuk menggunakan regex case-sensitive (`'g'` tanpa flag `'i'`) bila `strictMatch` aktif pada entri, serta mengisolasi entri tersebut dari fuzzy typo guessing agar istilah pendek atau huruf-kecil (seperti "mana", "ki", "chi", atau singkatan gelar "PM") tidak memicu false-positive terhadap kata umum bahasa Indonesia.
  - Menambahkan badge penanda `Ketat` pada kartu istilah dan kontrol centang interaktif pada `GlossaryForm` di `GlossaryPanel.tsx`.
- **Janji Plot: Rekomendasi Otomatis Kandidat Kata Kunci**:
  - Mengimplementasikan `extractKeywordCandidates` di `src/lib/plotPromises.ts` (100% deterministik, 0 token AI) untuk mengekstrak frasa berhuruf kapital multi-kata, kata tunggal esensial (dengan filter stop-words bahasa Indonesia/Inggris), serta pencocokan istilah glosarium aktif yang muncul di judul atau deskripsi janji.
  - Menampilkan lencana pil rekomendasi interaktif berikon *Sparkles* di `PlotPromisePanel.tsx` pada mode pelacakan kata kunci. Mengklik pil langsung menambahkan kata kunci ke formulir tanpa perlu mengetik ulang.
- **Audit Konsistensi Batch: Antrian Multi-Bab Berbasis Prompt Caching**:
  - Menambahkan pengalih tab `Bab Tunggal` vs `Audit Batch (Banyak Bab)` di `ConsistencyPanel.tsx`.
  - Mode Batch menyediakan antrian pemilihan multi-bab dengan tombol aksi cepat (*Pilih Semua*, *5 Bab Terakhir*, *Kosongkan*) dan perhitungan estimasi kata.
  - Memproses bab secara berurutan dalam antrian otomatis lengkap dengan bilah progres real-time (`%`, bab berjalan) serta tombol pembatalan aman kapan saja.
  - Menampilkan spanduk edukasi *Prompt Caching*: karena *Story Bible*, *Codex Lore*, dan relasi karakter dikirimkan dalam payload yang sama, bab ke-2 dan seterusnya memanfaatkan cache prompt AI (Anthropic/Gemini) yang menghemat biaya token hingga ~90% dan memangkas latensi.
  - Menyajikan ringkasan statistik temuan (Tinggi, Sedang, Rendah) dan akordeon hasil per bab yang dapat dibuka-tutup mandiri, lengkap dengan tombol `Buka di editor` untuk langsung melompat ke posisi kutipan bermasalah di naskah.
- **File yang berubah:**
  - `src/types.ts`
  - `src/lib/glossary.ts` & `src/lib/glossary.test.ts`
  - `src/features/consistency/components/GlossaryPanel.tsx`
  - `src/lib/plotPromises.ts` & `src/lib/plotPromises.test.ts`
  - `src/features/consistency/components/PlotPromisePanel.tsx`
  - `src/features/consistency/components/ConsistencyPanel.tsx`
  - `ROADMAP.md`
  - `docs/features.md`
  - `docs/changelog.md`

### [UI/UX] Perbaikan Tema Gelap & Penataan Pop Up Modal Kalender Dunia
- **Portal Rendering & Solusi Modal Terpotong**: Membungkus seluruh dialog pop up kalender (`CalendarCalculatorModal.tsx`, `ChronologyAuditModal.tsx`, `CalendarEditorModal.tsx`, `CalendarEventModal.tsx`) menggunakan `createPortal` langsung ke `document.body` dengan layer `z-[9999]`. Menghilangkan batasan stacking context dari `MainView` sehingga modal tidak lagi tertutup atau terpotong oleh header atas aplikasi.
- **Ketinggian Responsif Modal**: Mengubah batas ketinggian modal menjadi `max-h-[85vh]` dengan pemosisian `my-auto` dan pengguliran internal mandiri (`overflow-y-auto custom-scrollbar`), memberikan margin vertikal yang lega dari batas atas dan bawah layar.
- **Penyelarasan Tema Gelap (*Dark Mode*)**:
  - Menghapus kelas warna Tailwind non-standar (`dark:bg-slate-850`, `dark:border-indigo-850`) yang sebelumnya gagal di-render dan menyebabkan header inspector serta kartu estimasi perjalanan tampak putih pudar di mode gelap.
  - Memperbarui header tab panel samping di `WorldCalendarPanel.tsx` dengan kontras yang harmonis (`dark:bg-slate-900`, wadah tab `dark:bg-slate-950/80`, dan tab aktif `dark:bg-slate-800 text-indigo-400`).
  - Menyelaraskan kartu moda transportasi di Kalkulator Perjalanan (`dark:bg-slate-800/60`, `dark:border-slate-800`) dan kartu detail tanggal.
  - Menambahkan kontras teks yang tegas (`text-slate-800 dark:text-slate-100`) pada seluruh field input, select, dan tombol utilitas kalender.
- **File yang berubah:**
  - `src/features/timeline/components/WorldCalendarPanel.tsx`
  - `src/features/timeline/components/CalendarCalculatorModal.tsx`
  - `src/features/timeline/components/ChronologyAuditModal.tsx`
  - `src/features/timeline/components/CalendarEditorModal.tsx`
  - `src/features/timeline/components/CalendarEventModal.tsx`
  - `docs/features.md`
  - `docs/changelog.md`

### [Docs] Pembaruan Panduan Kalender Dunia pada Panel Panduan Pengguna
- **Sinkronisasi Modul Panduan**: Memperbarui kartu panduan utama `Kalender Dunia` (`guideContent.tsx`) agar mencerminkan arsitektur antarmuka 2-kolom terbaru, tombol toggle mode layar penuh/Zen Mode, navigasi tab *Detail Tanggal* & *Agenda*, navigasi *Bird's-Eye Heatmap View*, sistem festival tahunan berulang, pelacak usia dinamis karakter dari Codex, kalkulator perjalanan multi-moda, dan audit kronologi deterministik nol token.
- **Relokasi Kategori**: Menempatkan fitur Kalender Dunia secara tepat di bawah grup `Dunia, Lore & Codex` (`group: 'world'`) sesuai posisinya di bilah navigasi studio, serta melengkapi tombol aksi cepat *"Buka Kalender Dunia"*.
- **Pembaruan Fitur Terkait & Fitur Mikro**: Memperbarui panduan `Peta Kontinuitas` untuk mencakup pemeriksaan urutan kronologi mundur, menambahkan tip penanggalan pada `Timeline Cerita`, serta menambahkan 6 entri sorotan fitur baru pada daftar `Fitur Kecil` (`SMALL_FEATURES`).
- **File yang berubah:**
  - `src/components/panels/guide/guideContent.tsx`
  - `docs/features.md`
  - `docs/changelog.md`

### [UI/UX] Redesain Layout Kalender Dunia: Arsitektur 2-Kolom & Inspector Terpadu
- **Penyelesaian Masalah Kepadatan Layar**: Menghapus layout kaku 3-kolom (`1fr_300px_300px`) yang sebelumnya mempersempit lebar sel kalender menjadi ~65px. Menggantinya dengan arsitektur **2-Kolom Fleksibel** (`lg:flex-row`) di mana grid kalender mendapatkan prioritas ruang utama (*Hero Area*) yang lapang.
- **Unified Collapsible Inspector**: Menggabungkan kolom terpisah "Peristiwa di Tanggal Ini" dan "Daftar Semua Peristiwa" menjadi satu panel samping terpadu di kanan (~360px) dengan sistem navigasi tab segmented (`Detail Tanggal` & `Agenda`).
- **Sidebar Toggle & Full-Width Mode**: Menambahkan tombol toggle expand/collapse panel samping di header kalender (`PanelRightClose` / `PanelRightOpen`) sehingga penulis dapat memperluas kalender ke mode 100% layar penuh (*zen mode*) kapan saja.
- **Penyederhanaan Sel Kalender Bulanan**: Menata ulang tipografi nomor hari, menyederhanakan indikator hari libur menjadi badge ikon bintang/sparkle yang ringkas tanpa tumpang tindih, serta merapikan pill peristiwa dan bar rentang waktu (*range events*) agar tetap terbaca jelas tanpa memotong ruang sel.
- **Interaksi Kontekstual Mulus**: Mengklik sel tanggal manapun di kalender bulanan atau heatmap tahunan otomatis membuka panel samping (bila tertutup) dan beralih ke tab `Detail Tanggal`. Mengklik peristiwa di pohon agenda otomatis melompat (*jump to date*) ke tanggal bersangkutan di kalender dan membuka rinciannya.
- **File yang berubah:**
  - `src/features/timeline/components/WorldCalendarPanel.tsx`
  - `docs/features.md`
  - `docs/changelog.md`

### [Fitur] Kalender Dunia: Hari Libur Tahunan, Pelacak Usia Karakter, & Heatmap Tahunan
- **Hari Libur & Festival Tahunan (*Recurring Holidays*)**: Menambahkan struktur data `WorldCalendarHoliday` ke `Project.calendar`, manajemen hari libur & swatch warna di `CalendarEditorModal.tsx`, fungsi filter deterministik `holidaysOnDate`, indikator visual berkilau (`Sparkles`) pada sel kalender bulanan dan heatmap tahunan, serta spanduk perayaan tematik di kartu detail hari.
- **Pelacak Usia Karakter Dinamis (*Dynamic Age Tracker*)**: Menambahkan field `birthDate` pada `CodexEntry` (kategori *character*), picker tanggal lahir terstruktur (Era, Tahun, Bulan, Hari) di `CodexForm.tsx`, chip tanggal lahir di `CodexDetailModal.tsx`, serta kalkulasi usia deterministik (`calculateCharacterAge`) lengkap dengan pendeteksian hari ulang tahun (`🎂 Ulang tahun!`) dan status belum lahir (`⚠️ Belum lahir`). Ditampilkan interaktif pada chip karakter di `CalendarEventModal.tsx` dan kartu peristiwa di `WorldCalendarPanel.tsx`.
- **Navigasi Tampilan Tahunan (*Bird's-Eye / Heatmap View*)**: Menyediakan pengalih mode `Bulan` vs `Tahun (Heatmap)` di `WorldCalendarPanel.tsx`. Komponen `YearHeatmapView` merender grid seluruh bulan dalam setahun dengan intensitas warna kepadatan peristiwa (0 peristiwa, 1 peristiwa, 2+ peristiwa, rentang waktu, dan hari libur) disertai interaksi zoom 1-klik langsung ke bulan dan tanggal bersangkutan.
- **File yang berubah:**
  - `src/types.ts`
  - `src/lib/worldCalendar.ts` & `src/lib/worldCalendar.test.ts`
  - `src/features/timeline/components/CalendarEditorModal.tsx`
  - `src/features/timeline/components/CalendarEventModal.tsx`
  - `src/features/timeline/components/WorldCalendarPanel.tsx`
  - `src/features/codex/components/CodexForm.tsx`
  - `src/features/codex/components/CodexDetailModal.tsx`
  - `docs/features.md`
  - `docs/changelog.md`

### [Fitur] Kalender Dunia Fase 2: Audit Kronologi Deterministik & Kalkulator Perjalanan
- Mengimplementasikan **Kalkulator Jarak Waktu & Perjalanan** (`CalendarCalculatorModal.tsx`) dengan dukungan penghitungan selisih tanggal in-world (`daysBetween`, `breakdownDays`), estimasi jarak tempuh berbagai moda transportasi fantasi (`TRAVEL_MODES`: jalan kaki, kereta kafilah, kuda santai, kurir kilat, kapal layar, burung pos), proyeksi tanggal tiba (`addDays`, `addMonths`), dan pembuatan instan peristiwa rentang linimasa.
- Mengimplementasikan **Mesin Audit Kronologi Deterministik** (`chronologyAudit.ts`) berbiaya 0 AI token untuk mendeteksi tanggal mundur antar-bab (`retrograde-chapter`), urutan tanggal terbalik di bab yang sama (`retrograde-same-chapter`), dan rentang terbalik (`invalid-range`).
- Menambahkan **Toleransi Kilas Balik (*Flashback*)**: Otomatis mendeteksi indikasi analepsis/kilas balik pada judul atau deskripsi bab/peristiwa untuk mencegah false positive.
- Mengintegrasikan hasil audit ke **Dasbor Peta Kontinuitas** (`continuity.ts`, check `'chronology-retrograde'`) lengkap dengan triase (*abaikan/selesaikan*) dan tombol lencana peringatan interaktif di header **Kalender Dunia** (`ChronologyAuditModal.tsx`).
- Menambahkan tombol aksi cepat *"Hitung perjalanan dari tanggal ini"* pada kartu detail tanggal di `WorldCalendarPanel.tsx`.
- **File yang berubah:**
  - `src/lib/worldCalendar.ts` & `src/lib/worldCalendar.test.ts`
  - `src/lib/chronologyAudit.ts` (baru) & `src/lib/chronologyAudit.test.ts` (baru)
  - `src/lib/continuity.ts` & `src/lib/continuity.test.ts`
  - `src/features/consistency/components/ContinuityDashboard.tsx`
  - `src/features/timeline/components/CalendarCalculatorModal.tsx` (baru)
  - `src/features/timeline/components/ChronologyAuditModal.tsx` (baru)
  - `src/features/timeline/components/WorldCalendarPanel.tsx`
  - `docs/features.md`
  - `ROADMAP.md`
  - `docs/changelog.md`

### [UI/UX] Redesain Footer Utilitas Sistem pada Sidebar
- Mengubah footer tombol sistem di `Sidebar.tsx` dari 3 tombol teks horizontal yang padat dan berdesakan menjadi **Minimalist Icon Dock Bar** (gaya VS Code/Figma).
- Menambahkan label section ringkas "SISTEM" dengan tipografi harmonis (`tracking-[0.18em]`) serta tombol ikon proporsional (Pengaturan, Panduan, Log Error) dengan tooltip dan dukungan auto-close pada layar mobile (<768px).
- **File yang berubah:**
  - `src/components/layout/Sidebar.tsx`
  - `docs/features.md`
  - `docs/changelog.md`

---

## 2026-10-08

### [Refactor] Arsitektur Dokumentasi Modular
- Memecah dokumentasi monolitik dari `CLAUDE.md` dan `AGENTS.md` ke dalam format modular di direktori `docs/` (`overview.md`, `architecture.md`, `features.md`, `database.md`, `api.md`, `decisions.md`, `changelog.md`).
- Merampingkan `CLAUDE.md` dan `.agents/AGENTS.md` menjadi pengarah ringkas di bawah 80 baris dengan klausul aturan wajib pembaruan dokumentasi.
- **File yang berubah:**
  - `docs/overview.md` (baru)
  - `docs/architecture.md` (baru)
  - `docs/features.md` (baru)
  - `docs/database.md` (baru)
  - `docs/api.md` (baru)
  - `docs/decisions.md` (baru)
  - `docs/changelog.md` (baru)
  - `CLAUDE.md`
  - `.agents/AGENTS.md`

---

## 2026-10-07

### [Refactor] Konsolidasi Tracker Root ke ROADMAP.md
- Merapikan dan memindahkan 5 file rencana/audit historis dari root direktori ke `docs/archive/` (`RENCANA-AUDIT-KODE.md`, `RENCANA-OPTIMASI-AI.md`, `RENCANA-ATLAS-DUNIA.md`, `ARSIP-AUDIT-FABLE.md`, `ARSIP-FITUR-WORLDBUILDING.md`).
- Membuat tracker aktif tunggal `ROADMAP.md` di root untuk memantau sisa tugas riil (Fase 2 Kalender Dunia, optimasi memory worker backup, Unicode PDF).
- **File yang berubah:**
  - `ROADMAP.md` (baru)
  - `docs/archive/*` (baru)
  - `CLAUDE.md`
  - `.agents/AGENTS.md`
  - `.gitignore`

---

## 2026-07-07

### [DB] [Fitur] Triase Temuan Peta Kontinuitas & Kalender AI Bridge
- Menambahkan tabel `continuityTriage` pada skema Dexie versi 33 untuk menyimpan status temuan kontinuitas yang diabaikan/disembunyikan oleh penulis.
- Memperbarui `buildTimelineSummary` agar menyertakan rentang tanggal kalender dunia terstruktur (`formatDateRange`) ke dalam konteks prompt AI.
- **File yang berubah:**
  - `src/db.ts`
  - `src/types.ts`
  - `src/features/consistency/components/ContinuityDashboard.tsx`
  - `src/lib/timelineSummary.ts`
  - `src/lib/importRemap.ts`

---

## 2026-07-06

### [Fitur] [DB] Atlas Dunia v1.0 s/d v2.1
- Implementasi panel peta interaktif Leaflet CRS.Simple (tabel `maps` dan `mapMarkers` skema Dexie v32).
- Penambahan penanda pin, poligon area wilayah, polyline rute, kalibrasi skala dan jarak nyata, deteksi wilayah yatim, dan navigasi sub-peta bertingkat (*hierarchical sub-maps*).
- **File yang berubah:**
  - `src/features/atlas/*`
  - `src/lib/mapGeometry.ts`
  - `src/lib/atlasAnalytics.ts`
  - `src/lib/atlasHierarchy.ts`
  - `src/db.ts`
  - `src/types.ts`

---

## 2026-07-03

### [Fitur] Papan Faksi, Graf Lore Visual & Heatmap Pacing
- Menambahkan kanvas visualisasi relasi faksi berbasis React Flow (`factionBoard`).
- Menambahkan visualisasi graf lore interaktif menggunakan Web Worker (`loreGraphWorker.ts`).
- Mengimplementasikan Heatmap tensi per bab dengan estimasi otomatis berbasis rasio dialog.
- **File yang berubah:**
  - `src/features/lore/components/FactionsPanel.tsx`
  - `src/features/codex/components/LoreGraphPanel.tsx`
  - `src/features/consistency/components/PacingHeatmapPanel.tsx`
  - `src/lib/pacingHeatmap.ts`
  - `src/lib/loreGraph.ts`
