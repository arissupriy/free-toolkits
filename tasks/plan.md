# Implementation Plan: Kategori 1 — Pengolahan Gambar & Grafik (Tool 1-20)

Source spec: docs/plans/01-image-and-graphics.md (konsep dari Aris, 2026-12-05)
Master plan: docs/plans/MASTER-150-TOOLS.md
Task list target: tasks/todo.md (file ini pendampingnya)

## Overview

20 tool gambar dibangun di atas Hybrid Pipeline: Browser Native Engine
(OffscreenCanvas di Worker) untuk decode/encode modern dan operasi interaktif,
img-lite.wasm (TinyGo, < 400 KB) untuk parsing biner ringan, dan img-pro.wasm
(Go 1.27, < 4 MB) untuk resampling, quantization, convolution, ICO/BMP, dan ZIP.
Dikerjakan dalam 4 sprint terverifikasi; tidak ada sprint yang dimulai sebelum
checkpoint sprint sebelumnya lolos.

## Architecture Decisions

- 2 modul wasm domain (img-lite, img-pro), bukan 20 wasm per tool. Konsekuensi:
  bridge perlu mode dispatcher (__imgLiteExec / __imgProExec) di samping mode
  single-tool yang sudah ada, dan build-wasm.mjs perlu target bundel domain
  dengan nama ber-hash konten + src/generated/wasm-manifest.json.
- WorkerPool bounded: min(hardwareConcurrency, 4); deviceMemory <= 4 -> maks 2.
  Semua job mendukung ABORT via jobId.
- Kontrak ImageJobRequest/ImageJobResponse di src/lib/image-pipeline/ dipakai
  semua tool gambar (dan menjadi pola untuk kategori berikutnya).
- CSP ketat (connect-src 'self' blob: data:) di public/_headers sebagai bukti
  zero-upload yang terverifikasi browser.
- Setiap development mengikuti AGENTS.md repo: routing skills wajib
  (spec -> plan -> incremental + TDD -> review -> simplify -> ship),
  impeccable untuk UI, ponytail untuk kesederhanaan kode.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| OOM di mobile saat batch foto besar | High | WorkerPool bounded, proses berurutan per chunk, hasil langsung jadi Blob, peringatan > 100 MP |
| Ukuran img-pro melewati 4 MB | Med | Hindari encoding/json + fmt di jalur panas (pelajaran sha256: 208 KB vs 1 MB), ukur di setiap build, warning di build script |
| AVIF/WebP encode tidak konsisten antar browser | Med | Feature-detect OffscreenCanvas.convertToBlob per format, fallback JPEG/PNG dengan pesan jelas |
| Dispatcher domain menggemukkan bridge | Med | Dispatcher tipis: map toolName -> Handler, handler per tool tetap file terpisah |

## Open Questions

- Nama file wasm ber-hash mengubah pola URL worker saat ini (nama tetap).
  Perlu keputusan pola fallback untuk tool non-gambar: tetap nama tetap atau ikut ber-hash.
- Font untuk watermark teks (#7): embedded TTF menambah ukuran img-pro.
  Alternatif bitmap font kecil — diputuskan di Sprint 3.
