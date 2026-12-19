import test from 'node:test';
import assert from 'node:assert/strict';
import { deteksiMagic, hexDump, entropi, statistikTeks, ruteSpesialis, formatUkuran, CAP_HASH_BYTES, CAP_TEKS_BYTES } from '../src/lib/file-inspector.ts';

test('deteksi magic PNG/PDF/ZIP + ekstensi menyamar', () => {
  const png = new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0]);
  assert.equal(deteksiMagic(png, 'foto.png').format.id, 'png');
  assert.equal(deteksiMagic(png, 'foto.png').ekstensiCocok, true);
  assert.equal(deteksiMagic(png, 'dokumen.pdf').ekstensiCocok, false);
  assert.equal(deteksiMagic(new TextEncoder().encode('%PDF-1.7'), 'a.pdf').format.id, 'pdf');
  assert.equal(deteksiMagic(new Uint8Array([1,2,3]), 'a.bin').format, null);
});
test('hex dump, entropi, statistik teks, cap', () => {
  assert.match(hexDump(new TextEncoder().encode('Halo')), /48 61 6c 6f/);
  assert.equal(entropi(new Uint8Array(100)), 0);
  const stat = statistikTeks(new TextEncoder().encode('satu dua\ntiga'));
  assert.equal(stat.kata, 3); assert.equal(stat.terlihatTeks, true);
  assert.equal(CAP_HASH_BYTES, 256 * 1024 * 1024);
  assert.equal(CAP_TEKS_BYTES, 16 * 1024 * 1024);
  assert.match(formatUkuran(1536), /KB/);
});
test('rute spesialis per jenis', () => {
  assert.ok(ruteSpesialis('pdf', false, 'a.pdf').some((r) => r.slug === 'pdf-inspector-pro'));
  assert.ok(ruteSpesialis(null, true, 'data.csv').some((r) => r.slug === 'csv-studio'));
  assert.ok(ruteSpesialis('png', false, 'a.png').some((r) => r.slug === 'image-viewer-dimensions'));
});
