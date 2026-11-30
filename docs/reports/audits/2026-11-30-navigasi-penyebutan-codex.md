# Navigasi penyebutan Codex di ponsel · verifikasi A17

30 November 2026 · Windows · Chromium.

Pada layar di bawah breakpoint `lg`, indikator memakai baris tersendiri di
bawah area kerja. Panel ringkas Codex tetap berada di dalam area editor.
Pada layar lebar, indikator tetap berada di alur tata letak halaman Codex
dan tampil mengambang di halaman lain tanpa menangkap klik.

Worker mengirim status siap setelah seluruh model tersedia dan status gagal
ketika inisialisasi ditolak. Indikator mengumumkan kedua hasil melalui
`role="status"`, menghentikan animasi pemuatan, dan menutup pesan setelah
tiga detik. Progres baru membatalkan waktu tutup dari pesan sebelumnya.

[Temuan A17](../audit-aplikasi-2026-11-30/temuan.md#a17) ·
[Kontrak editor](../../features.md#kontrak-editor-dan-analitik-naskah)

## Pemeriksaan lokal

| Pemeriksaan | Hasil |
| --- | --- |
| Reproduksi sebelum perbaikan | Pada viewport 390 × 844, tepi bawah tombol tercatat di y=829 dan indikator mulai sekitar y=786 saat permintaan model ditahan. |
| Chromium | Tiga skenario lulus dalam tiga putaran. Skenario ponsel membuka kedua penyebutan, memeriksa sorotan dan posisi kontrol, serta membuka kembali detail saat indikator tampil. Dua skenario lain memeriksa penyebutan di desktop dan kartu Codex di beberapa lebar. |
| `npm run test:run` | 910 tes lulus di 100 berkas. |
| `npm run lint`, `npm run lint:strict`, `npm run lint:maintenance` | Lulus. |
| `npm run build` | Lulus dengan peringatan ONNX Runtime, ukuran chunk, dan data Browserslist. |

Uji ponsel menjalankan worker asli. Chromium menahan permintaan aset ke
Hugging Face untuk memeriksa fase pemuatan, lalu membatalkannya untuk memicu
status gagal. Fase siap disimulasikan dengan event `model_ready`. Percobaan
awal setelah perbaikan sempat terputus karena halaman memuat ulang. Ketiga
putaran uji ulang lulus. Pengujian memakai viewport ponsel di Chromium.
Perangkat fisik, pembaca layar, dan pemuatan model hingga siap dari server
aset belum diuji.
