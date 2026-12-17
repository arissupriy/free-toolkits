import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KATA_DICEWARE, indeksAcak, buatPassphrase, entropiBit, labelKekuatan } from '../src/lib/passphrase.ts';

test('daftar tepat 1024 kata unik huruf kecil', () => {
  assert.equal(KATA_DICEWARE.length, 1024);
  assert.equal(new Set(KATA_DICEWARE).size, 1024);
  assert.ok(KATA_DICEWARE.every((k) => /^[a-z]+$/.test(k)));
});
test('indeksAcak rejection sampling membuang nilai bias', () => {
  const nilai = [0xffffffff, 0xfffffffe, 5];
  let i = 0;
  // maks 3: batas = floor(2^32/3)*3 = 4294967295; dua nilai pertama ditolak? 0xffffffff=4294967295 tidak < batas, ditolak. Berikutnya 4294967294 < batas diterima.
  assert.equal(indeksAcak(3, () => new Uint32Array([nilai[i++]])), 4294967294 % 3);
  assert.equal(i, 2);
});
test('passphrase bentuk + entropi', () => {
  const o = { jumlahKata: 6, pemisah: '-', kapital: true, tambahAngka: true, tambahSimbol: true };
  const p = buatPassphrase(o);
  assert.match(p, /^([A-Z][a-z]+-){6}\d{2}[!@#$%^&*?]$/);
  assert.ok(Math.abs(entropiBit(o) - (60 + Math.log2(100) + Math.log2(9))) < 0.001);
  assert.equal(labelKekuatan(35), 'Lemah');
  assert.equal(labelKekuatan(60), 'Kuat');
  assert.equal(labelKekuatan(100), 'Luar biasa');
});
test('kata hasil selalu dari daftar', () => {
  const p = buatPassphrase({ jumlahKata: 8, pemisah: ' ', kapital: false, tambahAngka: false, tambahSimbol: false });
  p.split(' ').forEach((k) => assert.ok(KATA_DICEWARE.includes(k), k));
});
