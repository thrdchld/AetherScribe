# Verifikasi masukan Snippet untuk kutipan

**Tanya AI → Beri masukan** memakai kutipan saat permintaan dikirim.
Kolom instruksi dipakai bersama **Tulis ulang**. Penulis bisa mengisinya
dengan pertanyaan atau langsung meminta masukan umum. Pratinjau menampilkan
kutipan bersama komentar yang bisa disalin.

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus |
| `npm run test:run` | 881 tes lulus di 98 berkas |
| `npm run build` | Build produksi lulus |
| `npm run test:e2e -- e2e/writerPriorities.spec.ts --grep Snippet` | Enam skenario Chromium lulus |

Vitest memeriksa perubahan naskah saat menunggu balasan dan memastikan
masukan tak bisa disisipkan atau diterapkan lewat handler tulis ulang.
Chromium memakai respons SSE simulasi dan memeriksa payload, pertanyaan pada
desktop 1280 piksel, masukan umum pada 390 piksel, tampilan kutipan dan
komentar, clipboard, serta penutupan pratinjau. Tes awal membaca akhir
baris clipboard Windows sebagai CRLF. Pemeriksaan ulang menormalkan akhir
baris dan memverifikasi isi serta pemisahan paragraf.

Uji kualitas komentar dari provider nyata dengan kutipan penulis masih
tercatat di [Verifikasi terbuka](../../../ROADMAP.md#verifikasi-terbuka).
