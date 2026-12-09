// compound.ts — inti bunga majemuk & investasi #136 (FIN-1, konsep §2
// #136 + delta 10-15). Rumus tertutup tulisan tangan; tidak ada dataset
// pasar dan tidak ada nama produk — semua angka adalah ASUMSI PENGGUNA
// yang dilabeli (U7). Fixture terverifikasi F4 konsep:
// - EAR nominal 12% dimajemukkan bulanan = 12,6825%.
// - Pokok Rp10 jt @8% tahunan 20 th → Rp46.609.571.
// - Iuran Rp1 jt/bln @8% (m=12, annuity-due) 20 th → Rp592.947.218
//   dengan setoran pokok terpisah Rp240.000.000.
//
// Model iuran: iuran dibayar PER BULAN (label UI mengikat). Suku bunga
// nominal tahunan dengan frekuensi majemuk m dikonversi ke laju bulanan
// efektif i_m = (1 + r/m)^(m/12) − 1 agar iuran bulanan konsisten pada
// semua frekuensi; pada m = 12, i_m = r/12 persis (fixture di atas).

export type ContributionTiming = 'due' | 'ordinary';

export interface CompoundParams {
  principal: number;
  /** Suku bunga nominal per tahun, dalam persen (8 = 8%). */
  annualRatePct: number;
  /** Frekuensi majemuk per tahun: 1 tahunan, 12 bulanan, 365 harian. */
  compoundsPerYear: number;
  years: number;
  /** Iuran per bulan (mata uang yang sama dengan principal). */
  monthlyContribution?: number;
  /** 'due' = iuran di AWAL bulan (annuity-due); 'ordinary' = di AKHIR. */
  timing?: ContributionTiming;
}

/** FV pokok saja: P(1 + r/m)^(m·t). */
export function futureValuePrincipal(
  principal: number,
  annualRatePct: number,
  compoundsPerYear: number,
  years: number,
): number {
  const r = annualRatePct / 100;
  return principal * (1 + r / compoundsPerYear) ** (compoundsPerYear * years);
}

/** Laju bulanan efektif dari bunga nominal tahunan berfrekuensi m. */
export function monthlyRateFromNominal(annualRatePct: number, compoundsPerYear: number): number {
  const r = annualRatePct / 100;
  return (1 + r / compoundsPerYear) ** (compoundsPerYear / 12) - 1;
}

/**
 * FV deret iuran bulanan tetap selama `years` tahun (n = 12·years
 * pembayaran). Timing 'due' mengalikan faktor (1 + i) sekali (setiap
 * iuran berbunga satu bulan lebih lama); 'ordinary' tanpa faktor itu —
 * keduanya fungsi yang sama dengan parameter terpisah BERLABEL karena
 * hasilnya berbeda dan sering dicampur diam-diam (konsep §2 #136).
 * Laju 0 → jumlah iuran apa adanya.
 */
export function futureValueMonthlySeries(
  paymentPerMonth: number,
  annualRatePct: number,
  compoundsPerYear: number,
  years: number,
  timing: ContributionTiming,
): number {
  const n = Math.round(12 * years);
  if (n <= 0 || paymentPerMonth === 0) return 0;
  const i = monthlyRateFromNominal(annualRatePct, compoundsPerYear);
  if (i === 0) return paymentPerMonth * n;
  const fvOrdinary = paymentPerMonth * (((1 + i) ** n - 1) / i);
  return timing === 'due' ? fvOrdinary * (1 + i) : fvOrdinary;
}

/** EAR (effective annual rate) dalam persen: (1 + r/m)^m − 1. */
export function effectiveAnnualRate(annualRatePct: number, compoundsPerYear: number): number {
  const r = annualRatePct / 100;
  return ((1 + r / compoundsPerYear) ** compoundsPerYear - 1) * 100;
}

/**
 * Return riil Fisher dalam persen: (1+nominal)/(1+inflasi) − 1.
 * Dilabeli pendekatan standar; inflasi adalah INPUT ASUMSI pengguna,
 * bukan data tertanam (delta 10-15).
 */
export function realRateFisher(nominalPct: number, inflationPct: number): number {
  return ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
}

export interface GrowthYearRow {
  year: number;
  /** Setoran kumulatif: pokok awal + seluruh iuran sampai akhir tahun ini. */
  contributed: number;
  /** Bunga kumulatif (total − setoran). */
  interest: number;
  /** Nilai total akhir tahun ini. */
  total: number;
}

export interface Projection {
  futureValue: number;
  /** Pokok awal + total iuran selama masa proyeksi. */
  totalContributed: number;
  /** futureValue − totalContributed. */
  totalInterest: number;
  /** Jadwal per tahun (termasuk tahun 0 = keadaan awal). */
  rows: GrowthYearRow[];
}

/**
 * Proyeksi lengkap: FV gabungan pokok + iuran dengan jadwal per tahun.
 * Baris tahun ke-t dihitung dari rumus tertutup pada t (bukan akumulasi
 * iteratif), sehingga baris terakhir konsisten persis dengan
 * futureValue.
 */
export function projectGrowth(params: CompoundParams): Projection {
  const {
    principal, annualRatePct, compoundsPerYear, years,
    monthlyContribution = 0, timing = 'due',
  } = params;
  const rows: GrowthYearRow[] = [];
  const wholeYears = Math.max(0, Math.floor(years));
  for (let t = 0; t <= wholeYears; t++) {
    const total = futureValuePrincipal(principal, annualRatePct, compoundsPerYear, t)
      + futureValueMonthlySeries(monthlyContribution, annualRatePct, compoundsPerYear, t, timing);
    const contributed = principal + monthlyContribution * 12 * t;
    rows.push({ year: t, contributed, interest: total - contributed, total });
  }
  const futureValue = futureValuePrincipal(principal, annualRatePct, compoundsPerYear, years)
    + futureValueMonthlySeries(monthlyContribution, annualRatePct, compoundsPerYear, years, timing);
  const totalContributed = principal + monthlyContribution * 12 * years;
  return {
    futureValue,
    totalContributed,
    totalInterest: futureValue - totalContributed,
    rows,
  };
}
