# Plan — Kategori 2: Dokumen & PDF (#21–#35)

Spek: docs/concepts/kategori-2/spec.md · Delta: docs/plans/02-documents-and-pdf.md

## Sprint PDF-1 — Core Pipeline & 4 alat trafik tertinggi
Fondasi: wasm/go.mod (pdfcpu v0.16.4, verifikasi API dari source modul),
pdfbridge (newStatelessConfig + error mapper + ziputil), build-wasm gate
pdf-core < 20 MiB + manifest, scripts/prepare-pdfjs.mjs, src/workers/pdf-worker.ts
(FIFO tunggal), src/lib/pdf-pipeline (types/client), CSP merge.
Alat: #21 Merge, #22 Split, #23 Compress (Lossless + Strong), #26 Images to PDF.
Gerbang: go test native handler terkait; npm run build; pdf-core < 20 MiB;
smoke browser merge (0 request eksternal, 0 pelanggaran CSP).

## Sprint PDF-2 — Visual Page Grid & Render/Extract
PdfPageGrid (.astro + TS, thumbnail pdfjs-dist) bersama.
Alat: #24 Rotate & Reorder, #25 Delete Pages, #27 PDF to PNG/JPG,
#33 Extract Text, #34 Extract Embedded Images.
Gerbang: go test native; build; smoke per alat.

## Sprint PDF-3 — Security, Branding, Metadata & Markdown
Alat: #28 Watermark, #29 Page Numbering, #30 Protect (AES-256 + OwnerPW guard),
#31 Unlock, #32 Metadata Viewer & Editor, #35 Markdown to PDF
(marked + DOMPurify + print iframe vektor).
Gerbang: go test native lengkap 12 handler (sesuai daftar konsep §8.1);
build; smoke per alat; audit Network 0 eksternal.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout), kategori "Dokumen & PDF".
- Glyph flat + TOOL_GRADIENTS per tool baru; indeks search.wasm diperbarui.
- Integrasi JobDock untuk job PDF sebisa pola yang ada.
- Deploy hanya sebagai milestone atas persetujuan Aris.
