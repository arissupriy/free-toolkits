import { test } from 'node:test';
import assert from 'node:assert/strict';
import { megapiksel, rasioAspek, ukuranCetak, skalaPas, formatByte, deteksiFormatGambar } from '../src/lib/image-viewer.ts';

test('dimensi: MP, rasio, cetak, skala pas', () => {
  assert.equal(megapiksel(4000, 3000), 12);
  assert.equal(rasioAspek(1920, 1080), '16:9');
  assert.equal(rasioAspek(1000, 1000), '1:1');
  assert.equal(rasioAspek(4032, 3024), '4:3');
  const c = ukuranCetak(3000, 2000, 300);
  assert.ok(Math.abs(c.cmW - 25.4) < 0.01);
  assert.equal(skalaPas(2000, 1000, 1000, 1000), 0.5);
  assert.equal(skalaPas(100, 100, 1000, 1000), 1);
});

test('format byte + magic bytes', () => {
  assert.equal(formatByte(512), '512 B');
  assert.match(formatByte(1536), /1,5 KB/);
  assert.equal(deteksiFormatGambar(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d])), 'PNG');
  assert.equal(deteksiFormatGambar(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'JPEG');
  assert.equal(deteksiFormatGambar(new TextEncoder().encode('<svg xmlns="x">')), 'SVG');
  assert.equal(deteksiFormatGambar(new Uint8Array([1, 2, 3])), 'Tidak dikenal');
});
