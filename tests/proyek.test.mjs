// Tes logika murni proyek tersimpan eksplisit (Gelombang G chunk 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalisasiNamaProyek, namaDuplikatProyek, perkirakanUkuran,
  formatUkuranProyek, urutProyek, metaProyekValid, MAKS_NAMA_PROYEK,
} from '../src/lib/proyek.ts';

test('nama proyek: rapikan spasi, kosong ditolak, dipotong 80', () => {
  assert.equal(normalisasiNamaProyek('  Poster   promo  '), 'Poster promo');
  assert.equal(normalisasiNamaProyek('   '), null);
  assert.equal(normalisasiNamaProyek(42), null);
  assert.equal(normalisasiNamaProyek('x'.repeat(200)).length, MAKS_NAMA_PROYEK);
});

test('nama duplikat bebas tabrakan, tidak peka huruf besar', () => {
  assert.equal(namaDuplikatProyek('Poster', []), 'Poster (salinan)');
  assert.equal(namaDuplikatProyek('Poster', ['poster (salinan)']), 'Poster (salinan 2)');
  assert.equal(
    namaDuplikatProyek('Poster', ['Poster (salinan)', 'Poster (salinan 2)']),
    'Poster (salinan 3)');
});

test('perkiraan ukuran: string UTF-8, buffer, blob, objek bersarang, siklus', () => {
  assert.equal(perkirakanUkuran('abc'), 3);
  assert.equal(perkirakanUkuran('é'), 2);
  assert.equal(perkirakanUkuran(new ArrayBuffer(10)), 10);
  assert.equal(perkirakanUkuran(new Uint8Array(7)), 7);
  assert.equal(perkirakanUkuran(new Blob(['12345'])), 5);
  assert.ok(perkirakanUkuran({ a: 'xy', b: [new ArrayBuffer(4)] }) >= 8);
  const siklus = { nama: 'x' };
  siklus.diri = siklus;
  assert.ok(Number.isFinite(perkirakanUkuran(siklus)));
  assert.equal(perkirakanUkuran(null), 0);
});

test('format ukuran Indonesia', () => {
  assert.equal(formatUkuranProyek(512), '512 B');
  assert.equal(formatUkuranProyek(1536), '1,5 KB');
  assert.equal(formatUkuranProyek(2 * 1048576), '2,00 MB');
  assert.equal(formatUkuranProyek(-1), '—');
});

test('urutan proyek: terbaru diubah dulu', () => {
  const a = { id: '1', slug: 's', nama: 'A', dibuat: 1, diubah: 5, ukuran: 1 };
  const b = { id: '2', slug: 's', nama: 'B', dibuat: 1, diubah: 9, ukuran: 1 };
  assert.deepEqual(urutProyek([a, b]).map((p) => p.id), ['2', '1']);
});

test('validasi meta proyek menolak bentuk rusak', () => {
  assert.ok(metaProyekValid({ id: 'x', slug: 's', nama: 'N', dibuat: 1, diubah: 2, ukuran: 3 }));
  assert.ok(!metaProyekValid({ id: 'x', slug: 's' }));
  assert.ok(!metaProyekValid(null));
});
