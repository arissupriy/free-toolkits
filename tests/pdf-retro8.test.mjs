// Tes Node model murni RETRO-8: meter sandi, preset izin, geometri cap
// nomor halaman, sorot cari teks, estimasi kompres. Presentasi saja —
// kontrak engine PDF beku.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  passwordStrength, matchState, PERMISSION_PRESETS, presetForPermissions,
  stampStyle, highlightSegments, countHits, compressEstimateBytes,
} from '../src/lib/pdf-pipeline/retro8-model.ts';

test('meter sandi: kosong 0, pendek lemah, panjang campuran kuat', () => {
  assert.equal(passwordStrength('').score, 0);
  assert.equal(passwordStrength('abc').score, 1);
  const mid = passwordStrength('kucing123');
  assert.ok(mid.score >= 2 && mid.score <= 3, `mid=${mid.score}`);
  const strong = passwordStrength('Kucing!Terbang#2026-Laut');
  assert.equal(strong.score, 4);
  assert.ok(strong.bits > mid.bits);
  assert.ok(strong.label.length > 0);
});

test('meter sandi: pengulangan dihukum', () => {
  assert.ok(passwordStrength('aaaaaaaaaaaa').score < passwordStrength('aB3!xY9#qW7z').score);
});

test('kecocokan user/owner: kosong=samakan, sama, berbeda', () => {
  assert.equal(matchState('rahasia', ''), 'samakan');
  assert.equal(matchState('rahasia', 'rahasia'), 'sama');
  assert.equal(matchState('rahasia', 'lain'), 'berbeda');
  assert.equal(matchState('', ''), 'kosong');
});

test('preset izin bolak-balik', () => {
  assert.deepEqual(PERMISSION_PRESETS['hanya-baca'], { print: false, copy: false, modify: false });
  assert.deepEqual(PERMISSION_PRESETS['cetak'], { print: true, copy: false, modify: false });
  assert.deepEqual(PERMISSION_PRESETS['standar'], { print: true, copy: true, modify: false });
  assert.deepEqual(PERMISSION_PRESETS['bebas'], { print: true, copy: true, modify: true });
  assert.equal(presetForPermissions({ print: true, copy: true, modify: false }), 'standar');
  assert.equal(presetForPermissions({ print: false, copy: true, modify: false }), null);
});

test('geometri cap nomor: 6 posisi di dalam halaman', () => {
  // A4 pt 595x842, margin 36, font 10.
  const bc = stampStyle('bc', 36, 595, 842, 10);
  assert.equal(bc.left, '50%');
  assert.equal(bc.transform, 'translateX(-50%)');
  assert.ok(Math.abs(parseFloat(bc.bottom) - (36 / 842) * 100) < 0.01);
  const tl = stampStyle('tl', 36, 595, 842, 10);
  assert.ok(Math.abs(parseFloat(tl.left) - (36 / 595) * 100) < 0.01);
  assert.ok(Math.abs(parseFloat(tl.top) - (36 / 842) * 100) < 0.01);
  const tr = stampStyle('tr', 36, 595, 842, 10);
  assert.ok(parseFloat(tr.right) > 0 && tr.left === undefined);
  const bl = stampStyle('bl', 0, 595, 842, 10);
  assert.equal(bl.left, '0%');
  assert.equal(bl.bottom, '0%');
});

test('sorot cari: segmen hit utuh, tanpa query satu segmen', () => {
  assert.deepEqual(highlightSegments('Halo dunia halo', ''), [{ text: 'Halo dunia halo', hit: false }]);
  const segs = highlightSegments('Halo dunia halo', 'halo');
  assert.equal(segs.map((s) => s.text).join(''), 'Halo dunia halo');
  assert.equal(segs.filter((s) => s.hit).length, 2);
  assert.equal(countHits('Halo dunia halo', 'HALO'), 2);
  assert.equal(countHits('abc', 'x'), 0);
  // Karakter regex diperlakukan harfiah.
  assert.equal(countHits('a.c aac', 'a.c'), 1);
});

test('estimasi kompres kuat: jpeg halaman-1 x jumlah halaman', () => {
  assert.equal(compressEstimateBytes(1000, 5), 5000);
  assert.equal(compressEstimateBytes(0, 5), 0);
  assert.equal(compressEstimateBytes(1000, 0), 1000);
});
