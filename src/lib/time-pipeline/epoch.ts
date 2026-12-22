// Helper epoch #115 (konsep §2 #115): konversi timestamp Unix
// (detik/ms/µs/ns) <-> instant, dua arah, dengan satuan yang SELALU
// eksplisit. Model INSTANT — bukan wall-clock (itu wilayah #116).
//
// Aturan yang dikunci tests/time-pipeline.test.mjs:
// - Pecahan desimal diparse sebagai string/BigInt, eksak sampai
//   nanodetik; sisa sub-ms DITAMPILKAN sebagai presisi sumber.
// - Deteksi satuan hanya SARAN magnitudo berlabel heuristik (Jebakan
//   9) — keputusan akhir selalu pilihan eksplisit pengguna.
// - Di luar rentang Date (±8.640.000.000.000.000 ms) hasilnya adalah
//   perhitungan epoch + status di luar rentang, BUKAN Invalid Date
//   telanjang. Year 2038 adalah batas sistem 32-bit historis, BUKAN
//   batas JavaScript Date (Jebakan 10).
// - Date mengabaikan leap second (ECMA-262) — tidak dimodelkan.

export type EpochUnit = 's' | 'ms' | 'us' | 'ns';

const EPOCH_UNITS: Array<{ id: EpochUnit; label: string; short: string }> = [
  { id: 's', label: 'Detik', short: 's' },
  { id: 'ms', label: 'Milidetik', short: 'ms' },
  { id: 'us', label: 'Mikrodetik', short: 'µs' },
  { id: 'ns', label: 'Nanodetik', short: 'ns' },
];

const NS_PER_UNIT: Record<EpochUnit, bigint> = {
  s: 1000000000n,
  ms: 1000000n,
  us: 1000n,
  ns: 1n,
};

export const DATE_MIN_MS = -8640000000000000n;
export const DATE_MAX_MS = 8640000000000000n;

export class EpochParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EpochParseError';
  }
}

export interface EpochResult {
  unit: EpochUnit;
  /** Nilai epoch eksak dalam nanodetik (terpotong ke bawah-ns bila
   *  input membawa pecahan di bawah 1 ns — sisanya di subNsText). */
  totalNs: bigint;
  /** Milidetik instant (floor): instant = epochMs + subMsNs ns. */
  epochMs: bigint;
  /** Sisa sub-milidetik, selalu 0..999999. */
  subMsNs: bigint;
  /** Pecahan di bawah 1 ns sebagai teks desimal ('' bila tidak ada). */
  subNsText: string;
  inDateRange: boolean;
  date: Date | null;
}

const floorDiv = (a: bigint, b: bigint): bigint => {
  const q = a / b;
  return a % b !== 0n && a < 0n ? q - 1n : q;
};

/**
 * Parse nilai epoch pada satuan yang DIPILIH EKSPISIT menjadi instant.
 * Pecahan desimal ("1.5") diparse eksak sebagai string/BigInt.
 */
export function parseEpochValue(raw: string, unit: EpochUnit): EpochResult {
  const s = raw.trim();
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) {
    throw new EpochParseError(
      'Nilai timestamp harus angka desimal (boleh negatif, pecahan memakai titik), ' +
        'misalnya 1234567890 atau 1234567890.123 — tanpa pemisah ribuan atau satuan.',
    );
  }
  const [, sign, intPart, fracPart = ''] = m;
  const scale = 10n ** BigInt(fracPart.length);
  const combined = BigInt(intPart) * scale + (fracPart ? BigInt(fracPart) : 0n);
  const numerator = combined * NS_PER_UNIT[unit];
  let totalNs = numerator / scale; // terpotong menuju nol pada |nilai|
  const rem = numerator % scale;
  if (sign === '-') totalNs = -totalNs;
  const subNsText = rem === 0n ? '' : decimalFraction(rem, scale);
  const epochMs = floorDiv(totalNs, 1000000n);
  const subMsNs = totalNs - epochMs * 1000000n;
  const inDateRange = epochMs >= DATE_MIN_MS && epochMs <= DATE_MAX_MS;
  return {
    unit,
    totalNs,
    epochMs,
    subMsNs,
    subNsText,
    inDateRange,
    date: inDateRange ? new Date(Number(epochMs)) : null,
  };
}

/** "0.xxx" dari sisa pecahan eksak (rem/scale, keduanya positif). */
function decimalFraction(rem: bigint, scale: bigint): string {
  let digits = '';
  let r = rem;
  while (r !== 0n && digits.length < 18) {
    r *= 10n;
    digits += String(r / scale);
    r %= scale;
  }
  return `0.${digits}`;
}

export interface UnitSuggestion {
  unit: EpochUnit;
  reason: string;
}

/**
 * Saran satuan berbasis magnitudo — HEURISTIK berlabel (Jebakan 9).
 * Pita klasik instant masa kini: ~10 digit detik, ~13 ms, ~16 µs,
 * ~19 ns. Bukan kebenaran: pengguna yang memutuskan.
 */
export function suggestUnit(raw: string): UnitSuggestion | null {
  const s = raw.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const digits = s.replace('-', '').split('.')[0].replace(/^0+(?=\d)/, '').length;
  const abs = (() => {
    try {
      return BigInt(s.split('.')[0]);
    } catch {
      return 0n;
    }
  })();
  const mag = abs < 0n ? -abs : abs;
  const unit: EpochUnit =
    mag < 100000000000n ? 's' : mag < 100000000000000n ? 'ms' : mag < 100000000000000000n ? 'us' : 'ns';
  const label = EPOCH_UNITS.find((u) => u.id === unit)!;
  return {
    unit,
    reason:
      `Nilai ini berukuran ${digits} digit — perkiraan magnitudo menyarankan ${label.label.toLowerCase()} ` +
      'untuk instant di era sekarang. Ini hanya perkiraan dari jumlah digit, bukan kepastian: ' +
      'satuan yang berlaku tetap yang kamu pilih.',
  };
}

function scaledDecimal(totalNs: bigint, perUnit: bigint, fracDigits: number): string {
  const neg = totalNs < 0n;
  const abs = neg ? -totalNs : totalNs;
  const int = abs / perUnit;
  const frac = abs % perUnit;
  const fracText =
    frac === 0n ? '' : `.${frac.toString().padStart(fracDigits, '0').replace(/0+$/, '')}`;
  return `${neg ? '-' : ''}${int.toString()}${fracText}`;
}

/** Pecah total nanodetik menjadi string eksak di keempat satuan. */
export function epochNsToUnitStrings(totalNs: bigint): Record<EpochUnit, string> {
  return {
    s: scaledDecimal(totalNs, 1000000000n, 9),
    ms: scaledDecimal(totalNs, 1000000n, 6),
    us: scaledDecimal(totalNs, 1000n, 3),
    ns: totalNs.toString(),
  };
}

/** Pecah milidetik BigInt menjadi string eksak di keempat satuan. */
export function epochMsToUnitStrings(ms: bigint): Record<EpochUnit, string> {
  const neg = ms < 0n;
  const abs = neg ? -ms : ms;
  const sInt = abs / 1000n;
  const sFrac = abs % 1000n;
  const s =
    (neg ? '-' : '') +
    sInt.toString() +
    (sFrac === 0n ? '' : `.${sFrac.toString().padStart(3, '0').replace(/0+$/, '')}`);
  return {
    s,
    ms: ms.toString(),
    us: (ms * 1000n).toString(),
    ns: (ms * 1000000n).toString(),
  };
}

/**
 * Teks relatif Bahasa Indonesia. Aturan pembulatan (dinyatakan juga
 * di UI): selisih dibulatkan ke BAWAH ke satuan terbesar yang muat
 * (detik < menit < jam < hari < bulan 30 hari < tahun 365 hari).
 */
export function formatRelative(targetMs: number, nowMs: number, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const diff = targetMs - nowMs;
  if (diff === 0) return en ? 'now' : 'sekarang';
  const future = diff > 0;
  const abs = Math.abs(diff);
  if (abs < 1000) return en ? (future ? 'in a moment' : 'just now') : (future ? 'sebentar lagi' : 'baru saja');
  const steps: Array<[number, string, string]> = [
    [31536000000, 'tahun', 'year'],
    [2592000000, 'bulan', 'month'],
    [86400000, 'hari', 'day'],
    [3600000, 'jam', 'hour'],
    [60000, 'menit', 'minute'],
    [1000, 'detik', 'second'],
  ];
  for (const [size, labelId, labelEn] of steps) {
    const n = Math.floor(abs / size);
    if (n >= 1) {
      if (en) return future ? `in ${n} ${labelEn}${n === 1 ? '' : 's'}` : `${n} ${labelEn}${n === 1 ? '' : 's'} ago`;
      return future ? `dalam ${n} ${labelId}` : `${n} ${labelId} yang lalu`;
    }
  }
  return en ? (future ? 'in a moment' : 'just now') : (future ? 'sebentar lagi' : 'baru saja');
}

export interface InstantDescription {
  weekday: string;
  dayOfYear: number;
  year: number;
}

/** Hari (nama id-ID, UTC) + hari ke-berapa dalam tahun (UTC). */
export function describeInstantUtc(date: Date, locale: 'id' | 'en' = 'id'): InstantDescription {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start) / 86400000);
  return {
    weekday: new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'id-ID', { weekday: 'long', timeZone: 'UTC' }).format(date),
    dayOfYear,
    year: date.getUTCFullYear(),
  };
}
