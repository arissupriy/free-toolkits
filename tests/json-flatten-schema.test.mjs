// Tes JSON Flatten & Schema Generator (Wave C1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ratakan, objekRata, tidakRatakan, skemaDariContoh } from '../src/lib/json-flatten-schema.ts';

const CONTOH = {
  pengguna: { nama: 'Budi', email: 'budi@contoh.id', aktif: true },
  pesanan: [{ id: 1, total: 150000 }, { id: 2, total: 27500.5 }],
  catatan: null,
};

test('ratakan titik + indeks array', () => {
  const r = objekRata(CONTOH, { pemisah: '.', array: 'indeks' });
  assert.equal(r['pengguna.nama'], 'Budi');
  assert.equal(r['pesanan.0.total'], 150000);
  assert.equal(r['pesanan.1.total'], 27500.5);
  assert.equal(r['catatan'], null);
});

test('ratakan pemisah garis bawah + kurung siku', () => {
  const r = objekRata(CONTOH, { pemisah: '_', array: 'indeks' });
  assert.equal(r['pengguna_nama'], 'Budi');
  assert.equal(r['pesanan[0]_total'], 150000);
});

test('mode gabung: array jadi daun utuh', () => {
  const baris = ratakan(CONTOH, { pemisah: '.', array: 'gabung' });
  const pesanan = baris.find((b) => b.path === 'pesanan');
  assert.equal(pesanan.tipe, 'array');
  assert.equal(pesanan.nilai.length, 2);
});

test('bolak-balik ratakan -> tidakRatakan utuh', () => {
  for (const pemisah of ['.', '_']) {
    const rata = objekRata(CONTOH, { pemisah, array: 'indeks' });
    assert.deepEqual(tidakRatakan(rata, pemisah), CONTOH);
  }
  assert.deepEqual(
    tidakRatakan({ 'a[0].b': 1, 'a[1].b': 2 }, '.'),
    { a: [{ b: 1 }, { b: 2 }] });
});

test('skema: tipe, format email, integer vs number, required', () => {
  const s = skemaDariContoh(CONTOH);
  assert.equal(s.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.equal(s.type, 'object');
  assert.deepEqual(s.required, ['pengguna', 'pesanan', 'catatan']);
  assert.equal(s.properties.pengguna.properties.email.format, 'email');
  assert.equal(s.properties.pengguna.properties.aktif.type, 'boolean');
  assert.equal(s.properties.catatan.type, 'null');
  // total integer + desimal di item array -> number
  assert.equal(s.properties.pesanan.items.properties.total.type, 'number');
  assert.equal(s.properties.pesanan.items.properties.id.type, 'integer');
});

test('skema array contoh: kunci kadang absen jadi opsional', () => {
  const s = skemaDariContoh([
    { id: 1, nama: 'A', diskon: 10 },
    { id: 2, nama: 'B' },
  ]);
  assert.equal(s.type, 'array');
  assert.deepEqual(s.items.required, ['id', 'nama']);
  assert.ok(s.items.properties.diskon);
});

test('skema format date-time/uuid/uri ditebak', () => {
  const s = skemaDariContoh({
    dibuat: '2026-12-17T10:00:00Z',
    id: '550e8400-e29b-41d4-a716-446655440000',
    situs: 'https://arc.ai.id',
  });
  assert.equal(s.properties.dibuat.format, 'date-time');
  assert.equal(s.properties.id.format, 'uuid');
  assert.equal(s.properties.situs.format, 'uri');
});
