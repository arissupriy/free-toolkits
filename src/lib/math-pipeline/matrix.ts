// Inti matriks #128 (MAT-3, delta 09-12). Dua mode yang TIDAK pernah
// dicampur diam-diam:
// - FLOAT: float64, eliminasi Gauss/Gauss-Jordan + PARTIAL PIVOTING
//   wajib; singularitas dideteksi terhadap toleransi RELATIF terhadap
//   skala matriks (dinyatakan, bukan epsilon absolut ajaib).
// - EKSAK: aritmetika rasional BigInt (Fraction ternormalisasi gcd
//   setiap operasi) — hasil p/q eksak; mode eksak TIDAK PERNAH jatuh
//   diam-diam ke float. Di luar batas kebijakan ia MENOLAK berpesan.
// Matriks singular adalah JAWABAN ("determinan 0 — matriks singular,
// tidak memiliki invers"), bukan matriks sampah hasil eliminasi gagal.
// Batas ukuran adalah KEBIJAKAN TOOL (delta 09-12, dijawab uji U8):
// float ≤ 8×8, eksak ≤ 5×5 — bukan klaim batas matematika/platform.

export const MAX_FLOAT_DIM = 8;
export const MAX_EXACT_DIM = 5;
/** Toleransi singularitas relatif: pivot < REL_TOL × skala matriks → singular. */
const SINGULAR_REL_TOL = 1e-10;

export class MatrixError extends Error {
  kind: 'dimension' | 'singular' | 'not-square' | 'policy' | 'parse';
  constructor(kind: MatrixError['kind'], message: string) {
    super(message);
    this.kind = kind;
  }
}

const SINGULAR_MSG = 'Determinan 0 — matriks singular, tidak memiliki invers.';

// ---------------------------------------------------------------- Fraction
function bgcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a; b = b < 0n ? -b : b;
  while (b !== 0n) { const t = a % b; a = b; b = t; }
  return a;
}

/** Pecahan rasional eksak BigInt: den selalu > 0, selalu tereduksi gcd. */
export class Fraction {
  readonly num: bigint;
  readonly den: bigint;
  constructor(num: bigint, den: bigint = 1n) {
    if (den === 0n) throw new MatrixError('parse', 'Penyebut pecahan tidak boleh 0.');
    if (den < 0n) { num = -num; den = -den; }
    const g = bgcd(num, den) || 1n;
    this.num = num / g;
    this.den = den / g;
  }
  static fromInt(n: bigint | number): Fraction { return new Fraction(BigInt(n)); }
  add(o: Fraction): Fraction { return new Fraction(this.num * o.den + o.num * this.den, this.den * o.den); }
  sub(o: Fraction): Fraction { return new Fraction(this.num * o.den - o.num * this.den, this.den * o.den); }
  mul(o: Fraction): Fraction { return new Fraction(this.num * o.num, this.den * o.den); }
  div(o: Fraction): Fraction {
    if (o.num === 0n) throw new MatrixError('parse', 'Pembagian dengan pecahan 0.');
    return new Fraction(this.num * o.den, this.den * o.num);
  }
  neg(): Fraction { return new Fraction(-this.num, this.den); }
  isZero(): boolean { return this.num === 0n; }
  equals(o: Fraction): boolean { return this.num === o.num && this.den === o.den; }
  toNumber(): number { return Number(this.num) / Number(this.den); }
  toString(): string { return this.den === 1n ? this.num.toString() : `${this.num}/${this.den}`; }
}

/**
 * Parse satu sel eksak dari teks: integer ("-3"), desimal ("1.5" →
 * 3/2 EKSAK, "0.1" → 1/10), atau pecahan ("3/4"). null bila tak sah.
 */
export function parseFraction(text: string): Fraction | null {
  const t = text.trim();
  if (!t) return null;
  const fracMatch = /^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(t);
  if (fracMatch) {
    const den = BigInt(fracMatch[2]);
    if (den === 0n) return null;
    return new Fraction(BigInt(fracMatch[1]), den);
  }
  const decMatch = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(t);
  if (!decMatch || (decMatch[2] === '' && !decMatch[3])) return null;
  const intPart = decMatch[2] === '' ? 0n : BigInt(decMatch[2]);
  const fracPart = decMatch[3] ?? '';
  const scale = 10n ** BigInt(fracPart.length);
  let num = intPart * scale + (fracPart === '' ? 0n : BigInt(fracPart));
  if (decMatch[1] === '-') num = -num;
  return new Fraction(num, scale);
}

// ---------------------------------------------------------------- helpers
export type NumMatrix = number[][];
export type FracMatrix = Fraction[][];

function dims(a: NumMatrix | FracMatrix): [number, number] {
  return [a.length, a.length ? a[0].length : 0];
}

function assertSameDim(a: NumMatrix, b: NumMatrix, op: string): void {
  const [ra, ca] = dims(a), [rb, cb] = dims(b);
  if (ra !== rb || ca !== cb) {
    throw new MatrixError('dimension', `Dimensi tidak sama untuk ${op}: A ${ra}×${ca}, B ${rb}×${cb}.`);
  }
}

function assertMultipliable(a: NumMatrix, b: NumMatrix): [number, number, number] {
  const [ra, ca] = dims(a), [rb, cb] = dims(b);
  if (ca !== rb) {
    throw new MatrixError('dimension', `Tidak dapat dikalikan: kolom A (${ca}) ≠ baris B (${rb}). A ${ra}×${ca} · B ${rb}×${cb} tidak terdefinisi.`);
  }
  return [ra, ca, cb];
}

function assertSquare(a: NumMatrix | FracMatrix, op: string): number {
  const [r, c] = dims(a);
  if (r !== c) throw new MatrixError('not-square', `${op} hanya untuk matriks persegi; ini ${r}×${c}.`);
  return r;
}

// ---------------------------------------------------------------- float ops
export function addFloat(a: NumMatrix, b: NumMatrix): NumMatrix {
  assertSameDim(a, b, 'penjumlahan');
  return a.map((row, i) => row.map((v, j) => v + b[i][j]));
}
export function subFloat(a: NumMatrix, b: NumMatrix): NumMatrix {
  assertSameDim(a, b, 'pengurangan');
  return a.map((row, i) => row.map((v, j) => v - b[i][j]));
}
export function multiplyFloat(a: NumMatrix, b: NumMatrix): NumMatrix {
  const [ra, ca, cb] = assertMultipliable(a, b);
  const out: NumMatrix = Array.from({ length: ra }, () => new Array(cb).fill(0));
  for (let i = 0; i < ra; i++)
    for (let k = 0; k < ca; k++) {
      if (a[i][k] === 0) continue;
      for (let j = 0; j < cb; j++) out[i][j] += a[i][k] * b[k][j];
    }
  return out;
}
export function transposeFloat(a: NumMatrix): NumMatrix {
  const [r, c] = dims(a);
  return Array.from({ length: c }, (_, j) => Array.from({ length: r }, (_, i) => a[i][j]));
}
export function scalarFloat(a: NumMatrix, k: number): NumMatrix {
  return a.map((row) => row.map((v) => v * k));
}
export function traceFloat(a: NumMatrix): number {
  const n = assertSquare(a, 'Trace');
  let s = 0;
  for (let i = 0; i < n; i++) s += a[i][i];
  return s;
}

export interface ElimStep { title: string; matrix: NumMatrix }
export interface DetResult { det: number; singular: boolean; steps: ElimStep[] }

/** Determinan via eliminasi Gauss + partial pivoting; jejak langkah untuk mode langkah. */
export function determinantFloat(input: NumMatrix): DetResult {
  const n = assertSquare(input, 'Determinan');
  const a = input.map((r) => [...r]);
  const scale = Math.max(0, ...a.flat().map(Math.abs));
  const tol = scale * SINGULAR_REL_TOL;
  const steps: ElimStep[] = [{ title: 'Matriks awal', matrix: a.map((r) => [...r]) }];
  let det = 1;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[piv][col])) piv = r;
    if (Math.abs(a[piv][col]) <= tol) {
      steps.push({ title: `Kolom ${col + 1}: pivot ≈ 0 — matriks singular`, matrix: a.map((r) => [...r]) });
      return { det: 0, singular: true, steps };
    }
    if (piv !== col) {
      [a[piv], a[col]] = [a[col], a[piv]];
      det = -det;
      steps.push({ title: `Tukar baris ${col + 1} ↔ ${piv + 1} (partial pivoting) — tanda determinan berbalik`, matrix: a.map((r) => [...r]) });
    }
    det *= a[col][col];
    for (let r = col + 1; r < n; r++) {
      const f = a[r][col] / a[col][col];
      if (f === 0) continue;
      for (let k = col; k < n; k++) a[r][k] -= f * a[col][k];
    }
    steps.push({ title: `Eliminasi kolom ${col + 1} di bawah pivot ${formatPivot(a[col][col])}`, matrix: a.map((r) => [...r]) });
  }
  return { det, singular: false, steps };
}

function formatPivot(v: number): string {
  return String(Math.round(v * 1e10) / 1e10);
}

export interface InverseResult { inverse: NumMatrix; steps: ElimStep[]; residualMax: number }

/** Invers via Gauss–Jordan + partial pivoting. Singular → MatrixError 'singular'. */
export function inverseFloat(input: NumMatrix): InverseResult {
  const n = assertSquare(input, 'Invers');
  const a = input.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  const scale = Math.max(0, ...input.flat().map(Math.abs));
  const tol = scale * SINGULAR_REL_TOL;
  const snap = () => a.map((r) => [...r]);
  const steps: ElimStep[] = [{ title: 'Matriks diperluas [A | I]', matrix: snap() }];
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r][col]) > Math.abs(a[piv][col])) piv = r;
    if (Math.abs(a[piv][col]) <= tol) throw new MatrixError('singular', SINGULAR_MSG);
    if (piv !== col) {
      [a[piv], a[col]] = [a[col], a[piv]];
      steps.push({ title: `Tukar baris ${col + 1} ↔ ${piv + 1} (partial pivoting)`, matrix: snap() });
    }
    const pv = a[col][col];
    for (let k = 0; k < 2 * n; k++) a[col][k] /= pv;
    steps.push({ title: `Normalisasi baris ${col + 1} (pivot → 1)`, matrix: snap() });
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r][col];
      if (f === 0) continue;
      for (let k = 0; k < 2 * n; k++) a[r][k] -= f * a[col][k];
    }
    steps.push({ title: `Eliminasi kolom ${col + 1} pada semua baris lain`, matrix: snap() });
  }
  const inverse = a.map((r) => r.slice(n));
  steps.push({ title: 'Hasil: [I | A⁻¹]', matrix: snap() });
  // Residu A·A⁻¹ − I: deviasi maksimum — bukti kualitas yang dapat ditunjukkan.
  const product = multiplyFloat(input, inverse);
  let residualMax = 0;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      residualMax = Math.max(residualMax, Math.abs(product[i][j] - (i === j ? 1 : 0)));
  return { inverse, steps, residualMax };
}

// ---------------------------------------------------------------- exact ops
function assertExactPolicy(a: FracMatrix): void {
  const [r, c] = dims(a);
  if (r > MAX_EXACT_DIM || c > MAX_EXACT_DIM) {
    throw new MatrixError('policy',
      `Mode eksak dibatasi ${MAX_EXACT_DIM}×${MAX_EXACT_DIM} (kebijakan tool — penyebut pecahan membesar sangat cepat). Matriks ini ${r}×${c}; gunakan mode float untuk ukuran ini.`);
  }
}

export function addExact(a: FracMatrix, b: FracMatrix): FracMatrix {
  assertExactPolicy(a);
  const [ra, ca] = dims(a), [rb, cb] = dims(b);
  if (ra !== rb || ca !== cb) throw new MatrixError('dimension', `Dimensi tidak sama untuk penjumlahan: A ${ra}×${ca}, B ${rb}×${cb}.`);
  return a.map((row, i) => row.map((v, j) => v.add(b[i][j])));
}
export function subExact(a: FracMatrix, b: FracMatrix): FracMatrix {
  assertExactPolicy(a);
  const [ra, ca] = dims(a), [rb, cb] = dims(b);
  if (ra !== rb || ca !== cb) throw new MatrixError('dimension', `Dimensi tidak sama untuk pengurangan: A ${ra}×${ca}, B ${rb}×${cb}.`);
  return a.map((row, i) => row.map((v, j) => v.sub(b[i][j])));
}
export function multiplyExact(a: FracMatrix, b: FracMatrix): FracMatrix {
  assertExactPolicy(a); assertExactPolicy(b);
  const [ra, ca] = dims(a), [rb, cb] = dims(b);
  if (ca !== rb) throw new MatrixError('dimension', `Tidak dapat dikalikan: kolom A (${ca}) ≠ baris B (${rb}).`);
  return Array.from({ length: ra }, (_, i) =>
    Array.from({ length: cb }, (_, j) => {
      let s = Fraction.fromInt(0);
      for (let k = 0; k < ca; k++) s = s.add(a[i][k].mul(b[k][j]));
      return s;
    }));
}
export function transposeExact(a: FracMatrix): FracMatrix {
  assertExactPolicy(a);
  const [r, c] = dims(a);
  return Array.from({ length: c }, (_, j) => Array.from({ length: r }, (_, i) => a[i][j]));
}
export function scalarExact(a: FracMatrix, k: Fraction): FracMatrix {
  assertExactPolicy(a);
  return a.map((row) => row.map((v) => v.mul(k)));
}
export function traceExact(a: FracMatrix): Fraction {
  assertExactPolicy(a);
  const n = assertSquare(a, 'Trace');
  let s = Fraction.fromInt(0);
  for (let i = 0; i < n; i++) s = s.add(a[i][i]);
  return s;
}

/** Determinan eksak via eliminasi pecahan (setara Bareiss untuk input integer: semua langkah rasional eksak). */
export function determinantExact(input: FracMatrix): { det: Fraction; singular: boolean } {
  assertExactPolicy(input);
  const n = assertSquare(input, 'Determinan');
  const a = input.map((r) => [...r]);
  let sign = 1;
  let det = Fraction.fromInt(1);
  for (let col = 0; col < n; col++) {
    let piv = -1;
    for (let r = col; r < n; r++) if (!a[r][col].isZero()) { piv = r; break; }
    if (piv === -1) return { det: Fraction.fromInt(0), singular: true };
    if (piv !== col) { [a[piv], a[col]] = [a[col], a[piv]]; sign = -sign; }
    det = det.mul(a[col][col]);
    for (let r = col + 1; r < n; r++) {
      if (a[r][col].isZero()) continue;
      const f = a[r][col].div(a[col][col]);
      for (let k = col; k < n; k++) a[r][k] = a[r][k].sub(f.mul(a[col][k]));
    }
  }
  return { det: sign === 1 ? det : det.neg(), singular: false };
}

/** Invers eksak via Gauss–Jordan pecahan. Singular → MatrixError 'singular'. */
export function inverseExact(input: FracMatrix): FracMatrix {
  assertExactPolicy(input);
  const n = assertSquare(input, 'Invers');
  const a = input.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => Fraction.fromInt(i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let piv = -1;
    for (let r = col; r < n; r++) if (!a[r][col].isZero()) { piv = r; break; }
    if (piv === -1) throw new MatrixError('singular', SINGULAR_MSG);
    if (piv !== col) [a[piv], a[col]] = [a[col], a[piv]];
    const pv = a[col][col];
    for (let k = 0; k < 2 * n; k++) a[col][k] = a[col][k].div(pv);
    for (let r = 0; r < n; r++) {
      if (r === col || a[r][col].isZero()) continue;
      const f = a[r][col];
      for (let k = 0; k < 2 * n; k++) a[r][k] = a[r][k].sub(f.mul(a[col][k]));
    }
  }
  return a.map((r) => r.slice(n));
}

/** Parse matriks teks (koma/spasi/tab pemisah sel, baris per baris) untuk mode float. */
export function parseMatrixText(text: string): NumMatrix {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (rows.length === 0) throw new MatrixError('parse', 'Tidak ada baris matriks.');
  const out: NumMatrix = rows.map((line, i) => {
    const cells = line.split(/[\s,;]+/).filter((c) => c.length > 0);
    return cells.map((c) => {
      const v = Number(c.replace(',', '.'));
      if (!Number.isFinite(v)) throw new MatrixError('parse', `Sel "${c}" pada baris ${i + 1} bukan angka.`);
      return v;
    });
  });
  const width = out[0].length;
  if (out.some((r) => r.length !== width)) throw new MatrixError('parse', 'Semua baris harus punya jumlah kolom yang sama.');
  return out;
}

/** Parse matriks teks untuk mode eksak (sel integer/desimal/pecahan — eksak). */
export function parseMatrixTextExact(text: string): FracMatrix {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  if (rows.length === 0) throw new MatrixError('parse', 'Tidak ada baris matriks.');
  const out: FracMatrix = rows.map((line, i) => {
    const cells = line.split(/[\s,;]+/).filter((c) => c.length > 0);
    return cells.map((c) => {
      const f = parseFraction(c);
      if (!f) throw new MatrixError('parse', `Sel "${c}" pada baris ${i + 1} bukan angka/pecahan yang sah.`);
      return f;
    });
  });
  const width = out[0].length;
  if (out.some((r) => r.length !== width)) throw new MatrixError('parse', 'Semua baris harus punya jumlah kolom yang sama.');
  return out;
}
