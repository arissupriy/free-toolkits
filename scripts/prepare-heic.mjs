#!/usr/bin/env node
// Salin heic-to 1.6.7 entry CSP-strict (LGPL-3.0-or-later;
// libheif 1.23.7 + libde265 1.0.16 di dalamnya) ke
// public/heic/heic-to-csp-1.6.7.js untuk heic-ke-jpg
// (TAM-8, delta D-4/D-12): berkas terpisah yang dapat
// diganti pengguna (syarat LGPL), dimuat lazy hanya di
// halaman tool, decode di worker blob internalnya.
// 3.224.697 B mentah / gzip 790.263 B. Output di-gitignore;
// dijalankan saat build. Notice: public/licenses/
// heic-to-LGPL-3.0.txt.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'heic');
mkdirSync(outDir, { recursive: true });
const src = path.join(root, 'node_modules', 'heic-to', 'dist', 'csp', 'heic-to.min.js');
if (!existsSync(src)) {
  throw new Error('heic-to tidak ditemukan di node_modules — jalankan npm install dulu.');
}
copyFileSync(src, path.join(outDir, 'heic-to-csp-1.6.7.js'));
console.log('heic-to dist/csp/heic-to.min.js -> public/heic/heic-to-csp-1.6.7.js (self-host LGPL, TAM-8)');
