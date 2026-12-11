// RETRO-15: geometri split/slice jujur terhadap worker, arah BMP otomatis.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clampGridCount, splitGeometry, clampCell, sliceGeometry, bmpDirectionFor, formatLabel } from '../src/lib/image-pipeline/retro15.ts';

describe('splitGeometry', () => {
  it('tile floor + sisa tepi persis worker', () => {
    assert.deepEqual(splitGeometry(801, 601, 3, 3),
      { rows: 3, cols: 3, tileW: 267, tileH: 200, remX: 0, remY: 1, coveredW: 801, coveredH: 600 });
    assert.deepEqual(splitGeometry(800, 600, 2, 4),
      { rows: 2, cols: 4, tileW: 200, tileH: 300, remX: 0, remY: 0, coveredW: 800, coveredH: 600 });
  });
  it('baris/kolom dijepit 1..12', () => {
    assert.equal(clampGridCount(0), 1);
    assert.equal(clampGridCount(-5), 1);
    assert.equal(clampGridCount(99), 12);
    assert.equal(clampGridCount(Number.NaN), 1);
    assert.equal(splitGeometry(800, 600, 0, 99).cols, 12);
  });
});

describe('sliceGeometry', () => {
  it('sprite utuh + sisa tepi; sel raksasa = 0 sprite', () => {
    assert.deepEqual(sliceGeometry(800, 600, 64, 64),
      { cols: 12, rows: 9, count: 108, remX: 32, remY: 24, coveredW: 768, coveredH: 576 });
    assert.equal(sliceGeometry(100, 80, 128, 64).count, 0);
    assert.equal(sliceGeometry(800, 600, 16, 16).cols, 50);
  });
  it('sel dijepit minimal 1', () => {
    assert.equal(clampCell(0), 1);
    assert.equal(clampCell(-3), 1);
  });
});

describe('bmpDirectionFor + formatLabel', () => {
  it('BMP masuk -> ke PNG; PNG/JPG -> ke BMP', () => {
    assert.equal(bmpDirectionFor('image/bmp', 'a.bmp'), 'png');
    assert.equal(bmpDirectionFor('', 'a.BMP'), 'png');
    assert.equal(bmpDirectionFor('image/png', 'a.png'), 'bmp');
    assert.equal(bmpDirectionFor('image/jpeg', 'a.jpg'), 'bmp');
    assert.equal(bmpDirectionFor('image/webp', 'a.webp'), null);
  });
  it('label badge format', () => {
    assert.equal(formatLabel('image/png', 'a.png'), 'PNG');
    assert.equal(formatLabel('', 'a.bmp'), 'BMP');
    assert.equal(formatLabel('', 'tanpa-ekstensi'), 'Gambar');
  });
});
