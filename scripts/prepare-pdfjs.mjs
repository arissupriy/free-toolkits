#!/usr/bin/env node
// Salin aset runtime pdfjs-dist ke public/pdfjs/ (spec kategori 2 §2 jebakan 6):
// worker ESM .mjs + cmaps + standard_fonts, semuanya same-origin agar lolos CSP
// connect-src 'self'. Output di-gitignore; dijalankan sebagai bagian npm run build.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const src = path.join(root, 'node_modules', 'pdfjs-dist');
const out = path.join(root, 'public', 'pdfjs');

if (!existsSync(path.join(src, 'build', 'pdf.worker.min.mjs'))) {
  throw new Error('pdfjs-dist tidak ditemukan di node_modules — jalankan npm install dulu.');
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(path.join(src, 'build', 'pdf.worker.min.mjs'), path.join(out, 'pdf.worker.min.mjs'));
cpSync(path.join(src, 'cmaps'), path.join(out, 'cmaps'), { recursive: true });
cpSync(path.join(src, 'standard_fonts'), path.join(out, 'standard_fonts'), { recursive: true });
console.log('pdfjs assets -> public/pdfjs/ (worker + cmaps + standard_fonts)');
