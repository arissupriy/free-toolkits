// RETRO-11: visual ukuran / anggaran sampel / peta bagian / estimasi ekspansi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sizeBars, compareSample, COMPARE_SAMPLE_BUDGET, partMapSegments,
  base64Expansion, hexStrip, matchedByteCount, verdictKind,
} from '../src/lib/file-pipeline/retro11-model.ts';
import { planParts } from '../src/lib/file-pipeline/split-join.ts';
import { estimateBase64Size } from '../src/lib/file-pipeline/base64-file.ts';

describe('sizeBars (byte nyata)', () => {
  it('kompresi: rasio, tabungan, fraksi batang', () => {
    const b = sizeBars(1000, 250);
    assert.equal(b.ratio, 0.25);
    assert.equal(b.savedBytes, 750);
    assert.equal(b.savingsPct, 75);
    assert.equal(b.inFrac, 1);
    assert.equal(b.outFrac, 0.25);
  });
  it('membesar (dekompresi/level 0): tabungan negatif jujur', () => {
    const b = sizeBars(100, 400);
    assert.equal(b.savedBytes, -300);
    assert.equal(b.savingsPct, -300);
    assert.equal(b.inFrac, 0.25);
    assert.equal(b.outFrac, 1);
  });
  it('masukan 0: rasio null, tanpa NaN', () => {
    const b = sizeBars(0, 20);
    assert.equal(b.ratio, null);
    assert.equal(b.savingsPct, null);
    assert.ok(Number.isFinite(b.inFrac) && Number.isFinite(b.outFrac));
  });
});

describe('compareSample (anggaran terbatasi)', () => {
  it('file besar: sampel tepat anggaran, bukan seluruh file', () => {
    const s = compareSample(500 * 1024 * 1024, 5);
    assert.equal(s.sampleBytes, COMPARE_SAMPLE_BUDGET);
    assert.equal(s.isWholeFile, false);
    assert.equal(s.totalWorkBytes, 5 * COMPARE_SAMPLE_BUDGET);
  });
  it('file kecil: seluruh file, kerja = ukuran × format', () => {
    const s = compareSample(1234, 5);
    assert.equal(s.sampleBytes, 1234);
    assert.equal(s.isWholeFile, true);
    assert.equal(s.totalWorkBytes, 6170);
  });
});

describe('partMapSegments (dari planParts)', () => {
  it('proporsional: fraksi jumlah 1, part terakhir lebih kecil', () => {
    const plans = planParts('a.bin', 100, 30, 'numeric'); // 30,30,30,10
    const segs = partMapSegments(plans);
    assert.equal(segs.length, 4);
    assert.ok(Math.abs(segs.reduce((a, s) => a + s.frac, 0) - 1) < 1e-9);
    assert.equal(segs[3].frac, 0.1);
    assert.equal(segs[3].isLast, true);
    assert.equal(segs[0].label, '1');
  });
  it('part sangat banyak diagregasi ≤48 segmen, ukuran utuh', () => {
    const plans = planParts('a.bin', 10000, 10, 'part'); // 1000 part
    const segs = partMapSegments(plans);
    assert.ok(segs.length <= 48, String(segs.length));
    assert.equal(segs.reduce((a, s) => a + s.size, 0), 10000);
    assert.equal(segs[segs.length - 1].lastIndex, 1000);
    assert.ok(Math.abs(segs.reduce((a, s) => a + s.frac, 0) - 1) < 1e-9);
  });
  it('satu part = satu segmen penuh', () => {
    const segs = partMapSegments(planParts('a.bin', 50, 100, 'numeric'));
    assert.equal(segs.length, 1);
    assert.equal(segs[0].frac, 1);
  });
});

describe('base64Expansion (estimasi +33%)', () => {
  it('cocok estimateBase64Size engine, overhead tepat', () => {
    for (const n of [0, 1, 2, 3, 4, 100, 1023, 1024, 999999]) {
      const e = base64Expansion(n);
      assert.equal(e.encodedChars, estimateBase64Size(n), String(n));
      assert.equal(e.overheadChars, e.encodedChars - n);
      if (n > 0) assert.ok(Math.abs(e.fileFrac + e.overheadFrac - 1) < 1e-9);
    }
  });
  it('3 byte -> 4 karakter, overhead 33,3%', () => {
    const e = base64Expansion(3000);
    assert.equal(e.encodedChars, 4000);
    assert.ok(Math.abs(e.overheadPct - 100 / 3) < 1e-9);
    assert.equal(e.fileFrac, 0.75);
  });
});

describe('hexStrip + verdictKind', () => {
  it('magic PNG ter-highlight, ASCII terbaca, batas limit', () => {
    const bytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    const cells = hexStrip(bytes, 4, 256);
    assert.deepEqual(cells.map((c) => c.hex), ['89', '50', '4E', '47', '0D', '0A']);
    assert.deepEqual(cells.map((c) => c.matched), [true, true, true, true, false, false]);
    assert.equal(cells[1].ascii, 'P');
    assert.equal(cells[0].ascii, '·');
    assert.equal(hexStrip(new Uint8Array(1000), 0, 32).length, 32);
  });
  it('matchedByteCount dari hex ber-spasi', () => {
    assert.equal(matchedByteCount('89 50 4E 47'), 4);
    assert.equal(matchedByteCount(undefined), 0);
    assert.equal(matchedByteCount(''), 0);
  });
  it('klasifikasi vonis: tidak-cocok menang atas format', () => {
    assert.equal(verdictKind({ hasFormat: true, heuristic: false, extensionStatus: 'tidak-cocok' }), 'tidak-cocok');
    assert.equal(verdictKind({ hasFormat: true, heuristic: false, extensionStatus: 'cocok' }), 'cocok');
    assert.equal(verdictKind({ hasFormat: false, heuristic: true, extensionStatus: 'tidak-dikenal' }), 'heuristik');
    assert.equal(verdictKind({ hasFormat: false, heuristic: false, extensionStatus: 'tidak-dikenal' }), 'tidak-dikenal');
  });
});
