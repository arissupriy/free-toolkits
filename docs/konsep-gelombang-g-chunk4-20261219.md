# Gelombang G-poles chunk 4 (final): editor XLSX multi-sheet + pratinjau DOCX setia-layout

Tanggal: 19 Desember 2026 malam WIB. Sumber ide: riset Jellykit §10.2.9
(XLSX viewer/editor multi-sheet) dan §10.2.10 (DOCX preview
setia-layout), gerbang probe `docs/probe-gelombang-g-20261219.md` A2/A3
lolos bersyarat. Ide saja; implementasi sendiri, tidak ada
kode/teks/aset disalin. Aturan yang mengikat: editor-grade +
fullscreen (Aris 2026-12-17), interaktif-animatif per tool, mobile UX,
angka dinamis dari registry, library matang terpin exact + lazy +
lisensi tercatat.

## 1. Editor Excel XLSX (`editor-excel-xlsx`, kategori Dokumen & PDF)

Gap yang diisi: excel-ke-json membaca nilai lalu menulis workbook baru
(gaya/rumus/struktur hilang); csv-studio untuk CSV. Tool ini membuka
workbook XLSX apa adanya, menyunting sel di grid, dan mengekspor XLSX
kembali dengan sheet, gaya, dan rumus yang dipertahankan sejauh
ExcelJS 4.4.0 (MIT, terpin exact) mampu.

- **Lazy jujur**: ExcelJS (±270 KB gzip terukur probe) hanya dimuat
  dynamic import saat pengguna membuka berkas atau menekan contoh;
  ukuran unduhan dinyatakan di layar mulai sebelum dimuat. Beranda,
  katalog, dan muat awal halaman ini nol byte ExcelJS.
- **Layout editor-grade** (EditorChrome): rail aksi berkas/struktural,
  stage grid dominan, inspector sel/sheet, top bar zoom + fullscreen,
  status bar. Mobile: rail horizontal, inspector jadi sheet + dock,
  tab sheet terjangkau jempol di bawah grid.
- **Grid hidup**: header kolom A/B/C + nomor baris lengket, lebar
  kolom dan tinggi baris dari berkas, sel gabungan (merge) dirender
  span, gaya sel dirender (tebal/miring/warna font/isi/rata/format
  angka umum: ribuan, persen, mata uang, tanggal), seleksi sel dengan
  formula bar (alamat + isi mentah), sunting sebaris (klik dua kali /
  Enter / ketik), navigasi panah/Tab/Enter, undo/redo suntingan sel.
- **Rumus dipertahankan, tidak dihitung ulang** — dinyatakan terang:
  sel rumus menampilkan nilai tersimpan terakhir + penanda ƒx, formula
  bar menampilkan rumusnya, menyunting rumus menyimpan rumus baru
  tanpa hasil hitung, dan ekspor menyetel `fullCalcOnLoad` agar Excel/
  LibreOffice menghitung ulang saat berkas dibuka. Tidak ada mesin
  hitung palsu.
- **Struktural**: tab sheet (pindah, tambah, ganti nama, hapus dengan
  konfirmasi), tambah/hapus baris dan kolom di posisi seleksi,
  gaya dasar dari inspector (tebal, miring, warna isi, format angka).
  Referensi rumus sesudah sisip/hapus baris-kolom mengikuti perilaku
  ExcelJS dan dinyatakan bisa perlu diperiksa.
- **Batas berlabel**: berkas maks 20 MB; grid merender maks 300 baris
  × 60 kolom pertama per sheet (data di luar itu tetap utuh di berkas
  ekspor, dinyatakan di UI); .xls lama dan .xlsm bermakro ditolak
  berpesan; grafik, pivot, dan makro tidak dipertahankan ExcelJS —
  dinyatakan di UI + FAQ, bukan kegagalan diam-diam.
- **Contoh fiktif** dibuat lokal oleh ExcelJS sesudah lazy load
  (2 sheet, gaya, rumus SUM) agar pengguna pertama langsung melihat
  grid hidup tanpa berkas.
- Registry: input `file`, SEO/FAQ/howTo, cross-links ke excel-ke-json,
  csv-studio, word-ke-pdf, pdf-ke-excel; universal-drop XLSX menambah
  saran tool ini; gradien + glyph sendiri.

## 2. Pratinjau DOCX setia-layout (`pratinjau-docx`, Dokumen & PDF)

Gap yang diisi: word-ke-pdf bersifat semantik (layout bisa bergeser,
berlabel jujur). Tool ini merender DOCX mendekati tampilan Word
(halaman, margin, header/footer, tabel, gambar tertanam) untuk
memeriksa dokumen sebelum dikirim/dicetak, tanpa mengunggah.

- **Lazy**: docx-preview 0.4.1 (Apache-2.0) + jszip 3.10.2 (MIT)
  terpin exact, dynamic import saat berkas dibuka/contoh ditekan;
  ±51 KB gzip dinyatakan di layar mulai.
- **Kontainer terisolasi**: hasil render hanya hidup di kontainer
  pratinjau; sesudah render, elemen aktif (script/iframe/object/
  embed/form) dan atribut event dibuang, tautan `javascript:`
  dinetralkan, gambar/tautan eksternal tidak dimuat (CSP
  self+blob sudah memblokir; dinyatakan). Markup dokumen tidak pernah
  disuntikkan ke luar kontainer.
- **Layout editor-grade** (EditorChrome): rail berkas/cetak, stage
  halaman dominan dengan zoom (tombol + pas-lebar), inspector berisi
  info dokumen (halaman terdeteksi, perkiraan kata, ukuran), opsi
  render (header/footer, catatan kaki, halaman terpisah), dan batas
  kesetiaan. Mobile: halaman diskalakan pas lebar, dock sheet.
- **Cetak**: tombol cetak dengan CSS print yang hanya mencetak
  kontainer pratinjau.
- **Kejujuran fidelitas**: font yang tidak ada di perangkat diganti
  font sistem (metrik bisa bergeser), kolom koran/gambar melayang/
  SmartArt/equation kompleks bisa tidak persis; untuk PDF final
  setia penuh tetap ekspor dari Word — dan untuk konversi semantik ke
  PDF ada word-ke-pdf (cross-link dua arah di UI + registry).
- **Contoh fiktif**: DOCX minimal dibangkitkan lokal (OOXML sendiri
  di-zip JSZip) agar pratinjau langsung hidup tanpa berkas.
- Batas: maks 25 MB; .doc lama ditolak berpesan; validasi isi
  (magic ZIP + `word/document.xml`) sebelum render.
- Registry: input `file`, SEO/FAQ/howTo, cross-links word-ke-pdf,
  dokumen-ke-pdf-lanjutan, pdf-reader-annotator, generator-surat-resmi;
  universal-drop DOCX menambah saran; gradien + glyph sendiri.

## 3. Lisensi & gerbang akhir gelombang

- Teks lisensi exceljs (MIT), docx-preview (Apache-2.0), jszip (MIT)
  ke `public/licenses/`; `licenses.txt` dibangkitkan ulang saat build
  dan harus memuat ketiganya.
- Gerbang final seluruh Gelombang G: build penuh, suite tes penuh
  hijau (flaky reachability diulang sendiri bila perlu, dilaporkan
  jujur), sensus responsif semua halaman @390px 0 overflow,
  aritmetika dari dist (tool/kategori/sitemap/build), beranda nol
  wasm/chunk berat, CSP tidak berubah, screenshot desktop + mobile +
  fullscreen kedua tool ditinjau sebagai pengguna pertama.
- Commit lokal per unit Bahasa Indonesia; tanpa push/deploy.
