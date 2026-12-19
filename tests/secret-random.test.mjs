import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buatSecret, indeksAcak, labelKekuatan, CHARSET } from '../src/lib/secret-random.ts';

test('hex/base64url/api-key: panjang + entropi = byte x 8', () => {
  assert.equal(buatSecret('hex', { panjang: 32 }).nilai.length, 64);
  assert.equal(buatSecret('hex', { panjang: 32 }).entropiBit, 256);
  const b = buatSecret('base64url', { panjang: 32 });
  assert.match(b.nilai, /^[A-Za-z0-9_-]+$/);
  assert.equal(b.entropiBit, 256);
  const k = buatSecret('api-key', { panjang: 24, prefix: 'sk-live' });
  assert.match(k.nilai, /^sk-live_[A-Za-z0-9_-]+$/);
  assert.equal(k.entropiBit, 192);
});

test('string charset + PIN + entropi jujur', () => {
  const s = buatSecret('string', { panjang: 20, charset: 'terbaca' });
  assert.equal(s.nilai.length, 20);
  assert.ok([...s.nilai].every((c) => CHARSET.terbaca.includes(c)));
  assert.ok(Math.abs(s.entropiBit - 20 * Math.log2(CHARSET.terbaca.length)) < 1e-9);
  const pin = buatSecret('pin', { panjang: 6 });
  assert.match(pin.nilai, /^\d{6}$/);
  assert.ok(Math.abs(pin.entropiBit - 6 * Math.log2(10)) < 1e-9);
  assert.match(labelKekuatan(pin.entropiBit).label, /Lemah/);
});

test('uuid v4 format + 122 bit', () => {
  const u = buatSecret('uuid');
  assert.match(u.nilai, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(u.entropiBit, 122);
});

test('rejection sampling menolak byte di luar batas (tanpa bias modulo)', () => {
  // maks=10 -> batas=250; byte 255 harus ditolak, berikutnya 7 dipakai.
  const antre = [255, 250, 7];
  assert.equal(indeksAcak(10, () => new Uint8Array([antre.shift()])), 7);
});
