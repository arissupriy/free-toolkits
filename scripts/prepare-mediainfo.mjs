#!/usr/bin/env node
// Salin MediaInfoModule.wasm (mediainfo.js 0.3.9, BSD-2-Clause,
// 2.637.071 B) ke public/wasm/ untuk lapis dalam inspektur #148
// (MED-8, delta 11-19): pola persis prepare-zxing.mjs — wasm
// di-self-host same-origin karena CSP situs (connect-src 'self')
// melarang loader CDN, dan Worker menunjukkannya lewat locateFile
// '/wasm/MediaInfoModule.wasm'. Output di-gitignore
// (public/wasm/*.wasm); dijalankan saat build.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'node_modules', 'mediainfo.js', 'dist', 'MediaInfoModule.wasm');
const outDir = path.join(root, 'public', 'wasm');
const out = path.join(outDir, 'MediaInfoModule.wasm');

if (!existsSync(src)) {
  throw new Error('mediainfo.js tidak ditemukan di node_modules — jalankan npm install dulu.');
}
mkdirSync(outDir, { recursive: true });
copyFileSync(src, out);
console.log('mediainfo wasm -> public/wasm/MediaInfoModule.wasm (self-host, delta 11-19)');
