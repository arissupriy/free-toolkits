// Mesin konverter-satuan-tanah (ISL-7, spec §2.10, delta D-7).
// Faktor preset berlabel perkiraan adat dari dataset beku
// berprovenans src/data/satuan-tanah.json (terverifikasi silang
// sumber tertulis 2026-12-13; variasi daerah nyata, bukan
// konstanta baku nasional). Semua faktor adat dapat diedit
// pengguna ("faktor manualmu"); are/hektare/m² metrik baku.
// Bukan ukuran legal — sertifikat/akta memakai pengukuran BPN.
import data from '../data/satuan-tanah.json' with { type: 'json' };

export interface SatuanTanah {
  id: string;
  label: string;
  faktorM2: number;
  jenis: 'adat' | 'metrik';
  provenans: string;
}
export interface VarianTanah { id: string; label: string; faktorM2: number; catatan: string }
export interface PembandingTanah {
  id: string; label: string; panjangM: number; lebarM: number; luasM2: number; catatan: string;
}

export const META_SATUAN_TANAH = data.meta;
export const SATUAN_TANAH = data.satuan as SatuanTanah[];
export const VARIAN_TANAH = data.varian as VarianTanah[];
export const PEMBANDING_TANAH = data.pembanding as PembandingTanah[];

export type FaktorMap = Record<string, number>;

/** Faktor preset persis dataset (salinan baru tiap panggilan). */
export function presetFaktor(): FaktorMap {
  return Object.fromEntries(SATUAN_TANAH.map((s) => [s.id, s.faktorM2]));
}

export function satuanById(id: string): SatuanTanah | undefined {
  return SATUAN_TANAH.find((s) => s.id === id);
}

/** Faktor sah: bilangan hingga > 0. Selain itu konversi menolak. */
export function faktorSah(f: number): boolean {
  return Number.isFinite(f) && f > 0;
}

/** Id satuan yang faktornya menyimpang dari preset (manualmu). */
export function faktorManual(faktor: FaktorMap): string[] {
  const preset = presetFaktor();
  return SATUAN_TANAH
    .filter((s) => faktor[s.id] !== preset[s.id])
    .map((s) => s.id);
}

/**
 * Konversi nilai antar satuan lewat m². Mengembalikan NaN bila
 * nilai/faktor tidak sah (negatif, tak hingga, faktor <= 0) —
 * pemanggil menampilkan keadaan jujur, bukan angka karangan.
 */
export function konversiTanah(
  nilai: number, dari: string, ke: string, faktor: FaktorMap,
): number {
  const fDari = faktor[dari];
  const fKe = faktor[ke];
  if (!Number.isFinite(nilai) || nilai < 0 || !faktorSah(fDari) || !faktorSah(fKe)) return NaN;
  return (nilai * fDari) / fKe;
}

/** Semua satuan serentak dari satu sumber (kartu nilai hidup). */
export function semuaNilaiTanah(
  nilai: number, dari: string, faktor: FaktorMap,
): { satuan: SatuanTanah; nilai: number }[] {
  return SATUAN_TANAH.map((satuan) => ({
    satuan,
    nilai: konversiTanah(nilai, dari, satuan.id, faktor),
  }));
}

/**
 * Uraikan isian pengguna gaya Indonesia maupun internasional:
 * "1.234,56", "1234,56", "1234.56", "1 234,5" sah; selain itu
 * NaN. Tanda negatif dipertahankan agar pemanggil dapat menolak
 * berpenjelasan (luas tidak negatif).
 */
export function parseAngkaTanah(raw: string): number {
  const s = raw.trim().replace(/\s+/g, '');
  if (s === '') return NaN;
  let norm: string;
  if (s.includes(',')) {
    // Koma = desimal Indonesia; titik sebelum koma = pemisah ribuan.
    norm = s.replace(/\./g, '').replace(',', '.');
    if (norm.includes(',')) return NaN;
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    // "1.234" / "7.031.250" tanpa koma: pemisah ribuan Indonesia.
    norm = s.replace(/\./g, '');
  } else {
    norm = s;
  }
  if (!/^-?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(norm)) return NaN;
  return Number(norm);
}

const nf = (opts: Intl.NumberFormatOptions) => new Intl.NumberFormat('id-ID', opts);

/**
 * Format angka Indonesia yang rapi di semua skala: pengelompokan
 * ribuan titik, desimal koma, tanpa ekor nol, tanpa NaN/overflow
 * teks. Nilai sangat kecil memakai digit signifikan; sangat
 * besar memakai notasi ×10^ agar kartu tidak meluber.
 */
export function formatAngkaTanah(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e12 || a < 1e-6) {
    const [mantisa, eksponen] = v.toExponential(4).split('e');
    const m = mantisa.replace('.', ',').replace(/,?0+$/, '');
    return `${m}×10^${Number(eksponen)}`;
  }
  if (a < 0.01) return nf({ maximumSignificantDigits: 4 }).format(v);
  if (a < 10000) return nf({ maximumFractionDigits: 4 }).format(v);
  return nf({ maximumFractionDigits: 2 }).format(v);
}

/** Provenans faktor per kartu, mengikuti faktor aktif. */
export function provenansKartu(satuan: SatuanTanah, faktor: FaktorMap): string {
  const f = faktor[satuan.id];
  if (f !== satuan.faktorM2) {
    return `1 ${satuan.label.toLowerCase()} = ${formatAngkaTanah(f)} m² · faktor manualmu`;
  }
  return satuan.provenans;
}

/**
 * Teks salin semua satuan untuk chat jual-beli: nilai sumber,
 * seluruh padanan, faktor yang dipakai + label perkiraan, dan
 * arahan BPN. Kosong bila nilai tidak sah.
 */
export function teksSalinTanah(
  nilai: number, dari: string, faktor: FaktorMap,
): string {
  const sumber = satuanById(dari);
  if (!sumber || !Number.isFinite(nilai) || nilai < 0) return '';
  const manual = faktorManual(faktor);
  const baris = semuaNilaiTanah(nilai, dari, faktor)
    .map(({ satuan, nilai: v }) => `- ${satuan.label}: ${formatAngkaTanah(v)}`);
  return [
    `Konversi satuan tanah: ${formatAngkaTanah(nilai)} ${sumber.label}`,
    ...baris,
    manual.length > 0
      ? `Faktor manualmu untuk: ${manual.map((id) => satuanById(id)?.label ?? id).join(', ')}. Faktor adat lain adalah perkiraan yang dapat berbeda antardaerah.`
      : 'Faktor satuan adat adalah perkiraan umum (tumbak/bata/ru/ubin 14,0625 m², rante 400 m², bau 7.031,25 m²) dan dapat berbeda antardaerah.',
    'Bukan ukuran legal — untuk sertifikat/akta gunakan pengukuran BPN dalam m².',
  ].join('\n');
}

// Slider logaritmik luas: posisi 0..1000 <-> 0,1 m² .. 1.000.000 m²
// (100 hektare), agar menjelajah skala dari petak rumah sampai
// sawah besar terasa merata di ibu jari.
export const SLIDER_LOG_MIN = -1; // log10(0,1 m²)
export const SLIDER_LOG_MAX = 6; // log10(1.000.000 m²)

export function luasDariSlider(posisi: number): number {
  const p = Math.min(1000, Math.max(0, posisi)) / 1000;
  return 10 ** (SLIDER_LOG_MIN + p * (SLIDER_LOG_MAX - SLIDER_LOG_MIN));
}

export function sliderDariLuas(luasM2: number): number {
  if (!Number.isFinite(luasM2) || luasM2 <= 0) return 0;
  const log = Math.log10(luasM2);
  const p = (log - SLIDER_LOG_MIN) / (SLIDER_LOG_MAX - SLIDER_LOG_MIN);
  return Math.round(Math.min(1, Math.max(0, p)) * 1000);
}
