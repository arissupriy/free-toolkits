# Gelombang G-poles chunk 4 (final): hasil terukur

Tanggal: 19 Desember 2026 malam WIB. Konsep:
`docs/konsep-gelombang-g-chunk4-20261219.md`. Ide riset Jellykit
§10.2.9/10.2.10, gerbang probe A2/A3; implementasi sendiri.

## Yang dibangun

1. **Editor Excel XLSX** (`/tools/editor-excel-xlsx/`, Dokumen & PDF):
   ExcelJS 4.4.0 (MIT, terpin exact) hanya dynamic import saat
   berkas/contoh dibuka — chunk dist gzip **254.193 B** (probe esbuild
   269.871 B), nol byte di muat awal halaman/beranda/katalog.
   EditorChrome + fullscreen: rail, grid dominan (tab sheet, formula
   bar, gaya sel dirender, merge span, lebar kolom, navigasi keyboard,
   sunting sebaris, undo/redo sel), inspector sel/sheet/batas, status
   bar. Rumus dipertahankan **tanpa hitung ulang** (nilai tersimpan +
   penanda ƒx; ekspor `fullCalcOnLoad`), grafik/pivot/makro tidak
   dipertahankan — semuanya dinyatakan di UI/FAQ. Batas 20 MB, render
   300×60 berlabel, .xls/.xlsm ditolak berpesan. Contoh fiktif 2 sheet
   berumus dibuat lokal.
2. **Pratinjau DOCX** (`/tools/pratinjau-docx/`, Dokumen & PDF):
   docx-preview 0.4.1 (Apache-2.0) + jszip 3.10.2 (MIT) terpin exact,
   dynamic import saat berkas/contoh dibuka — chunk dist gzip
   **20.372 + 28.062 B**. EditorChrome + fullscreen, stage halaman,
   zoom pas-lebar/1:1, cetak khusus dokumen, opsi header-footer/
   catatan kaki/pisah halaman, inspector info + batas kesetiaan.
   Kontainer terisolasi: elemen aktif + atribut event dibuang sesudah
   render, tautan `javascript:` dinetralkan, gambar eksternal tidak
   dimuat. Contoh surat fiktif dibangkitkan lokal (OOXML sendiri).
   Batas 25 MB, .doc ditolak, validasi isi sebelum render.
3. Lisensi ketiganya di `public/licenses/`; `licenses.txt` agregat
   memuat exceljs/docx-preview/jszip + tautan teksnya. Registry kedua
   tool: input `file`, SEO/FAQ/howTo, cross-links, gradien + glyph,
   saran universal-drop XLSX/DOCX; angka semua dinamis dari registry.

## Gerbang akhir seluruh Gelombang G (terukur 19 Des 2026)

- Build penuh: `build-wasm.mjs --force` (14 modul, 1.352,6 dtk) +
  `npm run build` hijau, **405 halaman** (404 index + 404.html).
- Suite penuh `node --test tests/*.test.mjs`: **2.838/2.838 pass,
  0 fail** (sekali jalan, tanpa flaky reachability kali ini).
- Sensus responsif penuh @390px: **405 pemeriksaan, 0 meluber**.
- Aritmetika dari dist: **377 tool** (registry = halaman dist),
  **18 kategori**, sitemap **404 URL** = 1 beranda + 1 mega-indeks
  /tools/ + 18 kategori + 377 tool + 7 informasi
  (tentang/kontak/faq/privasi/pusat-privasi/syarat/benchmark).
- Beranda: 0 referensi `.wasm`, hanya chunk shell; chunk
  ExcelJS/docx-preview hanya dirujuk script tool masing-masing.
- CSP tidak berubah (`public/_headers` tanpa diff); kedua tool diuji
  di Chromium headless dengan header produksi persis: contoh, sunting
  sel, tambah sheet, ekspor XLSX, render DOCX, fullscreen — 0 console
  error. Screenshot desktop + mobile + fullscreen + dark ditinjau
  sebagai pengguna pertama (fit-width DOCX mobile dan dimensi grid
  XLSX diperbaiki dari temuan screenshot).

## UNVERIFIED

- Kesetiaan roundtrip ExcelJS pada workbook nyata kompleks
  (grafik/pivot/conditional formatting) dan render docx-preview pada
  dokumen kompleks nyata (tabel bersarang, footnote, gambar melayang)
  — probe + contoh membuktikan jalur dasar; batasnya dinyatakan di UI.
- Kerentanan pohon dependensi ExcelJS (`npm audit` 403 dari VM ini,
  sama seperti catatan probe).
- Perangkat nyata: sentuh/pinch, fullscreen iPhone Safari, cetak
  nyata dari pratinjau DOCX, Safari/Firefox.
- Push/deploy belum dilakukan — menunggu milestone Aris.
