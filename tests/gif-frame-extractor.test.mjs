import { test } from 'node:test';
import assert from 'node:assert/strict';
import gifenc from 'gifenc';
import gifuct from 'gifuct-js';
const { GIFEncoder, quantize, applyPalette } = gifenc;
const { parseGIF, decompressFrames } = gifuct;
import { kompositFrame, totalDurasiMs } from '../src/lib/gif-frame-extractor.ts';

function buatGifUji() {
  const enc = GIFEncoder();
  const warna = [[255, 0, 0], [0, 200, 0], [0, 0, 255]];
  const delay = [100, 200, 300];
  warna.forEach(([r, g, b], i) => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    for (let p = 0; p < 16; p++) rgba.set([r, g, b, 255], p * 4);
    const palet = quantize(rgba, 256);
    enc.writeFrame(applyPalette(rgba, palet), 4, 4, { palette: palet, delay: delay[i] });
  });
  enc.finish();
  return enc.bytes();
}

test('gifuct-js membaca balik GIF gifenc: 3 frame, delay, RGBA', () => {
  const bytes = buatGifUji();
  const gif = parseGIF(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  assert.equal(gif.lsd.width, 4);
  const frames = decompressFrames(gif, true);
  assert.equal(frames.length, 3);
  assert.deepEqual(frames.map((f) => f.delay), [100, 200, 300]);
  const penuh = kompositFrame(4, 4, frames);
  assert.deepEqual([...penuh[0].rgba.slice(0, 4)], [255, 0, 0, 255]);
  assert.deepEqual([...penuh[1].rgba.slice(0, 4)], [0, 200, 0, 255]);
  assert.deepEqual([...penuh[2].rgba.slice(0, 4)], [0, 0, 255, 255]);
  assert.equal(totalDurasiMs(penuh), 600);
});

test('komposit menghormati transparansi + disposal 2/3', () => {
  const patch = (rgba) => new Uint8ClampedArray(rgba);
  const frames = [
    { dims: { width: 2, height: 1, top: 0, left: 0 }, delay: 50, disposalType: 1,
      patch: patch([255, 0, 0, 255, 255, 0, 0, 255]) },
    { dims: { width: 1, height: 1, top: 0, left: 1 }, delay: 50, disposalType: 2,
      patch: patch([0, 0, 255, 255]) },
    { dims: { width: 1, height: 1, top: 0, left: 0 }, delay: 50, disposalType: 3,
      patch: patch([0, 0, 0, 0]) }, // transparan: merah tetap
    { dims: { width: 1, height: 1, top: 0, left: 0 }, delay: 50, disposalType: 1,
      patch: patch([0, 255, 0, 255]) },
  ];
  const penuh = kompositFrame(2, 1, frames);
  assert.deepEqual([...penuh[1].rgba], [255, 0, 0, 255, 0, 0, 255, 255]);
  // sesudah disposal 2 area frame-2 dibersihkan; frame-3 transparan di kiri
  assert.deepEqual([...penuh[2].rgba], [255, 0, 0, 255, 0, 0, 255, 0]);
  assert.deepEqual([...penuh[3].rgba.slice(0, 4)], [0, 255, 0, 255]);
});
