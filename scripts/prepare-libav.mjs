#!/usr/bin/env node
// Salin libav.js 6.11.9 varian VP8+Opus (LGPL-2.1; FFmpeg LGPL,
// libvpx BSD-3 + hibah paten VP8, libopus BSD-3) ke public/libav/
// untuk cadangan ekspor Studio Film tanpa WebCodecs. Berkas library
// disalin utuh apa adanya (kewajiban LGPL: library terpisah, tidak
// dimodifikasi) pola prepare-sqljs.mjs, dimuat lazy hanya saat jalur
// Wasm dipilih: loader 27.629 B + glue wasm 287.109 B + wasm
// 1.437.755 B (623.350 B gzip). Output di-gitignore; build-time.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public', 'libav');
mkdirSync(outDir, { recursive: true });
for (const berkas of [
  'libav-vp8-opus.mjs',
  'libav-6.11.9.0.2-vp8-opus.wasm.mjs',
  'libav-6.11.9.0.2-vp8-opus.wasm.wasm',
]) {
  const src = path.join(root, 'node_modules', '@libav.js', 'variant-vp8-opus', 'dist', berkas);
  if (!existsSync(src)) {
    throw new Error('@libav.js/variant-vp8-opus tidak ditemukan — jalankan npm install dulu.');
  }
  copyFileSync(src, path.join(outDir, berkas));
  console.log(`libav.js ${berkas} -> public/libav/${berkas} (self-host, Studio Film)`);
}
