#!/usr/bin/env node
// Salin binding wawoff2 2.0.1 (MIT) ke public/wawoff2/ untuk
// font-subset (TAM-3): binding Emscripten asli TIDAK jalan
// bila dibundle Vite/Rolldown (runtime wasm tidak pernah
// init di browser, terverifikasi smoke TAM-3 — tanpa error,
// promise menggantung), jadi ia di-self-host apa adanya
// pola prepare-pdfjs.mjs dan dimuat worker klasik
// public/wawoff2/font-worker.js per arah (compress
// 948.640 B / decompress 322.684 B tidak termuat bersamaan).
// Shim module/exports ditambahkan karena binding ditulis
// untuk CJS; hasil ekspor ditangkap worker dari
// module.exports. Output di-gitignore (public/wawoff2/
// *_binding.js); dijalankan saat build.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'wawoff2');
mkdirSync(outDir, { recursive: true });
for (const arah of ['compress', 'decompress']) {
  const src = path.join(root, 'node_modules', 'wawoff2', 'build',
    `${arah}_binding.js`);
  if (!existsSync(src)) {
    throw new Error('wawoff2 tidak ditemukan di node_modules — jalankan npm install dulu.');
  }
  const isi = readFileSync(src, 'utf8');
  const shim = 'var module = { exports: {} }; var exports = module.exports;\n';
  writeFileSync(path.join(outDir, `${arah}_binding.js`), shim + isi);
  console.log(`wawoff2 ${arah} -> public/wawoff2/${arah}_binding.js (self-host, TAM-3)`);
}
