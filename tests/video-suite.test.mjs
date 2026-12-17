import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dimensiResize, bitrateSaran, estimasiUkuranMB, durasiSesudahKecepatan, gridThumbnail, formatUkuran } from '../src/lib/video-suite.ts';

test('resize menjaga rasio, genap, tidak upscale', () => {
  assert.deepEqual(dimensiResize(1920, 1080, 720), { lebar: 1280, tinggi: 720 });
  assert.deepEqual(dimensiResize(640, 360, 1080), { lebar: 640, tinggi: 360 });
  const vertikal = dimensiResize(1080, 1920, 720);
  assert.equal(vertikal.tinggi, 720);
  assert.equal(vertikal.lebar % 2, 0);
});
test('bitrate + estimasi + durasi kecepatan', () => {
  assert.ok(bitrateSaran(1280, 720) > 2_000_000);
  assert.ok(Math.abs(estimasiUkuranMB(60, 8_000_000, 0) - 60) < 0.01);
  assert.equal(durasiSesudahKecepatan(120, 2), 60);
  assert.equal(durasiSesudahKecepatan(120, 0.5), 240);
});
test('grid thumbnail + format ukuran', () => {
  assert.deepEqual(gridThumbnail(12), { kolom: 4, baris: 3 });
  assert.deepEqual(gridThumbnail(4), { kolom: 2, baris: 2 });
  assert.equal(formatUkuran(1536), '1,5 KB');
});
