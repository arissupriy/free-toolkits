#!/usr/bin/env node
// Salin libarchive.js 2.0.2 (wrapper MIT; libarchive
// 3.7.2 BSD-2-Clause di dalamnya) ke public/libarchive/
// untuk ekstrak-7z-rar (TAM-7): glue emscripten
// src/webworker/wasm-gen/libarchive.js (133.537 B) sebagai
// libarchive-glue.js + libarchive.wasm (1.002.547 B)
// di-self-host apa adanya pola prepare-sqljs.mjs dan
// dimuat worker modul public/libarchive/
// libarchive-worker.js — wasm tidak dibundle Vite agar
// locateFile same-origin jujur dan CSP tidak berubah.
// Output di-gitignore; dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'libarchive');
mkdirSync(outDir, { recursive: true });
const berkas = [
  ['src/webworker/wasm-gen/libarchive.js', 'libarchive-glue.js'],
  ['dist/libarchive.wasm', 'libarchive.wasm'],
];
for (const [srcRel, dst] of berkas) {
  const src = path.join(root, 'node_modules', 'libarchive.js', srcRel);
  if (!existsSync(src)) {
    throw new Error('libarchive.js tidak ditemukan di node_modules — jalankan npm install dulu.');
  }
  copyFileSync(src, path.join(outDir, dst));
  console.log(`libarchive.js ${srcRel} -> public/libarchive/${dst} (self-host, TAM-7)`);
}
