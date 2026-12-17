// Tes Hari Kerja (Wave C2): geser N hari kerja, tenggat mundur, grid bulan.
// Dataset libur nyata: 2026-01-01 (Kamis) Tahun Baru, 2026-12-25 (Jumat) Natal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geserHariKerja, mulaiPalingLambat, gridBulan, jenisHari } from '../src/lib/hari-kerja.ts';
import { parseISO, toISO, countWorkingDays } from '../src/lib/math-pipeline/calendar.ts';
import { holidaySet, HOLIDAY_COVERED_YEARS } from '../src/lib/math-pipeline/holidays.ts';

const opsi = (extra = {}) => ({
  weekend: new Set([0, 6]),
  datasetNational: holidaySet('national'),
  datasetCuti: holidaySet('cutiBersama'),
  includeDataset: true,
  includeCutiBersama: false,
  custom: new Set(),
  ...extra,
});
const geser = (iso, n, o = opsi()) => toISO(geserHariKerja(parseISO(iso), n, o));

test('dataset mencakup 2026-2027', () => {
  assert.deepEqual(HOLIDAY_COVERED_YEARS, [2026, 2027]);
});

test('geser maju melewati akhir pekan + libur nasional', () => {
  // Rabu 2026-12-23 +2 hari kerja: Kam 24 (1), Jum 25 Natal libur,
  // Sab/Min akhir pekan, Sen 28 (2)
  assert.equal(geser('2026-12-23', 2), '2026-12-28');
  // Jumat 2026-12-18 +1 = Senin 21
  assert.equal(geser('2026-12-18', 1), '2026-12-21');
  assert.equal(geser('2026-12-18', 0), '2026-12-18');
});

test('geser mundur simetris', () => {
  assert.equal(geser('2026-12-28', -2), '2026-12-23');
  assert.equal(geser('2026-12-21', -1), '2026-12-18');
});

test('akhir pekan Jumat-Sabtu dan libur kustom', () => {
  const jumSab = opsi({ weekend: new Set([5, 6]) });
  // Kamis 2026-12-17 +1 dengan libur Jum/Sab = Minggu 20
  assert.equal(geser('2026-12-17', 1, jumSab), '2026-12-20');
  const kustom = opsi({ custom: new Set(['2026-12-21']) });
  assert.equal(geser('2026-12-18', 1, kustom), '2026-12-22');
  // tanpa dataset, Natal dihitung hari kerja
  assert.equal(geser('2026-12-24', 1, opsi({ includeDataset: false })), '2026-12-25');
});

test('mulai paling lambat untuk tenggat', () => {
  // Tenggat Senin 2026-12-28, butuh 3 hari kerja (mulai dihitung):
  // Sen 28, Kam 24, Rab 23 -> mulai Rab 23
  assert.equal(toISO(mulaiPalingLambat(parseISO('2026-12-28'), 3, opsi())), '2026-12-23');
  // Tenggat jatuh Sabtu 26 -> dimundurkan ke Kam 24 (Jum Natal);
  // 1 hari kerja -> mulai Kam 24
  assert.equal(toISO(mulaiPalingLambat(parseISO('2026-12-26'), 1, opsi())), '2026-12-24');
});

test('konsisten dengan countWorkingDays inklusif', () => {
  const o = opsi();
  const awal = parseISO('2026-12-21');
  const akhir = geserHariKerja(awal, 9, o);
  const r = countWorkingDays(awal, akhir, o);
  assert.equal(r.workingDays, 10); // awal inklusif + 9 langkah
});

test('grid bulan: 42 sel, Senin dulu, tanggal 1 di tempatnya', () => {
  const g = gridBulan(2026, 12); // 1 Des 2026 = Selasa
  assert.equal(g.length, 42);
  assert.equal(g[0].hari, 1); // Senin
  assert.equal(g[0].iso, '2026-11-30');
  assert.equal(g[1].iso, '2026-12-01');
  assert.equal(g.filter((s) => s.dalamBulan).length, 31);
  assert.equal(jenisHari(parseISO('2026-12-25'), opsi()), 'dataset');
  assert.equal(jenisHari(parseISO('2026-12-26'), opsi()), 'weekend');
});
