// Parser ekspresi tulisan tangan untuk #125 (MAT-2, delta 09-07).
//
// KEAMANAN: recursive-descent murni — TIDAK ADA eval / new Function di
// sini (Jebakan 2), expr-eval DIBAN BAN KERAS (CVE-2025-12735 +
// CVE-2025-13204, Jebakan 3), mathjs tidak dipakai (delta 09-07).
// Grammar TIDAK memiliki akses properti sama sekali: identifier hanya
// dicocokkan ke tabel konstanta/fungsi tetap di berkas ini.
//
// Grammar DIPUTUSKAN di konsep §2 #125 / §7.7 (fixture mengikatnya):
//   presedensi  + −  <  * / %  <  unary  <  ^  <  !  <  atom
//   ^ asosiatif-KANAN            : 2^3^2 = 512
//   unary minus lebih longgar dari ^ pada basis : -2^2 = -4 (MENGIKAT —
//     parser referensi riset memberi hasil berbeda di titik ini,
//     grammar spek yang menang), (-2)^2 = 4, 2^-2 = 0,25 sah.
//   % = modulo biner (semantik JS: tanda mengikuti pembilang)
//   1e3 = token angka pada level lexer, bukan variabel e × 3
//   0x… DITOLAK berpesan menunjuk #126
//   perkalian implisit DITOLAK dengan saran operator eksplisit
//   log = basis 10, ln = natural; konstanta pi, e, ans
//   19 fungsi bernama (spek menulis "20" tetapi daftar enumerasinya 19 —
//   daftar yang mengikat): sin cos tan asin acos atan atan2 sqrt cbrt
//   ln log log2 exp abs floor ceil round pow mod (+ faktorial postfix !)
//
// Kejujuran presisi (delta 09-08): float64 saja di v1 — hasil yang
// representasi desimal terpendeknya BUKAN nilai eksak tersimpan ditandai
// inexact (UI menampilkannya dengan "≈"); pembagian oleh nol tampil
// Infinity DENGAN konteks; error domain dijelaskan, bukan NaN telanjang.

import { decomposeValue } from './ieee754.ts';

export type AngleMode = 'deg' | 'rad';

export class ExprError extends Error {
  /** Indeks karakter (0-based) token yang salah di dalam sumber. */
  position: number;
  constructor(message: string, position: number) {
    super(message);
    this.name = 'ExprError';
    this.position = position;
  }
}

export interface ExprResult {
  value: number;
  /** Tampilan kanonis hasil (representasi terpendek float64). */
  display: string;
  /** true bila `display` SAMA dengan nilai eksak yang tersimpan. */
  exact: boolean;
  /** Catatan konteks, mis. 'division-by-zero', 'overflow', 'factorial-overflow'. */
  notes: string[];
}

export interface EvaluateOptions {
  angleMode?: AngleMode;
  ans?: number;
}

const DEG = Math.PI / 180;

/** Perluas notasi eksponen String(number) menjadi desimal polos untuk perbandingan eksak. */
function expandDecimal(s: string): string {
  if (!/[eE]/.test(s)) return s;
  const [mantRaw, expRaw] = s.split(/[eE]/);
  const exp = parseInt(expRaw, 10);
  const neg = mantRaw.startsWith('-');
  const mant = neg ? mantRaw.slice(1) : mantRaw;
  const [intPart, fracPart = ''] = mant.split('.');
  const digits = intPart + fracPart;
  const point = intPart.length + exp;
  let out: string;
  if (point <= 0) out = '0.' + '0'.repeat(-point) + digits;
  else if (point >= digits.length) out = digits + '0'.repeat(point - digits.length);
  else out = digits.slice(0, point) + '.' + digits.slice(point);
  if (out.includes('.')) out = out.replace(/0+$/, '').replace(/\.$/, '');
  return (neg ? '-' : '') + out;
}

/** true bila representasi terpendek `value` persis nilai eksak tersimpannya. */
export function isExactDisplay(value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (value === 0) return true;
  const exact = decomposeValue(value, 'f64').exact;
  return expandDecimal(String(value)) === exact;
}

/** Format hasil kalkulator: representasi terpendek float64 apa adanya (artefak TIDAK disembunyikan). */
function formatResult(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (!Number.isFinite(value)) return value > 0 ? 'Infinity' : '-Infinity';
  return String(value);
}

interface FuncDef {
  arity: 1 | 2;
  apply: (a: number, b: number, ctx: Ctx) => number;
}

interface Ctx {
  angle: AngleMode;
  notes: Set<string>;
}

function domain(cond: boolean, msg: string, pos: number): void {
  if (!cond) throw new ExprError(msg, pos);
}

const FUNCS: Record<string, FuncDef> = {
  sin: { arity: 1, apply: (a, _b, c) => Math.sin(c.angle === 'deg' ? a * DEG : a) },
  cos: { arity: 1, apply: (a, _b, c) => Math.cos(c.angle === 'deg' ? a * DEG : a) },
  tan: { arity: 1, apply: (a, _b, c) => Math.tan(c.angle === 'deg' ? a * DEG : a) },
  asin: {
    arity: 1,
    apply: (a, _b, c) => {
      domain(a >= -1 && a <= 1, 'asin hanya terdefinisi untuk −1 ≤ x ≤ 1.', 0);
      const r = Math.asin(a);
      return c.angle === 'deg' ? r / DEG : r;
    },
  },
  acos: {
    arity: 1,
    apply: (a, _b, c) => {
      domain(a >= -1 && a <= 1, 'acos hanya terdefinisi untuk −1 ≤ x ≤ 1.', 0);
      const r = Math.acos(a);
      return c.angle === 'deg' ? r / DEG : r;
    },
  },
  atan: { arity: 1, apply: (a, _b, c) => (c.angle === 'deg' ? Math.atan(a) / DEG : Math.atan(a)) },
  atan2: { arity: 2, apply: (a, b, c) => (c.angle === 'deg' ? Math.atan2(a, b) / DEG : Math.atan2(a, b)) },
  sqrt: {
    arity: 1,
    apply: (a) => {
      domain(a >= 0, 'sqrt dari bilangan negatif tidak terdefinisi pada bilangan riil.', 0);
      return Math.sqrt(a);
    },
  },
  cbrt: { arity: 1, apply: (a) => Math.cbrt(a) },
  ln: {
    arity: 1,
    apply: (a) => {
      domain(a > 0, 'ln hanya terdefinisi untuk x > 0.', 0);
      return Math.log(a);
    },
  },
  log: {
    arity: 1,
    apply: (a) => {
      domain(a > 0, 'log hanya terdefinisi untuk x > 0.', 0);
      return Math.log10(a);
    },
  },
  log2: {
    arity: 1,
    apply: (a) => {
      domain(a > 0, 'log2 hanya terdefinisi untuk x > 0.', 0);
      return Math.log2(a);
    },
  },
  exp: { arity: 1, apply: (a) => Math.exp(a) },
  abs: { arity: 1, apply: (a) => Math.abs(a) },
  floor: { arity: 1, apply: (a) => Math.floor(a) },
  ceil: { arity: 1, apply: (a) => Math.ceil(a) },
  round: { arity: 1, apply: (a) => Math.round(a) },
  pow: {
    arity: 2,
    apply: (a, b) => {
      const r = Math.pow(a, b);
      domain(!Number.isNaN(r), `pow(${a}, ${b}) tidak terdefinisi pada bilangan riil.`, 0);
      return r;
    },
  },
  mod: {
    arity: 2,
    apply: (a, b, c) => {
      if (b === 0) c.notes.add('division-by-zero');
      return a % b;
    },
  },
};

export const FUNCTION_NAMES = Object.keys(FUNCS);

/** Faktorial postfix: domain bilangan bulat ≥ 0; luapan float64 → Infinity berlabel (bukan sampah). */
function factorial(v: number, pos: number, ctx: Ctx): number {
  if (!Number.isInteger(v) || v < 0) {
    throw new ExprError('Faktorial (n!) hanya terdefinisi untuk bilangan bulat ≥ 0.', pos);
  }
  let r = 1;
  for (let i = 2; i <= v; i++) {
    r *= i;
    if (!Number.isFinite(r)) {
      ctx.notes.add('factorial-overflow');
      return Infinity;
    }
  }
  return r;
}

class Parser {
  private pos = 0;
  private readonly ctx: Ctx;
  private readonly ans: number;
  private readonly src: string;

  constructor(src: string, opts: EvaluateOptions) {
    this.src = src;
    this.ctx = { angle: opts.angleMode ?? 'deg', notes: new Set<string>() };
    this.ans = opts.ans ?? 0;
  }

  private peek(): string {
    while (this.pos < this.src.length && /\s/.test(this.src[this.pos])) this.pos++;
    return this.src[this.pos] ?? '';
  }

  private fail(msg: string, pos = this.pos): never {
    throw new ExprError(msg, pos);
  }

  run(): ExprResult {
    if (this.peek() === '') this.fail('Ekspresi kosong — ketik sesuatu dulu, mis. 2+3*sqrt(16).', 0);
    const value = this.parseAddSub();
    const rest = this.peek();
    if (rest !== '') {
      if (rest === ')') this.fail('Kurung tutup tanpa pasangan.', this.pos);
      if (rest === ',') this.fail('Koma hanya memisahkan argumen fungsi (desimal memakai titik, mis. 0.5).', this.pos);
      if (/[0-9.(]/.test(rest) || /[a-zA-Z]/.test(rest)) {
        this.fail('Perkalian implisit tidak didukung — tulis operator eksplisit, mis. 2*pi atau 3*(4+5).', this.pos);
      }
      this.fail(`Karakter tak terduga "${rest}".`, this.pos);
    }
    if (Number.isNaN(value)) {
      this.fail('Hasil tidak terdefinisi (NaN) — periksa domain operasi di ekspresi ini.', 0);
    }
    if (!Number.isFinite(value) && !this.ctx.notes.has('division-by-zero') && !this.ctx.notes.has('factorial-overflow')) {
      this.ctx.notes.add('overflow');
    }
    return {
      value,
      display: formatResult(value),
      exact: isExactDisplay(value),
      notes: [...this.ctx.notes],
    };
  }

  private parseAddSub(): number {
    let v = this.parseMulDiv();
    for (;;) {
      const c = this.peek();
      if (c === '+') { this.pos++; v += this.parseMulDiv(); }
      else if (c === '-' || c === '−') { this.pos++; v -= this.parseMulDiv(); }
      else return v;
    }
  }

  private parseMulDiv(): number {
    let v = this.parseUnary();
    for (;;) {
      const c = this.peek();
      if (c === '*' || c === '×') { this.pos++; v *= this.parseUnary(); }
      else if (c === '/' || c === '÷') {
        this.pos++;
        const d = this.parseUnary();
        if (d === 0) {
          if (v === 0) this.fail('0/0 adalah bentuk tak tentu — hasilnya tidak terdefinisi.', this.pos);
          this.ctx.notes.add('division-by-zero');
        }
        v /= d;
      } else if (c === '%') {
        this.pos++;
        const d = this.parseUnary();
        if (d === 0) this.ctx.notes.add('division-by-zero');
        v %= d;
      } else return v;
    }
  }

  /** Unary minus/plus — mengikat LEBIH LONGGAR dari ^ pada basis: -2^2 = -(2^2) = -4. */
  private parseUnary(): number {
    const c = this.peek();
    if (c === '-') { this.pos++; return -this.parseUnary(); }
    if (c === '+') { this.pos++; return this.parseUnary(); }
    return this.parsePower();
  }

  /** ^ asosiatif-kanan; eksponen boleh berunary (2^-2 sah). */
  private parsePower(): number {
    const base = this.parsePostfix();
    if (this.peek() === '^') {
      this.pos++;
      const exp = this.parseUnary();
      const r = Math.pow(base, exp);
      if (Number.isNaN(r)) {
        this.fail(`Pangkat ini tidak terdefinisi pada bilangan riil (${formatResult(base)}^${formatResult(exp)}).`, this.pos);
      }
      return r;
    }
    return base;
  }

  private parsePostfix(): number {
    let v = this.parseAtom();
    while (this.peek() === '!') {
      const at = this.pos;
      this.pos++;
      v = factorial(v, at, this.ctx);
    }
    return v;
  }

  private parseAtom(): number {
    const start = this.pos;
    const c = this.peek();
    if (c === '') this.fail('Ekspresi berakhir tak terduga — operand hilang.', this.pos);
    if (c === '(') {
      this.pos++;
      const v = this.parseAddSub();
      if (this.peek() !== ')') this.fail('Kurung tutup ")" hilang.', this.pos);
      this.pos++;
      return v;
    }
    // Heksadesimal: ditolak berpesan (rumahnya #126), jangan diurai diam-diam.
    if (c === '0' && (this.src[this.pos + 1] === 'x' || this.src[this.pos + 1] === 'X')) {
      this.fail('Bilangan heksadesimal (0x…) tidak didukung di kalkulator ekspresi — konversi basis adalah wilayah Konverter Basis Bilangan (#126).', start);
    }
    if (/[0-9.]/.test(c)) {
      const m = /^[0-9]*\.?[0-9]+([eE][+-]?[0-9]+)?/.exec(this.src.slice(this.pos));
      if (!m) this.fail('Angka tidak sah.', start);
      this.pos += m[0].length;
      return parseFloat(m[0]);
    }
    if (/[a-zA-Z]/.test(c)) {
      const m = /^[a-zA-Z][a-zA-Z0-9]*/.exec(this.src.slice(this.pos))!;
      const rawName = m[0];
      const name = rawName.toLowerCase();
      this.pos += rawName.length;
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (name === 'ans') return this.ans;
      // Object.hasOwn WAJIB: lookup polos akan mewarisi 'constructor' dll.
      // dari Object.prototype — grammar ini tidak boleh mengenal nama itu.
      const fn = Object.hasOwn(FUNCS, name) ? FUNCS[name] : undefined;
      if (!fn) {
        this.fail(`Nama tidak dikenal "${rawName}" — konstanta yang tersedia: pi, e, ans; fungsi: ${FUNCTION_NAMES.join(', ')}.`, start);
      }
      if (this.peek() !== '(') {
        this.fail(`Fungsi "${name}" harus diikuti kurung, mis. ${name}(…).`, this.pos);
      }
      this.pos++;
      const args: number[] = [this.parseAddSub()];
      while (this.peek() === ',') { this.pos++; args.push(this.parseAddSub()); }
      if (this.peek() !== ')') this.fail(`Kurung tutup ")" untuk fungsi "${name}" hilang.`, this.pos);
      this.pos++;
      if (args.length !== fn.arity) {
        this.fail(`Fungsi "${name}" butuh tepat ${fn.arity} argumen, diberi ${args.length}.`, start);
      }
      try {
        return fn.apply(args[0], args[1], this.ctx);
      } catch (e) {
        if (e instanceof ExprError && e.position === 0) e.position = start;
        throw e;
      }
    }
    if (c === ')') this.fail('Kurung tutup tanpa isi/pasangan.', start);
    if (c === ',') this.fail('Koma hanya memisahkan argumen fungsi (desimal memakai titik, mis. 0.5).', start);
    this.fail(`Karakter tak terduga "${c}".`, start);
  }
}

/**
 * Evaluasi ekspresi #125. Melempar ExprError (dengan `position`)
 * untuk kesalahan sintaks/domain; keberhasilan mengembalikan nilai +
 * status eksak + catatan konteks.
 */
export function evaluateExpression(src: string, opts: EvaluateOptions = {}): ExprResult {
  return new Parser(src, opts).run();
}
