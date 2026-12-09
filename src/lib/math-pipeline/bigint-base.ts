// Inti BigInt Kategori 9 (MAT-1, delta 09-14): konversi basis integer
// 2–36 + pecahan rasional eksak untuk #126 — dipakai ulang oleh nilai
// eksak #127 dan mode pecahan #128.
//
// Aturan yang dikunci di sini:
// - BigInt MURNI dari parse sampai render. `parseInt(x, radix)` DILARANG
//   sebagai engine: ia berhenti diam-diam pada digit tak valid pertama
//   dan kehilangan presisi di atas 2^53 (konsep §2 #126, Jebakan 12).
// - Digit tak sah DITOLAK dengan pesan yang MENUNJUK digit + posisinya —
//   tidak pernah "dibersihkan" atau ditebak.
// - Pecahan adalah pecahan rasional eksak (num/den, den = basis^panjang
//   pecahan masukan). Konversi pecahan ke basis lain mengiterasi
//   kali-basis/ambil-digit dan berhenti pada BATAS KEBIJAKAN 64 digit;
//   hasil yang tidak berujung ditandai `truncated` — membulatkan digit
//   terakhir diam-diam seolah eksak DILARANG (Jebakan 13).
// - Negatif adalah sign-magnitude (tanda di depan). Komplemen dua
//   TIDAK masuk v1 (wilayah #127/#89).

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Batas kebijakan digit pecahan hasil konversi (konsep §2 #126). */
export const MAX_FRAC_DIGITS = 64;

export class BaseConvertError extends Error {
  /** Indeks digit yang melanggar di dalam string digit (tanpa tanda/awalan). */
  position?: number;
  digit?: string;
  constructor(message: string, position?: number, digit?: string) {
    super(message);
    this.name = 'BaseConvertError';
    this.position = position;
    this.digit = digit;
  }
}

function assertBase(base: number): void {
  if (!Number.isInteger(base) || base < 2 || base > 36) {
    throw new BaseConvertError(`Basis harus bilangan bulat 2–36; diterima ${base}.`);
  }
}

/** Nilai satu karakter digit pada basis apa pun; -1 bila bukan digit. */
function digitValue(ch: string): number {
  return DIGITS.indexOf(ch.toLowerCase());
}

/**
 * Awalan basis yang DINYATAKAN: 0x/0X → 16, 0b/0B → 2, 0o/0O → 8.
 * Mengembalikan basis + sisa string (tanda dipertahankan di depan awalan
 * tidak didukung: tanda harus sebelum awalan, mis. "-0xff").
 */
export function detectPrefix(raw: string): { base: number; body: string; prefix: string } | null {
  const m = /^(-?)(0[xXbBoO])(.*)$/.exec(raw.trim());
  if (!m) return null;
  const kind = m[2].toLowerCase();
  const base = kind === '0x' ? 16 : kind === '0b' ? 2 : 8;
  return { base, body: m[1] + m[3], prefix: m[2].toLowerCase() };
}

/** Hasil parse satu string nilai pada satu basis — rasional eksak. */
export interface ParsedBaseValue {
  negative: boolean;
  /** Bagian integer sebagai BigInt (selalu ≥ 0; tanda di `negative`). */
  intValue: bigint;
  /** Pembilang pecahan (≥ 0); nilai pecahan = fracNum / fracDen. */
  fracNum: bigint;
  /** Penyebut pecahan = basis^jumlah digit pecahan masukan (1n bila tak ada pecahan). */
  fracDen: bigint;
  /** Digit integer ternormalisasi (huruf kecil, tanpa leading zero kecuali "0"). */
  intDigits: string;
  /** Digit pecahan apa adanya (huruf kecil); '' bila tidak ada titik. */
  fracDigits: string;
  hasFraction: boolean;
}

/**
 * Parse string nilai pada `base` menjadi rasional eksak BigInt.
 * Format: [−]ddd[.fff] — titik desimal generik "." untuk semua basis.
 * Melempar BaseConvertError yang menunjuk digit + posisi bila ada digit
 * di luar basis atau format rusak.
 */
export function parseBaseValue(raw: string, base: number): ParsedBaseValue {
  assertBase(base);
  let s = raw.trim();
  if (s === '') throw new BaseConvertError('Nilai kosong — ketik digit terlebih dahulu.');
  let negative = false;
  if (s.startsWith('-') || s.startsWith('+')) {
    negative = s[0] === '-';
    s = s.slice(1);
  }
  if (s === '') throw new BaseConvertError('Hanya tanda tanpa digit bukan nilai yang sah.');
  const parts = s.split('.');
  if (parts.length > 2) {
    throw new BaseConvertError('Lebih dari satu titik pecahan — nilai tidak sah.', s.indexOf('.', s.indexOf('.') + 1));
  }
  const [intRaw, fracRaw = ''] = parts;
  if (intRaw === '' && fracRaw === '') {
    throw new BaseConvertError('Tidak ada digit — nilai tidak sah.');
  }
  const b = BigInt(base);
  let intValue = 0n;
  for (let i = 0; i < intRaw.length; i++) {
    const ch = intRaw[i];
    const d = digitValue(ch);
    if (d < 0 || d >= base) {
      throw new BaseConvertError(
        `Digit "${ch}" pada posisi ${i + 1} tidak sah untuk basis ${base} (digit terbesar basis ${base} adalah "${DIGITS[base - 1]}").`,
        i, ch,
      );
    }
    intValue = intValue * b + BigInt(d);
  }
  let fracNum = 0n;
  for (let i = 0; i < fracRaw.length; i++) {
    const ch = fracRaw[i];
    const d = digitValue(ch);
    if (d < 0 || d >= base) {
      throw new BaseConvertError(
        `Digit pecahan "${ch}" pada posisi ${i + 1} setelah titik tidak sah untuk basis ${base} (digit terbesar basis ${base} adalah "${DIGITS[base - 1]}").`,
        intRaw.length + 1 + i, ch,
      );
    }
    fracNum = fracNum * b + BigInt(d);
  }
  const fracDen = b ** BigInt(fracRaw.length);
  const isZero = intValue === 0n && fracNum === 0n;
  return {
    negative: negative && !isZero,
    intValue,
    fracNum,
    fracDen,
    intDigits: intRaw.toLowerCase().replace(/^0+(?=.)/, '') || '0',
    fracDigits: fracRaw.toLowerCase(),
    hasFraction: parts.length === 2,
  };
}

/** Integer BigInt → string digit pada basis `base` (huruf kecil), tanpa Number. */
export function bigintToBase(value: bigint, base: number): string {
  assertBase(base);
  if (value === 0n) return '0';
  const neg = value < 0n;
  let v = neg ? -value : value;
  const b = BigInt(base);
  let out = '';
  while (v > 0n) {
    out = DIGITS[Number(v % b)] + out;
    v /= b;
  }
  return neg ? '-' + out : out;
}

export interface ConvertedValue {
  /** String lengkap ternormalisasi pada basis target (dengan tanda bila negatif). */
  text: string;
  intPart: string;
  fracPart: string;
  /** true bila pecahan berhenti eksak sebelum batas kebijakan. */
  exact: boolean;
  /** true bila pecahan dipotong pada MAX_FRAC_DIGITS digit. */
  truncated: boolean;
  negative: boolean;
}

/**
 * Konversi rasional terparse ke basis target. Integer selalu eksak.
 * Pecahan: iterasi kali-basis/ambil-digit dari sisa rasional — eksak
 * bila sisa mencapai 0; berhenti terpotong pada MAX_FRAC_DIGITS.
 */
export function convertParsedValue(v: ParsedBaseValue, toBase: number): ConvertedValue {
  assertBase(toBase);
  const intPart = bigintToBase(v.intValue, toBase);
  let fracPart = '';
  let exact = true;
  let truncated = false;
  if (v.fracNum > 0n) {
    const tb = BigInt(toBase);
    let rem = v.fracNum;
    const den = v.fracDen;
    let digits = '';
    for (let i = 0; i < MAX_FRAC_DIGITS && rem > 0n; i++) {
      rem *= tb;
      digits += DIGITS[Number(rem / den)];
      rem %= den;
    }
    if (rem > 0n) { exact = false; truncated = true; }
    fracPart = digits;
  }
  const sign = v.negative ? '-' : '';
  return {
    text: sign + intPart + (fracPart ? '.' + fracPart : ''),
    intPart: sign + intPart,
    fracPart,
    exact,
    truncated,
    negative: v.negative,
  };
}

/** Pintasan: parse pada fromBase lalu konversi ke toBase. */
export function baseConvert(input: string, fromBase: number, toBase: number): ConvertedValue {
  return convertParsedValue(parseBaseValue(input, fromBase), toBase);
}

/** Kelompokkan digit untuk tampilan (biner per 4/8, heks per 4, dst.) dari kanan. */
export function groupDigits(digits: string, size: number, fromLeft = false): string[] {
  if (size <= 0 || digits.length <= size) return [digits];
  const groups: string[] = [];
  if (fromLeft) {
    for (let i = 0; i < digits.length; i += size) groups.push(digits.slice(i, i + size));
    return groups;
  }
  for (let i = digits.length; i > 0; i -= size) groups.unshift(digits.slice(Math.max(0, i - size), i));
  return groups;
}
