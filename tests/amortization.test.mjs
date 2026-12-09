// Tes FIN-2: inti jadwal amortisasi #137 (finance-pipeline/
// amortization.ts). Fixture acuan F5 konsep (dijalankan riset):
// pinjaman Rp500.000.000, 240 bulan, "8%":
// - Anuitas: cicilan Rp4.182.200; total bunga float Rp503.728.083.
// - Flat: cicilan Rp5.416.667; total bunga Rp800.000.000.
// - Ekuivalen flat 8%: nominal ±11,74% / EAR ±12,40% (bisection).
//
// CATATAN SELISIH YANG DINYATAKAN: total bunga F5 adalah total rumus
// FLOAT. Jadwal produksi INTEGER rupiah (§7.7 — menutup persis ke 0)
// menghasilkan Rp503.728.220: selisih Rp137 (0,00003%) adalah akumulasi
// pembulatan per baris. Tes ini mengunci cicilan secara eksak dan
// total bunga dalam toleransi ±Rp250 yang dinyatakan ini — bukan
// berpura-pura keduanya bisa persis bersamaan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  annuityPaymentFloat, buildAmortizationSchedule, solveFlatEquivalent, yearlySubtotals,
} from '../src/lib/finance-pipeline/index.ts';

const sumPrincipal = (s) => s.rows.reduce((a, r) => a + r.principal, 0);

describe('#137 anuitas — fixture F5 + konstruksi integer (Jebakan 8)', () => {
  const s = buildAmortizationSchedule({
    principal: 500000000, annualRatePct: 8, months: 240, regime: 'annuity',
  });

  it('cicilan persis Rp4.182.200 (F5)', () => {
    assert.equal(s.regularPayment, 4182200);
    assert.ok(Math.abs(annuityPaymentFloat(500000000, 8, 240) - 4182200.345) < 0.01);
  });

  it('jadwal menutup persis: Σ pokok = pokok pinjaman, saldo akhir 0, 240 baris', () => {
    assert.equal(s.months, 240);
    assert.equal(sumPrincipal(s), 500000000);
    assert.equal(s.rows[s.rows.length - 1].balance, 0);
    // Setiap baris konsisten: cicilan = bunga + pokok.
    for (const r of s.rows) assert.equal(r.payment, r.interest + r.principal);
  });

  it('total bunga dalam toleransi ±Rp250 dari total float F5 (selisih dinyatakan)', () => {
    assert.ok(Math.abs(s.totalInterest - 503728083) <= 250, `total bunga ${s.totalInterest}`);
    assert.equal(s.totalInterest, 503728220); // nilai integer terkunci
  });

  it('cicilan terakhir hanya menyerap residu pembulatan', () => {
    assert.equal(s.finalPayment, 4182420);
    assert.ok(Math.abs(s.finalPayment - s.regularPayment) <= 500);
    assert.equal(s.totalPaid, 500000000 + s.totalInterest);
  });

  it('tanpa ekstra: totalExtra persis 0 (residu penyerapan bukan ekstra)', () => {
    assert.equal(s.totalExtra, 0);
    assert.ok(s.rows.every((r) => r.extra === 0));
  });
});

describe('#137 flat — fixture F5 persis', () => {
  const s = buildAmortizationSchedule({
    principal: 500000000, annualRatePct: 8, months: 240, regime: 'flat',
  });

  it('cicilan Rp5.416.667 dan total bunga PERSIS Rp800.000.000', () => {
    assert.equal(s.regularPayment, 5416667);
    assert.equal(s.totalInterest, 800000000);
  });

  it('jadwal menutup persis: Σ pokok = pokok, saldo akhir 0', () => {
    assert.equal(s.months, 240);
    assert.equal(sumPrincipal(s), 500000000);
    assert.equal(s.rows[s.rows.length - 1].balance, 0);
    for (const r of s.rows) assert.equal(r.payment, r.interest + r.principal);
  });

  it('bunga baris flat konstan atas pokok awal (kecuali baris penyerap terakhir)', () => {
    for (const r of s.rows.slice(0, 239)) assert.equal(r.interest, 3333333);
    assert.equal(s.rows[239].interest, 3333413); // 800 jt − 239 × 3.333.333
  });
});

describe('#137 solver ekuivalen efektif tarif flat (Jebakan 2)', () => {
  it('flat 8% → nominal ±11,74% dan EAR ±12,40% dalam toleransi ±0,05 pp', () => {
    const eq = solveFlatEquivalent(500000000, 8, 240);
    assert.ok(Math.abs(eq.nominalAnnualPct - 11.74) <= 0.05, `nominal ${eq.nominalAnnualPct}`);
    assert.ok(Math.abs(eq.earPct - 12.40) <= 0.05, `EAR ${eq.earPct}`);
    // Cicilan anuitas pada laju hasil solver = cicilan flat (float).
    const pay = annuityPaymentFloat(500000000, eq.nominalAnnualPct, 240);
    assert.ok(Math.abs(pay - eq.flatPayment) < 1);
  });

  it('flat 0% → ekuivalen 0; input tidak sah → null', () => {
    const eq = solveFlatEquivalent(500000000, 0, 240);
    assert.equal(eq.nominalAnnualPct, 0);
    assert.equal(eq.earPct, 0);
    assert.equal(solveFlatEquivalent(0, 8, 240), null);
    assert.equal(solveFlatEquivalent(500000000, 8, 0), null);
  });
});

describe('#137 pembayaran ekstra — fixture hitung tangan', () => {
  // Acuan: P Rp12 jt, anuitas 12%, 12 bulan → cicilan Rp1.066.185,
  // total bunga Rp794.226 (terverifikasi baris demi baris).
  const base = buildAmortizationSchedule({
    principal: 12000000, annualRatePct: 12, months: 12, regime: 'annuity',
  });

  it('dasar tanpa ekstra: 12 bulan, bunga Rp794.226', () => {
    assert.equal(base.regularPayment, 1066185);
    assert.equal(base.months, 12);
    assert.equal(base.totalInterest, 794226);
  });

  it('ekstra Rp1 jt/bulan → lunas bulan ke-7 (5 bulan lebih cepat), hemat bunga Rp369.805', () => {
    const s = buildAmortizationSchedule({
      principal: 12000000, annualRatePct: 12, months: 12, regime: 'annuity', extraMonthly: 1000000,
    });
    assert.equal(s.months, 7);
    assert.equal(s.totalInterest, 424421);
    assert.equal(base.months - s.months, 5);
    assert.equal(base.totalInterest - s.totalInterest, 369805);
    assert.equal(sumPrincipal(s), 12000000);
    assert.equal(s.rows[s.rows.length - 1].balance, 0);
    assert.equal(s.finalPayment, 27311); // saldo 27.041 + bunga 270
    assert.ok(s.totalExtra > 0);
  });

  it('ekstra satu kali Rp6 jt di bulan ke-1 → lunas bulan ke-6, bunga Rp270.106', () => {
    const s = buildAmortizationSchedule({
      principal: 12000000, annualRatePct: 12, months: 12, regime: 'annuity',
      extraOneOffMonth: 1, extraOneOffAmount: 6000000,
    });
    assert.equal(s.months, 6);
    assert.equal(s.totalInterest, 270106);
    assert.equal(s.rows[0].extra, 6000000);
    assert.equal(sumPrincipal(s), 12000000);
  });

  it('flat + ekstra: bunga dibebankan per bulan berjalan atas pokok awal (model dinyatakan)', () => {
    const flatBase = buildAmortizationSchedule({
      principal: 12000000, annualRatePct: 12, months: 12, regime: 'flat',
    });
    assert.equal(flatBase.totalInterest, 1440000); // 12 jt × 12% × 1 th
    const s = buildAmortizationSchedule({
      principal: 12000000, annualRatePct: 12, months: 12, regime: 'flat', extraMonthly: 1000000,
    });
    assert.equal(s.months, 6);
    assert.equal(s.totalInterest, 720000); // 6 bulan × Rp120.000 — berhenti saat lunas
    assert.equal(sumPrincipal(s), 12000000);
    assert.equal(s.rows[s.rows.length - 1].balance, 0);
  });
});

describe('#137 tepi: tarif 0 dan tenor 1 bulan', () => {
  it('tarif 0%: kedua rezim identik — cicilan = pokok/n, bunga 0, tanpa NaN', () => {
    const a = buildAmortizationSchedule({ principal: 120000000, annualRatePct: 0, months: 12, regime: 'annuity' });
    const f = buildAmortizationSchedule({ principal: 120000000, annualRatePct: 0, months: 12, regime: 'flat' });
    for (const s of [a, f]) {
      assert.equal(s.regularPayment, 10000000);
      assert.equal(s.totalInterest, 0);
      assert.equal(s.months, 12);
      assert.ok(s.rows.every((r) => Number.isFinite(r.payment) && r.interest === 0));
    }
    assert.deepEqual(
      a.rows.map((r) => [r.payment, r.balance]),
      f.rows.map((r) => [r.payment, r.balance]),
    );
  });

  it('tenor 1 bulan: satu baris menutup persis di kedua rezim', () => {
    for (const regime of ['annuity', 'flat']) {
      const s = buildAmortizationSchedule({ principal: 1000000, annualRatePct: 12, months: 1, regime });
      assert.equal(s.months, 1);
      assert.equal(s.rows[0].interest, 10000);
      assert.equal(s.rows[0].payment, 1010000);
      assert.equal(s.rows[0].balance, 0);
    }
  });

  it('pokok 0 / tenor 0 → jadwal kosong, bukan NaN', () => {
    const s = buildAmortizationSchedule({ principal: 0, annualRatePct: 8, months: 240, regime: 'annuity' });
    assert.equal(s.rows.length, 0);
    assert.equal(s.totalInterest, 0);
  });
});

describe('#137 tarif bertahap — skenario berlabel asumsi', () => {
  it('fixed 8% lalu 12% dari bulan ke-37: cicilan naik di titik ganti, jadwal tetap menutup persis', () => {
    const s = buildAmortizationSchedule({
      principal: 500000000, annualRatePct: 8, months: 240, regime: 'annuity',
      rateStep: { fromMonth: 37, annualRatePct: 12 },
    });
    assert.equal(s.months, 240);
    assert.equal(sumPrincipal(s), 500000000);
    assert.equal(s.rows[s.rows.length - 1].balance, 0);
    assert.equal(s.rows[35].payment, 4182200); // bulan 36 masih tarif awal
    assert.ok(s.rows[36].payment > s.rows[35].payment, 'cicilan bulan 37 naik pada tarif 12%');
    assert.ok(s.totalInterest > 503728220, 'tarif tahap kedua lebih tinggi → bunga total lebih besar');
  });

  it('rateStep diabaikan pada rezim flat (tarif flat definisional satu tenor)', () => {
    const plain = buildAmortizationSchedule({ principal: 12000000, annualRatePct: 12, months: 12, regime: 'flat' });
    const stepped = buildAmortizationSchedule({
      principal: 12000000, annualRatePct: 12, months: 12, regime: 'flat',
      rateStep: { fromMonth: 7, annualRatePct: 24 },
    });
    assert.deepEqual(stepped.rows, plain.rows);
  });
});

describe('#137 invarian umum + ringkasan tahunan', () => {
  it('sapuan invarian: Σ pokok = pokok pinjaman & saldo akhir 0 pada beragam parameter', () => {
    const cases = [
      { principal: 75000000, annualRatePct: 6.5, months: 60, regime: 'annuity' },
      { principal: 75000000, annualRatePct: 6.5, months: 60, regime: 'flat' },
      { principal: 999999999, annualRatePct: 11.25, months: 359, regime: 'annuity' },
      { principal: 1500000, annualRatePct: 24, months: 6, regime: 'flat', extraMonthly: 500000 },
      { principal: 250000000, annualRatePct: 7.75, months: 180, regime: 'annuity', extraOneOffMonth: 24, extraOneOffAmount: 50000000 },
    ];
    for (const c of cases) {
      const s = buildAmortizationSchedule(c);
      assert.equal(sumPrincipal(s), c.principal, JSON.stringify(c));
      assert.equal(s.rows[s.rows.length - 1].balance, 0, JSON.stringify(c));
      assert.ok(s.months <= c.months);
      assert.ok(s.rows.every((r) => r.payment === r.interest + r.principal));
    }
  });

  it('yearlySubtotals: 240 bulan → 20 tahun, jumlah cocok dengan jadwal', () => {
    const s = buildAmortizationSchedule({
      principal: 500000000, annualRatePct: 8, months: 240, regime: 'annuity',
    });
    const ys = yearlySubtotals(s.rows);
    assert.equal(ys.length, 20);
    assert.equal(ys.reduce((a, y) => a + y.interest, 0), s.totalInterest);
    assert.equal(ys.reduce((a, y) => a + y.principal, 0), 500000000);
    assert.equal(ys[0].endBalance, s.rows[11].balance);
    assert.equal(ys[19].endBalance, 0);
    assert.equal(ys[0].months, 12);
  });
});
