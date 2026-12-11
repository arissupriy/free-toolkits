// RETRO-14: target resize per berkas (batch rasio berbeda), normalisasi
// sudut ketuk-putar, kotak pembatas rotasi bebas (worker memakai rumus sama).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { targetDimsFor, wrapAngle, rotatedDims } from '../src/lib/image-pipeline/retro14.ts';

describe('targetDimsFor', () => {
  it('lebar saja menjaga rasio tiap berkas sendiri', () => {
    assert.deepEqual(targetDimsFor({ w: 800, h: 600 }, 400, 0), { w: 400, h: 300 });
    assert.deepEqual(targetDimsFor({ w: 600, h: 800 }, 400, 0), { w: 400, h: 533 });
  });
  it('tinggi saja, keduanya persis, keduanya 0 = asli', () => {
    assert.deepEqual(targetDimsFor({ w: 800, h: 600 }, 0, 300), { w: 400, h: 300 });
    assert.deepEqual(targetDimsFor({ w: 800, h: 600 }, 500, 500), { w: 500, h: 500 });
    assert.deepEqual(targetDimsFor({ w: 800, h: 600 }, 0, 0), { w: 800, h: 600 });
    assert.equal(targetDimsFor(null, 400, 0), null);
  });
});

describe('wrapAngle + rotatedDims', () => {
  it('ketuk-putar relatif mendarat di (-180, 180]', () => {
    assert.equal(wrapAngle(90 + 90), 180);
    assert.equal(wrapAngle(180 + 90), -90);
    assert.equal(wrapAngle(-90 - 90), 180);
    assert.equal(wrapAngle(270), -90);
    assert.equal(wrapAngle(0), 0);
  });
  it('sudut siku persis, sudut bebas memperluas kanvas', () => {
    assert.deepEqual(rotatedDims(800, 600, 90), { w: 600, h: 800 });
    assert.deepEqual(rotatedDims(800, 600, -90), { w: 600, h: 800 });
    assert.deepEqual(rotatedDims(800, 600, 180), { w: 800, h: 600 });
    assert.deepEqual(rotatedDims(800, 600, 0), { w: 800, h: 600 });
    const d45 = rotatedDims(800, 600, 45);
    assert.deepEqual(d45, { w: 990, h: 990 });
    const d30 = rotatedDims(800, 600, 30);
    assert.ok(d30.w > 800 && d30.h > 600, 'kanvas membesar, sudut tak terpotong');
    assert.deepEqual(rotatedDims(800, 600, -30), d30);
  });
});
