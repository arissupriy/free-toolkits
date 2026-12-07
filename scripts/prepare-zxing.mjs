#!/usr/bin/env node
// Salin aset runtime zxing-wasm READER ke public/wasm/ (Kategori 6 #97,
// Jebakan 19): pustaka zxing-wasm secara default memuat .wasm dari CDN
// jsDelivr lewat locateFile — itu melanggar CSP situs (connect-src
// 'self') dan janji offline. Di sini wasm reader (946.307 B) disalin
// same-origin; scanner-worker menunjukkannya lewat override locateFile.
// Subpath full/writer TIDAK disalin dan TIDAK diimpor di mana pun.
// Output di-gitignore (public/wasm/*.wasm); dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'node_modules', 'zxing-wasm', 'dist', 'reader', 'zxing_reader.wasm');
const outDir = path.join(root, 'public', 'wasm');
const out = path.join(outDir, 'zxing_reader.wasm');

if (!existsSync(src)) {
  throw new Error('zxing-wasm tidak ditemukan di node_modules — jalankan npm install dulu.');
}
mkdirSync(outDir, { recursive: true });
copyFileSync(src, out);
console.log('zxing reader wasm -> public/wasm/zxing_reader.wasm (self-host, Jebakan 19)');
