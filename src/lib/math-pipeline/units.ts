// Inti konversi satuan #131 (MAT-5, delta 09-11). Faktor berasal dari
// dataset beku src/data/unit-factors.json — setiap satuan membawa
// faktor STRING desimal eksak ke satuan basis + sumber per baris.
// Konversi dihitung float64 untuk tampilan (format.ts, penanda ≈).
//
// SUHU TIDAK MELEWATI MODUL FAKTOR INI (Jebakan 7): suhu adalah fungsi
// afin terpisah di bawah (toCelsius/fromCelsius), dan dataset memang
// tidak memuat baris suhu — tes regresi menegakkan keduanya.
import dataset from '../../data/unit-factors.json' with { type: 'json' };

export interface UnitDef {
  id: string;
  label: string;
  factor: string;
  exact: boolean;
  source: string;
}
export interface QuantityDef {
  id: string;
  name: string;
  base: string;
  units: UnitDef[];
}

export const QUANTITIES: QuantityDef[] = (dataset.quantities as unknown as QuantityDef[])
  .filter((q) => q.units.length > 0);
export const TEMPERATURE_QUANTITY = (dataset.quantities as unknown as Array<QuantityDef & { affine?: boolean }>)
  .find((q) => q.id === 'temperature');
export const ALL_QUANTITY_IDS: string[] = (dataset.quantities as unknown as QuantityDef[]).map((q) => q.id);

export function getQuantity(id: string): QuantityDef | undefined {
  return QUANTITIES.find((q) => q.id === id);
}

export function getUnit(q: QuantityDef, unitId: string): UnitDef | undefined {
  return q.units.find((u) => u.id === unitId);
}

/** Konversi nilai antar satuan dalam satu besaran lewat satuan basis. */
export function convertUnit(q: QuantityDef, value: number, fromId: string, toId: string): number {
  const from = getUnit(q, fromId);
  const to = getUnit(q, toId);
  if (!from || !to) return NaN;
  return (value * Number(from.factor)) / Number(to.factor);
}

/** Nilai `value` (dalam satuan fromId) dinyatakan di semua satuan besaran. */
export function convertAll(q: QuantityDef, value: number, fromId: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const u of q.units) out.set(u.id, convertUnit(q, value, fromId, u.id));
  return out;
}

// --- Suhu: jalur AFIN terpisah (tidak pernah lewat tabel faktor) ---
export type TempScale = 'C' | 'F' | 'K';

function toCelsius(v: number, from: TempScale): number {
  if (from === 'C') return v;
  if (from === 'F') return (v - 32) * (5 / 9);
  return v - 273.15; // K — eksak menurut definisi SI 2019
}

function fromCelsius(c: number, to: TempScale): number {
  if (to === 'C') return c;
  if (to === 'F') return c * (9 / 5) + 32;
  return c + 273.15;
}

export function convertTemperature(v: number, from: TempScale, to: TempScale): number {
  return fromCelsius(toCelsius(v, from), to);
}

/** Selisih suhu (Δ): TANPA offset — Δ°F = Δ°C × 9/5; ΔK = Δ°C. */
export function convertTemperatureDelta(v: number, from: TempScale, to: TempScale): number {
  const inC = from === 'F' ? v * (5 / 9) : v;
  return to === 'F' ? inC * (9 / 5) : inC;
}

