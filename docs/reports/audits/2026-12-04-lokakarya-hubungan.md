# Lokakarya Codex — penelusuran hubungan

Verifikasi akhir 4 Desember 2026 di Windows menggunakan proyek sintetis dan respons AI simulasi.

- Uji Chromium membandingkan teks yang dikirim ke proxy dengan sumber yang ditampilkan di Lokakarya. Raka memiliki relasi Sekutu dengan Mira. Jati belum ditautkan, tetapi adegan Raka menyerahkan peta kepada “Si Kelabu”, alias Jati, ikut terpilih. Kemunculan Nara setelah pemisah adegan tidak menjadi bukti hubungan.
- Setelah relasi dengan Mira dihapus dalam fixture uji, regenerasi tetap mengirim konteks yang sama persis. Pertanyaan baru tentang Nara membaca keadaan terbaru dan menunjukkan ketiadaan cuplikan pendukung. Obrolan sendiri tidak menulis relasi.
- Tes worker mencakup pilihan manual, pembatasan bab, alias yang dipakai beberapa karakter, pemisah adegan, serta pemilihan beberapa lawan interaksi dalam batas delapan kutipan. Uji impor proyek memeriksa bahwa teks relasi historis tetap utuh.
- Hasil akhir: 974 tes Vitest, 10 skenario Chromium terpilih, tiga lint, dan build produksi lulus. Pada putaran awal, uji paragraf berdekatan mengungkap masalah pemeringkatan yang kemudian diperbaiki. Satu uji E2E kehabisan waktu ketika halaman dimuat ulang selama pengembangan dan lulus pada putaran akhir tanpa retry.

Pengujian memeriksa pengambilan bukti, instruksi ke model, dan perilaku aplikasi. Mutu tafsir model pada naskah nyata belum dinilai. Untuk interaksi yang hanya memakai kata ganti, penulis masih bisa memilih kutipan secara manual.
