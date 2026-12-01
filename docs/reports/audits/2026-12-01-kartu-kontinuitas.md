# Kartu temuan Kontinuitas

Pada proyek uji enam bab, “Pak Guru” di bab pertama terdaftar sebagai alias
Kael dan “Ayah” di empat bab berikutnya tidak terdaftar. Nama Kael muncul
di bab terakhir. Chromium menampilkan jeda penyebutan pada Bab 2–5 dan
kedua tombol pembanding. Tes pada lebar 390 piksel membuka bab pertama,
sedangkan tes pada lebar 1280 piksel membuka bab terakhir. Keduanya
memeriksa teks bab yang terbuka di editor.

Lima belas tes unit kontinuitas dan kronologi lulus, termasuk pemeriksaan
ID kedua bab yang mengapit jeda dan bab pertama yang cocok bagi
masing-masing tokoh berelasi. Pengujian menggunakan data sintetis.

Pada kedua ukuran layar, tes membuka dan menutup petunjuk singkat, mengakses
langsung topik Peta Kontinuitas, membaca penjelasan “Sengaja” dan “Abaikan”,
lalu kembali ke hasil pindai untuk membuka bab pembanding. Enam skenario
Chromium Kontinuitas dan Janji Plot serta tiga pemeriksaan lint lulus.
