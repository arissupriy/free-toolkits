// Tes FIN-3: kerangka tarif #139 (finance-pipeline/freelance.ts).
// Urutan rumus mengikat (riset §6 = konsep §2 #139 = rencana FIN-3):
//   tarif/jam = (target + biaya + cadangan pajak + cadangan
//   non-billable) / jam billable; cadangan pajak = % DARI BASIS
//   (target + biaya), ditambahkan di atasnya — bukan gross-up
//   (tidak ada pembagi (1 − tarif) di dokumen mana pun).
//
// Fixture dihitung tangan:
//   target 120 jt + biaya 24 jt = basis 144 jt
//   cadangan pajak 10% × 144 jt = 14,4 jt; cadangan lain 9,6 jt
//   → pendapatan perlu 168 jt
//   jam billable: 240 hari (= 5 hari × 48 minggu) × 8 jam × 60%
//   = 1.152 jam → tarif 168 jt / 1.152 = Rp145.833,33/jam.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  billableHours, computeFreelanceRate, impliedIncome,
  impliedRateForBudget, priceProject, utilizationSensitivity,
} from '../src/lib/finance-pipeline/index.ts';

const INPUT = {
  targetAnnual: 120000000,
  overheadAnnual: 24000000,
  taxReservePct: 10,
  nonBillableReserveAnnual: 9600000,
  workingDaysPerYear: 240,
  hoursPerDay: 8,
  utilizationPct: 60,
};
const near = (a, b, tol = 1) => Math.abs(a - b) <= tol;

describe('#139 kerangka tarif — fixture tangan', () => {
  const r = computeFreelanceRate(INPUT);

  it('basis, cadangan pajak (% dari basis), dan pendapatan perlu persis', () => {
    assert.equal(r.base, 144000000);
    assert.equal(r.taxReserveAmount, 14400000);
    assert.equal(r.requiredRevenue, 168000000);
    assert.equal(r.monthlyRevenue, 14000000);
  });

  it('jam billable 240 × 8 × 60% = 1.152 jam (= 5 hari × 48 minggu × 8 × 60%)', () => {
    assert.equal(billableHours(240, 8, 60), 1152);
    assert.equal(r.billableHours, 1152);
  });

  it('tarif per jam & per hari dari fixture', () => {
    assert.ok(near(r.hourlyRate, 168000000 / 1152, 0.01));
    assert.ok(near(r.dayRate, (168000000 / 1152) * 8, 0.01));
  });

  it('sensitivitas utilisasi: 40% → Rp218.750, 80% → Rp109.375', () => {
    const s = utilizationSensitivity(INPUT, [40, 60, 80]);
    assert.ok(near(s[0].hourlyRate, 218750, 0.01));
    assert.ok(near(s[1].hourlyRate, 168000000 / 1152, 0.01));
    assert.ok(near(s[2].hourlyRate, 109375, 0.01));
  });
});

describe('#139 mode balik — invers persis kerangka maju', () => {
  it('tarif hasil kerangka → take-home tersirat kembali ke target awal', () => {
    const fwd = computeFreelanceRate(INPUT);
    const rev = impliedIncome({
      marketRate: fwd.hourlyRate,
      overheadAnnual: INPUT.overheadAnnual,
      taxReservePct: INPUT.taxReservePct,
      nonBillableReserveAnnual: INPUT.nonBillableReserveAnnual,
      workingDaysPerYear: INPUT.workingDaysPerYear,
      hoursPerDay: INPUT.hoursPerDay,
      utilizationPct: INPUT.utilizationPct,
    });
    assert.ok(near(rev.impliedRevenue, 168000000));
    assert.ok(near(rev.impliedTargetAnnual, 120000000));
    assert.ok(near(rev.impliedTargetMonthly, 10000000));
    assert.ok(near(rev.taxReserveAmount, 14400000));
  });
});

describe('#139 harga proyek & cek balik anggaran', () => {
  const rate = 168000000 / 1152;
  const phases = [
    { name: 'Riset', hours: 10 },
    { name: 'Eksekusi', hours: 20 },
    { name: 'Revisi', hours: 6 },
  ];

  it('tarif proyek = tarif × Σ jam × (1 + buffer) + biaya tetap', () => {
    const p = priceProject(rate, phases, 10, 500000);
    assert.equal(p.totalHours, 36);
    assert.ok(near(p.laborCost, 5250000, 0.01));
    assert.ok(near(p.bufferAmount, 525000, 0.01));
    assert.ok(near(p.total, 6275000, 0.01));
  });

  it('tanpa buffer & tanpa biaya tetap: total = tarif × jam', () => {
    const p = priceProject(rate, phases, 0);
    assert.ok(near(p.total, 5250000, 0.01));
    assert.equal(p.fixedCosts, 0);
  });

  it('anggaran → tarif tersirat: Rp7,2 jt / 36 jam = Rp200.000/jam', () => {
    assert.equal(impliedRateForBudget(7200000, 36), 200000);
  });
});

describe('#139 tepi jujur — tidak ada Infinity berpakaian tarif', () => {
  it('utilisasi 0 → tarif null (bukan Infinity)', () => {
    const r = computeFreelanceRate({ ...INPUT, utilizationPct: 0 });
    assert.equal(r.billableHours, 0);
    assert.equal(r.hourlyRate, null);
    assert.equal(r.dayRate, null);
  });

  it('hari kerja 0 → tarif null; mode balik juga null', () => {
    const r = computeFreelanceRate({ ...INPUT, workingDaysPerYear: 0 });
    assert.equal(r.hourlyRate, null);
    const rev = impliedIncome({
      marketRate: 150000, overheadAnnual: 0, taxReservePct: 0,
      nonBillableReserveAnnual: 0, workingDaysPerYear: 0,
      hoursPerDay: 8, utilizationPct: 60,
    });
    assert.equal(rev.impliedTargetAnnual, null);
  });

  it('anggaran dengan 0 jam → tarif tersirat null', () => {
    assert.equal(impliedRateForBudget(1000000, 0), null);
  });

  it('cadangan pajak 0% → pendapatan perlu = basis + cadangan lain', () => {
    const r = computeFreelanceRate({ ...INPUT, taxReservePct: 0 });
    assert.equal(r.taxReserveAmount, 0);
    assert.equal(r.requiredRevenue, 153600000);
  });
});

describe('#139 disiplin pajak — grep graf modul (delta 10-11)', () => {
  const engine = readFileSync(new URL('../src/lib/finance-pipeline/freelance.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../src/components/tools/FreelanceRateCalculatorTool.astro', import.meta.url), 'utf8');
  const both = engine + '\n' + ui;

  it('tidak ada tarif 0,5% (atau 0.5%) sebagai angka persen di mana pun', () => {
    assert.ok(!/0[.,]5\s*%/.test(both), 'ditemukan pola 0,5% di graf modul #139');
  });

  it('NPPN tidak pernah disertai angka persen', () => {
    assert.ok(!/NPPN[^%\n]{0,80}\d+\s*%/.test(both), 'NPPN disertai angka persen');
  });

  it('kode mesin murni (di luar komentar) tidak menyebut rezim/peraturan apa pun', () => {
    const codeOnly = engine.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.ok(!/PP 55|PP 20|NPPN|PPh/.test(codeOnly), 'kode freelance.ts menyebut rezim pajak');
  });

  it('penafian bukan-nasihat-pajak tampil di UI', () => {
    assert.ok(ui.includes('Bukan nasihat pajak'), 'penafian tidak ditemukan di komponen');
  });

  it('label asumsi utilisasi tampil di UI', () => {
    assert.ok(ui.includes('asumsi awal'), 'label asumsi utilisasi tidak ditemukan');
  });
});
