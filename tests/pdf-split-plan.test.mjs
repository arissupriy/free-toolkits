// Tes Node logika murni split RETRO-3 (ketuk-untuk-memotong + validasi
// rentang hidup). Semantik harus cermin parseRanges pdflib-engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partsFromCuts, cutsFromParts, partsFromSpan, validateRanges, rangesSpecFromParts, partLabel } from '../src/lib/pdf-pipeline/split-plan.ts';

test('partsFromCuts: tanpa potongan = satu bagian utuh', () => {
  assert.deepEqual(partsFromCuts(5, []), [[1, 5]]);
  assert.deepEqual(partsFromCuts(1, []), [[1, 1]]);
  assert.deepEqual(partsFromCuts(0, [1]), []);
});

test('partsFromCuts: potongan tak urut/duplikat/di luar rentang dinormalisasi', () => {
  assert.deepEqual(partsFromCuts(6, [4, 2, 2, 0, 6, 99]), [[1, 2], [3, 4], [5, 6]]);
});

test('cutsFromParts kebalikan partsFromCuts', () => {
  const parts = partsFromCuts(9, [3, 7]);
  assert.deepEqual(cutsFromParts(parts), [3, 7]);
  assert.deepEqual(cutsFromParts([[1, 4]]), []);
});

test('partsFromSpan cermin mode span engine', () => {
  assert.deepEqual(partsFromSpan(7, 3), [[1, 3], [4, 6], [7, 7]]);
  assert.deepEqual(partsFromSpan(7, 0), []);
  assert.deepEqual(partsFromSpan(7, 1.5), []);
});

test('validateRanges menerima format engine', () => {
  const v = validateRanges('1-3,5,8', 10);
  assert.equal(v.ok, true);
  assert.deepEqual(v.parts, [[1, 3], [5, 5], [8, 8]]);
  assert.equal(validateRanges(' 2 - 4 , 6 ', 6).ok, true);
});

test('validateRanges menolak dengan pesan spesifik', () => {
  for (const [spec, total] of [['', 5], ['1,,2', 5], ['3-1', 5], ['0-2', 5], ['4-9', 5], ['9', 5], ['a', 5], ['1-2-3', 5], ['1.5', 5]]) {
    const v = validateRanges(spec, total);
    assert.equal(v.ok, false, spec);
    assert.ok(v.message.length > 0, spec);
    assert.deepEqual(v.parts, []);
  }
});

test('rangesSpecFromParts + partLabel', () => {
  assert.equal(rangesSpecFromParts([[1, 3], [4, 4], [5, 8]]), '1-3,4,5-8');
  assert.equal(partLabel(0, [1, 3]), 'Bagian 1 · hal. 1–3');
  assert.equal(partLabel(1, [4, 4]), 'Bagian 2 · hal. 4');
});
