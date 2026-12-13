// properti — mesin bphtb-pbb + simulasi-kpr Kategori 14 (Sprint
// GAJ-7, spec §4.9-4.10) di atas dataset beku
// src/data/id-bphtb-pbb.json (kerangka UU HKPD + preset Perda DKI
// 1/2024 & Kota Bogor 11/2023 jo. 4/2025) dan id-kpr-ltv.json
// (patokan LTV PADG BI 30/2025). Jadwal KPR memakai
// finance-pipeline/amortization.ts existing (integer rupiah,
// menutup persis ke nol, rateStep fixed->floating) — tidak ditulis
// ulang. Daerah tanpa preset = parameter manual berlabel (D-5);
// bunga KPR = asumsi pengguna, tanpa dataset bank.
import bphtbData from '../data/id-bphtb-pbb.json' with { type: 'json' };
import kprData from '../data/id-kpr-ltv.json' with { type: 'json' };
import {
  buildAmortizationSchedule, yearlySubtotals,
  type AmortizationSchedule, type YearSubtotal,
} from './finance-pipeline/amortization.ts';

export const BPHTB_META = bphtbData.meta;
export const KPR_META = kprData.meta;
export const KERANGKA = bphtbData.kerangka;
export const PRESET_DAERAH = bphtbData.preset;
export const LTV = kprData.ltv;

const roundIDR = (x: number) => Math.floor(x + 0.5);
const nonNeg = (x: number) => Math.max(0, Number.isFinite(x) ? roundIDR(x) : 0);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));

export function labelProvenansBphtb(): string {
  return `Kerangka UU 1/2022 (UU HKPD) · preset Perda DKI Jakarta 1/2024 + Kota Bogor 11/2023 jo. 4/2025 terverifikasi sumber resmi · snapshot ${bphtbData.meta.frozenAt} · daerah lain isi parameter dari Perda daerahmu`;
}
export function labelProvenansKpr(): string {
  return `Patokan LTV/DP PADG Bank Indonesia Nomor 30 Tahun 2025 (berlaku 1 Jan–31 Des 2026) · snapshot ${kprData.meta.frozenAt} · bunga adalah asumsimu, bukan penawaran bank`;
}
export function bphtbBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${bphtbData.meta.validUntil}T00:00:00+07:00`).getTime();
}
export function kprBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${kprData.meta.validUntil}T00:00:00+07:00`).getTime();
}

export type JenisPerolehan = 'hak-pertama' | 'bukan-pertama' | 'waris-hibah-wasiat' | 'hibah';

export interface HasilBphtb {
  dasar: number;
  dasarDariNjop: boolean;
  npoptkpDipakai: number;
  kenaPajak: number;
  bphtb: number;
}

/**
 * BPHTB = tarif x max(0, dasar - NPOPTKP); dasar = NPOP, diganti
 * NJOP tahun perolehan bila NPOP lebih rendah (UU 1/2022 Pasal 46).
 * NPOPTKP hanya untuk hak pertama (umum) atau waris/hibah wasiat
 * keluarga sedarah satu derajat; bukan-pertama/hibah biasa = 0
 * kecuali pengguna mengedit NPOPTKP manual (parameter eksplisit).
 */
export function hitungBphtb(input: {
  npop: number; njop: number; jenis: JenisPerolehan;
  npoptkpUmum: number; npoptkpWaris: number; tarifPersen: number;
  npoptkpManual?: number | null;
}): HasilBphtb {
  const npop = nonNeg(input.npop);
  const njop = nonNeg(input.njop);
  const dasarDariNjop = njop > npop;
  const dasar = Math.max(npop, njop);
  const bawaan = input.jenis === 'hak-pertama' ? nonNeg(input.npoptkpUmum)
    : input.jenis === 'waris-hibah-wasiat' ? nonNeg(input.npoptkpWaris) : 0;
  const npoptkpDipakai = input.npoptkpManual === null || input.npoptkpManual === undefined
    ? bawaan : nonNeg(input.npoptkpManual);
  const kenaPajak = Math.max(0, dasar - npoptkpDipakai);
  const bphtb = roundIDR(kenaPajak * clamp(input.tarifPersen, 0, 100) / 100);
  return { dasar, dasarDariNjop, npoptkpDipakai, kenaPajak, bphtb };
}

export interface HasilPbb {
  njopTotal: number;
  sesudahNjoptkp: number;
  dasarPengenaan: number;
  pbb: number;
}

/** PBB-P2 = tarif x persentase NJOP x max(0, NJOP - NJOPTKP). */
export function hitungPbb(input: {
  njopBumi: number; njopBangunan: number; njoptkp: number;
  persenNjop: number; tarifPersen: number;
}): HasilPbb {
  const njopTotal = nonNeg(input.njopBumi) + nonNeg(input.njopBangunan);
  const sesudahNjoptkp = Math.max(0, njopTotal - nonNeg(input.njoptkp));
  const dasarPengenaan = roundIDR(sesudahNjoptkp * clamp(input.persenNjop, 0, 100) / 100);
  const pbb = roundIDR(dasarPengenaan * clamp(input.tarifPersen, 0, 100) / 100);
  return { njopTotal, sesudahNjoptkp, dasarPengenaan, pbb };
}

export interface HasilKpr {
  plafon: number;
  dp: number;
  jadwal: AmortizationSchedule;
  tahunan: YearSubtotal[];
  cicilanFixed: number;
  /** Cicilan bulan pertama floating; null bila fixed menutup tenor. */
  cicilanFloating: number | null;
  lompatan: number;
  totalBunga: number;
  totalBayar: number;
}

/**
 * KPR anuitas fixed lalu floating di atas amortization.ts:
 * rateStep pada bulan lamaFixed+1, cicilan dihitung ulang dari
 * saldo atas sisa tenor oleh mesin existing. Jadwal integer
 * rupiah menutup persis ke nol.
 */
export function hitungKpr(input: {
  harga: number; dpPersen: number; tenorTahun: number;
  bungaFixedPersen: number; lamaFixedTahun: number; bungaFloatingPersen: number;
}): HasilKpr {
  const harga = nonNeg(input.harga);
  const dp = roundIDR(harga * clamp(input.dpPersen, 0, 100) / 100);
  const plafon = Math.max(0, harga - dp);
  const bulan = Math.round(clamp(input.tenorTahun, 1, 40)) * 12;
  const lamaFixedBulan = Math.round(clamp(input.lamaFixedTahun, 0, 40)) * 12;
  const step = lamaFixedBulan >= 1 && lamaFixedBulan < bulan
    ? { fromMonth: lamaFixedBulan + 1, annualRatePct: Math.max(0, input.bungaFloatingPersen) }
    : null;
  const jadwal = buildAmortizationSchedule({
    principal: plafon,
    annualRatePct: Math.max(0, input.bungaFixedPersen),
    months: bulan,
    regime: 'annuity',
    rateStep: step,
  });
  const cicilanFixed = jadwal.regularPayment;
  const cicilanFloating = step && jadwal.rows[step.fromMonth - 1]
    ? jadwal.rows[step.fromMonth - 1].payment : null;
  return {
    plafon, dp, jadwal,
    tahunan: yearlySubtotals(jadwal.rows),
    cicilanFixed, cicilanFloating,
    lompatan: cicilanFloating === null ? 0 : cicilanFloating - cicilanFixed,
    totalBunga: jadwal.totalInterest,
    totalBayar: jadwal.totalPaid,
  };
}

/** Rasio cicilan terhadap gaji (DSR) persen; null bila gaji 0. */
export function dsrPersen(cicilan: number, gaji: number): number | null {
  if (!(gaji > 0)) return null;
  return (cicilan / gaji) * 100;
}

/** Zona patokan umum DSR — bukan persetujuan bank. */
export function zonaDsr(persen: number): 'ringan' | 'hati-hati' | 'berat' {
  return persen <= 30 ? 'ringan' : persen <= 40 ? 'hati-hati' : 'berat';
}

export const DISCLAIMER_BPHTB =
  'Estimasi, bukan ketetapan: nilai resmi ditentukan Bapenda/PPAT dan NJOP di SPPT. Preset hanya DKI Jakarta + Kota Bogor; daerah lain isi NPOPTKP/NJOPTKP/tarif dari Perda daerahmu. Harga properti tidak dikirim dan tidak disimpan.';
export const DISCLAIMER_KPR =
  'Simulasi dengan asumsimu: bunga floating masa depan tidak diketahui siapa pun dan digambar sebagai asumsi yang dapat digeser, bukan ramalan. Bukan penawaran kredit dan bukan persetujuan bank; tidak ada nama bank dan tidak ada form kontak di sini.';
