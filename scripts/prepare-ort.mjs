#!/usr/bin/env node
// Salin onnxruntime-web 1.31.1 (MIT, pin eksak delta
// D-9) varian TUNGGAL ort-wasm-simd-threaded ke
// public/ort/1.31.1/ untuk hapus-background +
// sensor-wajah (TAM-14): JS bundle wasm-only + glue +
// wasm 14.848.852 B. Varian asyncify (28,7 MB) / jsep
// (29,5 MB) >25 MiB dan jspi TIDAK disalin — asersi
// dist di tes TAM-14. Model u2netp/YuNet di-vendor
// terpisah di public/models (delta D-13). Output
// di-gitignore; dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const berkas = [
  'ort.wasm.min.mjs',
  'ort-wasm-simd-threaded.mjs',
  'ort-wasm-simd-threaded.wasm',
];
for (const nama of berkas) {
  const src = path.join(root, 'node_modules/onnxruntime-web/dist', nama);
  if (!existsSync(src)) {
    throw new Error(`${nama} tidak ditemukan di node_modules — jalankan npm install dulu.`);
  }
  const tujuan = path.join(root, 'public/ort/1.31.1', nama);
  mkdirSync(path.dirname(tujuan), { recursive: true });
  copyFileSync(src, tujuan);
  console.log(`${nama} -> public/ort/1.31.1/${nama} (self-host, TAM-14)`);
}
