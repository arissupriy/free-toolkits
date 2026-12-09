// Inti persen/perubahan/rasio #130 (MAT-4, konsep §2 #130). JS murni —
// risiko tool ini adalah DEFINISI, bukan engine: perubahan persen
// memakai basis nilai awal (penyebut 0 = TIDAK TERDEFINISI, bukan ∞% —
// Jebakan 14); pemulihan nilai awal MEMBAGI faktor yang sama (mengurangi
// persen dari nilai akhir adalah kesalahan klasik dan dilarang menjadi
// rumus); perbandingan dua persen menghasilkan poin persentase DAN
// persen relatif, keduanya berlabel; persen bertingkat berkompon
// berurutan dengan langkah yang dapat ditunjukkan.
//
// Parser ekspresi #125 TIDAK ditanam di sini (konsep §4.F): input hanya
// angka polos; ekspresi yang diketik ditolak dengan saran ke #125.

export type PlainNumberParse =
  | { ok: true; value: number }
  | { ok: false; kind: 'empty' | 'expression' | 'invalid'; message: string };

const PLAIN_NUMBER = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;

/**
 * Parse angka polos untuk #130: tanda, digit, satu pemisah desimal
 * ("." atau ","), notasi ilmiah. Selain itu: bila terlihat seperti
 * ekspresi (operator/huruf fungsi), tolak sebagai 'expression' dengan
 * saran ke #125; sisanya 'invalid'.
 */
export function parsePlainNumber(raw: string): PlainNumberParse {
  const s = raw.trim();
  if (!s) return { ok: false, kind: 'empty', message: 'Masih kosong.' };
  if (PLAIN_NUMBER.test(s)) {
    const value = Number(s.replace(',', '.'));
    if (Number.isFinite(value)) return { ok: true, value };
    return { ok: false, kind: 'invalid', message: 'Angka di luar jangkauan floating-point.' };
  }
  if (/[+\-*/^%()a-zA-Z]/.test(s.replace(/^[+-]/, ''))) {
    return {
      ok: false, kind: 'expression',
      message: 'Ini terlihat seperti ekspresi, bukan angka polos. Ekspresi dihitung di Kalkulator Ilmiah & Ekspresi (#125) — tool ini hanya menerima angka.',
    };
  }
  return { ok: false, kind: 'invalid', message: 'Bukan angka yang sah — gunakan digit dengan paling banyak satu pemisah desimal.' };
}

/** Mode 1: X% dari Y. */
export function percentOf(pct: number, base: number): number {
  return (pct / 100) * base;
}

/** Mode 2: X adalah berapa % dari Y. Y = 0 → null (tidak terdefinisi). */
export function whatPercent(part: number, whole: number): number | null {
  if (whole === 0) return null;
  return (part / whole) * 100;
}

/** Mode 3: perubahan persen dari A ke B = (B−A)/|A| × 100. A = 0 → null. */
export function percentChange(from: number, to: number): number | null {
  if (from === 0) return null;
  return ((to - from) / Math.abs(from)) * 100;
}

/** Mode 4a: terapkan perubahan bertanda: nilai × (1 + pct/100). */
export function applyPercentChange(value: number, signedPct: number): number {
  return value * (1 + signedPct / 100);
}

/**
 * Mode 4b: pulihkan nilai awal dari nilai akhir + persen perubahan
 * bertanda dengan MEMBAGI faktor yang sama. Faktor 0 (perubahan −100%)
 * → null: nilai awal tidak dapat dipulihkan dari 0.
 */
export function recoverOriginal(finalValue: number, signedPct: number): number | null {
  const factor = 1 + signedPct / 100;
  if (factor === 0) return null;
  return finalValue / factor;
}

/**
 * Mode 5: bandingkan dua persen A% → B%. `points` adalah poin
 * persentase (selalu terdefinisi); `relative` adalah perubahan relatif
 * dalam % (A = 0 → null). Keduanya WAJIB tampil berlabel — menyebut
 * selisih ini "naik sekian %" saja adalah kesalahan (Jebakan 14).
 */
export function comparePercents(a: number, b: number): { points: number; relative: number | null } {
  return { points: b - a, relative: a === 0 ? null : ((b - a) / Math.abs(a)) * 100 };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) { const t = x % y; x = y; y = t; }
  return x;
}

function decimalPlaces(n: number): number {
  const s = String(n);
  const eIdx = s.search(/[eE]/);
  if (eIdx >= 0) {
    const mant = s.slice(0, eIdx);
    const exp = Number(s.slice(eIdx + 1));
    const frac = mant.includes('.') ? mant.length - mant.indexOf('.') - 1 : 0;
    return Math.max(0, frac - exp);
  }
  return s.includes('.') ? s.length - s.indexOf('.') - 1 : 0;
}

export interface SimplifiedRatio { a: number; b: number; scale: number }

/**
 * Mode 6a: sederhanakan rasio a:b. Desimal diskalakan ke integer dulu
 * dengan faktor pangkat-10 yang DINYATAKAN (`scale`), lalu dibagi FPB.
 * 0:0 → null (tidak terdefinisi).
 */
export function simplifyRatio(a: number, b: number): SimplifiedRatio | null {
  if (a === 0 && b === 0) return null;
  const scale = 10 ** Math.max(decimalPlaces(a), decimalPlaces(b));
  let ai = Math.round(a * scale);
  let bi = Math.round(b * scale);
  if (bi < 0) { ai = -ai; bi = -bi; }
  const g = gcd(ai, bi) || 1;
  return { a: ai / g, b: bi / g, scale };
}

/** Mode 6a': sederhanakan rasio banyak pihak a:b:c… (satu skala + FPB bersama). */
export function simplifyRatioN(parts: number[]): { parts: number[]; scale: number } | null {
  if (parts.length === 0 || parts.every((p) => p === 0)) return null;
  const scale = 10 ** Math.max(...parts.map(decimalPlaces));
  let ints = parts.map((p) => Math.round(p * scale));
  if (ints.some((v) => v < 0)) {
    // Rasio proporsional memakai besaran tak-negatif; tanda tidak dibalik diam-diam.
    return null;
  }
  let g = 0;
  for (const v of ints) g = gcd(g, v);
  if (g > 1) ints = ints.map((v) => v / g);
  return { parts: ints, scale };
}

/** Mode 6b: rasio a:b → pangsa persen masing-masing pihak dari total. */
export function ratioShares(a: number, b: number): { aPct: number; bPct: number } | null {
  const total = a + b;
  if (total === 0) return null;
  return { aPct: (a / total) * 100, bPct: (b / total) * 100 };
}

/** Mode 6c: bagi total T secara proporsional menurut parts. */
export function splitProportional(total: number, parts: number[]): number[] | null {
  const sum = parts.reduce((acc, p) => acc + p, 0);
  if (sum === 0) return null;
  return parts.map((p) => (total * p) / sum);
}

export interface CompoundStep { pct: number; before: number; after: number }

/**
 * Mode 7: persen bertingkat berkompon BERURUTAN — setiap langkah
 * menerapkan faktornya ke nilai berjalan (20% lalu 10% pada diskon =
 * ×0,8 lalu ×0,9 → total 28%, bukan 30%). Langkah dikembalikan agar UI
 * dapat MENUNJUKKANNYA. `effectivePct` null bila nilai awal 0.
 */
export function compoundPercents(start: number, signedPcts: number[]):
  { steps: CompoundStep[]; final: number; effectivePct: number | null } {
  const steps: CompoundStep[] = [];
  let current = start;
  for (const pct of signedPcts) {
    const after = current * (1 + pct / 100);
    steps.push({ pct, before: current, after });
    current = after;
  }
  return {
    steps, final: current,
    effectivePct: start === 0 ? null : ((current - start) / Math.abs(start)) * 100,
  };
}
