// Tes MED-6: media-pipeline/frame.ts bagian murni — filmstripTimes
// (titik tengah segmen (i+0,5)/N × durasi, count dijepit 1..60
// delta 11-13, durasi tak valid → kosong) dan scaledDimensions
// (rasio aspek dipertahankan, tidak pernah upscale, dimensi ganjil
// utuh). Seeked/Infinity/filmstrip butuh <video> asli → CDP smoke.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filmstripTimes, scaledDimensions, FILMSTRIP_MAX, VIDEO_MAX_BYTES } from '../src/lib/media-pipeline/frame.ts';

describe('filmstripTimes', () => {
  it('N merata di titik tengah segmen', () => {
    assert.deepEqual(filmstripTimes(10, 5), [1, 3, 5, 7, 9]);
    assert.deepEqual(filmstripTimes(3, 6), [0.25, 0.75, 1.25, 1.75, 2.25, 2.75]);
    assert.deepEqual(filmstripTimes(8, 1), [4]);
  });
  it('count dijepit 1..60 (cap delta 11-13)', () => {
    assert.equal(filmstripTimes(60, 999).length, FILMSTRIP_MAX);
    assert.equal(filmstripTimes(60, 0).length, 1);
    assert.equal(filmstripTimes(60, -5).length, 1);
    assert.equal(filmstripTimes(60, 2.9).length, 2);
  });
  it('durasi tepi: 0/negatif/Infinity/NaN → kosong', () => {
    assert.deepEqual(filmstripTimes(0, 6), []);
    assert.deepEqual(filmstripTimes(-3, 6), []);
    assert.deepEqual(filmstripTimes(Infinity, 6), []);
    assert.deepEqual(filmstripTimes(NaN, 6), []);
  });
  it('semua waktu di dalam (0, durasi)', () => {
    for (const t of filmstripTimes(7.3, 60)) assert.ok(t > 0 && t < 7.3);
  });
});

describe('scaledDimensions', () => {
  it('target null = asli', () => {
    assert.deepEqual(scaledDimensions(1920, 1080, null), { w: 1920, h: 1080 });
  });
  it('turun ke 720p/480p mempertahankan aspek', () => {
    assert.deepEqual(scaledDimensions(1920, 1080, 720), { w: 1280, h: 720 });
    assert.deepEqual(scaledDimensions(1920, 1080, 480), { w: 853, h: 480 });
    assert.deepEqual(scaledDimensions(1080, 1920, 720), { w: 405, h: 720 }); // potret
  });
  it('tidak pernah upscale melebihi native', () => {
    assert.deepEqual(scaledDimensions(640, 360, 720), { w: 640, h: 360 });
    assert.deepEqual(scaledDimensions(1280, 720, 720), { w: 1280, h: 720 });
  });
  it('dimensi ganjil dipertahankan, minimum 1', () => {
    assert.deepEqual(scaledDimensions(853, 479, null), { w: 853, h: 479 });
    assert.deepEqual(scaledDimensions(853, 479, 240), { w: 427, h: 240 });
    assert.deepEqual(scaledDimensions(0, 0, 720), { w: 1, h: 1 });
  });
  it('cap berkas 500 MB', () => {
    assert.equal(VIDEO_MAX_BYTES, 500 * 1024 * 1024);
  });
});
