# Pratinjau ganti lintas bab · verifikasi A08

1 Desember 2026 · Windows · Chromium · basis `a965fb0`.

Pengukuran memakai 200 bab dengan 4.480.048 karakter HTML. Fixture
mencakup elemen bertingkat, entitas, tautan, jeda baris, dan daftar. Satu
kueri pemanasan mendahului tiga pemindaian. Kedua putaran terpisah memakai
fixture, kueri, dan debounce 300 ms yang sama.

| Pengukuran | Sebelum | Sesudah |
| --- | ---: | ---: |
| Median input hingga ringkasan hasil | 743,9 ms | 592,1 ms |
| Keterlambatan timer UI terbesar | 435,9 ms | 13,8 ms |
| Durasi tugas panjang yang tercatat | 351 dan 434 ms | 0 kejadian |

Timer uji dijadwalkan 310 ms setelah event input. Nilai tabel mengukur
selisih waktu jalannya timer. `PerformanceObserver` mencatat tugas panjang
di thread halaman hingga hasil muncul. Jumlah kecocokan bergantian 2, 1,
dan 2 pada kedua putaran. Angka ini berasal dari satu perangkat tanpa
throttling dan fixture sintetis.

## Pemeriksaan fungsi

- Kueri, opsi, atau revisi bab baru membatalkan pemindaian lama. Aksi ganti
  menunggu hasil dari kueri aktif. Kegagalan worker menampilkan **Coba lagi**.
- Uji Chromium membandingkan hasil parser worker dengan penggantian DOM
  untuk pencarian literal dan regex, entitas, kapitalisasi, teks yang
  dipisah tag inline, dan elemen HTML bertingkat. Dua kecocokan yang
  dipratinjau menghasilkan dua penggantian dan dua snapshot dengan HTML asli.
- Penggantian tetap memakai transaksi penulisan bab dan menunggu penyimpanan
  editor. Regresi simpan gagal dan rollback lulus setelah fixture jsdom
  memakai tiruan worker dengan fungsi pemindaian yang sama.

| Pemeriksaan | Hasil |
| --- | --- |
| Chromium terarah | Empat skenario lulus, ditambah satu pengukuran ulang terpisah. |
| `npm run test:run` | 925 tes lulus di 102 berkas. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. |
| `npm run build` | Lulus. Precache PWA bertambah satu aset worker sekitar 168 kB sebelum kompresi. |
| `npm run test:startup` | Lulus. Setelah reload offline, pratinjau produksi menemukan 1.000 kecocokan. |

[Temuan A08](../audit-aplikasi-2026-11-30/temuan.md#a08) ·
[Fixture Chromium](../../../e2e/crossChapterReplace.spec.ts)
