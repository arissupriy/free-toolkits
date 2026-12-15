#!/usr/bin/env node
// Salin tesseract.js 7.0.0 + tesseract.js-core 7.0.0
// (Apache-2.0, pin eksplisit delta D-9) + data bahasa
// ind/eng 4.0.0_best_int (@tesseract.js-data 1.0.0) ke
// public/tesseract/ untuk ocr-gambar (TAM-8) dan ocr-pdf
// (TAM-9): worker + ESM + 3 varian core LSTM (relaxed-
// SIMD/SIMD/tanpa SIMD, browser memilih satu) + lang/*.gz
// lazy per bahasa. Default CDN tesseract.js ditimpa path
// same-origin di komponen — nol request eksternal, CSP
// utuh. Hash SHA-256 data bahasa tercatat di
// src/lib/tambahan-pipeline/heic-ocr.ts (delta D-13) dan
// diasersi tes. Output di-gitignore; dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const berkas = [
  ['tesseract.js/dist/worker.min.js', 'worker-7.0.0.min.js'],
  ['tesseract.js/dist/tesseract.esm.min.js', 'tesseract-7.0.0.esm.min.js'],
  ['tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'core/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'core/tesseract-core-simd-lstm.wasm.js'],
  ['tesseract.js-core/tesseract-core-lstm.wasm.js', 'core/tesseract-core-lstm.wasm.js'],
  ['@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz', 'lang/ind.traineddata.gz'],
  ['@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
];
for (const [srcRel, dst] of berkas) {
  const src = path.join(root, 'node_modules', srcRel);
  if (!existsSync(src)) {
    throw new Error(`${srcRel} tidak ditemukan di node_modules — jalankan npm install dulu.`);
  }
  const tujuan = path.join(root, 'public', 'tesseract', dst);
  mkdirSync(path.dirname(tujuan), { recursive: true });
  copyFileSync(src, tujuan);
  console.log(`${srcRel} -> public/tesseract/${dst} (self-host, TAM-8)`);
}
