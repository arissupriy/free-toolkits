# Plan — Retrofit Pass Tool Lama (Kategori 1–6 + 12)

Audit: `~/workspace/research_notes/retrofit-pass-tool-lama-20261210/report.md`
· Delta: `docs/plans/retrofit-pass.md` (R-01..R-27)

Cakupan: 126 tool lama — A NO-TOUCH 45, B 68, C 13;
80 tool benar-benar di-retrofit (`sha256-hash` monumen,
R-21). Aritmetika situs **tidak berubah di sprint mana
pun: 179 tool / 13 kategori / sitemap 193 loc / build 194
halaman** (R-02, diasertikan tiap sprint dari dist).

Aturan mengikat semua sprint: interactive-first +
mobile-UX (sentuh ≥44px termasuk chip/handle, primer
≥52px bila bar aksi disentuh, gestur + alternatif
non-gestur berfungsi, tanpa hover, audit 390px terisi
0 meluber = lantai); lapisan presentasi saja — kontrak
Wasm/ftk1/ASVS/Unicode/indeks arsip beku (R-05); tanpa
penyimpanan baru, tanpa secret storage, redaksi default
termasking (R-06); fidelitas byte teks + perilaku >2MB
utuh (R-07); impor lazy tetap lazy, beranda/katalog
0-Wasm; commit lokal per sprint (pesan Indonesia, sesudah
verifikasi); push/deploy hanya milestone M1–M4 atas
persetujuan Aris (R-26). Skills per AGENTS.md repo:
incremental-implementation + frontend-ui-engineering +
impeccable untuk UI, test-driven-development,
browser-testing-with-devtools, ponytail sebagai sikap.

## RETRO-1 — Gelombang 0: lintasan sentuh kelas bersama (S; ±60 tool terangkat)
- CSS: `.btn` min-height 44px; `.btn-sm` diberi aturan
  (44px); `.dev-seg-btn`/`.dev-tool-btn`/`.text-example-btn`
  44px; kontrol GenericImageTool + PdfTool ≥44px (range →
  ThumbSlider); `.sec-matrix-wrap` konsisten (HAR/SBOM/
  lockfile); `.uni-cp-btn`, `.csp-chip-x`, ekspor/select
  screenshot-mockup. Tanpa perubahan perilaku (R-08).
- Verifikasi chip #119/#122 di CDP (R-24): ukur, tutup
  sebagai kedaluwarsa atau perbaiki override lokal.
- Gerbang: sensus penuh 0 meluber; screenshot terisi 390px
  ≥8 halaman wakil lintas kategori (2 kelas A + 1 tool
  Kategori 7–11 pemakai kelas sama); audit sentuh CDP
  kelas bersama; regresi Node penuh; aritmetika R-02.

## RETRO-2 — Gelombang 1.1: pratinjau hidup GenericImageTool (M; mekanisme 24 tool, 5 unggulan hidup)
- Thumbnail input; pratinjau debounce salinan diperkecil
  (canvas JS / RGBA Wasm) via WorkerPool + abort; adopsi
  FileQueue/ProgressCancel/ResultSummary; BA hidup 8 tool;
  restoreInput berplafon 32 MiB + setupBA + placeholder
  jujur (R-20). Unggulan hidup: image-compressor,
  image-filters, image-format-converter, png-compressor,
  batch-watermark.
- Gerbang: **matriks asap 24 konfigurasi** (semua tipe
  field × mode per-file/all × 3 rgbaInput): muat → ubah
  field → pratinjau berubah → Proses → unduhan valid;
  tes Node skala salinan/debounce/abort + restoreInput
  (≤32 MiB pulih BA, >32 MiB placeholder); regresi penuh;
  sensus; sentuh ≥44px terukur.

## RETRO-3 — Gelombang 1.2: paket PdfTool + PdfPageGrid (M; 7 tool)
- Bar BottomSheet lengket; sel ketuk-toggle semua mode;
  tombol grid ≥44px; drag.ts mengganti DnD HTML5;
  rotate-reorder tombol pindah ◀/▶ 44px; split-pdf
  ketuk-untuk-memotong + pita bagian + field teks lanjutan;
  unlock-pdf toggle + error inline; restore grid R-20;
  pesan batas terenkripsi jujur (R-23).
- Tool: merge-pdf, rotate-reorder-pdf, delete-pdf-pages,
  images-to-pdf, pdf-to-images, split-pdf, unlock-pdf.
- Gerbang: smoke CDP per tool (PDF uji: urut, putar,
  tandai, pisah ketuk, buka password salah/benar);
  drag-only = 0 (grep DnD HTML5 di page-grid); regresi;
  sensus; sentuh terukur. markdown-to-pdf tak disentuh.

## RETRO-4 — Gelombang 1.3: pohon JSON bersama + tokenizer (M; 8 tool)
- Komponen pohon lipat `src/components/dev/` (Preview/Raw,
  sorot per path, badge @attr/#text) + tokenizer sql/yaml/
  toml di highlightCode.
- Tool: json-format, json-schema-validator, json-to-go,
  json-to-ts-zod, json-xml, json-yaml, json-toml,
  sql-formatter.
- Gerbang: tes Node tokenizer + pemetaan path pohon;
  smoke per tool (pohon lipat/buka, error menyorot node,
  tabel field→tipe); diagnostik lama tetap berfungsi;
  regresi; sensus; sentuh ≥44px.

## RETRO-5 — Gelombang 1.4: ArchiveListing v2 (M bersama; 2 tool)
- Pohon folder lipat + filter nama + baris ≥44px; batang
  ukuran/rasio ZIP. Pengelompokan-ulang murni (R-12).
- Tool: tar-extractor-creator, zip-creator-extractor.
- Gerbang: tes Node pemetaan `data-entry-index` + keadaan
  nonaktif (zip-slip/terenkripsi/direktori/symlink)
  identik sebelum/sesudah pada fixture berbahaya;
  smoke pohon/filter/ekstrak; regresi; sensus.

## RETRO-6 — Gelombang 1.5: renderFindings berfilter (M; 19 tool pipeline, headers-audit inti)
- Chip filter keparahan + lipat-ke-judul di render.ts;
  ekspor tetap seluruh temuan (dinyatakan bila filter
  aktif); headers-audit matriks cakupan per-header.
- Gerbang: tes Node filter/lipat atas laporan fixture
  (hitungan per keparahan cocok; ekspor tak berubah oleh
  filter); smoke headers + 2 tool pipeline lain + 1 tool
  redaksi (nilai termasking tak terbuka oleh filter);
  regresi; sensus; chip ≥44px.
- **Milestone M1 sesudah RETRO-6** (R-26).

## RETRO-7 — Gelombang 2a: eliminasi C gambar (6 tool)
- exif-viewer, exif-stripper, ascii-art-generator (M);
  dpi-inspector, dpi-setter, image-to-base64 (S) — detail
  R-14.
- Gerbang: smoke per tool dengan berkas uji (EXIF ber-GPS,
  ASCII slider hidup, DPI kalkulator); auto-run terbukti
  tanpa tombol Proses; regresi; sensus; sentuh ≥44px.

## RETRO-8 — Gelombang 2b: eliminasi C PDF + sisa B PDF (7 tool)
- compress-pdf, pdf-page-numbers, pdf-extract-images,
  protect-pdf (C→hidup) + pdf-watermark, pdf-metadata,
  pdf-extract-text (B) — detail R-14. Password
  hanya-di-memori; batas terenkripsi R-23.
- Gerbang: smoke per tool (pratinjau DPI terlihat sebelum
  Proses; galeri gambar; meter password; watermark hidup;
  pane per halaman + cari); regresi; sensus. Kelas C
  tersisa = hanya sha256-hash (R-21).
- **Milestone M2 sesudah RETRO-8.**

## RETRO-9 — Gelombang 3: kripto B (9 tool)
- aes-gcm-encryptor, key-pair-generator,
  post-quantum-key-generator (label §8.2 diperbaiki),
  password-hash-generator, base-encoder-decoder,
  uuid-ulid-nanoid-generator, x509-csr-decoder,
  ssh-fingerprint-inspector (M), hmac-generator (S) —
  detail R-15. R-05/R-06 mengikat (ftk1 urai saja, tanpa
  storage, operasi lambat tombol-jalan).
- Gerbang: tes Node pengurai envelope/PHC/anatomi UUID;
  smoke per tool; grep storage di komponen yang disentuh
  = 0; regresi; sensus; sentuh ≥44px.

## RETRO-10 — Gelombang 3: teks B (6 tool, semua M)
- find-and-replace, remove-duplicate-lines,
  prefix-suffix-adder, string-escape-unescape,
  text-reverser, lorem-ipsum-generator — detail R-16,
  R-07 mengikat.
- Gerbang: tes Node rendering beranotasi (posisi mark,
  hitungan duplikat, token escape); smoke per tool;
  perilaku >2MB + seed deterministik terbukti; regresi;
  sensus.

## RETRO-11 — Gelombang 3: arsip/CSV/scanner B (7 tool)
- gzip-brotli-zstd-compressor, csv-column-extractor,
  csv-merger, qr-barcode-scanner (M); file-splitter-joiner,
  file-to-base64, file-type-detector (S) — detail R-17.
- Gerbang: tes Node visual ukuran/peta bagian/ekspansi;
  smoke CSV auto-refresh + scanner perangkat palsu
  (kamera hanya dari klik, zxing lazy); batasan perangkat
  asli dicatat; regresi; sensus.

## RETRO-12 — Gelombang 3: AppSec B (5 tool)
- cvss-v4-calculator, har-security-auditor,
  saml-xml-inspector, sbom-hygiene-auditor (M),
  lockfile-hygiene-inspector (S) — detail R-18; fondasi
  RETRO-6 dipakai, bukan dibangun ulang.
- Gerbang: tes Node vektor CVSS tak berubah oleh picker
  chip; smoke filter/baris-ketuk per tool; redaksi R-06;
  regresi; sensus; chip ≥44px.

## RETRO-13 — Gelombang 3: developer B sisa (4 tool)
- code-minifier-beautifier, cron-parser, curl-converter
  (M), html-entities (S) — detail R-18.
- Gerbang: tes Node rincian klausa/linimasa cron/inspektor
  KV memancarkan ulang kode setara; smoke per tool;
  regresi; sensus.

## RETRO-14 — Sisa gambar B-1 (6 tool)
- bulk-image-resizer, favicon-generator, base64-to-image,
  color-palette-extractor, png-transparency-bg (M),
  image-rotator (S) — detail R-19; mekanisme RETRO-2.
- Gerbang: smoke per tool (overlay dimensi, grid favicon
  ukuran asli, tempel Base64 hidup, palet hidup +
  ketuk-salin, checkerboard hidup, ketuk-putar ≥48px);
  matriks RETRO-2 tidak regresi (spot 6 konfigurasi);
  regresi; sensus.

## RETRO-15 — Sisa gambar B-2 (5 tool)
- image-splitter, sprite-slicer (overlay grid bersama),
  ico-to-png, png-to-ico, bmp-converter (S) — detail R-19.
- Gerbang: smoke overlay grid menggambar ulang per stepper
  + hitungan tile/frame; grid ICO auto-run; regresi;
  sensus.
- **Milestone M3 sesudah RETRO-15.**

## RETRO-16 — image-collage (L, sprint tersendiri)
- Pratinjau komposisi canvas hidup; urut thumbnail seret
  drag.ts + ketuk-tukar; kontrol BottomSheet mobile.
- Gerbang: smoke susun-ulang hidup per layout/gap/bg +
  urutan; ekspor resolusi penuh cocok pratinjau; regresi;
  sensus; sentuh ≥44px.

## RETRO-17 — sprite-sheet-generator (L, sprint tersendiri)
- Pratinjau sheet hidup + outline per frame + readout;
  urut frame seret + panah ketuk; padding ThumbSlider
  hidup.
- Gerbang: smoke sheet mengalir per padding/urutan;
  ekspor + metadata frame cocok; regresi; sensus.

## RETRO-18 — Gelombang 4: pengecualian mobile kelas A (5 tool)
- hex-viewer (waive R-22: Pointer Events + ketuk
  awal/akhir + keyboard + chip ≥44px), markdown-editor
  (toolbar ikon ≥44px aria-label Indonesia), image-cropper
  (handle ≥44px + field X/Y/W/H), qr-code-generator (bar
  pratinjau mini lengket mobile), pixelate-tool (mode
  wilayah persegi + undo usapan + kontrol ≥44px).
- Gerbang: smoke sentuh CDP per tool (seleksi rentang
  tanpa mouse; toolbar satu baris 390px; crop numerik
  tanpa seret; pratinjau QR terlihat saat mengetik;
  persegi pixelate + undo); regresi; sensus.

## RETRO-19 — Integrasi akhir
- Regresi Node penuh; sensus penuh 194×3 0 meluber; audit
  sentuh lintas cakupan; asersi R-02 (179/13/193/194),
  NO-TOUCH (diff kelas A hanya Gel. 0 + RETRO-18),
  gradien duplikat tak bertambah (R-25), pencarian wakil
  peringkat 0; cleanup ponytail; adendum kejujuran di
  docs/plans/retrofit-pass.md.
- **Milestone M4 sesudah RETRO-19** — pass tuntas.
- **SELESAI 2026-12-12**: seluruh asersi lulus (detail +
  hitungan tutup 80/80 + temuan chrome/cron di adendum
  RETRO-19 tasks/todo-retro.md; adendum penutup +
  batasan headless di docs/plans/retrofit-pass.md).
  Retrofit pass tuntas lokal; M4 (RETRO-16..19) siap
  diajukan ke Aris untuk push+deploy.
