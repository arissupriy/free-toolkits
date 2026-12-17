import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutKontak, tandaBaris, deteksiOverlap, tinggiStitch } from '../src/lib/gabung-gambar-pro.ts';

test('layout kontak 6 gambar 3 kolom ber-caption', () => {
  const l = layoutKontak(6, 3, 300, 0.75, 16, 36);
  assert.equal(l.lebar, 16 + 3 * 316);
  assert.equal(l.sel.length, 6);
  assert.deepEqual([l.sel[4].x, l.sel[4].y], [16 + 316, 16 + 225 + 36 + 16]);
  assert.equal(l.sel[0].captionY, 16 + 225);
});
test('deteksi overlap menemukan tumpang tindih persis', () => {
  // A: baris 0..99 (nilai = indeks), B: baris 70..169 -> overlap 30
  const tanda = (dari, sampai) => Array.from({ length: sampai - dari }, (_, i) => [dari + i, dari + i, dari + i]);
  const r = deteksiOverlap(tanda(0, 100), tanda(70, 170), 60);
  assert.equal(r.overlap, 30); assert.equal(r.selisih, 0);
});
test('tanpa overlap mengembalikan 0', () => {
  const a = Array.from({ length: 50 }, () => [0, 0, 0]);
  const b = Array.from({ length: 50 }, (_, i) => [200 + i, 0, 0]);
  assert.equal(deteksiOverlap(a, b, 40).overlap, 0);
});
test('tandaBaris dan tinggiStitch', () => {
  const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 255, 0, 255, 0, 255]);
  const t = tandaBaris(data, 2, 2, 1);
  assert.deepEqual(t[0], [127.5, 0, 127.5]);
  assert.equal(tinggiStitch([800, 800, 800], [120, 90]), 2190);
});
