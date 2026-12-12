// RETRO-17: geometri sprite sheet persis worker + jepit padding + atlas/CSS.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clampSpritePadding, spriteGeometry, spriteAtlas, spriteCss } from '../src/lib/image-pipeline/retro17.ts';

// A merah 800x600, B hijau 600x800, C biru 1000x500 (fixture smoke CDP).
const SIZES = [{ w: 800, h: 600 }, { w: 600, h: 800 }, { w: 1000, h: 500 }];

describe('spriteGeometry', () => {
  it('strip rata atas: x berjalan + padding di antara, tinggi = tertinggi', () => {
    const g = spriteGeometry(SIZES, 8);
    assert.equal(g.width, 800 + 8 + 600 + 8 + 1000);
    assert.equal(g.height, 800);
    assert.deepEqual(g.frames.map((f) => [f.name, f.x, f.y, f.w, f.h]), [
      ['sprite-1', 0, 0, 800, 600],
      ['sprite-2', 808, 0, 600, 800],
      ['sprite-3', 1416, 0, 1000, 500],
    ]);
  });
  it('padding 0 dan satu sprite tidak menambah jarak', () => {
    assert.equal(spriteGeometry(SIZES, 0).width, 2400);
    const one = spriteGeometry([SIZES[0]], 16);
    assert.deepEqual([one.width, one.height, one.frames[0].x], [800, 600, 0]);
  });
  it('kosong = sheet 0x0 tanpa frame', () => {
    assert.deepEqual(spriteGeometry([], 8), { width: 0, height: 0, padding: 8, frames: [] });
  });
  it('urutan menentukan x: tukar urutan, koordinat mengikuti', () => {
    const g = spriteGeometry([SIZES[2], SIZES[1], SIZES[0]], 8);
    assert.deepEqual(g.frames.map((f) => f.x), [0, 1008, 1616]);
    assert.equal(g.width, 2416);
  });
});

describe('clampSpritePadding', () => {
  it('jepit 0..64, bulatkan, NaN jadi 0', () => {
    assert.equal(clampSpritePadding(-50), 0);
    assert.equal(clampSpritePadding(9999), 64);
    assert.equal(clampSpritePadding(7.6), 8);
    assert.equal(clampSpritePadding(Number.NaN), 0);
    assert.equal(spriteGeometry(SIZES, -50).width, 2400);
  });
});

describe('spriteAtlas + spriteCss', () => {
  it('atlas persis bentuk atlas.json worker', () => {
    assert.deepEqual(spriteAtlas(spriteGeometry(SIZES, 8).frames), {
      'sprite-1': { x: 0, y: 0, w: 800, h: 600 },
      'sprite-2': { x: 808, y: 0, w: 600, h: 800 },
      'sprite-3': { x: 1416, y: 0, w: 1000, h: 500 },
    });
  });
  it('CSS background-position negatif dari koordinat yang sama', () => {
    const css = spriteCss(spriteGeometry(SIZES, 8).frames);
    assert.ok(css.includes('.sprite-2 { width: 600px; height: 800px; background-position: -808px -0px; }'));
    assert.equal(css.split('\n').length, 3);
  });
});
