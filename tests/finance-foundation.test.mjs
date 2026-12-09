// Tes FIN-1: fondasi finance-pipeline (money) + inti #138 margin/
// markup/diskon/BEP + inti #136 bunga majemuk. Fixture dihitung
// independen dari definisi konsep §2 #136/#138 + F4/F7/F16:
// - formatIDR memakai Intl id-ID IDR persis (F16).
// - Biaya 80 rb / harga 100 rb → margin 20% DAN markup 25% (Jebakan 9).
// - Target margin 25% dari biaya 80 rb → harga Rp106.667.
// - Diskon 20%+10% → efektif 28% dengan langkah kompon.
// - Contribution margin ≤ 0 → "BEP tidak ada", bukan angka negatif.
// - EAR 12% nominal bulanan = 12,6825%; FV pokok 10 jt @8%/20 th =
//   Rp46.609.571; FV iuran annuity-due 1 jt/bln @8%/20 th =
//   Rp592.947.218 dengan setoran terpisah Rp240.000.000.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIDR, formatIDRPlain, formatIDRCompact, roundIDR, parseMoneyInput,
  futureValuePrincipal, futureValueMonthlySeries, monthlyRateFromNominal,
  effectiveAnnualRate, realRateFisher, projectGrowth,
  marginMarkup, priceForMargin, priceForMarkup, maxCostForMargin,
  stackedDiscounts, breakEven,
} from '../src/lib/finance-pipeline/index.ts';

const approx = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
// Intl memakai NBSP (U+00A0) sesudah "Rp" — normalisasi untuk perbandingan.
const norm = (s) => s.replace(/ /g, ' ');

describe('money.ts — satu-satunya jalur rupiah (F16)', () => {
  it('formatIDR(1234567.89) = "Rp 1.234.568" persis pola Intl id-ID', () => {
    assert.equal(norm(formatIDR(1234567.89)), 'Rp 1.234.568');
    assert.equal(norm(formatIDR(0)), 'Rp 0');
    assert.equal(norm(formatIDR(100000000)), 'Rp 100.000.000');
  });

  it('formatIDRPlain tanpa simbol untuk sel tabel/input', () => {
    assert.equal(formatIDRPlain(1234567.89), '1.234.568');
    assert.equal(formatIDRPlain(500), '500');
  });

  it('formatIDRCompact untuk label sumbu grafik', () => {
    assert.match(formatIDRCompact(592947218), /Rp/);
    assert.match(formatIDRCompact(592947218), /jt/);
  });

  it('roundIDR: setengah ke atas (perilaku dinyatakan & dikunci)', () => {
    assert.equal(roundIDR(2.5), 3);
    assert.equal(roundIDR(3.5), 4);
    assert.equal(roundIDR(2.49), 2);
    assert.equal(roundIDR(106666.6667), 106667);
    assert.equal(roundIDR(0.5), 1);
    assert.equal(roundIDR(100.4), 100);
    // Math.round menuju +∞ untuk negatif — didokumentasikan di money.ts.
    assert.equal(roundIDR(-2.5), -2);
  });

  it('parseMoneyInput: bentuk id-ID dan polos diterima, sampah ditolak', () => {
    assert.equal(parseMoneyInput('10000000'), 10000000);
    assert.equal(parseMoneyInput('10.000.000'), 10000000);
    assert.equal(parseMoneyInput('10.000.000,50'), 10000000.5);
    assert.equal(parseMoneyInput('1500,5'), 1500.5);
    assert.equal(parseMoneyInput('1500.5'), 1500.5);
    assert.equal(parseMoneyInput('1.234'), 1234); // grup ribuan id-ID
    assert.equal(parseMoneyInput('-5000'), -5000);
    assert.equal(parseMoneyInput(' 250.000 '), 250000);
    assert.equal(parseMoneyInput(''), null);
    assert.equal(parseMoneyInput('abc'), null);
    assert.equal(parseMoneyInput('1.2.3,4,5'), null);
    assert.equal(parseMoneyInput('Rp 1000'), null);
  });
});

describe('#138 margin.ts — margin ≠ markup (Jebakan 9)', () => {
  it('biaya 80 rb / harga 100 rb → margin 20% DAN markup 25% berdampingan', () => {
    const r = marginMarkup(80000, 100000);
    assert.equal(r.profit, 20000);
    assert.ok(approx(r.marginPct, 20, 1e-9));
    assert.ok(approx(r.markupPct, 25, 1e-9));
  });

  it('penyebut nol → null berlabel, bukan NaN/∞', () => {
    assert.equal(marginMarkup(80000, 0).marginPct, null);
    assert.equal(marginMarkup(0, 100000).markupPct, null);
    assert.ok(approx(marginMarkup(0, 100000).marginPct, 100, 1e-9));
  });

  it('zona rugi: harga < biaya → margin & markup negatif', () => {
    const r = marginMarkup(100000, 80000);
    assert.equal(r.profit, -20000);
    assert.ok(approx(r.marginPct, -25, 1e-9));
    assert.ok(approx(r.markupPct, -20, 1e-9));
  });

  it('target margin 25% dari biaya 80 rb → harga Rp106.667 (bukan 100.000)', () => {
    const price = priceForMargin(80000, 25);
    assert.equal(roundIDR(price), 106667);
    // Verifikasi balik: harga itu memang memberi margin 25%.
    assert.ok(approx(marginMarkup(80000, price).marginPct, 25, 1e-9));
  });

  it('target markup 25% dari biaya 80 rb → harga Rp100.000', () => {
    assert.equal(priceForMarkup(80000, 25), 100000);
    assert.ok(approx(marginMarkup(80000, 100000).markupPct, 25, 1e-9));
  });

  it('target margin ≥ 100% → null (tidak ada harga berhingga)', () => {
    assert.equal(priceForMargin(80000, 100), null);
    assert.equal(priceForMargin(80000, 150), null);
  });

  it('biaya maksimum dari harga + margin: 100 rb @ margin 20% → 80 rb', () => {
    assert.equal(maxCostForMargin(100000, 20), 80000);
    assert.ok(approx(marginMarkup(80000, 100000).marginPct, 20, 1e-9));
  });
});

describe('#138 diskon bertumpuk — multiplikatif berurutan', () => {
  it('20% + 10% pada 100 rb → efektif 28% (bukan 30%), langkah ditunjukkan', () => {
    const r = stackedDiscounts(100000, [20, 10]);
    assert.equal(r.steps.length, 2);
    assert.equal(r.steps[0].before, 100000);
    assert.equal(r.steps[0].after, 80000);
    assert.equal(r.steps[1].before, 80000);
    assert.equal(r.steps[1].after, 72000);
    assert.equal(r.finalPrice, 72000);
    assert.ok(approx(r.effectiveDiscountPct, 28, 1e-9));
  });

  it('satu diskon & tanpa diskon berperilaku lurus', () => {
    assert.equal(stackedDiscounts(100000, [25]).finalPrice, 75000);
    assert.ok(approx(stackedDiscounts(100000, [25]).effectiveDiscountPct, 25, 1e-9));
    assert.equal(stackedDiscounts(100000, []).finalPrice, 100000);
  });
});

describe('#138 break-even — termasuk jawaban "tidak ada"', () => {
  it('fixture: tetap 10 jt, harga 50 rb, variabel 30 rb → 500 unit / Rp25 jt', () => {
    const r = breakEven(10000000, 50000, 30000);
    assert.equal(r.ok, true);
    assert.equal(r.units, 500);
    assert.equal(r.unitsWhole, 500);
    assert.equal(r.revenue, 25000000);
    assert.equal(r.contributionMargin, 20000);
  });

  it('unit pecahan dibulatkan ke atas untuk unit utuh', () => {
    const r = breakEven(10000000, 50000, 31000);
    assert.equal(r.ok, true);
    assert.ok(approx(r.units, 10000000 / 19000, 1e-9));
    assert.equal(r.unitsWhole, 527);
  });

  it('harga ≤ biaya variabel → "BEP tidak ada" eksplisit, bukan angka negatif', () => {
    const eq = breakEven(10000000, 30000, 30000);
    assert.equal(eq.ok, false);
    assert.equal(eq.reason, 'nonpositive-contribution');
    const below = breakEven(10000000, 25000, 30000);
    assert.equal(below.ok, false);
    assert.equal(below.contributionMargin, -5000);
  });
});

describe('#136 compound.ts — fixture F4 konsep', () => {
  it('EAR nominal 12% dimajemukkan bulanan = 12,6825%', () => {
    assert.ok(approx(effectiveAnnualRate(12, 12), 12.6825, 1e-4));
    assert.ok(approx(effectiveAnnualRate(12, 1), 12, 1e-12));
    assert.ok(approx(effectiveAnnualRate(0, 12), 0, 1e-12));
  });

  it('FV pokok 10 jt @8% tahunan 20 th = Rp46.609.571', () => {
    const fv = futureValuePrincipal(10000000, 8, 1, 20);
    assert.equal(roundIDR(fv), 46609571);
  });

  it('FV iuran 1 jt/bln @8% (m=12) 20 th: due Rp592.947.218, ordinary berbeda & lebih kecil', () => {
    const due = futureValueMonthlySeries(1000000, 8, 12, 20, 'due');
    const ord = futureValueMonthlySeries(1000000, 8, 12, 20, 'ordinary');
    assert.equal(roundIDR(due), 592947218);
    assert.equal(roundIDR(ord), 589020416);
    assert.ok(due > ord);
    // Selisih due vs ordinary tepat satu bulan bunga atas ordinary.
    assert.ok(approx(due, ord * (1 + monthlyRateFromNominal(8, 12)), 1e-6));
  });

  it('laju 0% → iuran terkumpul apa adanya (tanpa bagi-nol)', () => {
    assert.equal(futureValueMonthlySeries(1000000, 0, 12, 20, 'due'), 240000000);
    assert.equal(futureValueMonthlySeries(1000000, 0, 12, 20, 'ordinary'), 240000000);
    assert.equal(futureValuePrincipal(10000000, 0, 12, 20), 10000000);
  });

  it('projectGrowth: setoran terpisah dari bunga; baris terakhir = FV gabungan', () => {
    const p = projectGrowth({
      principal: 10000000, annualRatePct: 8, compoundsPerYear: 12,
      years: 20, monthlyContribution: 1000000, timing: 'due',
    });
    assert.equal(p.totalContributed, 250000000); // 10 jt + 240 jt iuran
    const expectedFV = futureValuePrincipal(10000000, 8, 12, 20)
      + futureValueMonthlySeries(1000000, 8, 12, 20, 'due');
    assert.ok(approx(p.futureValue, expectedFV, 1e-6));
    assert.ok(approx(p.totalInterest, p.futureValue - 250000000, 1e-6));
    assert.equal(p.rows.length, 21);
    assert.deepEqual(p.rows[0], { year: 0, contributed: 10000000, interest: 0, total: 10000000 });
    assert.ok(approx(p.rows[20].total, p.futureValue, 1e-6));
    assert.equal(p.rows[20].contributed, 250000000);
  });

  it('projectGrowth pokok saja @8% tahunan cocok dengan fixture FV pokok', () => {
    const p = projectGrowth({
      principal: 10000000, annualRatePct: 8, compoundsPerYear: 1, years: 20,
    });
    assert.equal(roundIDR(p.futureValue), 46609571);
    assert.equal(p.totalContributed, 10000000);
  });

  it('Fisher: nominal 8%, inflasi 3% → riil ±4,8544%', () => {
    assert.ok(approx(realRateFisher(8, 3), ((1.08 / 1.03) - 1) * 100, 1e-9));
    assert.ok(approx(realRateFisher(8, 3), 4.8544, 1e-4));
    assert.ok(approx(realRateFisher(5, 5), 0, 1e-12));
  });
});
