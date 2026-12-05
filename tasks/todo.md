# Task List: Kategori 1 — Gambar & Grafik

Format per planning-and-task-breakdown. Centang hanya setelah verifikasi lolos.

## Sprint 1: Fondasi & Core Infrastructure

## Task 1: Build script content-hash + wasm manifest

**Description:** build-wasm.mjs menghasilkan nama file ber-hash konten untuk modul
domain dan menulis src/generated/wasm-manifest.json; tool single-file lama tetap jalan.

**Acceptance criteria:**
- [x] `npm run build:wasm` menghasilkan img-lite.<hash>.wasm dan img-pro.<hash>.wasm (stub kosong dulu boleh)
- [x] wasm-manifest.json memetakan nama logis -> nama file ber-hash
- [x] Ukuran tiap modul tercetak; warning jika img-lite > 400 KB atau img-pro > 4 MB

**Verification:**
- [x] Build sukses: `npm run build`
- [x] Manual: ubah satu handler Go, hash berubah; tidak ubah apa pun, hash tetap

**Dependencies:** None
**Files likely touched:** scripts/build-wasm.mjs, src/generated/wasm-manifest.json, src/lib/wasm-client.ts
**Estimated scope:** Medium

## Task 2: Bridge dispatcher untuk modul domain

**Description:** Tambahkan mode dispatcher di wasm/pkg/bridge: RegisterDispatcher(map
toolName -> Handler) yang memasang __imgLiteExec/__imgProExec sesuai modul.

**Acceptance criteria:**
- [x] wasmRun single-tool lama tidak berubah perilakunya (sha256-hash dan json-format tetap lolos tes Node)
- [x] Dispatcher mengembalikan WasmResult error yang jelas untuk toolName tidak dikenal

**Verification:**
- [x] Tes Node: panggil dispatcher dengan tool terdaftar dan tidak terdaftar

**Dependencies:** Task 1
**Files likely touched:** wasm/pkg/bridge/bridge.go, wasm/tools/img-lite/main.go, wasm/tools/img-pro/main.go
**Estimated scope:** Medium

## Task 3: WorkerPool + protokol ImageJob

**Description:** src/lib/image-pipeline/: ImageJobRequest/ImageJobResponse, WorkerPool
bounded dengan jobId + ABORT, PROGRESS events, Transferable di semua jalur.

**Acceptance criteria:**
- [x] Konkurensi tidak pernah melewati batas pool (uji dengan 6 job paralel)
- [x] ABORT menghentikan job yang sedang antre tanpa mematikan pool
- [x] Error dari worker sampai ke UI sebagai ERROR {code, message}

**Verification:**
- [x] Build sukses; demo job dummy end-to-end di halaman uji/dev

**Dependencies:** Task 2
**Files likely touched:** src/lib/image-pipeline/*.ts, src/workers/image-worker.ts
**Estimated scope:** Medium

## Task 4: UniversalDropzone + PrivacyBadge + CSP

**Description:** Komponen dropzone bersama (drag-drop, paste Ctrl+V, folder drop,
validasi magic bytes) dan PrivacyBadge; tambahkan CSP ketat ke public/_headers.

**Acceptance criteria:**
- [x] File dengan ekstensi palsu (magic bytes tidak cocok) ditolak dengan pesan jelas
- [x] Paste gambar dari clipboard berfungsi
- [x] _headers memuat CSP connect-src 'self' blob: data:; dan situs tetap berfungsi penuh lokal

**Verification:**
- [x] `npx wrangler dev` + cek manual paste/drop + Network tab bersih dari request keluar

**Dependencies:** None
**Files likely touched:** src/components/ui/UniversalDropzone.astro, src/components/ui/PrivacyBadge.astro, public/_headers
**Estimated scope:** Medium

## Task 5: Tool verifikasi #5 EXIF Stripper (TinyGo, img-lite)

**Description:** Parser JPEG APP1/PNG eXIf + lossless strip tanpa re-encode piksel;
output JSON metadata + file bersih. UI memakai UniversalDropzone + BatchQueueBar sederhana.

**Acceptance criteria:**
- [x] JPEG ber-EXIF GPS: metadata terbaca, file hasil tidak mengandung segmen EXIF, piksel identik (hash piksel sama)
- [x] File tanpa EXIF diproses tanpa error

**Verification:**
- [x] Tes Node pada fixture JPEG ber-EXIF; build sukses; ukuran img-lite < 400 KB

**Dependencies:** Task 2, Task 3, Task 4
**Files likely touched:** wasm/tools/img-lite/exif.go, src/components/tools/ExifTool.astro, src/content/tools/exif-stripper.json
**Estimated scope:** Medium

## Task 6: Tool verifikasi #2 Bulk Image Resizer (Go, img-pro)

**Description:** Decode PNG/JPEG di Go, resize Lanczos3, aspect-lock, output PNG/JPEG
+ ZIP untuk batch. (Encode WebP/AVIF lewat Canvas menyusul di #1/#4 Sprint 2.)

**Acceptance criteria:**
- [x] Resize 4000x3000 -> lebar 800 menjaga rasio; hasil tajam (tidak ada artefak bilinear kasar)
- [x] Batch 3 file menghasilkan ZIP berisi 3 file bernama benar

**Verification:**
- [x] Tes Node pada fixture PNG; build sukses; ukuran img-pro < 4 MB

**Dependencies:** Task 2, Task 3, Task 4
**Files likely touched:** wasm/tools/img-pro/resize.go, wasm/tools/img-pro/zip.go, src/components/tools/ImageResizerTool.astro, src/content/tools/bulk-image-resizer.json
**Estimated scope:** Medium

## Task 7: Tool verifikasi #11 Image Rotator & Flipper (JS murni)

**Description:** Rotasi 90/180/270 + flip H/V via OffscreenCanvas di worker JS,
tanpa wasm; batch + ZIP memakai zip.go dari Task 6 bila banyak file.

**Acceptance criteria:**
- [x] Rotasi 90 derajat menukar lebar/tinggi dengan benar pada PNG dan JPEG
- [x] Tidak ada unduhan .wasm sama sekali di Network tab untuk tool ini

**Verification:**
- [x] Manual di wrangler dev + cek Network tab; build sukses

**Dependencies:** Task 3, Task 4
**Files likely touched:** src/components/tools/ImageRotatorTool.astro, src/lib/image-pipeline/canvas-ops.ts, src/content/tools/image-rotator.json
**Estimated scope:** Small

## Checkpoint: Sprint 1

- [x] Semua tes Node + build lolos
- [x] Tiga engine (JS, TinyGo, Go) masing-masing terbukti end-to-end lewat WorkerPool
- [x] Review dengan Aris sebelum Sprint 2

## Sprint 2: High-Traffic SEO Tools

- [x] Task 8: #1 Image Compressor (Hybrid: quantization Go + re-encode Canvas, BeforeAfterSlider)
- [x] Task 9: #4 Image Format Converter (Hybrid, batch + ZIP)
- [x] Task 10: #6 Favicon & App Icon Pack Generator (Go: .ico multi-size + webmanifest + ZIP)
- [x] Task 11: #18 ICO <-> PNG Converter (Go)
- [x] Task 12: #19 Image DPI Inspector (TinyGo, lossless DPI override)

## Checkpoint: Sprint 2

- [x] Build + tes lolos; ukuran kedua modul wasm masih di dalam target
- [x] Review dengan Aris sebelum Sprint 3

## Sprint 3: Interactive Canvas & Creator Tools

- [x] Task 13: #3 Image Cropper & Presets (CanvasViewport)
- [x] Task 14: #7 Batch Watermark Adder (Go; putuskan font embedded vs bitmap)
- [x] Task 15: #10 Image Filters & Adjustments (Go convolution + LUT, live preview)
- [x] Task 16: #12 Image Splitter / Grid Maker (JS + ZIP Go)
- [x] Task 17: #13 Image Collage & Merger (JS layout engine)
- [x] Task 18: #14 Pixelate / Blur Sensor (JS brush mask)
- [x] Task 19: #20 Screenshot Mockup Frame Generator (JS compositor)

## Checkpoint: Sprint 3

- [x] Alat interaktif lolos uji zoom/pan + checkerboard di CanvasViewport
- [x] Review dengan Aris sebelum Sprint 4

## Sprint 4: Developer & Utility Image Tools

- [x] Task 20: #8 Image <-> Base64 (TinyGo)
- [x] Task 21: #9 Color Palette Extractor (TinyGo K-Means/Median Cut)
- [x] Task 22: #15 ASCII Art Generator (TinyGo)
- [x] Task 23: #16 Sprite Sheet Generator & Slicer (JS + ZIP Go)
- [x] Task 24: #17 PNG Transparency Checker & Background Replacer (JS)

## Checkpoint: Kategori 1 Selesai

- [x] 20/20 tool live dan terverifikasi
- [x] Katalog + halaman tool lolos cek lazy loading (beranda tanpa wasm)
- [x] Deploy Cloudflare terverifikasi; review akhir dengan Aris
