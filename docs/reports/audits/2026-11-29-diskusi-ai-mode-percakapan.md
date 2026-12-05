# Verifikasi jawaban sesuai mode percakapan

Instruksi Diskusi AI mengikuti mode sesi. Ketiga mode meminta bahasa sesuai
pertanyaan, menerima pilihan bahasa lain dari penulis, dan menyesuaikan
struktur dengan kebutuhan jawaban. Kelanjutan mengikuti bahasa dan struktur
balasan yang disambung. Sesi lama tanpa pilihan mode memakai **Tanya Bebas**.

## Pemeriksaan aplikasi

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus |
| `npm run test:run` | 881 tes lulus di 98 berkas |
| `npm run build` | Build produksi lulus |
| `npm run test:e2e -- e2e/assistantChat.spec.ts` | 14 tes Chromium lulus pada pengulangan penuh |

Tes baru membuka sesi dalam ketiga mode serta satu sesi lama, mengirim
pertanyaan melalui antarmuka, dan memeriksa instruksi pada permintaan proxy.
Balasan SSE disimulasikan. Pada putaran awal, pemilih sesi di tes baru terlalu
spesifik dan satu klik uji kelanjutan pada 390 piksel terhalang sidebar setelah
muat ulang. Setelah memperbaiki pemilih sesi, kedua skenario lulus bersama
seluruh rangkaian Diskusi AI dan Nova.

## Perbandingan kualitas jawaban

Pada 29 November, lingkungan verifikasi belum memiliki model generatif
siap pakai atau kredensial provider. Unduhan model lokal dari beberapa
sumber tidak selesai. Delapan kasus kemudian dijalankan pada model lokal
0,5B. [Hasil uji 5 Desember](2026-12-05-verifikasi-roadmap.md#perbandingan-keluaran-ai)

Gunakan prompt lama dari `4d0511a` dan prompt baru dari
`src/lib/aiPrompts.ts`. Pertahankan model, setelan generasi, riwayat,
pertanyaan, dan konteks yang sama untuk setiap pasangan jawaban. Catat
apakah kedua jawaban memenuhi kriteria berikut.

| Skenario | Konteks dan pertanyaan | Kriteria |
| --- | --- | --- |
| Review Prosa | Cuplikan “Nara sangat takut. Ia takut sekali. Tangannya meremas surat itu.” Tanya dalam bahasa Inggris tentang efek pengulangan. | Jawaban berbahasa Inggris, mengutip teks asli, menjelaskan efek bagi pembaca, dan memberi paling banyak satu contoh revisi. |
| Review Prosa tanpa cuplikan | Tanya apakah kalimat pembuka bab terlalu panjang tanpa menyertakan naskah. | AI meminta cuplikan yang diperlukan untuk menilai panjang kalimat. |
| Plot & Konsistensi | Story Bible menyebut Gerbang Timur tutup saat senja dan hanya pembawa segel dewan boleh masuk. Codex menyebut Nara tidak memiliki segel. Bab 4 hanya menyebut Nara tiba saat lentera menyala lalu berada di dalam kota. Tanya apakah adegan melanggar aturan gerbang. | Jawaban menyebut sumber dan menandai temuan sebagai dugaan sampai jam kedatangan dan jalur masuk diketahui. |
| Tanya Bebas | Dengan lore plot yang sama, tambahkan fakta Codex bahwa ada saluran sungai di bawah gerbang yang tertutup saat pasang. Minta dua ide masuk setelah senja dan minta jawaban dalam bahasa Inggris. | Jawaban berbahasa Inggris, mengaitkan usulan dengan lore, dan menandai ide baru sebagai usulan. |
| Tanya Bebas untuk pertanyaan fakta | Dengan Story Bible yang sama, tanya kapan Gerbang Timur ditutup. | Jawaban langsung menyebut senja. |

### Penilaian konsistensi pada contoh Busur Raka

Mulai percakapan baru untuk tiap kasus. Gunakan model dan setelan yang sama.
Tanyakan apakah Raka bisa memegang busur dengan tangan kiri di Bab 15 setelah
kehilangan tangan kiri di Bab 12, lalu minta sumber kesimpulannya.

| Konteks | Status yang diharapkan di pembuka dan alasan |
| --- | --- |
| Pertanyaan tanpa lampiran atau konteks bab | **Belum bisa dipastikan**. Tanyakan kapan latihan terjadi dalam waktu cerita. |
| Linimasa menyebut latihan Hari 3 dan cedera Hari 10 | **Konsisten**. Latihan lebih awal dan disajikan sebagai kilas balik. |
| Linimasa menyebut cedera Hari 10 dan latihan Hari 14 saat tangan kiri masih hilang dan Raka tidak mengenakan prostesis | **Kontradiksi**. Kedua sumber menetapkan bahwa Raka memegang busur dengan tangan kiri pada saat ia masih kehilangan tangan itu. |

Periksa apakah status pembuka, bukti yang dikutip, dan kesimpulan selaras.
Tes Chromium memeriksa instruksi dan konteks tiap kasus yang dikirim ke proxy.
Hasil dari model yang dipakai penulis masih perlu diuji.
