# Layout Wave 2 — Batch/Berkas (2026-12-27)

82 tool antrean berkas bertanda `layout: "batch"` di registry (daftar
dinamis dari registry, bukan angka salinan): keluarga gambar 22
(GenericImageTool), keluarga PDF 14 (PdfTool), keluarga dev/files 9,
keluarga med 5, bespoke per-tool 32. Total registry 390 tool;
Wave 1 editor tetap 41.

## Kerangka arketipe (ToolLayout, hanya halaman batch)

- Header satu baris: ikon, H1 judul SEO penuh terpotong visual,
  lencana privasi desktop, Bagikan, semat. Breadcrumb/chip/offline
  keluar dari jalur antrean (offline di bawah workspace).
- Workspace lebar mengisi viewport pertama; sidebar situs jadi rel
  ikon 72px di desktop agar antrean + opsi + hasil berdampingan.
- Dropzone panggung awal: `.udz`/`[data-dropzone]` (48 tool) dan
  dropzone bespoke sufiks `-drop`/`-unggah` (31 tool) setinggi
  clamp(190px, 34dvh, 320px), label dan ikon besar.
- Antrean dominan: daftar `.fq-list`/`.queue` bergulir sendiri
  (maks 46dvh), baris berkas ≥52px. Kontainer dropzone tidak ikut
  terkurung.
- Progres terbaca: track ProgressCancel 12px. Hasil/unduh:
  `a[download]` target ≥48px. Tombol primer semua keluarga
  (`.run`, `.btn-primary`, `.med-primary`, `.export`, sufiks
  `-primer`/`-primary`) ≥52px.
- Satu bar jempol mobile: bottom nav situs mati di halaman batch;
  bar aksi komponen yang sudah ada (`.actionbar`, `.pdf-bar`,
  `.listing-bar`, sufiks `-lengket`/`-downloads`) disamakan offset
  dasarnya ke safe-area — tidak ada lubang bekas bottom nav dan
  tidak ada bar tertutup nav.
- Splash, share ganda, SEO di bawah workspace, satu H1,
  canonical/hreflang/JSON-LD tidak berubah (tes regresi
  tests/layout-wave2-batch.test.mjs).

## Konsep per tool tetap milik komponennya

Shell memberi ruang dan urutan; pengalaman per tool tidak
diseragamkan: before/after kompresor gambar, pratinjau halaman-1
PDF hidup, pohon isi arsip zip/tar, waveform audio/video, galeri
frame, slot gabung lamaran, dan viewer (csv/hex/epub/sqlite) tetap
seperti dirancang komponennya — viewer hasil tampilannya yang
dominan, bukan bar unduh. Fungsi tidak berubah sama sekali.

## UNVERIFIED

Perangkat nyata (sentuh, Safari/Firefox, safe-area iPhone),
rasa antrean panjang di ponsel lemah, LCP field sesudah milestone.
