import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromaKey, ekstrakTandaTangan, kotakIsi, persenTransparan, hexKeRgb } from '../src/lib/green-screen.ts';

const px = (...arr) => new Uint8ClampedArray(arr.flatMap(([r, g, b]) => [r, g, b, 255]));
test('chroma: hijau kunci transparan, kulit utuh, spill ditekan', () => {
  const data = px([0, 200, 0], [220, 170, 140], [120, 190, 110]);
  const out = chromaKey(data, { kunci: [0, 200, 0], toleransi: 60, kelembutan: 60, spill: 1 });
  assert.equal(out[3], 0);
  assert.equal(out[7], 255);
  assert.ok(out[9] <= 120, `spill hijau ${out[9]} harus <= kanal lain terbesar`);
});
test('tanda tangan: tinta gelap jadi alpha, kertas hilang, warna tinta diganti', () => {
  const data = px([20, 20, 60], [250, 248, 240], [150, 150, 150]);
  const out = ekstrakTandaTangan(data, { ambang: 110, kelembutan: 80, tinta: [10, 10, 120], balik: false });
  assert.equal(out[3], 255); assert.equal(out[2], 120);
  assert.equal(out[7], 0);
  assert.ok(out[11] > 0 && out[11] < 255);
});
test('kotak isi + persen transparan + hex', () => {
  const data = new Uint8ClampedArray(10 * 10 * 4);
  data[(5 * 10 + 5) * 4 + 3] = 255;
  assert.deepEqual(kotakIsi(data, 10, 10, 2), { x: 3, y: 3, w: 5, h: 5 });
  assert.equal(kotakIsi(new Uint8ClampedArray(16), 2, 2), null);
  assert.ok(persenTransparan(data) > 98);
  assert.deepEqual(hexKeRgb('#00c800'), [0, 200, 0]);
});
