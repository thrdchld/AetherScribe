# Halaman awal Lokakarya Codex

Verifikasi lokal 4 Desember 2026 untuk langkah pertama tahap akses,
riwayat, dan draf di Prioritas 2.

- Playwright Chromium memakai proyek sintetis pada lebar 1280 dan 390 px.
  Pengujian membuka Lokakarya dari sidebar, mencari Raka lewat alias,
  masuk ke diskusi Raka, kembali ke halaman awal, dan membuka formulir
  entri baru.
- Tes navigasi memeriksa halaman awal tanpa target serta tujuan tombol
  **Kembali** ketika diskusi dibuka dari halaman Lokakarya atau dari Codex.
- Pengujian akses dan pencarian memakai data lokal tanpa permintaan AI.
  Pengujian regresi percakapan memakai respons AI tiruan.
- Pemeriksaan akhir lulus untuk ketiga perintah lint, 12 tes navigasi,
  dan 9 tes Chromium Lokakarya. Pada percobaan sebelumnya, tes ponsel
  menutup sidebar yang sudah terbuka dan tes Tara sempat terinterupsi
  navigasi ulang. Keduanya lulus pada pengujian ulang lengkap.

## Daftar aktivitas Lokakarya

Verifikasi lanjutan mencakup dua daftar pada halaman awal. Tes Chromium dengan
proyek sintetis memeriksa urutan aktivitas, penggabungan kunci lama dan kanonis
untuk Raka, penyaringan sesi proyek lain dan sesi pembuka kosong, serta pembukaan
sesi terpilih tanpa menambah baris sesi. Tes juga membuka draf lama dari kutipan
Diskusi AI dan memeriksa pemberitahuan ketika kutipan asli tidak tersedia.

Ketiga perintah lint, 24 tes navigasi dan data proyek, serta 10 tes Chromium
Lokakarya lulus. Regresi AI memakai respons tiruan.

## Percakapan per entitas

Tes Chromium memeriksa dua topik Raka dari sesi lama dengan kunci lama dan
kanonis. Setiap topik dapat dibuka kembali. Diskusi baru memiliki sesi
tersendiri dan isi topik lama tidak ikut dalam permintaan AI yang direkam.
Alur dari detail Codex pada desktop dan ponsel membuka obrolan langsung saat
riwayat kosong, menawarkan pilihan topik setelah ada riwayat, dan
mempertahankan percakapan setelah perubahan entri disimpan.

Ketiga perintah lint, 24 tes navigasi dan data proyek, 10 tes Chromium
Lokakarya, serta 3 tes Chromium untuk penyedia dan kutipan Diskusi AI lulus.
Regresi AI memakai respons tiruan.

## Pemulihan draf entri baru

Chromium menguji percakapan dan formulir Aruna serta draf Kota Pelabuhan
tanpa pesan. Kedua formulir dapat dibuka kembali setelah memuat ulang
browser. Saat Aruna disimpan ke Codex, percakapannya tersedia dari riwayat
Aruna dan draf Kota Pelabuhan masih bisa dilanjutkan.

Tes data memeriksa isi formulir dan kutipan saat cadangan proyek diimpor
ulang. Dua upaya penyimpanan yang menargetkan satu draf hanya menghasilkan
satu entri dan sesi tetap menyimpan pesannya. Pemeriksaan akhir lulus untuk
ketiga perintah lint, 26 tes navigasi dan data proyek, serta 14 tes Chromium
dengan respons AI tiruan. Tes sidebar desktop sempat gagal pada percobaan
awal karena membuka submenu sebelum panel Codex siap. Uji ulang lengkap
lulus setelah tes menunggu panel dan status submenu.

## Tab kemunculan di naskah

Chromium memeriksa tab **Percakapan** sebagai tampilan awal pada lebar
1280 dan 390 px, perpindahan tab dengan keyboard di desktop, serta bab
yang menyebut nama asli dan alias Raka. Membuka bab menampilkan ringkasan
dan kutipan. Membuka bab berikutnya menutup bab sebelumnya. Membaca
kemunculan dari halaman entitas menghasilkan nol sesi percakapan baru.
Pintasan dari detail Codex juga tetap membuka percakapan langsung ketika
belum ada riwayat.

Ketiga perintah lint, 12 tes navigasi, 19 tes pemindaian, dan 11 tes
Chromium Lokakarya lulus. Uji percakapan memakai respons AI tiruan.

## Kemunculan dari obrolan

Chromium memeriksa pembukaan dan penutupan dialog pada lebar 1280 dan 390 px,
posisi gulir obrolan, teks yang sedang diketik, dan pengembalian fokus
ke tombol pembuka di desktop. Tes memilih satu dari dua kutipan Bab 14,
melepas dan memilihnya kembali, serta menambahkan rujukan manual dari
Bab 15. Pemindaian dan pemilihan tidak mengirim permintaan AI. Setelah
pesan dikirim, hanya kutipan pilihan dari Bab 14 serta rujukan Bab 15
yang masuk ke permintaan dan tampil pada **Bab yang dipakai**.

Ketiga perintah lint, 27 tes pemindaian, dialog, dan navigasi, serta
11 tes Chromium Lokakarya lulus. Percobaan awal mempersempit pemilih
elemen pada bab dan menunggu gulir pembuka berhenti sebelum mengukur
posisi. Pengujian ulang lengkap lulus memakai respons AI tiruan.

## Lampiran saat membuat entri baru

Chromium mengirim pertanyaan awal tanpa lampiran. Pertanyaan berikutnya
memakai profil Raka yang ditemukan melalui alias, cuplikan Bab 14, dan
kutipan pilihan dari Bab 15. Formulir tetap memuat Aruna. Pesan menampilkan
rujukan yang disimpan dan regenerasi memakai teks kutipan semula setelah
isi Bab 15 diubah.

Ketiga perintah lint, 36 tes pemindaian, data proyek, dan dialog, serta
12 tes Chromium Lokakarya lulus. Lima tes Chromium dipilih untuk
pengujian ulang setelah instruksi AI diperjelas. Uji ulang mencakup
lampiran, draf, penyedia, dan kutipan dari Diskusi AI pada desktop dan
ponsel. Seluruh tes memakai respons AI tiruan.

## Kendali isi draf otomatis

Chromium memeriksa sakelar aktif secara bawaan pada desktop dan ponsel.
Pada uji draf Aruna, respons tiruan yang berisi blok pengisian tetap
tampil sebagai percakapan ketika sakelar nonaktif dan isi formulir tetap
utuh. Setelah draf dibuka kembali, sakelar tetap nonaktif. Mematikan lalu
mengaktifkannya kembali saat balasan tertunda menjaga formulir dari
balasan itu, dan balasan baru mengisi draf saat sakelar aktif.
**Tarik dari diskusi** dan penyimpanan ke Codex lulus saat sakelar nonaktif.

Ketiga perintah lint, 36 tes pemindaian, data proyek, dan dialog, serta
16 tes Chromium lulus. Pengujian pencadangan memeriksa pemulihan pilihan
nonaktif saat proyek diimpor ulang. Pemeriksaan awal sempat terhenti
karena sintaks contoh blok Markdown di uji browser. Uji ulang lulus
setelah fixture diperbaiki. Respons AI di Chromium memakai tiruan.

## Penyempurnaan UI beranda

Chromium menguji pencarian alias, topik dari percakapan lama, nama draf, dan
hasil kosong. Uji dengan beberapa sesi Raka memeriksa hitungan entitas,
jumlah topik, penyaringan, dan urutan terbaru. **Lanjutkan diskusi** membuka
sesi terakhir tanpa menambah sesi. Pintasan kategori membuka draf terpisah
dan kategori Sistem Sihir pulih setelah browser dimuat ulang.

Ketiga perintah lint, 26 tes navigasi dan data proyek, serta 14 tes Chromium
Lokakarya lulus. Pemeriksaan visual memakai proyek sintetis pada desktop
1280 px dalam tema terang dan gelap serta ponsel 390 dan 320 px. Kolom aktivitas
dan pintasan sejajar di desktop dan bertumpuk di ponsel tanpa luapan
horizontal. Lima tes terpilih lulus pada uji ulang, termasuk beranda,
pemilihan penyedia, dan kutipan dari Diskusi AI. Uji kutipan desktop sempat
terinterupsi oleh pemuatan ulang halaman. Uji percakapan memakai respons AI
tiruan.

## Akses dari Codex dan riwayat entitas

Chromium memeriksa bahwa **Buat entri manual** membuka formulir Codex dan
**Buat entri dengan AI** membuka obrolan draf baru. Dari riwayat Raka, uji
memeriksa kategori, alias, tag, cuplikan deskripsi, dan pintasan ke profil
lengkap. Uji kartu percakapan memeriksa tanggal aktivitas dan urutan topik.
Saat kembali dari obrolan, fokus kembali ke kartu topik atau tombol yang
membukanya. Ringkasan dan kutipan tetap bisa dibaca tanpa membuat sesi.

Ketiga perintah lint, 26 tes navigasi dan data proyek, serta 20 tes Chromium
Lokakarya dan Codex lulus. Pemeriksaan visual memakai desktop 1280 px dalam
tema terang dan gelap serta ponsel 390 dan 320 px. Tiga uji terpilih lulus
setelah penyesuaian posisi tab di lebar 320 px. Percobaan ulang pertama
di desktop sempat terputus karena halaman dimuat ulang. Uji percakapan
memakai respons AI tiruan.

## Ruang obrolan dan tab Naskah

Di desktop, Chromium memeriksa tab **Profil** dan **Naskah** saat obrolan
tetap terlihat. Bab yang dibuka bertahan saat tab berganti. Kutipan yang
dipilih masuk ke kolom pesan tanpa menutup tab. Di ponsel, dialog
**Lihat kemunculan** memulihkan posisi gulir dan fokus. Uji pengiriman
memeriksa kutipan yang sampai ke penyedia tiruan dan tampil pada balasan.

Pada kedua ukuran, riwayat dapat dicari dan membuka topik tersimpan atau
diskusi baru. Uji pembatalan perpindahan memeriksa teks yang sedang diketik
serta suntingan formulir di desktop. Riwayat entitas tetap memuat sesi
tersimpan setelah berpindah. Uji pertama menemukan pemilih ambigu karena
topik muncul di daftar dan obrolan. Pemilih dipersempit ke isi obrolan dan
seluruh uji ulang lulus.

Ketiga perintah lint, 41 tes unit, dan 19 tes Chromium lulus. Pemeriksaan
visual mencakup lebar 320, 390, 1024, dan 1280 px, serta tema terang dan
gelap.

## Formulir entitas di ruang obrolan

Chromium memeriksa urutan nama, kategori, dan deskripsi. Alias dan tag
dapat dilipat, tetap tersimpan saat draf dibuka ulang, dan ikut masuk ke
Codex setelah simpan. Pengujian edit memeriksa nilai sebelum dan sesudah,
pembatalan dengan Escape, pengembalian fokus, serta penyimpanan setelah
konfirmasi.

Kedua tindakan audit diuji pada desktop dan ponsel dengan AI tiruan.
Kutipan bab masuk ke permintaan **Audit naskah**, dan hasil kedua audit
tampil di obrolan tanpa mengubah profil. Pada ponsel, Lokakarya membuka
tab **Diskusi** saat audit dijalankan. Saat nama dan deskripsi kosong,
pilihan audit dinonaktifkan dengan petunjuk pengisian.

Ketiga perintah lint, 41 tes unit, dan 21 tes Chromium lulus. Enam uji
terpilih kembali lulus setelah perbaikan kontras dialog. Pemeriksaan visual
mencakup tema terang dan gelap pada layar desktop 1280 px dan ponsel
390 serta 320 px. Tombol simpan tetap terlihat saat isi formulir digulir.

## Perbaikan gulir beranda

Daftar 20 draf terpotong saat tinggi panel mengikuti isi. Setelah panel
dibatasi ke ruang kerja, uji Chromium mencapai dan membuka draf terakhir
dengan roda mouse pada desktop 1280 px dan gestur sentuh pada lebar 390 px.
Uji ponsel lulus setelah rangkaian gestur memakai sentuhan hingga akhir.
Sebanyak 22 pemeriksaan lain pada putaran regresi serta ketiga lint lulus.

## Hapus draf dan percakapan

Uji Chromium memeriksa pembatalan dan penghapusan satu percakapan, serta
penghapusan draf pada desktop dan tampilan ponsel. Uji data memeriksa
kepemilikan proyek dan pembatasan penghapusan draf yang sudah diterbitkan.
Ketiga lint dan 14 tes data lulus. Tiga uji browser terpilih lulus setelah
pemilih tombol diperjelas untuk membedakan tindakan buka dan hapus.

## Lampiran saat mengembangkan entitas

Chromium pada lebar 1280 dan 390 px mengirim profil Mira, satu bab, dan
satu kutipan saat mengembangkan Raka. Uji memeriksa lampiran pada pesan,
cuplikan otomatis pada balasan, dan regenerasi setelah profil Mira serta
bab sumber diubah. Uji awal memakai pertanyaan relasi dengan tokoh yang
tidak muncul dalam cuplikan otomatis. Uji ulang memakai pertanyaan
pengembangan umum untuk memeriksa pengiriman kedua jenis rujukan.
Ketiga lint, 33 tes unit, dan 9 tes Chromium dengan respons AI tiruan lulus.

## Simpan entri tanpa menutup obrolan

Chromium memeriksa penyimpanan entri saat masih ada teks di kolom pesan,
pembukaan ulang riwayat dengan sakelar aktif dan mati, perubahan profil
setelah meninjau isian AI, serta penyimpanan sebelum pesan pertama pada
ponsel. Penyimpanan dari kutipan Diskusi AI juga mempertahankan ruang
obrolan. Uji data memeriksa penyimpanan ganda, kepemilikan sesi, dan
pengaktifan sakelar untuk percakapan pembuatan versi lama yang bisa dikenali.

Ketiga lint, 38 tes unit, dan 26 tes Chromium lulus. Permintaan AI memakai
respons tiruan.

## Pulihkan balasan yang belum selesai

Chromium memeriksa batas panjang di desktop dan aliran yang terputus di
ponsel. Balasan tetap tersedia saat riwayat dibuka kembali. Sambungan masuk
ke pesan yang sama, memakai salinan profil dan bab sebelum sumber berubah,
serta baru mengisi formulir setelah selesai. Uji penyedia yang dijeda
memeriksa hitung mundur dan pengiriman ulang setelah waktu tunggu.

Uji awal memakai kecocokan teks persis pada gelembung yang juga memuat
lampiran. Pemilih diperbaiki dan kedua skenario sambungan lulus saat diuji
ulang. Dalam putaran regresi Chromium, 31 uji lulus dan satu uji isi draf
otomatis terhenti saat browser memuat ulang halaman di tengah skenario.
Uji tersebut lulus saat dijalankan terpisah. Ketiga lint dan 978 tes Vitest
lulus. Permintaan AI pada uji browser memakai respons tiruan.

## Panjang jawaban per percakapan

Chromium memeriksa pembuatan draf pada 1280 px dan diskusi entri yang sudah
ada pada 390 px. Uji memeriksa batas bawaan untuk sesi baru dan draf lama,
nilai yang dikirim saat **Coba Lagi**, **Lanjutkan jawaban**, dan **Regenerasi**,
serta nilai khusus setelah riwayat dibuka lagi. Saat penyedia tiruan menolak
8.192 token, aplikasi memakai kapasitas yang dilaporkan dan menampilkannya
di pengaturan. Cakupan juga meliputi cadangan proyek serta regresi Diskusi AI
dan Nova. Ketiga lint, 27 tes Vitest, dan 8 tes Chromium lulus.

## Posisi baca saat balasan masuk

Chromium pada 1280 dan 390 px memeriksa bahwa obrolan mengikuti balasan di
bagian bawah, mempertahankan posisi saat penulis membaca pesan sebelumnya,
dan kembali mengikuti balasan setelah penulis menggulir ke bawah. Uji
kemunculan di naskah juga memeriksa pemulihan posisi setelah panel ditutup.
Ketiga lint dan 9 tes Chromium lulus dengan respons AI tiruan.

## Draf pesan dan lampiran

Chromium memeriksa pemulihan pesan antartopik di desktop dan ponsel, draf
yang muncul di beranda sebelum formulir diisi, serta lampiran Codex, bab,
dan kutipan setelah muat ulang. Pengiriman mengosongkan draf yang sudah
disimpan dan menyimpan rujukan pada pesan. Uji cadangan memeriksa pemetaan
ulang ID lampiran. Ketiga lint, 92 tes Vitest, dan 10 tes Chromium lulus
dengan respons AI tiruan untuk pengujian obrolan.

## Konteks permintaan, 5 Desember 2026

Chromium pada 1280 dan 390 px memeriksa profil, rujukan, relasi, kutipan,
dan identitas model di bagian **Konteks permintaan**. Regenerasi tetap
memakai sumber awal setelah Codex dan bab diubah. Metadata model tampil
setelah riwayat dibuka ulang dan saat balasan dilanjutkan. Regresi Smart
Auto Diskusi AI juga lulus. Ketiga lint, 82 tes Vitest, dan 9 tes Chromium
lulus dengan respons AI tiruan untuk pengujian obrolan.

## Penyederhanaan beranda, 5 Desember 2026

Tujuh uji Chromium memeriksa akses beranda, gulir di desktop dan ponsel,
pencarian riwayat, draf pesan, satu tombol **Buat entri baru**, dan
pemulihan kategori yang dipilih di formulir setelah muat ulang.

## Verifikasi paket, 5 Desember 2026

Ketiga pemeriksaan lint, 978 tes Vitest, dan 42 skenario Chromium lulus.
Putaran Chromium mencakup Lokakarya serta regresi alur Codex dan Diskusi AI
yang terkait. Respons AI pada pengujian memakai penyedia tiruan.
