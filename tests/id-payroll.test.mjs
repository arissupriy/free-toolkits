// Tes Node mesin id-payroll (Sprint GAJ-1, Kategori 14).
// Fixture = contoh resmi DJP (Tuan R, Tuan N) + Lampiran PMK 168/2023
// (Tuan A I.1, Tuan B I.2.1.1) — bukan incumbent. Dataset beku
// src/data/id-payroll.json; hash payload cocok meta.
// Jalankan: node --test tests/id-payroll.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PAYROLL_META, labelProvenans, datasetBasi, infoStatusPtkp,
  tarifTerBulanan, tarifTerHarian, pphTerBulanan, pphPasal17,
  rekalkulasiMasaTerakhir, iuranBpjs,
} from '../src/lib/id-payroll/index.ts';
import { jumlahTool } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(readFileSync(join(root, 'src/data/id-payroll.json'), 'utf8'));

test('hash payload dataset cocok meta.sha256 + meta D-4 lengkap', () => {
  const { meta, ...payload } = dataset;
  assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256);
  for (const f of ['sumberResmi', 'nomorAturan', 'tanggalBerlaku', 'validUntil', 'frozenAt', 'sha256']) {
    assert.ok(meta[f], `meta.${f} kosong`);
  }
  assert.equal(meta.validUntil, '2027-03-01');
  assert.ok(meta.unverified.length >= 1, 'item UNVERIFIED tercatat');
  assert.match(labelProvenans(), /snapshot 2026-12-13/);
});

test('banner basi validUntil: jam dimock sebelum/sesudah 2027-03-01', () => {
  assert.equal(datasetBasi(new Date('2027-02-28T12:00:00+07:00')), false);
  assert.equal(datasetBasi(new Date('2027-03-01T00:00:00+07:00')), true);
  assert.equal(datasetBasi(new Date('2026-12-13T12:00:00+07:00')), false);
});

test('pemetaan PTKP -> kategori TER (PP 58/2023 Pasal 2)', () => {
  const harap = { 'TK/0': ['A', 54000000], 'TK/1': ['A', 58500000], 'K/0': ['A', 58500000],
    'TK/2': ['B', 63000000], 'K/1': ['B', 63000000], 'TK/3': ['B', 67500000],
    'K/2': ['B', 67500000], 'K/3': ['C', 72000000] };
  for (const [status, [kat, ptkp]] of Object.entries(harap)) {
    const info = infoStatusPtkp(status);
    assert.equal(info.kategoriTer, kat, status);
    assert.equal(info.ptkp, ptkp, status);
  }
});

test('batas lapisan TER: tepat di batas & +Rp1', () => {
  assert.equal(tarifTerBulanan('A', 5400000), 0);
  assert.equal(tarifTerBulanan('A', 5400001), 0.25);
  assert.equal(tarifTerBulanan('B', 6200000), 0);
  assert.equal(tarifTerBulanan('B', 6200001), 0.25);
  assert.equal(tarifTerBulanan('C', 6600000), 0);
  assert.equal(tarifTerBulanan('C', 6600001), 0.25);
  assert.equal(tarifTerBulanan('A', 2000000000), 34);
  assert.equal(tarifTerHarian(450000), 0);
  assert.equal(tarifTerHarian(450001), 0.5);
  assert.equal(tarifTerHarian(2500000), 0.5);
});

test('fixture resmi Tuan R (DJP): TER Jan-Nov + rekalkulasi Desember', () => {
  const jan = pphTerBulanan('K/0', 10000000);
  assert.deepEqual([jan.kategoriTer, jan.tarifPersen, jan.pph], ['A', 2, 200000]);
  const des = rekalkulasiMasaTerakhir({
    status: 'K/0', brutoSetahun: 120000000,
    pengurangLainSetahun: 1200000, sudahDipotong: 11 * 200000,
  });
  assert.equal(des.biayaJabatan, 6000000);
  assert.equal(des.neto, 112800000);
  assert.equal(des.pkp, 54300000);
  assert.equal(des.pphSetahun, 2715000);
  assert.equal(des.pphMasaTerakhir, 515000);
});

test('fixture resmi Tuan A (Lampiran PMK 168/2023 I.1)', () => {
  const biasa = pphTerBulanan('K/0', 30080000);
  assert.deepEqual([biasa.tarifPersen, biasa.pph], [13, 3910400]);
  assert.equal(pphTerBulanan('K/0', 35080000).pph, 4911200); // Feb/Mei lembur
  assert.equal(pphTerBulanan('K/0', 50080000).pph, 9014400); // Jul bonus
  const des = rekalkulasiMasaTerakhir({
    status: 'K/0', brutoSetahun: 450960000,
    pengurangLainSetahun: 1200000 + 2400000, sudahDipotong: 50120000,
  });
  assert.equal(des.pkp, 382860000);
  assert.equal(des.pphSetahun, 64715000);
  assert.equal(des.pphMasaTerakhir, 14595000);
});

test('fixture resmi Tuan B (Lampiran PMK I.2.1.1): lebih potong', () => {
  const sep = pphTerBulanan('TK/0', 15500000);
  assert.deepEqual([sep.tarifPersen, sep.pph], [7, 1085000]);
  const des = rekalkulasiMasaTerakhir({
    status: 'TK/0', brutoSetahun: 62000000, bulanBekerja: 4,
    pengurangLainSetahun: 400000, sudahDipotong: 3 * 1085000,
  });
  assert.equal(des.biayaJabatan, 2000000);
  assert.equal(des.pkp, 5600000);
  assert.equal(des.pphSetahun, 280000);
  assert.equal(des.pphMasaTerakhir, -2975000);
});

test('fixture resmi Tuan N (DJP tidak tetap bulanan): TER tiap bulan', () => {
  const bruto = [4000000, 7000000, 1000000, 7000000, 8000000, 6000000, 7000000, 8000000, 6000000, 9000000, 2000000, 8000000];
  const harap = [0, 87500, 0, 87500, 120000, 45000, 87500, 120000, 45000, 157500, 0, 120000];
  const hasil = bruto.map((b) => pphTerBulanan('TK/0', b).pph);
  assert.deepEqual(hasil, harap);
  assert.equal(hasil.reduce((a, b) => a + b, 0), 870000);
});

test('Pasal 17 lapisan + PKP bulat bawah ribuan', () => {
  assert.equal(pphPasal17(60000000), 3000000);
  assert.equal(pphPasal17(250000000), 3000000 + 28500000);
  assert.equal(pphPasal17(0), 0);
  const r = rekalkulasiMasaTerakhir({ status: 'TK/0', brutoSetahun: 100000999, sudahDipotong: 0 });
  assert.equal(r.pkp % 1000, 0);
});

test('BPJS di bawah plafon: dua sisi, segmen menutup total persis', () => {
  const r = iuranBpjs({ upahDasar: 5000000 });
  assert.equal(r.kesehatan.pekerja, 50000);
  assert.equal(r.kesehatan.pemberiKerja, 200000);
  assert.equal(r.jht.pekerja, 100000);
  assert.equal(r.jht.pemberiKerja, 185000);
  assert.equal(r.jp.pekerja, 50000);
  assert.equal(r.jp.pemberiKerja, 100000);
  assert.equal(r.jkk.pemberiKerja, 12000); // sangat rendah 0,24%
  assert.equal(r.jkm.pemberiKerja, 15000);
  assert.equal(r.totalPekerja, 200000);
  assert.equal(r.total, r.totalPekerja + r.totalPemberiKerja);
  assert.equal(r.tarifKustom, false);
});

test('BPJS di atas plafon Kesehatan Rp12jt & JP Rp11.086.300', () => {
  const r = iuranBpjs({ upahDasar: 20000000, risikoJkk: 'tinggi' });
  assert.equal(r.kesehatan.dasar, 12000000);
  assert.equal(r.kesehatan.pekerja, 120000);
  assert.equal(r.kesehatan.pemberiKerja, 480000);
  assert.equal(r.jp.dasar, 11086300);
  assert.equal(r.jp.pekerja, 110863);
  assert.equal(r.jp.pemberiKerja, 221726);
  assert.equal(r.jht.pekerja, 400000); // tanpa plafon
  assert.equal(r.jkk.pemberiKerja, 254000); // 1,27% x 20jt
  assert.equal(r.jkm.pemberiKerja, 60000);
});

test('BPJS batas bawah Kesehatan = upah minimum bila diisi', () => {
  const r = iuranBpjs({ upahDasar: 3000000, upahMinimum: 4500000 });
  assert.equal(r.kesehatan.dasar, 4500000);
  assert.equal(r.kesehatan.pekerja, 45000);
  assert.equal(r.jht.dasar, 3000000);
});

test('tarif kustom mengubah hasil + terlabel', () => {
  const r = iuranBpjs({ upahDasar: 5000000, kustom: { plafonJp: 5000000, jkkPemberiKerjaPersen: 0.5 } });
  assert.equal(r.tarifKustom, true);
  assert.equal(r.jkk.pemberiKerja, 25000);
  const des = rekalkulasiMasaTerakhir({ status: 'TK/0', ptkpKustom: 108000000, brutoSetahun: 120000000, sudahDipotong: 0 });
  assert.equal(des.tarifKustom, true);
  assert.equal(des.ptkp, 108000000);
});

test('aritmetika registry GAJ-2: 246 tool', () => {
  const tools = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(tools.length, jumlahTool(), 'total tool dinamis dari registry');
});
