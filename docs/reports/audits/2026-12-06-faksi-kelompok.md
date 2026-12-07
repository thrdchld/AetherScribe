# Faksi & Kelompok

Implementasi 6 Desember 2026. Panel menyediakan pembuatan faksi dengan nama,
pemakaian kembali entri Codex, dan pemilih beberapa anggota. Codex dan Kanvas
membuka faksi yang dipilih. Atlas membaca nama untuk label dan mempertahankan
kunci yang dipakai untuk warna serta filter.

## Hasil verifikasi lokal

- Vitest lulus 991 tes. Data contoh mencakup tag bersama dan keanggotaan
  rangkap, transaksi batal saat salah satu calon berasal dari novel lain,
  perubahan nama, penyuntingan dari formulir lama, dan ekspor Markdown.
- Impor `Lonceng-Ketiga.json` versi 11 berhasil. Entri Dermaga Garam
  dapat dijadikan faksi pada ID yang sama dan penanda Atlas yang sudah
  ditautkan tetap sama. Cadangan dari proyek contoh lain membawa anggota,
  relasi, posisi kartu, pin Atlas, Timeline, Janji Plot, dan sesi Lokakarya
  ke ID yang tepat setelah impor.
- Sebelas skenario Chromium terkait lulus. Cakupannya meliputi kelima
  skenario faksi, tautan dan penanda Atlas, serta penyimpanan formulir Codex.
  Skenario faksi memeriksa desktop, ponsel, dua tab, kegagalan simpan yang
  disimulasikan, dan konfirmasi untuk faksi lama yang berbagi tag.
- Empat skenario Chromium tambahan untuk Graf Lore dan referensi Codex
  lintas novel lulus di desktop dan ponsel. Uji pelepasan status faksi juga
  lulus saat diulang setelah penyempurnaan pesan konfirmasi.
- Lint, lint strict, pemeriksaan pemeliharaan, dan build produksi lulus.
  Build melaporkan peringatan dari ONNX Runtime, ukuran chunk, dan usia
  data Browserslist.

Chromium memakai profil sementara dan proyek sintetis. Pengujian cadangan
memakai database uji, termasuk salinan proyek contoh bawaan. Rilis tetap
mengikuti verifikasi CI Windows dan Ubuntu di roadmap.

Saat status faksi dilepas, entri dan relasinya tetap tersedia. Jika penulis
menjadikan entri tersebut faksi lagi, anggota dipilih kembali. Konfirmasi
di Codex menyampaikan dampak ini sebelum menyimpan.


## Rencana implementasi

**Tujuan penulis.** Buka **Faksi & Kelompok**, buat *Kerajaan Merah*, lalu pilih *Ratu Amara* dan *Panglima Surya* dari Codex sebagai anggota. Seluruh alur bisa diselesaikan di panel, termasuk saat proyek belum memiliki faksi.

**Kondisi saat ini.** Penulis perlu mengaktifkan **Jadikan Faksi / Kelompok** pada entri Codex. Setelah faksi terbentuk, tampilan **Daftar** sudah menyediakan aksi **Tambah anggota**, satu entri setiap kali. Tampilan **Kanvas** menampilkan anggota di detail faksi. Keanggotaan berasal dari tag entri Codex yang cocok dengan `factionTag`. [Kontrak faksi](../../features.md#kontrak-story-bible-relasi-dan-faksi)

**Urutan pengerjaan**

1. **Buat dari panel.** Tampilkan **Buat faksi atau kelompok** pada keadaan kosong dan di kepala panel setelah daftar terisi. Formulir cukup meminta nama. Gunakan kategori Codex bawaan yang sesuai untuk entri baru. Setelah penyimpanan berhasil, tampilkan **Daftar**, pilih faksi yang baru dibuat, dan tampilkan aksi **Tambah anggota**. Saat penyimpanan gagal, pertahankan isian agar penulis bisa mencoba lagi.
2. **Gunakan entri yang sudah ada.** Saat nama diketik, cari kecocokan di Codex proyek aktif dengan mengabaikan kapitalisasi dan spasi tepi. Tampilkan nama serta kategori agar penulis dapat membedakan entri senama. Sediakan pilihan eksplisit untuk menggunakan entri lama atau membuat entri tersendiri. Jika entri pilihan sudah menjadi faksi, langsung buka faksi itu. Jika belum, aktifkan faksi pada ID yang sama agar deskripsi, kategori, dan relasinya tetap terhubung.
3. **Tambahkan beberapa anggota sekaligus.** Pada detail faksi di **Daftar**, perluas pemilih anggota yang sudah ada dengan pencarian nama, kategori yang terlihat, pilihan jamak, dan tombol **Tambahkan (jumlah)**. Tawarkan entri lintas kategori dari proyek aktif. Kecualikan faksi itu sendiri dan entri yang sudah menjadi anggotanya. Setelah disimpan, perbarui daftar dan jumlah anggota. Jika Codex belum memiliki calon anggota, jelaskan bahwa faksinya sudah tersimpan dan anggota bisa ditambahkan nanti.
4. **Pertahankan data Codex sebagai sumber bersama.** Gunakan operasi Codex dan model tag yang ada. Saat membuat atau mengaktifkan faksi dari panel, buat tag keanggotaan otomatis yang belum dipakai sebagai tag biasa maupun tag faksi di proyek itu. Ini mencegah entri lama masuk tanpa dipilih. Simpan penambahan anggota dalam satu transaksi lokal, pertahankan tag lain dan keanggotaan rangkap, serta cegah duplikasi saat aksi diulang. Melepas anggota hanya menghapus tag faksi tersebut.

5. **Hubungkan Codex dan Kanvas ke faksi yang tepat.** Simpan faksi baru dalam kategori **Lore Lainnya** dan izinkan deskripsi diisi kemudian. Pada detail entri lama, sediakan **Jadikan faksi**; pada entri faksi, **Kelola anggota dan hubungan**. Pada entri anggota, tampilkan **Anggota dari** dengan tautan ke setiap faksinya. Sediakan **Lepas status faksi** dengan penjelasan dampak dan konfirmasi. Pertahankan entri Codex, isinya, dan catatan hubungan saat status dilepas. Dari kartu Kanvas, **Kelola anggota** membuka faksi yang sama di Daftar.
6. **Jaga pilihan anggota saat berpindah faksi.** Cantumkan nama faksi tujuan di judul pemilih. Kosongkan pilihan saat berganti faksi dan pertahankan pilihan bila penyimpanan gagal pada faksi yang sama. Setelah membuat faksi di ponsel, arahkan tampilan ke detail dan tombol **Tambah anggota**.

**Dampak lintas fitur dan uji sebelum rilis**

| Area | Hal yang perlu dijaga | Skenario verifikasi |
| --- | --- | --- |
| Codex dan Editor | Formulir Codex menyimpan daftar tag anggota. Detail Codex di Editor juga menampilkan tag. Sajikan keanggotaan dengan nama faksi dan lindungi keanggotaan terbaru saat tag biasa diedit. Faksi yang hanya memiliki nama tetap bisa diedit di Codex. | Buka formulir Amara, tambahkan Amara ke faksi dari tab lain, lalu simpan perubahan tag biasa dari formulir tadi. Periksa anggota, pencarian/filter tag, detail di Editor, serta ekspor teks Codex agar penanda internal tidak muncul sebagai istilah cerita. |
| Atlas | Filter dan warna faksi membaca `factionTag` dari entri yang ditautkan ke penanda. Daftar wilayah juga membaca teks tag. Pakai nama faksi sebagai label dan pertahankan kunci saat nama berubah. | Tautkan penanda ke kerajaan, ganti nama kerajaan, lalu periksa label, pencarian wilayah, filter, warna bawaan dan warna pilihan penulis. Penanda yang ditautkan ke Amara tetap mengikuti aturan Atlas untuk entri Amara. |
| Relasi, Graf Lore dan Kanvas | Mengaktifkan entri lama sebagai faksi dapat membuat relasi langsung yang sudah ada terbaca sebagai deklarasi antar-faksi. Tambah/lepas anggota juga dapat mengubah ringkasan hubungan antar-anggota. | Gunakan dua entri dengan relasi lama, aktifkan keduanya sebagai faksi, lalu tambah dan lepas anggota. Pastikan deklarasi tampil satu kali, hubungan asli di graf tetap ada, dan posisi kartu yang sudah ditata tetap tersimpan. |
| Referensi dan pemulihan proyek | Timeline, Janji Plot, penanda Atlas, dan sesi Lokakarya dapat menunjuk ke ID Codex. Pertahankan ID saat mengaktifkan faksi. Backup proyek menyimpan data faksi dan impor memetakan ulang ID. | Gunakan proyek uji dengan faksi lama dan baru. Setelah ekspor dan impor sebagai proyek baru, buka referensinya dan cocokkan anggota, relasi, penanda serta posisi kartu. Uji terpisah bahwa backup lama masih dapat dipulihkan. |

Sebelum mengubah perilaku tag, buat kasus uji dua faksi lama dengan tag keanggotaan identik. Keduanya membaca daftar anggota yang sama. Pertahankan hasil baca lama dan jelaskan dampak bersama sebelum penulis menambah atau melepas anggota pada kasus ini. Hindari penggantian tag massal saat membuka proyek.

**Kriteria penerimaan yang diuji**

Seluruh pengujian memakai proyek contoh dalam profil uji terpisah. Sebelum implementasi, catat anggota, hubungan, pin Atlas, dan posisi kartu sebagai pembanding. Siapkan dua kasus dalam data contoh: dua faksi dengan tag berbeda dan dua faksi lama yang berbagi tag. Bandingkan hasil sebelum dan sesudah membuka proyek, membuat faksi baru, dan memuat ulang. Kedua tindakan pertama harus mempertahankan keanggotaan yang sudah ada.

- [x] Dari Codex dan Kanvas, buka faksi yang dituju. Pindah faksi di tengah pemilihan anggota dan pastikan pilihan sebelumnya tidak ikut tersimpan. Coba batalkan lalu konfirmasi pelepasan status faksi pada entri contoh, dan periksa kembali isi Codex serta relasinya.
- [x] Di desktop dan ponsel, buka panel kosong, buat *Kerajaan Merah* hanya dengan nama, lalu tambahkan dua entri dalam satu tindakan. Faksi langsung terpilih. Daftar, jumlah anggota, dan detail di Kanvas sesuai setelah muat ulang.
- [x] Ulangi dari panel yang sudah berisi faksi. Uji nama kosong, batal, klik simpan dua kali, dan kegagalan simpan. Batal tidak membuat entri. Percobaan ulang menghasilkan satu perubahan lengkap.
- [x] Gunakan entri Codex lama, lalu periksa ID, deskripsi, kategori, dan relasinya. Uji pula dua entri senama, pilihan yang sudah menjadi faksi, serta tag biasa yang kebetulan sama dengan nama faksi baru.
- [x] Uji proyek tanpa calon anggota, anggota dari dua kategori, satu entri dalam dua faksi, dan pelepasan dari salah satunya. Pastikan tag lain, faksi lama, dan data proyek lain tetap benar.
- [x] Saat implementasi, jalankan tes logika penyimpanan dan E2E alur utama, lint proyek, lalu perbarui kontrak faksi di `docs/features.md` dan catat perubahan di `docs/changelog.md`.
