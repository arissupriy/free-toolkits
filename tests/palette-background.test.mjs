// Tes Palette & Background Generator (Wave C2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  hslKeHex, hexKeHsl, rasioKontras, teksDiAtas, bangkitkanPalet,
  pasanganKontras, eksporCss, eksporTailwind, eksporJson,
  blobMesh, cssMesh, cssPola, cssNoise, rngBerSeed,
} from '../src/lib/palette-background.ts';

test('HSL <-> hex bolak-balik', () => {
  assert.equal(hslKeHex({ h: 0, s: 100, l: 50 }), '#FF0000');
  assert.equal(hslKeHex({ h: 120, s: 100, l: 25 }), '#008000');
  const hsl = hexKeHsl('#2563EB');
  assert.ok(Math.abs(hsl.h - 221) < 2);
  assert.equal(hexKeHsl('bukan'), null);
});

test('kontras WCAG: hitam-putih 21, teks di atas', () => {
  assert.ok(Math.abs(rasioKontras('#000000', '#FFFFFF') - 21) < 0.01);
  assert.equal(teksDiAtas('#FFFFFF'), '#000000');
  assert.equal(teksDiAtas('#111827'), '#FFFFFF');
});

test('palet harmoni: 5 warna, kunci dipertahankan, seed deterministik', () => {
  const a = bangkitkanPalet('triadic', 210, [], rngBerSeed(42));
  const b = bangkitkanPalet('triadic', 210, [], rngBerSeed(42));
  assert.deepEqual(a, b);
  assert.equal(a.length, 5);
  assert.ok(a.every((h) => /^#[0-9A-F]{6}$/.test(h)));
  const terkunci = bangkitkanPalet('analogous', 10, [null, '#123456'], rngBerSeed(1));
  assert.equal(terkunci[1], '#123456');
  // monochromatic: semua rona berdekatan dengan dasar
  const mono = bangkitkanPalet('monochromatic', 200, [], rngBerSeed(7));
  for (const hex of mono) {
    const h = hexKeHsl(hex).h;
    assert.ok(Math.min(Math.abs(h - 200), 360 - Math.abs(h - 200)) < 12, `${hex} rona ${h}`);
  }
});

test('pasangan kontras terurut + bendera AA', () => {
  const p = pasanganKontras(['#000000', '#FFFFFF', '#777777']);
  assert.equal(p.length, 6);
  assert.ok(p[0].rasio >= p[1].rasio);
  assert.equal(p[0].aa, true);
});

test('ekspor CSS/Tailwind/JSON memuat semua hex', () => {
  const palet = ['#111111', '#222222', '#333333', '#444444', '#555555'];
  for (const teks of [eksporCss(palet), eksporTailwind(palet), eksporJson(palet)]) {
    for (const hex of palet) assert.ok(teks.includes(hex), hex);
  }
  assert.ok(eksporCss(palet).startsWith(':root'));
  assert.equal(JSON.parse(eksporJson(palet)).length, 5);
});

test('latar mesh/pola/noise menghasilkan CSS sah', () => {
  const palet = bangkitkanPalet('complementary', 280, [], rngBerSeed(3));
  const blobs = blobMesh(palet, rngBerSeed(3));
  assert.equal(blobs.length, 5);
  const mesh = cssMesh(palet, blobs);
  assert.ok(mesh.includes('radial-gradient'));
  assert.ok(mesh.includes(palet[0]));
  for (const jenis of ['titik', 'grid', 'diagonal', 'cincin']) {
    assert.ok(cssPola(jenis, '#000000', '#FFFFFF').includes('background'));
  }
  assert.ok(cssNoise('#000000', '#FFFFFF').includes('feTurbulence'));
});
