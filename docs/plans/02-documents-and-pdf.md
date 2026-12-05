# Rencana Kategori 2 — Dokumen & PDF (Tool #21–#35)

Sumber konsep: `docs/concepts/kategori-2/spec.md` (spesifikasi produksi + panduan
anti-halusinasi dari Aris, 2026-12-05). Dokumen itu adalah Single Source of Truth
untuk API pdfcpu v0.16.4, jebakan-jebakannya, kontrak protokol TS↔Go, dan urutan
3 sprint. File ini hanya mencatat DELTA adaptasi ke sistem fee-toolkits.

## Delta adaptasi (mengikat)

1. **Brand tetap fee-toolkits.** Dokumen konsep memakai nama "LokalKit" —
   diabaikan, sesuai keputusan final Aris 2026-12-05. UI Bahasa Indonesia.
2. **Tanpa React.** `PdfPageGrid.tsx` / `PdfPasswordPrompt.tsx` pada konsep
   diimplementasikan sebagai komponen `.astro` + TypeScript vanilla, mengikuti
   pola komponen yang sudah ada (ToolLayout, ToolCard, JobDock).
3. **Guardrail ukuran khusus pdf-core.** pdfcpu terukur 7,6 MB wasm (merge saja,
   pengukuran kita 2026-12-05) — di atas target generik Go <5 MB. Sesuai §4A
   konsep: modul domain tunggal `pdf-core.<hash>.wasm` memakai gerbang khusus
   **< 20 MiB** (gagal build bila lewat), diunduh sekali, cache immutable,
   Brotli saat transit, hanya dimuat di halaman tool PDF. Beranda tetap 0 wasm.
4. **Versi pustaka wajib diverifikasi ke registry nyata** (npm / pkg.go.dev /
   sumber modul Go lokal), bukan dipercaya dari dokumen. Target konsep:
   pdfcpu v0.16.4, pdfjs-dist 6.5.438, marked 18.4.0, dompurify >= 3.5.0.
   Bila versi persis tidak ada, pakai rilis nyata terdekat dan catat selisihnya.
   Tanda tangan API pdfcpu diverifikasi dari source modul yang terunduh.
5. **CSP digabung, bukan diganti.** Tambahkan `'wasm-unsafe-eval'` di script-src
   dan `frame-src 'self' blob:` (untuk iframe cetak #35) ke `public/_headers`
   yang ada; jangan longgarkan direktif lain. `connect-src` tetap tanpa eksternal.
6. **Integrasi shell yang sudah ada:** entri registry `src/content/tools/*.json`
   (kategori baru "Dokumen & PDF" + gradien kategori di `src/lib/categories.ts`),
   ikon flat per tool di `src/lib/glyphs.ts` + warna khas di `TOOL_GRADIENTS`,
   indeks pencarian diperbarui otomatis (15 tool baru ikut terindeks), pekerjaan
   PDF mendaftar ke sistem jobs/JobDock sebisa pola yang ada mengizinkan.
7. **Kontrak & keamanan mengikuti konsep §4–§5 apa adanya:** 1 worker PDF FIFO,
   transferable ArrayBuffer, validasi magic bytes `%PDF-`, batas UI >50 MB,
   error code terstruktur (PASSWORD_REQUIRED memunculkan prompt sandi),
   konfigurasi pdfcpu stateless per job, OwnerPW guard untuk enkripsi.

## Versi terverifikasi di registry nyata (2026-12-05, Sprint PDF-1)

Semua versi konsep TERNYATA ADA PERSIS — tidak ada selisih:
pdfcpu **v0.16.4** (Go module proxy), pdfjs-dist **6.5.438** (npm, versi
terbaru), marked **18.4.0** (npm), dompurify **3.5.1** (npm, memenuhi >= 3.5.0).
Tanda tangan API diverifikasi dari source modul terunduh
(`~/go/pkg/mod/github.com/pdfcpu/pdfcpu@v0.16.4/pkg/api/`):
LoadConfiguration(ConfigurationOptions{Mode: ConfigurationModeStateless}),
MergeRaw, SplitRaw (mengembalikan []*PageSpan{From, Thru, Reader} — bukan
menulis file), Collect, Optimize(..., *ProgressOptions), ImportImages
(imp *pdfcpu.Import, PageDim dalam points), PageCount, serta sentinel
pdfcpu.ErrWrongPassword / pdfcpu.ErrEncrypted di pkg/pdfcpu/read.go.

## Delta 8 — Keputusan HYBRID engine (Aris, 2026-12-05, menggantikan pemetaan engine konsep §3)

Berdasarkan recon pasif kompetitor (jellykit.site: 60+ tool PDF, nol wasm,
pdf-lib ~0,4 MB sebagai shared chunk lazy), Aris memutuskan arsitektur hybrid:

- **pdf-lib (JS, lazy chunk bersama)** — operasi halaman: #21 Merge, #22 Split,
  #24 Rotate & Reorder, #25 Delete Pages, #26 Images to PDF, #28 Watermark,
  #29 Page Numbering, #32 Metadata (field InfoDict standar).
- **pdfcpu di pdf-core.wasm (Go standar)** — hanya yang pdf-lib tidak bisa:
  #23 Compress/Optimize, #30 Protect, #31 Unlock, #34 Extract Images.
  Dispatcher pdf-core Sprint PDF-1 hanya mengekspos aksi `optimize`.
- **pdfjs-dist** — #27 PDF to Images, #33 Extract Text, thumbnail.
- **marked + DOMPurify + print iframe** — #35 Markdown to PDF.

Konsekuensi terukur (Sprint PDF-1, terverifikasi harness Node + smoke):
pdf-core mentah 22,17 MiB (4 aksi) → 21,11 MiB (dispatcher optimize saja) →
**19,57 MiB setelah wasm-opt -Os** (lolos gerbang < 20 MiB) → **3,55 MiB
Brotli** saat transit. wasm-opt WAJIB memakai flag fitur eksplisit
(--enable-sign-ext --enable-mutable-globals --enable-nontrapping-float-to-int
--enable-bulk-memory): `--all-features` menghasilkan import section yang
ditolak V8 ("unknown import kind 0x7e") — modul rusak total. -Oz/-Os
berisiko OOM di VM build kecil; -Os lolos tipis di bawah batas memori.
pdf-lib 1.17.1 (npm, terverifikasi). pdf-lib tidak boleh masuk bundel
beranda/katalog — hanya chunk dinamis halaman tool PDF.

## Delta 9 — Gerbang pdf-core naik 20 → 21 MiB (keputusan Aris, 2026-12-05)

Sprint PDF-2 menambah aksi `extract-images` ke pdf-core; ukurannya naik
19,57 → **20,04 MiB** (21.013.794 byte), lewat gerbang 20 MiB sebesar
42.274 byte (0,2%). Perintah Aris: peras dulu, gerbang tidak berubah. Semua
upaya perasan GAGAL terukur: `-Os --converge` tidak selesai (dibunuh setelah
21 menit CPU penuh), `-Oz` OOM ketiga kalinya, pass `-Os` kedua hanya
−868 byte, duplicate-function-elimination −42 byte, strip-debug tidak punya
isi (total custom section 185 byte). Sisi Go: `pkg/api` pdfcpu monolitik —
tidak ada jalur API lebih sempit untuk ExtractImagesRaw; font Roboto
171 KB tertanam via `//go:embed` tidak bisa dibuang tanpa fork pdfcpu.
Section data 7,66 MB praktis tidak tersentuh Binaryen.

Keputusan Aris (2026-12-05, setelah klarifikasi ukuran): gerbang pdf-core
naik menjadi **21 MiB** (`wasm/tools/pdf-core/tool.json` → `"gateMiB": 21`).
Rasional: angka 20 MiB adalah margin aman buatan kita sendiri di bawah
batas keras Cloudflare Workers Static Assets **25 MiB** per file — bukan
batas platform. Biaya yang benar-benar dirasakan pengguna tidak berubah:
unduhan di jaringan adalah **Brotli 3,60 MiB**, sekali saja, lazy hanya di
tool pdfcpu, cache immutable; angka 20,04 MiB adalah ukuran terdekompresi
di memori. Beranda tetap 0 wasm. Margin ke batas keras Cloudflare kini
±4,96 MiB — Sprint PDF-3 (encrypt/decrypt) wajib mengukur ulang dan
melapor bila pertumbuhan di luar kewajaran.

## Urutan eksekusi (dari konsep §9)

- **Sprint PDF-1:** fondasi (go.mod + pdfcpu, pdfbridge config/error mapper,
  build-wasm gate 20 MiB, prepare-pdfjs, pdf-worker FIFO + client) +
  #21 Merge, #22 Split, #26 Images to PDF (pdf-lib, delta 8), #23 Compress
  (lossless pdfcpu + strong pdfjs→pdf-lib). Gerbang: Go native tests untuk
  handler pdfcpu sprint ini (optimize) + Node tests pdf-lib + build + smoke
  browser.
- **Sprint PDF-2:** PdfPageGrid bersama (thumbnail pdfjs) +
  #24 Rotate & Reorder, #25 Delete Pages, #27 PDF to Images,
  #33 Extract Text, #34 Extract Images.
- **Sprint PDF-3:** #28 Watermark, #29 Page Numbering, #30 Protect,
  #31 Unlock, #32 Metadata, #35 Markdown to PDF.

Deploy tetap per milestone (persetujuan Aris), bukan per sprint.

## Delta 10 — Penutupan Sprint PDF-3 (2026-12-05)

- **pdf-core final dengan encrypt/decrypt: 20,06 MiB** (21.033.670 byte)
  pasca wasm-opt `-Os`; Brotli 3,61 MiB. Gerbang 21 MiB (delta 9) terpenuhi
  dengan margin ±0,94 MiB — pertumbuhan dari Sprint PDF-2 hanya ±20 KB
  karena kode kripto pdfcpu sebagian besar sudah ter-link sejak awal.
- **#32 Metadata dikirim dengan field standar pdf-lib saja.** Properti
  kustom pdfcpu yang sempat disebut di todo TIDAK dikirim (tetap konsisten
  dengan pemetaan hybrid delta 8: #32 = pdf-lib).
- **#30 Protect menyertakan toggle izin** (cetak/salin/ubah) — pemetaan bit
  `model.Permissions` pdfcpu terbukti bersih dari source modul, jadi tidak
  perlu diturunkan ke AES-256 + sandi saja. Guard OwnerPW (konsep §2
  Trap 4): OwnerPW kosong → disalin dari UserPW, dan perilaku ini ditulis
  eksplisit di copy UI.
- Kategori 2 selesai: 15 tool #21–#35 seluruhnya terverifikasi (Go tests,
  Node pdf-lib 17/17, smoke CDP Sprint 1–3, 0 CSP, 0 request eksternal).
