// Tes geometri Video Crop/Mute/Rotate (Wave C2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dimensiTerputar, jepitCrop, cropRasio, cropPiksel, dimensiKeluaran,
} from '../src/lib/video-crop.ts';

test('dimensi terputar menukar sisi pada 90/270', () => {
  assert.deepEqual(dimensiTerputar(1920, 1080, 90), { lebar: 1080, tinggi: 1920 });
  assert.deepEqual(dimensiTerputar(1920, 1080, 180), { lebar: 1920, tinggi: 1080 });
  assert.deepEqual(dimensiTerputar(1920, 1080, 0), { lebar: 1920, tinggi: 1080 });
});

test('jepitCrop menjaga di dalam bingkai, minimum 5%', () => {
  assert.deepEqual(jepitCrop({ x: 0.9, y: -1, w: 0.5, h: 2 }), { x: 0.5, y: 0, w: 0.5, h: 1 });
  assert.equal(jepitCrop({ x: 0, y: 0, w: 0.01, h: 0.01 }).w, 0.05);
});

test('cropRasio 9:16 dari bingkai 16:9 terpusat', () => {
  const c = cropRasio(16 / 9, 9 / 16);
  assert.ok(Math.abs(c.w - (9 / 16) / (16 / 9)) < 1e-9);
  assert.equal(c.h, 1);
  assert.ok(Math.abs(c.x - (1 - c.w) / 2) < 1e-9);
  const lebar = cropRasio(9 / 16, 16 / 9);
  assert.equal(lebar.w, 1);
  assert.ok(lebar.h < 1);
});

test('cropPiksel + dimensiKeluaran genap', () => {
  assert.deepEqual(
    cropPiksel({ x: 0.25, y: 0, w: 0.5, h: 1 }, 1920, 1080),
    { left: 480, top: 0, width: 960, height: 1080 });
  assert.deepEqual(dimensiKeluaran(961, 1081, 0.5), { lebar: 480, tinggi: 540 });
  assert.deepEqual(dimensiKeluaran(1920, 1080, 1), { lebar: 1920, tinggi: 1080 });
  assert.deepEqual(dimensiKeluaran(20, 20, 0.1), { lebar: 16, tinggi: 16 });
});
