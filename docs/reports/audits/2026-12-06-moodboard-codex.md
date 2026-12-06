# Uji teknis terisolasi Moodboard Codex — 6 Desember 2026

Prototipe Dexie/IndexedDB menyimpan 1.000 gambar WebP beserta thumbnail dan
keterangan, termasuk 800 gambar dalam satu entri. Arsip biner prototipe lulus
impor proyek dan pemulihan lengkap. Format cadangan aplikasi saat ini
menghasilkan gzip sekitar 92,37 MiB untuk beban pembanding yang sama, melewati
batas file 64 MiB. Pengembangan galeri dapat memakai IndexedDB dan perlu
menyelesaikan jalur cadangan koleksi besar sebelum rilis.

## Lingkungan dan metode

- Windows, Node 24.15.0, Chromium 159.0.8154.6, kode aplikasi pada commit
  `87b18aa`. Setiap skenario memakai profil Chromium baru, origin lokal, dan
  halaman kosong. Permintaan ke luar origin diblokir. Data uji tidak
  berasal dari novel pengguna.
- Setiap proyek berisi 30 bab, lima entri Codex, dan satu sampul lama.
  Sebanyak 80 persen referensi mengarah ke Mira. Koleksi berisi WebP
  sintetis dengan byte unik, tekstur berat, serta variasi keterangan kosong
  dan beberapa paragraf. Sampel kapasitas memakai ukuran di bawah batas
  sampul saat ini. Tiga PNG terpisah diproses melalui kompresor sampul asli
  untuk menilai kualitas visual.
- Prototipe menambahkan tiga object store hanya di database uji. Metadata
  memakai indeks entri dan urutan. Gambar besar serta thumbnail ada di
  store terpisah. Arsip uji berisi cadangan dasar dari layanan aplikasi,
  manifest, dan Blob WebP. Arsip dibaca kembali dari Blob di browser.
  Pencatatan waktu impor dan pemulihan mencakup pembacaan, validasi, remap
  ID saat impor, serta transaksi penulisan. Pemeriksaan hasil sesudah
  penulisan dihitung terpisah.
- Pembanding format saat ini memakai layanan ekspor, pembaca, impor, dan
  pemulihan aplikasi. Setiap pasangan WebP dipetakan ke satu entri
  pembanding karena validasi dan indeks sampul saat ini hanya menerima
  satu pasangan per entri. Pembanding mengukur kapasitas format. Alur
  beberapa gambar dan keterangan per entri diuji di prototipe.

## Penyimpanan dan pemulihan

| Ukuran atau waktu | 100 gambar | 1.000 gambar |
| --- | ---: | ---: |
| Blob gambar besar dan thumbnail | 9,24 MiB | 92,37 MiB |
| Kenaikan estimasi pemakaian origin setelah simpan, termasuk data proyek | 9,81 MiB | 94,62 MiB |
| Total transaksi penyimpanan awal dalam kelompok 25 gambar, di luar encoding | 0,17 dtk | 1,50 dtk |
| Baca 24 thumbnail terindeks dari entri utama | 1 ms | 2 ms |
| Arsip biner prototipe, proyek dan penuh | 9,58 MiB | 93,40 MiB |
| Ekspor proyek dengan prototipe | 0,12 dtk | 1,27 dtk |
| Impor proyek dengan prototipe | 0,23 dtk | 2,39 dtk |
| Ekspor penuh dengan prototipe | 0,10 dtk | 1,18 dtk |
| Pemulihan penuh dengan prototipe | 0,23 dtk | 4,29 dtk |
| JSON sebelum gzip pada format saat ini | 12,50 MiB | 123,78 MiB |
| Gzip pada format saat ini | 9,24 MiB, lulus | 92,37 MiB, ditolak |

Waktu berasal dari satu pengukuran lokal per skenario. Pengukuran
thumbnail hanya mencakup baca database. Kapasitas penyimpanan dan waktu
bervariasi menurut perangkat, koleksi, dan isi proyek.

Setelah koneksi database dibuka kembali, impor sebagai proyek baru, dan
pemulihan penuh, pemeriksaan mencocokkan isi seluruh bab, urutan, keterangan,
pemilik, serta SHA-256 gambar besar dan thumbnail. Sampul lama ikut terbawa.
Impor mempertahankan proyek sumber dan memakai ID entri baru. Mengubah
satu byte pada gambar dalam arsip menyebabkan prototipe menolak arsip
sebelum menulis. Pemeriksaan ulang memastikan data sumber tetap utuh.

Pada 100 gambar, format lama lulus pembacaan, impor, dan pemulihan sampul.
Pada 1.000 gambar, pengekspor menolak arsip proyek dan arsip penuh.
Kompresi tanpa pemeriksaan final menghasilkan gzip 96.855.522 byte.
Pembaca asli juga menolak Blob tersebut pada batas 64 MiB. JSON uji masih
di bawah batas 128 MiB. Koleksi dengan gambar mendekati ukuran maksimum
per pasangan dapat melampaui batas JSON setelah enkode base64.
[Batas cadangan](../../backup-format.md#batas-input)

## Kuota dan kualitas gambar

- Uji kuota menggunakan override Chromium sebesar 3 MiB sebelum database
  profil kontrol dibuka. Setelah lima gambar, sampul, dan naskah disimpan,
  transaksi mencoba menambah 70 pasangan WebP baru sebesar 6,89 MiB.
  Chromium membatalkan transaksi dengan penyebab `QuotaExceededError`.
  Isi bab, keterangan, dan hash kedua varian gambar lama tetap sama.
  Jumlah metadata dan Blob tetap cocok. Penulisan kecil pada bab berhasil
  setelah kegagalan.
- Skenario 1.000 gambar juga menghasilkan kegagalan kuota asli setelah
  override. Pada skenario 100 gambar, override yang diterapkan setelah
  pengujian arsip tidak memicu kegagalan. Injeksi terpisah pada tahap
  penulisan thumbnail memastikan bahwa penulisan metadata dan gambar besar
  sebelumnya ikut dibatalkan. Pemeriksaan cadangan yang relevan lulus pada
  dua berkas Vitest dengan total 68 tes.
- Pada tiga PNG berukuran 1.600 × 1.040, kompresor sampul menghasilkan
  WebP dengan sisi panjang 1.200 piksel untuk potret, 900 untuk kostum,
  dan 675 untuk gerbang bertekstur. Pemeriksaan visual berdampingan pada
  lebar tampilan 550 piksel menunjukkan wajah dan lambang utama tetap
  jelas. Detail tekstur dan ukiran paling kecil lebih sulit dibaca
  setelah kompresi. Pada thumbnail, bentuk utama tetap mudah dikenali.
  Setelan sampul bisa menjadi titik awal, dan kualitas galeri perlu
  ditinjau dengan ilustrasi penulis sebelum menetapkan resolusi akhir.

## Implikasi untuk implementasi

Pertahankan metadata, thumbnail, dan gambar besar terpisah. Prototipe
mendukung galeri tanpa batas jumlah tetap per entri. Ruang browser,
ukuran seluruh arsip, dan ruang tambahan selama pemulihan tetap menentukan
kapasitas praktis. Lindungi simpan naskah dengan transaksi aset yang
atomik dan umpan balik saat penambahan gambar gagal.

Untuk cadangan, pertimbangkan format berversi yang membawa WebP sebagai
aset biner dengan manifest dan validasi per aset. Prototipe membuktikan
round-trip untuk data uji dan memerlukan pengujian lanjutan untuk
kompatibilitas cadangan lama, snapshot pengaman sebelum pemulihan,
retensi, serta jalur file, folder, dan Drive. Pengukuran ini juga belum
mencakup antarmuka galeri, perangkat seluler, atau browser lain.

## Verifikasi implementasi

Implementasi Dexie v40 memakai Blob dengan kunci hash dan tautan aset
snapshot. Pengujian memulihkan gambar yang sudah dihapus dari galeri
selama snapshot masih menyimpannya. Percobaan penulisan dengan kegagalan
kuota mempertahankan naskah dan membatalkan seluruh transaksi pembuatan
entri. Arsip dengan byte WebP yang berubah ditolak sebelum snapshot atau
workspace ditulis.

- Chromium pada lebar 1.280 dan 390 piksel berhasil menambah dua gambar
  dalam formulir, menampilkan keterangan beberapa paragraf, mengganti file
  dan keterangan, menghapus satu gambar, menambah ke entri yang sudah ada,
  membatalkan pilihan, serta membaca gambar setelah muat ulang dan saat
  koneksi offline. Di desktop, **Perluas** dan **Perkecil** menjaga gambar
  yang sedang dibuka.
- Dari **Pengaturan → Data & Cadangan**, uji mengunduh arsip
  `.aetherscribe`, mengimpor novel sebagai salinan, dan memulihkan
  workspace dari file penuh. Jalur folder memakai handle uji. Alur Drive
  memakai respons HTTP tiruan untuk pembukaan sesi unggah, PUT Blob,
  unduhan, dan pemulihan. [Referensi unggahan Google Drive](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- Uji kapasitas implementasi memakai 1.000 gambar dalam satu entri.
  Gambar WebP sintetis memiliki chunk RIFF buram yang memperbesar ukuran
  tiap aset menjadi sekitar 248 KiB dan membedakan hash. Arsip proyek
  berukuran 254.372.720 byte atau 242,59 MiB. Satu pengukuran lokal mencatat
  1,48 detik untuk validasi dan penyimpanan, 2,36 detik untuk mengekspor
  arsip proyek dan penuh, 1,33 detik untuk impor, dan 2,92 detik untuk
  pemulihan penuh. Pemeriksaan mencocokkan seluruh pemilik, urutan,
  keterangan, dan hash. Galeri memvirtualisasi kisi hingga gambar ke-1.000
  dan kembali ke posisi yang sama setelah penampil ditutup.
- Ketiga lint, 986 tes Vitest, build dan smoke produksi lulus. Uji Chromium
  terkait mencakup pemasangan, migrasi, cadangan, data, Codex, dan Graf Lore.
  Pemeriksaan tampilan layar penuh dan alur pengaturan diulang setelah
  penyesuaian pengujian. Pengujian ini memakai Windows dan data sintetis.
  Layanan Drive nyata, browser lain, dan CI rilis masih menunggu verifikasi.

### Perbaikan gulir gambar panjang

Uji ulang Chromium memakai gambar potret 360 × 1.440 piksel di dalam
penampil. Sebelum perbaikan, batas tinggi pratinjau menyusutkan gambar
di dalam bingkai. Pada lebar layar 1.280 dan 390 piksel, uji sekarang
memeriksa rasio gambar, posisi di tengah, gulir sampai keterangan
terlihat, dan kembali ke bagian atas dengan tombol Home. Keempat tes
Moodboard di Chromium lulus.

### Zoom gambar dan tinjauan mode Perluas

Penampil memakai 100 persen sebagai ukuran awal yang dibatasi lebar bingkai
dan ukuran gambar. Tombol perbesar dan perkecil mengubah skala dari 25
hingga 300 persen, sementara **Pas ke layar** menyesuaikan gambar dengan
lebar dan tinggi area pratinjau. Gulir horizontal hanya berlaku pada
bingkai gambar ketika diperlukan. Zoom berusaha mempertahankan titik
gambar di tengah area yang terlihat. Gambar berikutnya kembali ke 100
persen. Pengujian memeriksa zoom, kedua sumbu gulir dan pemuatan gambar
berikutnya pada lebar 1.280 dan 390 piksel.

Pemeriksaan tampilan desktop memakai dua tangkapan layar dari entri
sintetis dengan deskripsi pendek dan gambar potret berukuran
360 × 1.440 piksel.

- Di **Deskripsi & Detail**, mode Perluas mengisi layar. Deskripsi mulai
  sekitar 24 piksel dari tepi kiri. Teks pendek terpisah dari sebagian
  besar ruang kosong. Saat deskripsi menjadi satu kolom, aturan
  `max-w-none` juga membiarkan paragraf panjang memakai hampir seluruh
  lebar panel.
- Di **Gambar**, tata letak lebar memberi dua kolom dengan rasio
  sekitar 5:4. Pada ukuran awal, gambar potret selebar 360 piksel
  berada di tengah bingkai selebar sekitar 680 piksel. Keterangan dua
  baris menempati kolom kedua yang lebarnya lebih dari 500 piksel.
  Jarak visual antara gambar dan keterangannya meningkat ketika layar
  diperluas.

### Penyesuaian tata letak mode Perluas

Header, tab, dan isi Mode Perluas memakai lebar terpusat hingga 72 rem.
Deskripsi satu kolom memakai lebar baca hingga 72 ch dan sejajar dengan
tepi kiri tab **Deskripsi & Detail**. Entri yang
memiliki cukup detail tetap dapat ditampilkan dalam dua kolom saat
lebar layar mencukupi.

Keterangan di bawah 280 karakter ditampilkan tepat di bawah gambar.
Keterangan lebih panjang dan formulir edit dapat memakai kolom
samping jika area penampil cukup lebar. Pada layar sempit, penampil
selalu menyusun gambar dan keterangan ke bawah. Uji Chromium
memeriksa posisi deskripsi, kedua posisi keterangan, dan retensi skala
125 persen saat jendela dikembalikan ke ukuran ringkas.
