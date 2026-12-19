// Tes generator manifest offline per tool (Gelombang G chunk 2):
// closure chunk transitif, wasm/vendor berat, versi berubah saat
// daftar berkas berubah. Fixture dist buatan di tmp.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { manifestTool, bangkitkanSemua } from '../scripts/generate-offline-manifest.mjs';

function fixture() {
  const dist = mkdtempSync(join(tmpdir(), 'ftk-offline-'));
  const tulis = (rel, isi) => {
    mkdirSync(join(dist, rel, '..'), { recursive: true });
    writeFileSync(join(dist, rel), isi);
  };
  tulis('tools/contoh/index.html',
    '<script src="/_astro/a.111.js"></script><link href="/_astro/gaya.222.css">');
  tulis('_astro/a.111.js', 'import "./b.333.js"; new Worker("/_astro/pdf-worker-XYZ.js"); const peta="dev-openapi.12345678.wasm"; const v="/pdfjs/pdf.worker.min.mjs"; const mi="MediaInfoModule.wasm";');
  tulis('_astro/pdf-worker-XYZ.js', 'importScripts("/wasm/wasm_exec_go.js")');
  tulis('_astro/b.333.js', 'export const x=1;');
  tulis('_astro/gaya.222.css', '@font-face{src:url(/fonts/inter.woff2)}');
  tulis('_astro/tidak-dipakai.999.js', 'export const y=2;');
  tulis('wasm/pdf-core.abcdef12.wasm', 'x'.repeat(100));
  tulis('wasm/MediaInfoModule.wasm', 'y'.repeat(30));
  tulis('wasm/wasm_exec_go.js', 'g'.repeat(10));
  tulis('pdfjs/pdf.worker.min.mjs', 'w'.repeat(50));
  tulis('pdfjs/cmaps/Adobe.bcmap', 'c'.repeat(10));
  tulis('fonts/inter.woff2', 'f'.repeat(20));
  tulis('katalog.json', '[]');
  tulis('manifest.webmanifest', '{}');
  tulis('favicon.svg', '<svg/>');
  return dist;
}

test('closure transitif + font + wasm/vendor berat, chunk asing tidak ikut', () => {
  const dist = fixture();
  const m = manifestTool(dist, 'contoh');
  const urls = m.berkas.map((b) => b.u);
  assert.ok(urls.includes('/tools/contoh/'));
  assert.ok(urls.includes('/_astro/a.111.js'));
  assert.ok(urls.includes('/_astro/b.333.js'), 'chunk dinamis transitif ikut');
  assert.ok(!urls.includes('/_astro/tidak-dipakai.999.js'));
  assert.ok(urls.includes('/fonts/inter.woff2'));
  assert.ok(urls.includes('/katalog.json'), 'katalog bersama untuk pencarian offline');
  const wasm = m.berkas.find((b) => b.u === '/wasm/pdf-core.abcdef12.wasm');
  assert.equal(wasm.b, 1, 'modul domain dari worker ditandai berat');
  assert.ok(!urls.some((u) => u.includes('dev-openapi')),
    'nama modul asing dari peta manifest tidak ikut');
  assert.ok(urls.includes('/wasm/MediaInfoModule.wasm'), 'literal wasm non-manifest ikut');
  assert.ok(urls.includes('/wasm/wasm_exec_go.js'), 'glue worker ikut');
  assert.equal(m.berkas.find((b) => b.u === '/pdfjs/cmaps/Adobe.bcmap').b, 1);
  assert.ok(m.totalBerat >= 190);
  assert.equal(m.total, m.berkas.reduce((a, b) => a + b.s, 0));
});

test('versi stabil untuk daftar sama, berubah saat ukuran berkas berubah', () => {
  const dist = fixture();
  const a = manifestTool(dist, 'contoh');
  assert.equal(manifestTool(dist, 'contoh').versi, a.versi);
  // Cache generator per proses build; fixture lain = build lain.
  const dist2 = fixture();
  writeFileSync(join(dist2, '_astro/b.333.js'), 'export const x=123456;');
  assert.notEqual(manifestTool(dist2, 'contoh').versi, a.versi);
});

test('slug tidak ada -> null; bangkitkanSemua menulis per tool', () => {
  const dist = fixture();
  assert.equal(manifestTool(dist, 'tidak-ada'), null);
  const hasil = bangkitkanSemua(dist);
  assert.equal(hasil.length, 1);
});
