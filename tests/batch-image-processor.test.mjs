import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_BATCH, dimensiTarget, namaKeluaran, selesaikanTabrakanNama, ringkasanBatch, formatBytes } from '../src/lib/batch-image-processor.ts';

test('preset tujuan lengkap dan masuk akal', () => {
  assert.deepEqual(PRESET_BATCH.map(p => p.id), ['web', 'whatsapp', 'marketplace', 'thumbnail', 'arsip']);
  for (const p of PRESET_BATCH) { assert.ok(p.maksSisi >= 480); assert.ok(p.kualitas >= 70 && p.kualitas <= 95); }
});
test('dimensiTarget tanpa upscale', () => {
  assert.deepEqual(dimensiTarget(4000, 3000, 1600), { w: 1600, h: 1200, diskala: true });
  assert.deepEqual(dimensiTarget(800, 600, 1600), { w: 800, h: 600, diskala: false });
  assert.deepEqual(dimensiTarget(600, 1200, 480), { w: 240, h: 480, diskala: true });
});
test('namaKeluaran pola dan ekstensi format', () => {
  assert.equal(namaKeluaran('Foto Liburan.JPG', 0, '{nama}-web', 'webp'), 'Foto-Liburan-web.webp');
  assert.equal(namaKeluaran('a.png', 4, 'produk-{nomor:3}', 'jpeg'), 'produk-005.jpg');
  assert.equal(namaKeluaran('a.png', 0, '', 'asli'), 'a.png');
});
test('tabrakan dan ringkasan', () => {
  assert.deepEqual(selesaikanTabrakanNama(['a.webp', 'A.webp', 'b.webp']), ['a.webp', 'A-2.webp', 'b.webp']);
  assert.deepEqual(ringkasanBatch([1000, 3000], [500, 1500]), { totalAsli: 4000, totalHasil: 2000, hematPersen: 50 });
  assert.equal(formatBytes(1536), '1,5 KB');
});

import { kotakCropTengah, dimensiTransform } from '../src/lib/batch-image-processor.ts';
test('Wave F: crop rasio tengah + putar', () => {
  assert.deepEqual(kotakCropTengah(1600, 900, 1), { x: 350, y: 0, w: 900, h: 900 });
  assert.deepEqual(dimensiTransform(1600, 900, 90, 0), { w: 900, h: 1600 });
  assert.deepEqual(dimensiTransform(1600, 900, 0, 16 / 9), { w: 1600, h: 900 });
});
