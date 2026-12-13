// kendaraan — mesin pajak-kendaraan Kategori 14 (Sprint GAJ-8,
// spec §4.11) di atas dataset beku src/data/id-pkb.json (kerangka
// UU HKPD + preset Perda DKI 1/2024 & Jawa Barat 9/2023 + SWDKLLJ
// PMK 16/2017) dan id-plat.json (kode wilayah Perpol 7/2021).
// Provinsi tanpa preset = tarif manual berlabel (delta D-5);
// pembaca plat dataset lokal, bukan cek Samsat.
import pkbData from '../data/id-pkb.json' with { type: 'json' };
import platData from '../data/id-plat.json' with { type: 'json' };

export const PKB_META = pkbData.meta;
export const PLAT_META = platData.meta;
export const KERANGKA_PKB = pkbData.kerangka;
export const PRESET_PKB = pkbData.preset;
export const SWDKLLJ = pkbData.swdkllj;
export const KODE_PLAT = platData.kode;

const roundIDR = (x: number) => Math.floor(x + 0.5);
const nonNeg = (x: number) => Math.max(0, Number.isFinite(x) ? roundIDR(x) : 0);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));

export function labelProvenansPkb(): string {
  return `Kerangka UU 1/2022 (UU HKPD) + opsen 66% sejak 5 Jan 2025 · preset Perda DKI Jakarta 1/2024 + Jawa Barat 9/2023 terverifikasi sumber resmi · SWDKLLJ PMK 16/2017 · kode plat Perpol 7/2021 · snapshot ${pkbData.meta.frozenAt} · provinsi lain isi tarif dari Perda daerahmu`;
}
export function pkbBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${pkbData.meta.validUntil}T00:00:00+07:00`).getTime();
}

export interface HasilPlat {
  kode: string;
  nomor: string;
  seri: string;
  wilayah: string | null;
  lingkup: string | null;
  presetPkb: string | null;
}

/** Urai plat "D 1234 ABC" / "d1234abc" -> kode wilayah + daerah. */
export function uraiPlat(input: string): HasilPlat {
  const bersih = String(input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = bersih.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  if (!m) return { kode: '', nomor: '', seri: '', wilayah: null, lingkup: null, presetPkb: null };
  const [, kode, nomor, seri] = m;
  const entri = KODE_PLAT.find((x) => x.kode === kode);
  return {
    kode, nomor, seri,
    wilayah: entri?.wilayah ?? null,
    lingkup: entri?.lingkup ?? null,
    presetPkb: (entri as { presetPkb?: string } | undefined)?.presetPkb ?? null,
  };
}

/** Tarif preset kepemilikan ke-n (1..5, 5 = kelima dan seterusnya). */
export function tarifPreset(presetId: string, kepemilikan: number): number | null {
  const p = PRESET_PKB.find((x) => x.id === presetId);
  if (!p) return null;
  const idx = Math.min(5, Math.max(1, Math.round(kepemilikan))) - 1;
  return p.tarifPersen[idx];
}

export function swdklljJenis(jenisId: string): number {
  const j = SWDKLLJ.jenis.find((x) => x.id === jenisId) ?? SWDKLLJ.jenis[0];
  return j.iuran + SWDKLLJ.kartuDana;
}

/** Denda SWDKLLJ tangga hari PMK 16/2017, maks Rp100.000. */
export function dendaSwdkllj(iuran: number, hariTelat: number): number {
  if (hariTelat <= 0) return 0;
  const tangga = SWDKLLJ.dendaTangga.find((d) => d.sampaiHari === null || hariTelat <= d.sampaiHari);
  return Math.min(SWDKLLJ.dendaMaks, roundIDR(nonNeg(iuran) * (tangga?.persen ?? 100) / 100));
}

export interface HasilPkb {
  dasar: number;
  pkb: number;
  opsen: number;
  swdkllj: number;
  bunga: number;
  dendaSwdkllj: number;
  bulanBunga: number;
  total: number;
}

/**
 * PKB = NJKB x bobot x tarif; opsen = persen opsen x PKB;
 * bunga sanksi = persen/bulan x min(bulan telat, 24) x (PKB+opsen)
 * (PP 35/2023, estimasi — penerapan per Perda); denda SWDKLLJ
 * tangga hari PMK 16/2017. Pemutihan (bila daerah sedang
 * pemutihan, dinyatakan pengguna) mengosongkan bunga + denda.
 * Semua komponen integer rupiah, jumlah = total persis.
 */
export function hitungPkb(input: {
  njkb: number; bobot: number; tarifPersen: number; opsenPersen: number;
  swdkllj: number; iuranSwdkllj: number; hariTelat: number;
  bungaPersenPerBulan?: number; pemutihan?: boolean;
}): HasilPkb {
  const dasar = roundIDR(nonNeg(input.njkb) * clamp(input.bobot, 0, 3));
  const pkb = roundIDR(dasar * clamp(input.tarifPersen, 0, 100) / 100);
  const opsen = roundIDR(pkb * clamp(input.opsenPersen, 0, 100) / 100);
  const swdkllj = nonNeg(input.swdkllj);
  const hariTelat = Math.max(0, Math.round(Number.isFinite(input.hariTelat) ? input.hariTelat : 0));
  // Bagian dari bulan dihitung penuh 1 bulan (PP 35/2023).
  const bulanBunga = hariTelat <= 0 ? 0 : Math.min(KERANGKA_PKB.sanksiBungaMaksBulan, Math.ceil(hariTelat / 30));
  const bungaPersen = input.bungaPersenPerBulan ?? KERANGKA_PKB.sanksiBungaPersenPerBulan;
  const bunga = input.pemutihan ? 0 : roundIDR((pkb + opsen) * clamp(bungaPersen, 0, 100) / 100 * bulanBunga);
  const denda = input.pemutihan ? 0 : dendaSwdkllj(input.iuranSwdkllj, hariTelat);
  return {
    dasar, pkb, opsen, swdkllj, bunga, dendaSwdkllj: denda, bulanBunga,
    total: pkb + opsen + swdkllj + bunga + denda,
  };
}

export const DISCLAIMER_PKB =
  'Estimasi dari NJKB yang kamu ketik — bukan tagihan Samsat dan tidak terhubung ke database Samsat/e-Samsat mana pun. Nilai resmi hanya dari SKPD. Pemutihan adalah kebijakan daerah berbatas waktu; tool ini tidak mengklaim sedang ada pemutihan di daerahmu.';
