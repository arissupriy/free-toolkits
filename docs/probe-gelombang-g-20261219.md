# Probe Gelombang G-poles (chunk 1): offline per tool, ExcelJS, docx-preview

Tanggal: 19 Desember 2026 malam WIB. Konteks: riset Jellykit §10.2.3
(offline per tool), §10.2.9 (XLSX editor, bersyarat probe), §10.2.10
(DOCX preview setia-layout, bersyarat probe). Ide saja; implementasi
sendiri. **Tidak ada paket yang dipasang ke `package.json` di chunk
ini** — versi terpin di bawah untuk chunk 4 bila gerbang dinyatakan
lolos. Semua angka diukur nyata (dist live 375 tool / HEAD `62df2fd`,
tarball npm resmi, bundle esbuild platform browser minify, uji
Chromium headless dengan CSP produksi persis), bukan estimasi.

## A1. Precache offline per tool

Keadaan sekarang: `public/sw.js` (v4) hanya pra-cache `/` saat
install; halaman network-first + fallback cache, `/_astro/*`
cache-first, `/wasm/*`/ikon/font/manifest stale-while-revalidate.
Jadi hanya halaman yang pernah dibuka yang tersedia offline, tanpa
affordance. `public/manifest.webmanifest` sudah standalone + ikon
192/512/maskable (syarat install PWA terpenuhi dari sisi manifest;
prompt install belum ada UI-nya).

Metode ukur: untuk tiap halaman tool di `dist/`, closure aset
`/_astro/*` dirujuk HTML lalu diikuti transitif lewat referensi
nama berkas di dalam chunk JS/CSS (termasuk chunk dinamis/lazy —
memang harus ikut agar tool benar-benar jalan offline), ditambah
HTML-nya. Ukuran gzip level 9. Catatan jujur: pemindaian string
bisa menyertakan sedikit referensi mati (false positive), jadi
angka ini batas atas yang aman; transfer nyata Cloudflare memakai
Brotli (lebih kecil dari gzip), tetapi penyimpanan Cache Storage
mendekati ukuran mentah (raw), bukan gzip.

| Sampel | HTML gzip | Closure `_astro` gzip | Total gzip | Inkremental di luar shell beranda |
|---|---:|---:|---:|---:|
| Beranda (`/`) | 119.341 B | 81.664 B (16 berkas) | 201.005 B | — (shell bersama) |
| photo-editor | 18.011 B | 93.173 B (21) | 111.184 B | 15.857 B (7 berkas) |
| kalkulator-ppn | 17.471 B | 79.367 B (17) | 96.838 B | 2.051 B (3) |
| json-format | 15.376 B | 88.249 B (20) | 103.625 B | 10.933 B (6) |
| sha256-hash | 15.966 B | 78.808 B (17) | 94.774 B | 1.492 B (3) |
| excel-ke-json | 17.690 B | 126.268 B (24) | 143.958 B | 48.952 B (10) |
| csv-studio | 19.076 B | 139.068 B (27) | 158.144 B | 61.752 B (13) |
| image-compressor | 17.396 B | 136.669 B (29) | 154.065 B | 59.353 B (15) |
| pdf-reader-annotator | 18.007 B | 402.477 B (24) | 420.484 B | 325.161 B (10) |
| word-ke-pdf | 18.764 B | 491.743 B (29) | 510.507 B | 414.427 B (15) |

Distribusi 375 halaman tool (HTML + closure, gzip): minimum
94.774 B (sha256-hash), p25 108.639 B, **median 120.889 B**, p75
424.222 B, p90 718.067 B, maksimum 1.206.358 B (diagram-mermaid).
Lonjakan p75 ke atas adalah tool ber-library berat (pdf.js,
mammoth, mermaid, editor studio) — bukan shell-nya: shell bersama
±82 KB gzip dan sudah ter-cache begitu pengguna membuka halaman
mana pun, jadi biaya inkremental menyimpan satu tool tipikal hanya
HTML (±16–19 KB gzip) + chunk khas tool (1,5–62 KB gzip pada
sampel non-berat).

Yang **tidak** termasuk angka di atas dan wajib diperlakukan
eksplisit (jangan pernah diprecache diam-diam):

- **Wasm** (`dist/wasm/`, 87 MB total): per modul gzip 82.707 B
  (img-lite) dan 83.226 B (sha256-hash) sampai 5.280.128 B
  (pdf-core, raw 21.033.671 B) dan 5.626.771 B (dev-openapi, raw
  25.274.003 B); img-pro 1.063.975 B, crypto-lite 602.930 B,
  text-lite 266.593 B, sec-lite 366.190 B. Modul dirujuk lewat
  nama logis di chunk + `src/generated/wasm-manifest.json`, jadi
  daftar precache per tool harus memetakan modul dari registry/
  manifest, bukan menebak dari HTML.
- **Vendor runtime** di `public/`: tesseract 16.023.305 B raw,
  ort 14.927.315 B, models 4.807.450 B, pdfjs 3.237.708 B, heic
  3.224.697 B, wawoff2 1.273.013 B, libarchive 1.141.954 B,
  sqlite 753.842 B. Hanya tool pemakainya yang boleh
  memprecache-nya, dengan ukuran ditampilkan.
- **Bersama**: katalog.json 215.509 B raw / 52.260 B gzip (perlu
  untuk pencarian offline), fonts 252.343 B raw / 237.864 B gzip
  (12 berkas; subset yang benar-benar dipakai halaman lebih
  kecil), icons 80.387 B raw / 77.502 B gzip, sw.js 4.439 B,
  manifest 580 B, favicon 383 B.

Kesimpulan gerbang offline: **layak dibangun per tool eksplisit**
(chunk berikutnya): tombol "Simpan tool ini untuk offline"
memprecache HTML + closure chunk-nya (median ±121 KB gzip,
inkremental jauh lebih kecil sesudah shell ter-cache), menampilkan
ukuran sebelum menyimpan, dan untuk tool wasm/vendor berat
menampilkan ukuran modulnya dan meminta konfirmasi — atau menolak
di atas ambang yang dinyatakan. Precache agresif semua tool
ditolak: dist total 195 MB.

## A2. ExcelJS (XLSX viewer/editor multi-sheet, §10.2.9)

| Aspek | Hasil ukur |
|---|---|
| Paket | `exceljs@4.4.0` (versi terbaru di registry saat probe; terpin exact untuk chunk 4) |
| Lisensi | MIT (Guyon Roche), teks di tarball `LICENSE` |
| Ukuran | `dist/exceljs.min.js` 947.702 B, gzip 256.376 B. Bundle esbuild browser dari `import ExcelJS from 'exceljs'` (minify, ESM): 946.962 B, **gzip 269.871 B** |
| Dependensi | 9 langsung (tmp, uuid, dayjs, jszip, saxes, archiver, fast-csv, unzipper, readable-stream); instalasi probe di /tmp menarik 194 paket / 51 MB node_modules (sebagian Node-only: archiver/unzipper/tmp — tidak masuk bundle browser, tetapi masuk package-lock & permukaan audit) |
| CSP | Lolos uji nyata: bundle diimpor + roundtrip tulis/baca XLSX (A1 "Halo", B1 42, 6.391 B) di Chromium headless dengan CSP produksi persis (`script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'`, tanpa `unsafe-eval`), 0 console error. `Function("return this")` di bundle bersifat kondisional short-circuit (global terdeteksi lebih dulu di browser) dan terbukti tidak dieksekusi; tidak ada `eval(`, fetch, Worker, atau URL eksternal yang dimuat (URL di bundle hanya namespace XML/dokumentasi) |
| Lazy | Layak hanya sebagai dynamic import saat pengguna pertama membuka berkas XLSX di halaman editornya; beranda/katalog nol byte. Preseden chunk lazy terbesar kita sekarang: prettier-worker gzip 548.788 B, graphviz-worker 642.418 B — ExcelJS di bawah keduanya |
| Alternatif yang sudah terpasang | read-excel-file 9.3.27 + write-excel-file 4.1.13 (MIT) sudah lazy di excel-ke-json: chunk browser-nya total ±40 KB gzip. Tetapi pasangan itu membaca nilai lalu menulis workbook baru — gaya, rumus, dan struktur multi-sheet asli hilang. Untuk edit sel + ekspor XLSX kembali yang setia, itu bukan pengganti; untuk sekadar nilai, csv-studio/excel-ke-json sudah menutupnya |

Keputusan gerbang: **lolos bersyarat** untuk chunk 4 — pin exact
`exceljs@4.4.0`, dynamic import hanya saat berkas XLSX dibuka
(bukan saat halaman dimuat), teks lisensi MIT ke `public/licenses/`,
dan nyatakan ukuran unduhan ±270 KB gzip di UI sebelum memuat.
Risiko yang dicatat: pohon dependensi besar (194 paket) dan
`npm audit` tidak bisa diverifikasi dari VM ini (registry menolak
POST audit, 403 policy) — status kerentanan dependensi UNVERIFIED.

## A3. docx-preview (DOCX preview setia-layout, §10.2.10)

| Aspek | Hasil ukur |
|---|---|
| Paket | `docx-preview@0.4.1` (terbaru saat probe; terpin exact untuk chunk 4), dependensi tunggal `jszip >=3.0.0` (ter-resolve 3.10.2 di probe; pin jszip exact bila dipasang agar tidak melayang) |
| Lisensi | Apache-2.0 (Volodymyr Baydalka); JSZip dual `(MIT OR GPL-3.0-or-later)` — ambil jalur MIT, teks lisensi keduanya ke `public/licenses/` |
| Ukuran | `dist/docx-preview.min.js` 75.527 B, gzip 20.664 B; jszip.min.js 97.630 B, gzip 28.312 B. Bundle esbuild browser `export { renderAsync }` (termasuk JSZip): 175.073 B, **gzip 50.919 B** |
| CSP | Lolos uji nyata: `renderAsync` atas DOCX contoh (dibuat lokal dengan paket `docx` kita) di Chromium headless CSP produksi persis — teks ter-render, HTML hasil 7.121 B, 0 console error. Ia menyuntik `<style>` (diizinkan `style-src 'unsafe-inline'` yang sudah ada) dan memakai `innerHTML` + `createObjectURL` untuk gambar tertanam (`img-src blob:` sudah diizinkan); tidak ada `eval(`/fetch/Worker. Catatan keamanan chunk 4: HTML hasil render berasal dari berkas pengguna — render di kontainer terisolasi dan jangan pernah menyuntikkan markup mentah dari dokumen ke luar kontainer itu; hyperlink/gambar eksternal di dalam DOCX harus tetap tidak dimuat (CSP `img-src`/`connect-src` self+blob sudah memblokirnya) |
| Lazy | Dynamic import saat berkas DOCX dibuka; ±51 KB gzip sebanding uPlot-plus, jauh di bawah ExcelJS |
| Alternatif | mammoth 1.13.1 (BSD-2-Clause) yang sudah terpasang bersifat semantik (word-ke-pdf, berlabel jujur), bukan setia-layout — docx-preview mengisi gap visualnya, bukan menggantikan mammoth |

Keputusan gerbang: **lolos** untuk chunk 4 — pin exact
`docx-preview@0.4.1` (+ `jszip@3.10.2` exact sebagai dependensi
langsung agar terkunci), dynamic import saat berkas dibuka, lisensi
Apache-2.0 + MIT (JSZip) ke `public/licenses/`.

## UNVERIFIED probe ini

- Perilaku precache nyata di perangkat (kuota Cache Storage
  Safari/iOS, eviction) dan prompt install (`beforeinstallprompt`
  tidak ada di Safari) — perlu uji perangkat nyata Aris.
- Ukuran chunk final ExcelJS/docx-preview sesudah bundling
  Astro/Vite sungguhan (probe memakai esbuild; selisih kecil
  mungkin) — ukur ulang di chunk 4 sesudah build.
- Kerentanan dependensi ExcelJS (npm audit 403 dari VM ini).
- Kesetiaan render docx-preview pada dokumen kompleks nyata
  (tabel bersarang, header/footer, footnote) dan kesetiaan
  roundtrip ExcelJS pada berkas berumus/bergaya nyata — probe
  hanya membuktikan jalur dasar + CSP.
- Closure precache dari pemindaian string adalah batas atas;
  daftar final per tool di chunk implementasi harus dibangkitkan
  dari manifest build, bukan pemindaian ini.
