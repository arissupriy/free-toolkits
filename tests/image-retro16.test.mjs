// RETRO-16: geometri kolase persis worker + jepit opsi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clampCollageGap, clampCollageTarget, collageLayoutOf, collageGeometry } from '../src/lib/image-pipeline/retro16.ts';

const SIZES = [{ w: 800, h: 600 }, { w: 600, h: 800 }, { w: 1000, h: 500 }];

describe('collageGeometry', () => {
  it('horizontal: tinggi sama, lebar per rasio, gap di antara slot', () => {
    const g = collageGeometry(SIZES, 'horizontal', 8, 600, 600);
    assert.equal(g.width, 800 + 450 + 1200 + 16);
    assert.equal(g.height, 600);
    assert.deepEqual(g.slots.map((s) => [s.x, s.w]), [[0, 800], [808, 450], [1266, 1200]]);
  });
  it('vertikal: lebar sama, tinggi per rasio', () => {
    const g = collageGeometry(SIZES, 'vertical', 8, 600, 600);
    assert.equal(g.width, 600);
    assert.equal(g.height, 450 + 800 + 300 + 16);
    assert.deepEqual(g.slots.map((s) => [s.y, s.h]), [[0, 450], [458, 800], [1266, 300]]);
  });
  it('grid: kolom sqrt, sel persegi, slot kosong tidak digambar', () => {
    const g = collageGeometry(SIZES, 'grid', 8, 600, 600);
    assert.deepEqual([g.cols, g.rows, g.width, g.height], [2, 2, 1208, 1208]);
    assert.deepEqual(g.slots[2], { x: 0, y: 608, w: 600, h: 600 });
    const five = collageGeometry([...SIZES, ...SIZES.slice(0, 2)], 'grid', 0, 100, 600);
    assert.deepEqual([five.cols, five.rows, five.width, five.height], [3, 2, 300, 200]);
  });
  it('gap 0 dan satu gambar tidak menambah jarak', () => {
    assert.equal(collageGeometry(SIZES, 'horizontal', 0, 600, 600).width, 2450);
    assert.equal(collageGeometry([SIZES[0]], 'horizontal', 32, 600, 600).width, 800);
    assert.deepEqual(collageGeometry([], 'grid', 8, 600, 600).slots, []);
  });
  it('pembulatan slot sama dengan worker (round, bukan floor)', () => {
    // 333x200 pada tinggi 600 -> 999 persis; 100x33 -> 1818.18 -> 1818.
    const g = collageGeometry([{ w: 333, h: 200 }, { w: 100, h: 33 }], 'horizontal', 0, 600, 600);
    assert.deepEqual(g.slots.map((s) => s.w), [999, 1818]);
  });
});

describe('jepit opsi kolase', () => {
  it('gap 0..128, target 16..2048, nilai rusak ke bawaan', () => {
    assert.equal(clampCollageGap(-50), 0);
    assert.equal(clampCollageGap(999), 128);
    assert.equal(clampCollageGap(Number.NaN), 8);
    assert.equal(clampCollageTarget(0), 600);
    assert.equal(clampCollageTarget(4), 16);
    assert.equal(clampCollageTarget(99999), 2048);
    assert.equal(collageGeometry(SIZES, 'horizontal', -50, 600, 600).width, 2450);
  });
  it('layout tak dikenal jatuh ke horizontal seperti worker', () => {
    assert.equal(collageLayoutOf('grid'), 'grid');
    assert.equal(collageLayoutOf('diagonal'), 'horizontal');
    assert.equal(collageLayoutOf(undefined), 'horizontal');
  });
});
