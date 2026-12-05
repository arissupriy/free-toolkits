# Todo — Kategori 2: Dokumen & PDF

Engine per tool (keputusan HYBRID, Aris 2026-12-05 — lihat
docs/plans/02-documents-and-pdf.md delta 8): pdf-lib untuk operasi halaman
(#21, #22, #24, #25, #26, #28, #29, #32-standar), pdfcpu/pdf-core hanya
#23, #30, #31, #34; pdfjs #27, #33 + thumbnail; marked+DOMPurify #35.

## Sprint PDF-1
- [x] Verifikasi versi nyata: pdfcpu v0.16.4 (modul Go), pdfjs-dist 6.5.438, marked 18.4.0, dompurify 3.5.1 (npm), pdf-lib 1.17.1 (npm)
- [x] wasm/go.mod + pdfbridge: newStatelessConfig, error mapper, ziputil
- [x] build-wasm: target pdf-core (Go standar, dispatcher optimize) + gate < 20 MiB + manifest hash (19,57 MiB pasca wasm-opt -Os)
- [x] scripts/prepare-pdfjs.mjs + CSP merge di public/_headers
- [x] src/workers/pdf-worker.ts (FIFO) + src/lib/pdf-pipeline (types, client)
- [x] #21 Merge PDF (pdf-lib) (halaman + registry + glyph + warna)
- [x] #22 Split PDF (pdf-lib; per N halaman + rentang, ZIP STORE lokal)
- [x] #23 Compress PDF (Lossless api.Optimize via pdf-core + Strong raster pdfjs→pdf-lib)
- [x] #26 Images to PDF (pdf-lib; pre-konversi WebP/AVIF via Canvas)
- [x] Go native tests: optimize (+ error mapper, ziputil)
- [x] Node tests pdf-lib: merge, split, images-to-pdf, zip
- [x] Build hijau + smoke browser (merge/split/images/compress): 0 request eksternal, 0 CSP violation

## Sprint PDF-2
- [x] PdfPageGrid bersama (thumbnail pdfjs, cleanup/destroy disiplin)
- [x] #24 Rotate & Reorder PDF (pdf-lib)
- [x] #25 Delete Specific Pages (pdf-lib; guard ALL_PAGES_DELETED)
- [x] #27 PDF to PNG/JPG (pdfjs; DPI selector + ZIP)
- [x] #33 Extract Text from PDF (pdfjs getTextContent, grouping baris)
- [x] #34 Extract Embedded Images (pdfcpu ExtractImagesRaw → ZIP/galeri)
- [x] Tes: pdf-lib rotate/reorder/delete (+kasus hapus semua), Go extract-images
- [x] Build hijau + smoke per alat

## Sprint PDF-3
- [x] #28 PDF Watermark (pdf-lib; teks + logo, live preview)
- [x] #29 PDF Page Numbering (pdf-lib; format "1" / "1 / 3" / "Halaman 1 dari 3", pemilih 6 posisi)
- [x] #30 Protect PDF (pdfcpu AES-256, OwnerPW guard dari UserPW + izin cetak/salin/ubah)
- [x] #31 Unlock PDF (pdfcpu; prompt sandi dari error PASSWORD_REQUIRED/WRONG_PASSWORD)
- [x] #32 PDF Metadata Viewer & Editor (pdf-lib field standar saja — properti kustom pdfcpu TIDAK dikirim; cakupan disetujui per keputusan hybrid delta 8)
- [x] #35 Markdown to PDF (marked + DOMPurify >= 3.5.0 + print iframe vektor)
- [x] Go native tests lengkap: encrypt/decrypt (+ extract-images di Sprint PDF-2); metadata write terverifikasi di suite Node pdf-lib
- [x] Build hijau + smoke per alat + audit Network final (SMOKE3 ALL OK, 0 CSP, 0 request eksternal)
