# Konsep 01 — Pengolahan Gambar & Grafik (Tool 1-20)

Status: KONSEP DITERIMA dari Aris (2026-12-05). Production-grade, mempertimbangkan
batasan RAM/OOM mobile, main-thread blocking, dan keterbatasan Go Wasm.

## 1. Koreksi arsitektur krusial: Hybrid Pipeline

Go murni (GOOS=js GOARCH=wasm) tidak mendukung CGo, jadi encoder berbasis C
(libwebp, libaom/AVIF) tidak bisa dikompilasi ke Go Wasm. Karena itu:

1. Browser Native Engine (OffscreenCanvas + createImageBitmap di Web Worker):
   decoding semua format (hardware-accelerated), encoding WebP/AVIF/JPEG/PNG,
   operasi geometris interaktif (crop, rotate, collage, mockup, pixelate brush).
2. TinyGo Engine (img-lite.wasm, target < 400 KB sebelum Brotli):
   parsing biner murni: EXIF/APP1/TIFF parser & stripper, DPI/pHYs/JFIF inspector,
   Base64 streaming, K-Means Color Palette, ASCII Art mapper.
3. Go 1.27 Engine (img-pro.wasm, target < 4 MB sebelum Brotli):
   Lanczos3/Catmull-Rom resampling, PNG color quantization (lossy seperti TinyPNG),
   convolution kernel (sharpen/blur), ICO/BMP encoder-decoder, archive/zip
   untuk bulk download dan Favicon Pack.

Keputusan bundling: BUKAN 20 file .wasm terpisah. Gabung menjadi 2 modul domain
(img-lite.wasm, img-pro.wasm). Sekali terunduh, modul ter-cache immutable,
19 tool gambar lain instan.

Catatan implementasi (dari pelajaran proyek): modul domain berarti kontrak bridge
perlu dispatcher banyak-tool (lihat bagian 4), menggantikan pola 1 folder = 1 wasm
untuk kategori ini. Build script perlu target bundel domain.

## 2. Matriks 20 tool

| # | Tool | Engine | Inti | Mode |
|---|------|--------|------|------|
| 1 | Image Compressor | Hybrid Go+JS | PNG quantization (Go), JPEG/WebP re-encode (Canvas) | Batch |
| 2 | Bulk Image Resizer | Go img-pro | Lanczos3/BiLinear, aspect-lock, target KB/px | Batch |
| 3 | Image Cropper & Presets | JS Canvas | Crop box 1:1/16:9/9:16/4:5/free | Single |
| 4 | Image Format Converter | Hybrid Go+JS | Canvas (PNG/JPG/WebP/AVIF/GIF) + Go (BMP/ICO) | Batch |
| 5 | EXIF Viewer & Stripper | TinyGo img-lite | Parser JPEG APP1/PNG tEXt-eXIf/WebP EXIF, lossless strip | Batch |
| 6 | Favicon & App Icon Pack | Go img-pro | Lanczos 16-512px + .ico multi-size + webmanifest + zip | Single ke ZIP |
| 7 | Batch Watermark Adder | Go img-pro | Alpha compositing teks/logo, tiling, posisi, opasitas | Batch |
| 8 | Image <-> Base64 | TinyGo img-lite | Streaming Base64 + magic bytes MIME + snippet CSS/HTML | Single |
| 9 | Color Palette Extractor | TinyGo img-lite | Downsample + K-Means/Median Cut ke HEX/RGB/HSL/OKLCH | Single |
| 10 | Image Filters & Adjustments | Go img-pro | Convolution (Gaussian, Unsharp) + LUT | Single, live preview |
| 11 | Image Rotator & Flipper | JS Canvas | Affine 90/180/270, arbitrary angle, flip H/V | Batch |
| 12 | Image Splitter / Grid Maker | JS + Go ZIP | Potong R x C (3x3 IG, custom) ke ZIP | Single ke ZIP |
| 13 | Image Collage & Merger | JS Canvas | Layout engine H/V/grid, gap, padding, bg | Multi ke Single |
| 14 | Pixelate / Blur Sensor | JS Canvas | Brush/rect mask, mosaic downsample-upsample / blur | Single |
| 15 | ASCII Art Generator | TinyGo img-lite | Luminance 0.299R+0.587G+0.114B ke character ramp, warna HTML/ANSI | Single |
| 16 | Sprite Sheet Gen & Slicer | JS + Go ZIP | Bin-packing/grid + JSON atlas (CSS/Phaser/Unity), slicer | Multi <-> Single |
| 17 | PNG Transparency & BG | JS Canvas | Alpha inspector (checkerboard/heatmap) + compositing bg | Batch |
| 18 | ICO <-> PNG Converter | Go img-pro | Parser header ICO semua layer + encoder multi-layer | Batch |
| 19 | Image DPI Inspector | TinyGo img-lite | Baca/tulis JFIF APP0 & PNG pHYs, lossless DPI override 72/150/300 | Batch |
| 20 | Screenshot Mockup Frame | JS Canvas | Frame macOS/Windows/iOS SVG, shadow, gradient, rounded | Single |

## 3. Runtime & anti-OOM

Foto 12 MP terdekode = 48 MB RAM; 30 foto paralel = crash tab (iOS/Android).

- Bounded Worker Pool: konkurensi min(hardwareConcurrency, 4); mobile/deviceMemory <= 4 -> maks 1-2 worker.
- Batch diproses berurutan per chunk; hasil segera jadi Blob sebelum file berikutnya dibaca.
- Setiap job punya jobId dan sinyal ABORT (cancel tanpa refresh).
- Transferable Objects untuk semua ArrayBuffer Main Thread <-> Worker.
- Cleanup eksplisit: imageBitmap.close(), URL.revokeObjectURL() saat unmount/ganti file,
  Go tidak menyimpan slice hasil di global; alokasi per request, CopyBytesToJS langsung.
- Guardrail input: peringatan > 100 Megapixel; validasi magic bytes (jangan percaya ekstensi).

## 4. Kontrak protokol Worker (src/lib/image-pipeline/)

ImageJobRequest { jobId, tool, engine: "js"|"tinygo"|"go", payload: ArrayBuffer[], options }
ImageJobResponse = PROGRESS {percent, stage} | DONE {outputs: [{filename, mimeType, buffer, meta?}]} | ERROR {code, message}

Di sisi Go (wasm/pkg/bridge): satu dispatcher per modul domain:
__imgProExec(toolName, inputBytes, optionsJson) -> WasmResult
(dan padanannya __imgLiteExec untuk img-lite).

## 5. UI bersama & privasi terverifikasi

5 komponen primitif untuk semua tool gambar:
1. UniversalDropzone — drag-drop, paste Ctrl+V, folder drop, validasi magic bytes.
2. BeforeAfterSlider — komparator sebelum/sesudah + selisih ukuran file.
3. BatchQueueBar — antrean, progress per file, Cancel, Download All as ZIP (ZIP dari img-pro).
4. CanvasViewport — zoom/pan (wheel + pinch), checkerboard transparansi.
5. PrivacyBadge + CSP ketat di public/_headers:
   connect-src 'self' blob: data:; — browser memblokir semua request jaringan keluar
   sebagai bukti zero-upload yang bisa diverifikasi di DevTools Network tab.

## 6. Caching & deployment

- build-wasm.mjs menghasilkan nama file ber-hash konten (img-pro.<hash>.wasm)
  dan manifest ke src/generated/wasm-manifest.json.
- public/_headers untuk /wasm/*.wasm: Content-Type application/wasm,
  Cache-Control public, max-age=31536000, immutable, Cross-Origin-Resource-Policy same-origin.
- Cloudflare menyajikan .wasm dengan Brotli otomatis (~3 MB -> ~0,9-1,1 MB unduhan pertama).

## 7. Eksekusi: 4 sprint terverifikasi (detail di tasks/plan.md & tasks/todo.md)

- Sprint 1 Fondasi: build-wasm content-hash manifest, WorkerPool, UniversalDropzone,
  + 1 tool verifikasi per engine: #5 EXIF Stripper (TinyGo), #2 Bulk Resizer (Go), #11 Rotator (JS).
- Sprint 2 High-traffic SEO: #1 Compressor, #4 Converter, #6 Favicon Pack, #18 ICO, #19 DPI.
- Sprint 3 Interactive Canvas & Creator: #3 Cropper, #7 Watermark, #10 Filters, #12 Splitter,
  #13 Collage, #14 Pixelate, #20 Mockup.
- Sprint 4 Developer & Utility: #8 Base64, #9 Palette, #15 ASCII, #16 Sprite, #17 Transparency.

## 8. Catatan implementasi (2026-12-05, selesai)

- Status: 20/20 tool live sebagai 27 halaman (beberapa tool dipecah dua halaman
  demi SEO/UX: #1 Image Compressor + PNG Compressor, #4 Converter + BMP Converter,
  #5 EXIF Viewer + Stripper, #8 Image→Base64 + Base64→Image, #18 ICO→PNG + PNG→ICO,
  #19 DPI Inspector + Setter, #16 Sprite Generator + Slicer).
- Ukuran final: img-lite 195,8 KB (< 400 KB), img-pro 3.733,8 KB (< 4 MB).
  Kunci penghematan img-pro: TANPA encoding/json (parser opsi manual) — menghemat ~1,7 MB.
- Tes: tests/img-modules.test.mjs, 25/25 lolos (EXIF roundtrip, DPI roundtrip,
  Base64 roundtrip, palette, ASCII, resize Lanczos, quantize, filters, BMP/ICO
  roundtrip, favicon pack, ZIP). Build Astro 31 halaman, smoke test wrangler dev lolos
  (CSP aktif, wasm application/wasm + immutable + CORP).
- Deviasi dari konsep (disengaja, dicatat):
  1. #7 Watermark: teks dirender JS Canvas (font sistem) bukan font bitmap di Go —
     hasil tipografi jauh lebih baik; mode batch + tile + posisi tetap sesuai konsep.
  2. #10 Filters: pipeline RGBA (JS decode -> Go convolution/adjust -> JS encode)
     sesuai hybrid pipeline; live preview diganti BeforeAfterSlider pasca-proses.
  3. #17: penggantian background solid; mode gradien tersedia di worker untuk
     pengembangan lanjutan (UI saat ini memakai warna solid + checkerboard preview).
