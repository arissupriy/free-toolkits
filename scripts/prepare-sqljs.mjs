#!/usr/bin/env node
// Salin sql.js 1.17.0 (MIT) varian browser ke public/sqlite/
// untuk sqlite-viewer (TAM-5): glue sql-wasm-browser.js
// (62.144 B) + sql-wasm-browser.wasm (688.280 B) di-self-host
// apa adanya pola prepare-wawoff2.mjs dan dimuat worker
// klasik public/sqlite/sqlite-worker.js — wasm tidak
// dibundle Vite agar locateFile same-origin jujur dan CSP
// tidak berubah. Output di-gitignore (public/sqlite/
// sql-wasm-browser.*); dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'sqlite');
mkdirSync(outDir, { recursive: true });
for (const berkas of ['sql-wasm-browser.js', 'sql-wasm-browser.wasm']) {
  const src = path.join(root, 'node_modules', 'sql.js', 'dist', berkas);
  if (!existsSync(src)) {
    throw new Error('sql.js tidak ditemukan di node_modules — jalankan npm install dulu.');
  }
  copyFileSync(src, path.join(outDir, berkas));
  console.log(`sql.js ${berkas} -> public/sqlite/${berkas} (self-host, TAM-5)`);
}
