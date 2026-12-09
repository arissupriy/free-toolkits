// margin.ts — inti margin/markup/diskon/BEP #138 (FIN-1, konsep §2
// #138). Nilai tool ini ada di DEFINISI (Jebakan 9): margin memakai
// penyebut HARGA, markup memakai penyebut BIAYA — keduanya selalu
// dihitung dan ditampilkan BERDAMPINGAN berlabel. Fixture jebakan F7:
// biaya Rp80.000, harga Rp100.000 → margin 20% DAN markup 25%; target
// margin 25% dari biaya 80 rb → harga Rp106.667 (bukan Rp100.000).
//
// Diskon bertumpuk memakai compoundPercents dari math-pipeline
// (delta 10-07: berbagi persen dengan #130 diputuskan sempit — hanya
// compoundPercents + applyPercentChange; percent.ts TIDAK direfactor).

import { compoundPercents, type CompoundStep } from '../math-pipeline/percent.ts';

export interface MarginMarkup {
  /** Laba per unit = harga − biaya (negatif = rugi). */
  profit: number;
  /** (harga − biaya)/harga × 100. null bila harga = 0 (penyebut nol). */
  marginPct: number | null;
  /** (harga − biaya)/biaya × 100. null bila biaya = 0 (penyebut nol). */
  markupPct: number | null;
}

/** Margin & markup dari sepasang biaya/harga — selalu keduanya. */
export function marginMarkup(cost: number, price: number): MarginMarkup {
  const profit = price - cost;
  return {
    profit,
    marginPct: price === 0 ? null : (profit / price) * 100,
    markupPct: cost === 0 ? null : (profit / cost) * 100,
  };
}

/**
 * Harga yang mencapai target margin: biaya/(1 − margin). Target margin
 * ≥ 100% → null (tidak ada harga berhingga yang mencapainya); margin
 * 100% persis berarti biaya harus 0.
 */
export function priceForMargin(cost: number, marginPct: number): number | null {
  if (marginPct >= 100) return null;
  return cost / (1 - marginPct / 100);
}

/** Harga yang mencapai target markup: biaya × (1 + markup). */
export function priceForMarkup(cost: number, markupPct: number): number {
  return cost * (1 + markupPct / 100);
}

/** Biaya maksimum yang masih menyisakan target margin pada harga ini. */
export function maxCostForMargin(price: number, marginPct: number): number {
  return price * (1 - marginPct / 100);
}

export interface DiscountStack {
  /** Langkah per diskon (harga sebelum → sesudah), dari compoundPercents. */
  steps: CompoundStep[];
  finalPrice: number;
  /** Diskon efektif total dalam % (28 pada 20%+10%). null bila harga awal 0. */
  effectiveDiscountPct: number | null;
}

/**
 * Diskon bertumpuk bersifat MULTIPLIKATIF berurutan: 20% lalu 10% =
 * ×0,8 lalu ×0,9 → efektif 28%, BUKAN 30% (konsep §2 #138). Langkah
 * dikembalikan agar UI menunjukkannya satu per satu.
 */
export function stackedDiscounts(price: number, discountPcts: number[]): DiscountStack {
  const result = compoundPercents(price, discountPcts.map((d) => -d));
  return {
    steps: result.steps,
    finalPrice: result.final,
    effectiveDiscountPct: result.effectivePct === null ? null : -result.effectivePct,
  };
}

export type BreakEvenResult =
  | {
      ok: true;
      /** Unit BEP eksak menurut rumus (boleh pecahan). */
      units: number;
      /** Unit utuh yang harus terjual agar biaya tertutup (ceil). */
      unitsWhole: number;
      /** Pendapatan pada titik impas. */
      revenue: number;
      /** Contribution margin per unit = harga − biaya variabel. */
      contributionMargin: number;
    }
  | {
      ok: false;
      /** Jawaban jujur tool: BEP TIDAK ADA — bukan angka negatif. */
      reason: 'nonpositive-contribution';
      contributionMargin: number;
    };

/**
 * Titik impas: unit = biaya tetap / (harga − biaya variabel per unit);
 * rupiah = biaya tetap / (1 − biaya variabel/harga) — keduanya dari
 * rumus yang sama. Contribution margin ≤ 0 → BEP tidak ada secara
 * matematis (setiap unit terjual tidak menutup biaya tetap sama
 * sekali / malah menambah rugi) dan tool menjawab itu secara eksplisit
 * (konsep §1.B.8), tidak pernah menampilkan unit negatif sebagai hasil.
 */
export function breakEven(fixedCost: number, price: number, variableCost: number): BreakEvenResult {
  const contributionMargin = price - variableCost;
  if (contributionMargin <= 0) {
    return { ok: false, reason: 'nonpositive-contribution', contributionMargin };
  }
  const units = fixedCost / contributionMargin;
  return {
    ok: true,
    units,
    unitsWhole: Math.ceil(units),
    revenue: units * price,
    contributionMargin,
  };
}
