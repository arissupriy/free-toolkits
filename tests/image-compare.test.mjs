import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statistikDiff, petaDiff, labelKemiripan, formatPersen } from '../src/lib/image-compare.ts';
const px = (...arr) => new Uint8ClampedArray(arr.flatMap(([r, g, b]) => [r, g, b, 255]));

test('identik: 0% berubah, PSNR tak hingga', () => {
  const a = px([10, 20, 30], [200, 100, 50]);
  const s = statistikDiff(a, a);
  assert.equal(s.persenBerubah, 0); assert.equal(s.psnr, Infinity); assert.equal(s.maksSelisih, 0);
});
test('satu dari dua piksel berubah besar', () => {
  const s = statistikDiff(px([0, 0, 0], [100, 100, 100]), px([255, 0, 0], [100, 100, 100]));
  assert.equal(s.berubah, 1); assert.equal(s.persenBerubah, 50);
  assert.equal(s.maksSelisih, 255); assert.ok(s.psnr > 0 && s.psnr < 20);
});
test('ambang mengabaikan selisih kecil', () => {
  const s = statistikDiff(px([100, 100, 100]), px([110, 100, 100]), 16);
  assert.equal(s.berubah, 0);
});
test('peta diff dan label', () => {
  const m = petaDiff(px([0, 0, 0], [90, 90, 90]), px([255, 255, 255], [90, 90, 90]));
  assert.equal(m[0], 255); assert.ok(m[4] < 40);
  assert.equal(labelKemiripan(0), 'Identik per piksel');
  assert.equal(labelKemiripan(50), 'Sangat berbeda');
  assert.equal(formatPersen(0.1234), '0,123%');
});
