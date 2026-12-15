// Tes cache inkremental build-wasm (2026-12-15): kunci hash input modul
// deterministik, peta dependensi pkg lokal benar, modul berbeda kunci
// berbeda. Invalidasi nyata (sentuh satu modul -> hanya dia dibangun)
// dibuktikan pada run build, bukan di sini, agar tes tetap cepat.
// Jalankan: node --test tests/build-wasm-cache.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { localPkgDeps, moduleInputHash } from '../scripts/build-wasm.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = (name) => JSON.parse(readFileSync(join(root, 'wasm/tools', name, 'tool.json'), 'utf8'));

test('hash input deterministik untuk modul yang sama', () => {
  assert.equal(moduleInputHash('sha256-hash', cfg('sha256-hash')),
    moduleInputHash('sha256-hash', cfg('sha256-hash')));
});

test('modul berbeda punya kunci cache berbeda', () => {
  assert.notEqual(moduleInputHash('pdf-core', cfg('pdf-core')),
    moduleInputHash('dev-schema', cfg('dev-schema')));
});

test('dependensi pkg lokal terpetakan dari impor', () => {
  assert.ok(localPkgDeps('pdf-core').includes('pdfbridge'));
  assert.ok(localPkgDeps('dev-lite').includes('devlite'));
  assert.ok(!localPkgDeps('sha256-hash').includes('pdfbridge'));
});

test('tool.json ikut kunci: compiler berbeda -> hash berbeda', () => {
  const a = moduleInputHash('sha256-hash', cfg('sha256-hash'));
  const b = moduleInputHash('sha256-hash', { ...cfg('sha256-hash'), compiler: 'go' });
  assert.notEqual(a, b);
});
