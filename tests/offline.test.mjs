// Tes logika murni offline per tool (Gelombang G chunk 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  manifestValid, perluKonfirmasiBerat, berkasBelumTersimpan,
  berkasYatim, parseRegistriOffline, statusPasang,
} from '../src/lib/offline.ts';

const manifest = {
  slug: 'contoh', url: '/tools/contoh/', versi: 'abc',
  total: 3000, totalBerat: 2000,
  berkas: [
    { u: '/tools/contoh/', s: 1000 },
    { u: '/_astro/a.js', s: 500 },
    { u: '/wasm/x.wasm', s: 1500, b: 1 },
  ],
};

test('validasi manifest', () => {
  assert.ok(manifestValid(manifest));
  assert.ok(!manifestValid({ slug: 'x' }));
  assert.ok(!manifestValid(null));
});

test('konfirmasi berat hanya di atas ambang 1 MB', () => {
  assert.ok(!perluKonfirmasiBerat(manifest));
  assert.ok(perluKonfirmasiBerat({ ...manifest, totalBerat: 2 * 1048576 }));
});

test('berkas belum tersimpan = biaya inkremental', () => {
  const belum = berkasBelumTersimpan(manifest, new Set(['/tools/contoh/', '/_astro/a.js']));
  assert.deepEqual(belum.berkas.map((b) => b.u), ['/wasm/x.wasm']);
  assert.equal(belum.total, 1500);
});

test('berkas yatim mempertahankan berkas bersama + daftar baru', () => {
  const registri = {
    a: { versi: '1', berkas: ['/x.js', '/bersama.js', '/lama.js'], ukuran: 3, disimpanPada: 1 },
    b: { versi: '1', berkas: ['/bersama.js'], ukuran: 1, disimpanPada: 1 },
  };
  assert.deepEqual(berkasYatim(registri, 'a'), ['/x.js', '/lama.js']);
  assert.deepEqual(berkasYatim(registri, 'a', ['/x.js']), ['/lama.js']);
  assert.deepEqual(berkasYatim(registri, 'tidak-ada'), []);
});

test('parse registri menolak bentuk rusak', () => {
  assert.deepEqual(parseRegistriOffline(null), {});
  assert.deepEqual(parseRegistriOffline('bukan json'), {});
  const r = parseRegistriOffline(JSON.stringify({
    a: { versi: 'v', berkas: ['/x', 42], ukuran: 5, disimpanPada: 7 },
    rusak: { berkas: 'bukan array' },
  }));
  assert.deepEqual(r.a.berkas, ['/x']);
  assert.equal(r.rusak, undefined);
});

test('status pasang: terpasang > prompt > iOS > diam', () => {
  assert.equal(statusPasang({ standalone: true, adaPrompt: true, ios: true }), 'terpasang');
  assert.equal(statusPasang({ standalone: false, adaPrompt: true, ios: true }), 'prompt');
  assert.equal(statusPasang({ standalone: false, adaPrompt: false, ios: true }), 'ios');
  assert.equal(statusPasang({ standalone: false, adaPrompt: false, ios: false }), 'tidak');
});
