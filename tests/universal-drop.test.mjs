import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { detectDrop } from '../src/lib/universal-drop.ts';

const bytes = (...a) => new Uint8Array(a);
const text = (s) => new TextEncoder().encode(s);

test('magic bytes menang atas ekstensi menyesatkan', () => {
  assert.equal(detectDrop('foto.txt', bytes(0x89, 0x50, 0x4e, 0x47, 0x0d)).kind, 'image');
  assert.equal(detectDrop('dokumen.png', text('%PDF-1.7')).kind, 'pdf');
  assert.equal(detectDrop('arsip.bin', bytes(0x50, 0x4b, 0x03, 0x04)).kind, 'zip');
  assert.equal(detectDrop('data.xlsx', bytes(0x50, 0x4b, 0x03, 0x04)).kind, 'excel');
  assert.equal(detectDrop('db.dat', text('SQLite format 3\0')).kind, 'sqlite');
});

test('ekstensi dan mime untuk format teks', () => {
  assert.equal(detectDrop('penjualan.csv', text('a,b\n1,2')).kind, 'csv');
  assert.equal(detectDrop('konfig', text('{"a":1}')).kind, 'json');
  assert.equal(detectDrop('lagu.mp3', bytes(0x49, 0x44, 0x33)).kind, 'audio');
  assert.equal(detectDrop('klip.mp4', bytes(0, 0, 0, 0x18)).kind, 'video');
  assert.equal(detectDrop('misterius.xyz', bytes(1, 2, 3)).kind, 'unknown');
});

test('semua slug saran ada di registry (kecuali studio gelombang ini)', () => {
  const kinds = [
    ['a.png', bytes(0x89, 0x50, 0x4e, 0x47)], ['a.pdf', text('%PDF')], ['a.csv', text('a,b')],
    ['a.json', text('{}')], ['a.zip', bytes(0x50, 0x4b, 3, 4)], ['a.mp3', bytes(1)],
    ['a.mp4', bytes(1)], ['a.txt', text('halo')], ['a.md', text('# x')], ['a.svg', text('<svg')],
    ['a.xyz', bytes(9)],
  ];
  for (const [name, b] of kinds) {
    for (const s of detectDrop(name, b).suggestions) {
      if (s.slug === 'csv-studio' || s.slug === 'photo-editor') continue;
      assert.ok(existsSync(new URL(`../src/content/tools/${s.slug}.json`, import.meta.url)), s.slug);
    }
  }
});
