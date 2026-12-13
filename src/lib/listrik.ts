// listrik — mesin token-listrik Kategori 14 (Sprint GAJ-8,
// spec §4.12) di atas dataset beku src/data/id-pln.json (tarif
// Permen ESDM 7/2024, periode Triwulan IV 2026, validUntil
// 2027-01-01 + PPJ preset DKI 2,4% Perda 1/2024). PPJ daerah
// lain + admin/materai = manual berlabel (delta D-5).
import plnData from '../data/id-pln.json' with { type: 'json' };

export const PLN_META = plnData.meta;
export const PERIODE_PLN = plnData.periode;
export const GOLONGAN_PLN = plnData.golongan;
export const PPJ = plnData.ppj;

const roundIDR = (x: number) => Math.floor(x + 0.5);
const nonNeg = (x: number) => Math.max(0, Number.isFinite(x) ? roundIDR(x) : 0);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));

export function labelProvenansPln(): string {
  return `Tarif ${PERIODE_PLN} · Permen ESDM 7/2024 + penetapan triwulan PLN/ESDM resmi · PPJ preset DKI Jakarta 2,4% (Perda 1/2024), daerah lain isi dari Perda daerahmu · snapshot ${plnData.meta.frozenAt} — tarif manual selalu tersedia`;
}
export function plnBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${plnData.meta.validUntil}T00:00:00+07:00`).getTime();
}

export interface HasilToken {
  nominal: number;
  admin: number;
  materai: number;
  ppj: number;
  nilaiEnergi: number;
  kwh: number;
}

/**
 * Konversi token rupiah -> kWh. PPJ dihitung persen dari nominal
 * sesudah admin/materai (contoh resmi DKI: Rp100.000, PPJ 2,4%
 * -> potongan Rp2.400, energi Rp97.600). Komponen rupiah menutup
 * persis: admin + materai + PPJ + nilaiEnergi = nominal.
 * kWh = nilaiEnergi / tarif per kWh (desimal berlabel).
 */
export function hitungToken(input: {
  nominal: number; tarifPerKwh: number; ppjPersen: number;
  admin?: number; materai?: number;
}): HasilToken {
  const nominal = nonNeg(input.nominal);
  const admin = Math.min(nominal, nonNeg(input.admin ?? 0));
  const materai = Math.min(nominal - admin, nonNeg(input.materai ?? 0));
  const dasar = nominal - admin - materai;
  const ppj = roundIDR(dasar * clamp(input.ppjPersen, 0, 100) / 100);
  const nilaiEnergi = dasar - ppj;
  const tarif = Number.isFinite(input.tarifPerKwh) && input.tarifPerKwh > 0 ? input.tarifPerKwh : 0;
  return {
    nominal, admin, materai, ppj, nilaiEnergi,
    kwh: tarif > 0 ? nilaiEnergi / tarif : 0,
  };
}

/** Rupiah token yang perlu dibeli untuk target kWh (dibulatkan ke atas). */
export function rupiahUntukKwh(input: {
  kwh: number; tarifPerKwh: number; ppjPersen: number;
  admin?: number; materai?: number;
}): number {
  const kwh = Math.max(0, Number.isFinite(input.kwh) ? input.kwh : 0);
  const tarif = Number.isFinite(input.tarifPerKwh) && input.tarifPerKwh > 0 ? input.tarifPerKwh : 0;
  const ppj = clamp(input.ppjPersen, 0, 100) / 100;
  if (!kwh || !tarif || ppj >= 1) return 0;
  const energi = Math.ceil(kwh * tarif);
  return Math.ceil(energi / (1 - ppj)) + nonNeg(input.admin ?? 0) + nonNeg(input.materai ?? 0);
}

export interface AlatListrik { nama: string; watt: number; jamPerHari: number; }

export interface HasilAlat extends AlatListrik {
  kwhPerHari: number;
  rupiahPerHari: number;
  rupiahPerBulan: number;
}

/** Biaya per alat terurut termahal; total = jumlah baris persis. */
export function hitungAlat(alat: AlatListrik[], tarifPerKwh: number, ppjPersen: number): {
  baris: HasilAlat[]; kwhPerHari: number; rupiahPerHari: number; rupiahPerBulan: number;
} {
  const tarifEfektif = (Number.isFinite(tarifPerKwh) && tarifPerKwh > 0 ? tarifPerKwh : 0)
    * (1 + clamp(ppjPersen, 0, 100) / 100);
  const baris = alat.map((a) => {
    const kwhPerHari = Math.max(0, a.watt) / 1000 * clamp(a.jamPerHari, 0, 24);
    const rupiahPerHari = roundIDR(kwhPerHari * tarifEfektif);
    return { ...a, kwhPerHari, rupiahPerHari, rupiahPerBulan: rupiahPerHari * 30 };
  }).sort((x, y) => y.rupiahPerHari - x.rupiahPerHari);
  return {
    baris,
    kwhPerHari: baris.reduce((s, b) => s + b.kwhPerHari, 0),
    rupiahPerHari: baris.reduce((s, b) => s + b.rupiahPerHari, 0),
    rupiahPerBulan: baris.reduce((s, b) => s + b.rupiahPerBulan, 0),
  };
}

export const DISCLAIMER_PLN =
  'Estimasi; kWh aktual mengikuti tarif + PPJ yang berlaku saat pembelian dan ketentuan PLN/kanal pembelian. Bukan kanal pembelian token.';
