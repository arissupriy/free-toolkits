// Tes Mock Data Generator Indonesia: determinisme seed, fiktif
// berlabel (tanpa NIK/NPWP), ekspor JSON/CSV/SQL/TS.
// Jalankan: node --test tests/mock-data-id.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateMock, ekspor, keCsv, keSql, namaTabelAman, PRESET } from '../src/lib/mock-data-id.ts';

test('seed sama = data sama persis; seed beda = data beda', () => {
  const a = generateMock('pelanggan', 20, 'warung-senja');
  const b = generateMock('pelanggan', 20, 'warung-senja');
  const c = generateMock('pelanggan', 20, 'seed-lain');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('semua preset menghasilkan baris dengan kolom khas', () => {
  for (const p of PRESET) {
    const rows = generateMock(p.id, 5, 'uji');
    assert.equal(rows.length, 5, p.id);
  }
  assert.ok('telepon_fiktif' in generateMock('pelanggan', 1, 'x')[0]);
  assert.ok('total_idr' in generateMock('order', 1, 'x')[0]);
  assert.ok('sku' in generateMock('produk', 1, 'x')[0]);
  assert.ok('jabatan' in generateMock('karyawan', 1, 'x')[0]);
  assert.ok('nama_usaha' in generateMock('umkm', 1, 'x')[0]);
});

test('TIDAK ada NIK/NPWP/rekening; email .example; telepon blok 0000', () => {
  for (const p of PRESET) {
    const rows = generateMock(p.id, 50, 'privasi');
    const teks = JSON.stringify(rows).toLowerCase();
    for (const kunci of Object.keys(rows[0])) {
      assert.ok(!/nik|npwp|rekening|ktp/i.test(kunci), `${p.id}.${kunci}`);
    }
    assert.ok(!/\b\d{16}\b/.test(teks), `16 digit di ${p.id}`);
    for (const r of rows) {
      if (r.email) assert.ok(String(r.email).endsWith('@contoh.example'));
      if (r.telepon_fiktif) assert.match(String(r.telepon_fiktif), /^0812-0000-\d{4}$/);
    }
  }
});

test('order: total = qty x harga', () => {
  for (const r of generateMock('order', 30, 'hitung')) {
    assert.equal(r.total_idr, r.qty * r.harga_satuan_idr);
  }
});

test('jumlah dibatasi 1..1000', () => {
  assert.equal(generateMock('produk', 0, 'x').length, 1);
  assert.equal(generateMock('produk', 99999, 'x').length, 1000);
});

test('ekspor JSON valid dan CSV berheader', () => {
  const rows = generateMock('pelanggan', 3, 'ekspor');
  assert.equal(JSON.parse(ekspor(rows, 'pelanggan', 'json')).length, 3);
  const csv = keCsv(rows);
  assert.ok(csv.startsWith('id,nama,email,telepon_fiktif'));
  assert.equal(csv.split('\n').length, 4);
});

test('CSV mengutip koma/kutip; SQL meng-escape kutip tunggal', () => {
  const rows = [{ nama: 'A, "B"', catatan: "o'clock" }];
  assert.ok(keCsv(rows).includes('"A, ""B"""'));
  assert.ok(keSql(rows, 'uji').includes("'o''clock'"));
  assert.ok(keSql(rows, 'uji').includes('FIKTIF'));
});

test('nama tabel SQL disanitasi', () => {
  assert.equal(namaTabelAman('Order; DROP TABLE x'), 'order__drop_table_x');
  assert.equal(namaTabelAman('123abc'), '_123abc');
});

test('ekspor TypeScript: interface + const bertipe', () => {
  const ts = ekspor(generateMock('karyawan', 2, 'ts'), 'karyawan', 'ts');
  assert.match(ts, /export interface Karyawan \{/);
  assert.match(ts, /gaji_pokok_idr: number;/);
  assert.match(ts, /export const dataKaryawan: Karyawan\[\]/);
});
