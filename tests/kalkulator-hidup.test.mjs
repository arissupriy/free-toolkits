import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diskonBertumpuk, cagr, proyeksiInvestasi, bulanCapaiTarget, bmi, tdee, umurDari, paceLari, biayaBbm, biayaListrik, mingguIso, formatRupiah } from '../src/lib/kalkulator-hidup.ts';

test('diskon bertumpuk 50%+20% bukan 70%', () => {
  const d = diskonBertumpuk(100000, [50, 20]);
  assert.equal(d.akhir, 40000);
  assert.equal(d.efektifPersen, 60);
});
test('CAGR + proyeksi + target', () => {
  assert.ok(Math.abs(cagr(100, 200, 10) - 7.177) < 0.01);
  const p = proyeksiInvestasi(0, 1000000, 0, 0, 2);
  assert.equal(p[2].nominal, 24000000);
  const p2 = proyeksiInvestasi(10000000, 0, 12, 3, 1);
  assert.ok(p2[1].nominal > 11190000 && p2[1].riil < p2[1].nominal);
  assert.equal(bulanCapaiTarget(0, 1000000, 0, 12000000), 12);
  assert.equal(bulanCapaiTarget(0, 0, 0, 1), null);
});
test('BMI/TDEE/umur', () => {
  assert.equal(bmi(70, 175).kategori, 'Normal');
  assert.ok(Math.abs(bmi(70, 175).nilai - 22.857) < 0.01);
  const t = tdee(70, 175, 30, true, 1.55);
  assert.ok(Math.abs(t.bmr - 1648.75) < 0.01);
  assert.deepEqual(umurDari(new Date(1990, 4, 17), new Date(2026, 11, 17)),
    { tahun: 36, bulan: 7, hari: 0, totalHari: umurDari(new Date(1990, 4, 17), new Date(2026, 11, 17)).totalHari });
});
test('pace, BBM, listrik, minggu ISO', () => {
  assert.equal(paceLari(10, 3000).detikPerKm, 300);
  assert.equal(paceLari(10, 3000).kecepatanKmh, 12);
  assert.deepEqual(biayaBbm(100, 20, 10000), { liter: 5, biaya: 50000 });
  assert.deepEqual(biayaListrik(100, 10, 30, 1500), { kwh: 30, biaya: 45000 });
  assert.deepEqual(mingguIso(new Date(2026, 11, 17)), { minggu: 51, tahunIso: 2026 });
  assert.deepEqual(mingguIso(new Date(2027, 0, 1)), { minggu: 53, tahunIso: 2026 });
  assert.equal(formatRupiah(1234567), 'Rp1.234.567');
});
