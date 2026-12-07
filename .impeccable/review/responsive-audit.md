# Audit Responsive — Fase 1 (sebelum perbaikan)

Metode: CDP headless Chromium, dist/ disajikan lokal dengan _headers asli. Setiap halaman (beranda, 8 kategori, 117 tool, 404) diukur pada 360/390/768 px.
Metrik: overflow = documentElement.scrollWidth − lebar target. PENTING: pada emulasi mobile, Chrome MELEBARKAN layout viewport mengikuti konten yang meluber (innerWidth ikut membesar), jadi overflow harus diukur terhadap lebar target, bukan innerWidth — pengukuran naif scrollWidth−innerWidth menunjukkan 0 palsu.

Hasil awal: **61 dari 381 pemeriksaan meluber** (38 halaman unik: 23 halaman pada 390 px, 38 pada 360 px, 0 pada 768 px).

| Halaman | +360 | +390 |
|---|---:|---:|
| /tools/url-encoder/ | 325 | 295 |
| /tools/post-quantum-key-generator/ | 232 | 202 |
| /tools/tar-extractor-creator/ | 155 | 125 |
| /tools/aes-gcm-encryptor/ | 142 | 112 |
| /tools/code-minifier-beautifier/ | 134 | 103 |
| /tools/owasp-asvs-checklist/ | 128 | 99 |
| /tools/markdown-editor/ | 99 | 68 |
| /tools/password-hash-generator/ | 94 | 64 |
| / | 87 | 58 |
| /tools/sql-formatter/ | 77 | 47 |
| /tools/favicon-generator/ | 73 | 42 |
| /tools/key-pair-generator/ | 73 | 42 |
| /tools/zip-creator-extractor/ | 61 | 31 |
| /tools/protect-pdf/ | 50 | 20 |
| /tools/image-collage/ | 47 | 17 |
| /tools/batch-watermark/ | 46 | 16 |
| /tools/pdf-watermark/ | 46 | 16 |
| /tools/case-converter/ | 45 | 15 |
| /tools/whitespace-cleaner/ | 39 | 9 |
| /tools/bulk-image-resizer/ | 38 | 7 |
| /tools/text-to-binary-hex-morse/ | 38 | 7 |
| /tools/cvss-v4-calculator/ | 33 | 3 |
| /tools/split-pdf/ | 32 | 2 |
| /tools/email-auth/ | 14 | 0 |
| /tools/gzip-brotli-zstd-compressor/ | 1 | 0 |
| /tools/hash-generator/ | 3 | 0 |
| /tools/image-compressor/ | 20 | 0 |
| /tools/image-format-converter/ | 20 | 0 |
| /tools/image-splitter/ | 16 | 0 |
| /tools/images-to-pdf/ | 17 | 0 |
| /tools/markdown-to-pdf/ | 4 | 0 |
| /tools/oauth-pkce-inspector/ | 23 | 0 |
| /tools/pdf-page-numbers/ | 13 | 0 |
| /tools/sprite-sheet-generator/ | 28 | 0 |
| /tools/sprite-slicer/ | 16 | 0 |
| /tools/unicode-inspector/ | 25 | 0 |
| /tools/unlock-pdf/ | 12 | 0 |
| /tools/webserver-audit/ | 9 | 0 |

## Kelompok akar masalah (dari probe elemen pelanggar + biseksi DOM)

1. **Grid blowout (dominan)** — item grid min-width:auto tidak bisa menyusut di bawah min-content: .dev-grid > section (tool developer & kripto: url-encoder +295, code-minifier +103, sql-formatter +47, aes-gcm +112, key-pair +42, password-hash +64), .imgtool > * (tool gambar/PDF: fieldset.fields, ul.queue, .outputs), .asvs-layout, .sec-diff. Konten pemicu min-content besar: .dev-result>pre white-space:pre, tabel, baris file.
2. **Atribut hidden kalah oleh display:flex** — .dev-result{display:flex} mengalahkan [hidden] UA (CSS unlayered mengalahkan preflight Tailwind ber-layer), jadi kotak hasil "tersembunyi" ikut mengisi min-content.
3. **Kontrol intrinsik lebar** — select.field-select mengikuti opsi terpanjang (post-quantum +202: opsi skema PQ panjang), input teks/range pada baris .field tool gambar (batch-watermark +16, bulk-image-resizer +7, image-collage +17, favicon-generator +42).
4. **Baris flex tanpa wrap** — baris tombol ekspor ASVS (owasp-asvs-checklist +99), baris daftar peringkat beranda (+58: li/article flex tanpa min-w-0 pada teks).
5. **Antrean file ZIP/TAR** — zip-creator-extractor +31, tar-extractor-creator +125 (komponen files: daftar entri/queue dengan nama file panjang).
6. **markdown-editor +68** — grid editor/pratinjau (kelas dev/markdown sendiri, dibiseksi saat perbaikan).

## Temuan tambahan Fase 1 (inspeksi visual 390px)

7. **Workspace ASVS tidak pernah terlihat di mobile** — RevealObserver memakai
   IntersectionObserver threshold 0.12; section workspace ASVS setinggi 8.807px
   pada lebar 390px sehingga fraksi terlihat maksimum 0,096 < 0,12: elemen
   [data-reveal] tidak pernah mendapat kelas .in (opacity tetap 0 di semua
   posisi scroll; terverifikasi via probe CDP). Bug shell bersama, bukan per tool.
8. **Search Pill TopBar terjepit** — pada 390px placeholder terpotong menjadi
   "Cari to" karena ikon pin + lonceng + tema memakan lebar; ikon pin duplikat
   dengan tab "Disematkan" pada bottom nav.

## Perbaikan yang diterapkan (Fase 2)

Bersama (shell/CSS global):
- `[hidden] { display: none !important; }` — memulihkan semantik hidden yang
  kalah oleh display:flex komponen (akar masalah #2).
- `.dev-grid > * { min-width: 0 }`, `.imgtool > *`, `.pdftool > *`, `.mdtool > *`,
  `.md-grid > *`, `.md-pane > *`, `.outputs > *`, `.asvs-layout > *` min-width:0;
  `.sec-diff` memakai minmax(0,1fr) — memutus rantai min-content grid blowout.
- `.dev-seg { flex-wrap: wrap }` — toolbar segmen (markdown-editor, email-auth,
  text-to-binary, webserver-audit) membungkus, bukan melebar.
- `.field-select { max-width: 100% }` + `.dev-field label/input min-width:0` —
  select opsi panjang (post-quantum) menyusut mengikuti wadah.
- `.sec-matrix-wrap { overflow-x: auto }` — tabel ukuran PQ dibungkus scroller.
- RevealObserver: threshold 0.12 -> threshold 0 + rootMargin -8% bawah
  (memperbaiki temuan #7 tanpa mengubah nuansa fade-rise elemen normal).
- SiteNav: ikon pin disembunyikan <=560px (memperbaiki temuan #8; fungsi tetap
  ada di bottom nav & desktop).
- index.astro: tiga grid beranda mendapat basis `grid-cols-1`
  (minmax(0,1fr)) — kolom implisit tidak lagi berukuran max-content.

Per komponen:
- GenericImageTool & PdfTool: `.field` flex-wrap + kontrol min-width:0/
  max-width:100%; antrean file: nama file ellipsis, status flex-shrink:0.
- AsvsChecklistTool: baris tombol ekspor flex-wrap.
- CvssCalculatorTool: baris tombol salin flex-wrap.
- PostQuantumTool: baris Base64/Hex/Salin/Unduh flex-wrap.
- MarkdownPdfTool: tabel pratinjau display:block + overflow-x:auto.
- ToolLayout: restruktur — judul + SATU baris deskripsi (kalimat pertama,
  truncate) + badge ringkas, lalu workspace (data-workspace); deskripsi
  lengkap utuh di section "Tentang tool ini" DI BAWAH workspace, diikuti
  Alat Terkait dan Cara pakai. Meta/JSON-LD tidak berubah; tepat 1 H1.
- CommandPalette + SiteNav: event `free:open-palette` — klik Search Pill,
  tombol Cari bottom nav, dan pintasan "/" membuka palette yang sama;
  fokus input sinkron dalam handler klik (keyboard mobile terbuka);
  Cmd/Ctrl+K & ESC tidak berubah.

## Hasil akhir

- Sensus ulang penuh (360/390/768, 381 pemeriksaan): **0 halaman meluber**
  (dari 61 pemeriksaan meluber / 38 halaman unik).
- Gerbang permanen: `tests/responsive-audit.mjs` (exit 1 bila meluber;
  terverifikasi dua arah: lolos pada dist bersih, gagal pada div 900px
  sintetis) + baris Definition of Done di AGENTS.md.
- Verifikasi CDP palette & layout: 11/11 PASS (klik TopBar, tombol Cari
  mobile, Ctrl+K, ESC, filter+Enter navigasi, workspace mulai di
  viewport pertama 390px = top 482px, deskripsi lengkap di bawah workspace).
- Keadaan pasca-interaksi (sampel terisi) pada json-format, hash-generator,
  markdown-table-generator, aes-gcm-encryptor: scrollWidth tetap 390.
- Suite Node: 295/295 lulus. Build: 127 halaman, sitemap 126 loc (tidak berubah).
- Tanpa `overflow-x:hidden` global pada html/body — semua perbaikan pada
  penyebabnya; scroller internal hanya di tempat yang memang dirancang
  menggulir (chips, shelf, tabel matriks, pratinjau markdown).
