// Mesin IEEE 754 Kategori 9 (MAT-1) untuk #127: dekomposisi bit
// binary64/binary32 lewat DataView, nilai desimal EKSAK dari pola bit
// via BigInt, dan stepper tetangga ULP dari pola bit sebagai integer.
//
// Aturan yang dikunci di sini (konsep §2 #127, F10/F11/F20):
// - Bit float64 JS *adalah* IEEE 754 binary64; binary32 lewat
//   Math.fround + DataView float32.
// - Bias: binary64 = 1023, binary32 = 127. Tertukar = kesalahan faktual
//   (Jebakan 17).
// - Nilai eksak = mantissa × 2^k dihitung BigInt MURNI. Number.toString()
//   adalah representasi terpendek yang round-trip, BUKAN nilai eksak —
//   modul ini tidak pernah menyebutnya eksak.
// - Math.nextafter TIDAK ADA di JS. Tetangga dihitung dari pola bit:
//   urutan monotonik diperoleh dengan transformasi kunci terurut
//   (sign-magnitude dibalik untuk negatif), lalu ±1 pada kunci itu.

export type FloatMode = 'f64' | 'f32';

export interface FloatSpec {
  mode: FloatMode;
  totalBits: number;
  expBits: number;
  fracBits: number;
  bias: number;
}

export const FLOAT_SPECS: Record<FloatMode, FloatSpec> = {
  f64: { mode: 'f64', totalBits: 64, expBits: 11, fracBits: 52, bias: 1023 },
  f32: { mode: 'f32', totalBits: 32, expBits: 8, fracBits: 23, bias: 127 },
};

export type FloatClass = 'zero' | 'subnormal' | 'normal' | 'infinity' | 'nan';

export interface DecomposedFloat {
  mode: FloatMode;
  /** Pola bit mentah sebagai BigInt (unsigned, selebar totalBits). */
  bits: bigint;
  /** Pola bit sebagai string biner dengan leading zero sampai totalBits. */
  bitString: string;
  /** Pola bit sebagai hex (16 digit untuk f64, 8 untuk f32), huruf besar. */
  hex: string;
  sign: 0 | 1;
  expField: number;
  fracField: bigint;
  bias: number;
  /** Eksponen tak bias untuk kelas normal; null untuk zero/subnormal/inf/NaN. */
  expUnbiased: number | null;
  cls: FloatClass;
  /** Nilai Number yang diwakili pola bit ini. */
  value: number;
  /** Representasi terpendek yang round-trip (Number.toString) — BUKAN eksak. */
  shortest: string;
  /**
   * Nilai desimal EKSAK yang disimpan, dihitung BigInt dari pola bit.
   * Untuk Infinity/NaN: 'Infinity'/'-Infinity'/'NaN' (kelas, bukan angka).
   */
  exact: string;
  /** ULP (jarak ke tetangga searah menjauhi nol pada binade ini) sebagai string eksak; '' untuk inf/NaN. */
  ulpExact: string;
}

const buf = new ArrayBuffer(8);
const dv = new DataView(buf);

/** Number → pola bit. f32: nilai dibulatkan dulu ke presisi binary32 (Math.fround). */
export function valueToBits(value: number, mode: FloatMode): bigint {
  if (mode === 'f64') {
    dv.setFloat64(0, value);
    return dv.getBigUint64(0);
  }
  dv.setFloat32(0, value);
  return BigInt(dv.getUint32(0));
}

/** Pola bit → Number yang diwakilinya. */
export function bitsToValue(bits: bigint, mode: FloatMode): number {
  if (mode === 'f64') {
    dv.setBigUint64(0, bits);
    return dv.getFloat64(0);
  }
  dv.setUint32(0, Number(bits));
  return dv.getFloat32(0);
}

/**
 * String desimal EKSAK dari mantissa × 2^exp2 (mantissa BigInt ≥ 0).
 * exp2 ≥ 0: integer murni. exp2 < 0: mantissa × 5^k / 10^k dengan
 * k = −exp2 — titik desimal ditempatkan pada string hasil kali BigInt.
 */
function exactDecimal(mantissa: bigint, exp2: number): string {
  if (mantissa === 0n) return '0';
  if (exp2 >= 0) return (mantissa << BigInt(exp2)).toString();
  const k = BigInt(-exp2);
  const scaled = (mantissa * (5n ** k)).toString();
  const kk = Number(k);
  if (scaled.length > kk) {
    const intPart = scaled.slice(0, scaled.length - kk);
    const fracPart = scaled.slice(scaled.length - kk).replace(/0+$/, '');
    return fracPart ? `${intPart}.${fracPart}` : intPart;
  }
  const fracPart = ('0'.repeat(kk - scaled.length) + scaled).replace(/0+$/, '');
  return `0.${fracPart}`;
}

/** Mantissa efektif + eksponen pangkat-dua dari dekomposisi (untuk kelas finite). */
function mantissaAndExp(spec: FloatSpec, expField: number, fracField: bigint, cls: FloatClass): { mantissa: bigint; exp2: number } {
  if (cls === 'zero') return { mantissa: 0n, exp2: 0 };
  if (cls === 'subnormal') {
    // exponent efektif = 1 − bias, tanpa bit implisit.
    return { mantissa: fracField, exp2: 1 - spec.bias - spec.fracBits };
  }
  const mantissa = (1n << BigInt(spec.fracBits)) + fracField;
  return { mantissa, exp2: expField - spec.bias - spec.fracBits };
}

/** Dekomposisi penuh satu pola bit. */
export function decomposeBits(bits: bigint, mode: FloatMode): DecomposedFloat {
  const spec = FLOAT_SPECS[mode];
  const fracMask = (1n << BigInt(spec.fracBits)) - 1n;
  const sign = Number(bits >> BigInt(spec.totalBits - 1)) as 0 | 1;
  const expField = Number((bits >> BigInt(spec.fracBits)) & BigInt((1 << spec.expBits) - 1));
  const fracField = bits & fracMask;
  const maxExp = (1 << spec.expBits) - 1;
  let cls: FloatClass;
  if (expField === maxExp) cls = fracField === 0n ? 'infinity' : 'nan';
  else if (expField === 0) cls = fracField === 0n ? 'zero' : 'subnormal';
  else cls = 'normal';
  const value = bitsToValue(bits, mode);
  let exact: string;
  let ulpExact = '';
  if (cls === 'infinity') exact = sign ? '-Infinity' : 'Infinity';
  else if (cls === 'nan') exact = 'NaN';
  else {
    const { mantissa, exp2 } = mantissaAndExp(spec, expField, fracField, cls);
    const mag = exactDecimal(mantissa, exp2);
    exact = sign && mantissa !== 0n ? '-' + mag : mag;
    // ULP: untuk normal = 2^(expUnbiased − fracBits); subnormal/zero = 2^(1−bias−fracBits).
    const ulpExp = cls === 'normal' ? expField - spec.bias - spec.fracBits : 1 - spec.bias - spec.fracBits;
    ulpExact = exactDecimal(1n, ulpExp);
  }
  return {
    mode,
    bits,
    bitString: bits.toString(2).padStart(spec.totalBits, '0'),
    hex: bits.toString(16).toUpperCase().padStart(spec.totalBits / 4, '0'),
    sign,
    expField,
    fracField,
    bias: spec.bias,
    expUnbiased: cls === 'normal' ? expField - spec.bias : null,
    cls,
    value,
    shortest: String(value),
    exact,
    ulpExact,
  };
}

/** Dekomposisi dari nilai Number (f32 membulatkan ke binary32 lebih dulu). */
export function decomposeValue(value: number, mode: FloatMode): DecomposedFloat {
  return decomposeBits(valueToBits(value, mode), mode);
}

// --- Tetangga ULP dari pola bit -------------------------------------------
// Kunci terurut monotonik: untuk float non-negatif urutan bit = urutan
// nilai; untuk negatif urutannya terbalik. Transformasi standar:
// sign=0 → bits | 2^(n-1); sign=1 → ~bits (dalam lebar n). +0 dan −0
// menjadi dua kunci bersebelahan; step dari −0 ke atas menghasilkan +0.

function orderedKey(bits: bigint, spec: FloatSpec): bigint {
  const signBit = 1n << BigInt(spec.totalBits - 1);
  const mask = (1n << BigInt(spec.totalBits)) - 1n;
  return (bits & signBit) !== 0n ? (~bits) & mask : bits | signBit;
}

function bitsFromOrderedKey(key: bigint, spec: FloatSpec): bigint {
  const signBit = 1n << BigInt(spec.totalBits - 1);
  const mask = (1n << BigInt(spec.totalBits)) - 1n;
  return (key & signBit) !== 0n ? key & ~signBit & mask : (~key) & mask;
}

/**
 * Satu langkah ULP dari pola bit: dir = +1 (tetangga di atas) / −1 (di
 * bawah). NaN tidak punya tetangga: pola dikembalikan apa adanya.
 * Infinity: langkah ke dalam menghasilkan finite terbesar; langkah ke
 * luar tetap Infinity.
 */
export function stepBits(bits: bigint, dir: 1 | -1, mode: FloatMode): bigint {
  const spec = FLOAT_SPECS[mode];
  const d = decomposeBits(bits, mode);
  if (d.cls === 'nan') return bits;
  const key = orderedKey(bits, spec);
  // Langit-langit/langit bawah = kunci terurut pola ±Infinity: langkah ke
  // luar dari Infinity tetap Infinity; langkah ke dalam = finite terbesar.
  const infBitsPos = BigInt((1 << spec.expBits) - 1) << BigInt(spec.fracBits);
  const infBitsNeg = infBitsPos | (1n << BigInt(spec.totalBits - 1));
  const minKey = orderedKey(infBitsNeg, spec);
  const maxKey = orderedKey(infBitsPos, spec);
  let next = key + BigInt(dir);
  if (next < minKey) next = minKey;
  if (next > maxKey) next = maxKey;
  return bitsFromOrderedKey(next, spec);
}

/** Tetangga di atas (nextafter ke +∞) sebagai dekomposisi. */
export function nextUp(bits: bigint, mode: FloatMode): DecomposedFloat {
  return decomposeBits(stepBits(bits, 1, mode), mode);
}

/** Tetangga di bawah (nextafter ke −∞) sebagai dekomposisi. */
export function nextDown(bits: bigint, mode: FloatMode): DecomposedFloat {
  return decomposeBits(stepBits(bits, -1, mode), mode);
}

/** Jarak ULP antara dua pola bit (selisih kunci terurut, selalu ≥ 0). */
export function ulpDistance(a: bigint, b: bigint, mode: FloatMode): bigint {
  const spec = FLOAT_SPECS[mode];
  const d = orderedKey(a, spec) - orderedKey(b, spec);
  return d < 0n ? -d : d;
}

/** Parse string hex pola bit (tanpa awalan 0x) untuk mode; null bila tak sah. */
export function parseHexBits(text: string, mode: FloatMode): bigint | null {
  const spec = FLOAT_SPECS[mode];
  const t = text.trim().replace(/^0[xX]/, '');
  if (!/^[0-9a-fA-F]+$/.test(t) || t.length > spec.totalBits / 4) return null;
  return BigInt('0x' + t);
}
