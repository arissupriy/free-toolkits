// Tes Kategori 9 MAT-2: parser ekspresi tulisan tangan #125.
// Grammar DIKUNCI dari konsep §2 #125 / §7.7 (delta 09-07):
// - ^ asosiatif-kanan; unary minus lebih longgar dari ^ pada basis
//   (-2^2 = -4 MENGIKAT, mengalahkan parser referensi riset di titik ini)
// - % modulo biner; 1e3 token angka; 0x… ditolak menunjuk #126;
//   perkalian implisit ditolak dengan saran operator eksplisit
// - log basis 10, ln natural; DEG default, RAD menghitung ulang
// - float jujur: 0.1+0.2 berlabel TIDAK eksak; error domain dijelaskan;
//   error sintaks menunjuk posisi token.
// KEAMANAN: parser ini ada justru karena eval/expr-eval/mathjs dilarang.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  evaluateExpression,
  isExactDisplay,
  ExprError,
  FUNCTION_NAMES,
} from '../src/lib/math-pipeline/index.ts';

const ev = (s, o) => evaluateExpression(s, o);
const throwsAt = (s, o) => {
  try {
    ev(s, o);
  } catch (e) {
    assert.ok(e instanceof ExprError, `bukan ExprError: ${e}`);
    return e;
  }
  assert.fail(`"${s}" seharusnya melempar ExprError`);
};

describe('grammar yang diputuskan spek (§7.7)', () => {
  it('-2^2 = -4 (MENGIKAT) dan (-2)^2 = 4', () => {
    assert.equal(ev('-2^2').value, -4);
    assert.equal(ev('(-2)^2').value, 4);
  });

  it('2^3^2 = 512 (asosiatif-kanan, bukan 64)', () => {
    assert.equal(ev('2^3^2').value, 512);
  });

  it('2^-2 = 0.25 (eksponen berunary sah)', () => {
    assert.equal(ev('2^-2').value, 0.25);
  });

  it('presedensi + − < * / % < ^: 2+3*4 = 14, 2+3*sqrt(16) = 14', () => {
    assert.equal(ev('2+3*4').value, 14);
    assert.equal(ev('2+3*sqrt(16)').value, 14);
    assert.equal(ev('(2+3)*4').value, 20);
  });

  it('% adalah modulo biner semantik JS (tanda mengikuti pembilang)', () => {
    assert.equal(ev('7%3').value, 1);
    assert.equal(ev('-7%3').value, -1);
    assert.equal(ev('mod(7,3)').value, 1);
    assert.equal(ev('7.5%2').value, 1.5);
  });

  it('1e3 adalah token angka lexer = 1000 (bukan e × 3)', () => {
    assert.equal(ev('1e3').value, 1000);
    assert.equal(ev('1.5e-3').value, 0.0015);
    assert.equal(ev('2E2').value, 200);
  });

  it('0x… DITOLAK dengan pesan menunjuk #126', () => {
    const e = throwsAt('0x10');
    assert.match(e.message, /heksadesimal/i);
    assert.match(e.message, /Konverter Basis Bilangan/);
    assert.equal(e.position, 0);
    const e2 = throwsAt('3+0x1F');
    assert.equal(e2.position, 2);
  });

  it('perkalian implisit DITOLAK dengan saran operator eksplisit', () => {
    for (const s of ['2pi', '2(3)', '3(4+5)', '(1+1)(2+2)', '2e']) {
      const e = throwsAt(s);
      assert.match(e.message, /implisit/i, s);
      assert.match(e.message, /2\*pi/, s);
    }
  });

  it('konstanta pi, e, ans', () => {
    assert.equal(ev('pi').value, Math.PI);
    assert.equal(ev('e').value, Math.E);
    assert.equal(ev('ans*2', { ans: 21 }).value, 42);
    assert.equal(ev('ans').value, 0); // default 0, dinyatakan
  });

  it('fungsi sesuai daftar spek; log = basis 10, ln = natural', () => {
    // Spek menulis "(20" tetapi daftar yang dienumerasi berisi 19 nama —
    // daftar enumerasi yang mengikat; operasi ke-20 adalah faktorial
    // postfix `!` yang diuji terpisah. Penyimpangan hitung spek dicatat
    // di laporan sprint MAT-2.
    assert.equal(FUNCTION_NAMES.length, 19);
    assert.deepEqual(
      [...FUNCTION_NAMES].sort(),
      ['abs', 'acos', 'asin', 'atan', 'atan2', 'cbrt', 'ceil', 'cos', 'exp', 'floor', 'ln', 'log', 'log2', 'mod', 'pow', 'round', 'sin', 'sqrt', 'tan'].sort(),
    );
    assert.equal(ev('log(1000)').value, 3);
    assert.equal(ev('ln(e)').value, 1);
    assert.equal(ev('log2(8)').value, 3);
    assert.equal(ev('pow(2,10)').value, 1024);
    assert.equal(ev('atan2(1,1)').value, 45); // DEG default
    assert.equal(ev('sqrt(16)+cbrt(27)').value, 7);
    assert.equal(ev('abs(-3)+floor(1.9)+ceil(1.1)+round(2.5)').value, 3 + 1 + 2 + 3);
    assert.ok(Math.abs(ev('exp(1)').value - Math.E) < 1e-15);
  });

  it('DEG default dinyatakan; RAD menghitung dengan benar', () => {
    assert.equal(ev('sin(90)').value, 1);
    assert.equal(ev('cos(180)').value, -1);
    assert.ok(Math.abs(ev('sin(90)', { angleMode: 'rad' }).value - Math.sin(90)) < 1e-15);
    assert.equal(ev('sin(pi/2)', { angleMode: 'rad' }).value, 1);
    assert.ok(Math.abs(ev('asin(1)', { angleMode: 'rad' }).value - Math.PI / 2) < 1e-15);
    assert.equal(ev('asin(1)').value, 90);
  });

  it('aritas fungsi ditegakkan', () => {
    assert.match(throwsAt('atan2(1)').message, /2 argumen/);
    assert.match(throwsAt('sin(1,2)').message, /1 argumen/);
    assert.match(throwsAt('foo(1)').message, /tidak dikenal/);
  });
});

describe('kejujuran presisi & domain (delta 09-08)', () => {
  it('0.1+0.2 tampil 0.30000000000000004 dan TIDAK eksak (berlabel ≈ di UI)', () => {
    const r = ev('0.1+0.2');
    assert.equal(r.display, '0.30000000000000004');
    assert.equal(r.exact, false);
  });

  it('hasil yang representasinya persis nilai tersimpan = eksak', () => {
    for (const s of ['2+2', '0.5', '0.25', '1/2', '2^10', '10/4', '0.75+0.25']) {
      assert.equal(ev(s).exact, true, s);
    }
    assert.equal(isExactDisplay(0.1), false);
    assert.equal(isExactDisplay(1 / 3), false);
    assert.equal(ev('1/3').exact, false);
  });

  it('pembagian oleh nol → Infinity DENGAN konteks (bukan NaN telanjang)', () => {
    const r = ev('1/0');
    assert.equal(r.value, Infinity);
    assert.equal(r.display, 'Infinity');
    assert.ok(r.notes.includes('division-by-zero'));
    assert.equal(ev('-1/0').value, -Infinity);
  });

  it('0/0 ditolak sebagai bentuk tak tentu', () => {
    assert.match(throwsAt('0/0').message, /tak tentu/);
  });

  it('error domain dijelaskan: sqrt(-1), ln(0), log(-5), asin(2)', () => {
    assert.match(throwsAt('sqrt(-1)').message, /negatif/);
    assert.match(throwsAt('ln(0)').message, /x > 0/);
    assert.match(throwsAt('log(-5)').message, /x > 0/);
    assert.match(throwsAt('asin(2)').message, /−1 ≤ x ≤ 1/);
  });

  it('faktorial: domain bilangan bulat ≥ 0; luapan → Infinity berlabel', () => {
    assert.equal(ev('0!').value, 1);
    assert.equal(ev('5!').value, 120);
    assert.equal(ev('3!+1').value, 7);
    assert.match(throwsAt('(-1)!').message, /bilangan bulat/);
    assert.match(throwsAt('3.5!').message, /bilangan bulat/);
    const big = ev('171!');
    assert.equal(big.value, Infinity);
    assert.ok(big.notes.includes('factorial-overflow'));
    assert.equal(ev('170!').exact, false); // besar & tak eksak, tapi finite
    assert.ok(Number.isFinite(ev('170!').value));
  });
});

describe('error sintaks menunjuk posisi token', () => {
  it('posisi operator ganda, kurung hilang, operand hilang', () => {
    assert.equal(throwsAt('2^^3').position, 2);
    assert.equal(throwsAt('2+').position, 2);
    const unclosed = throwsAt('(2+3');
    assert.match(unclosed.message, /Kurung tutup/);
    assert.equal(throwsAt('2 + @').position, 4);
    assert.match(throwsAt('').message, /kosong/);
    assert.match(throwsAt('sin()').message, /./);
    assert.match(throwsAt('2,5').message, /Koma/); // desimal memakai titik
  });
});

describe('larangan keamanan (Jebakan 2 & 3) — grep = 0', () => {
  it('tidak ada eval / new Function / expr-eval / mathjs di math-pipeline + tool #125', () => {
    const files = [
      ...readdirSync(new URL('../src/lib/math-pipeline/', import.meta.url)).map((f) => `../src/lib/math-pipeline/${f}`),
      '../src/components/tools/ScientificCalculatorTool.astro',
    ];
    for (const f of files) {
      const raw = readFileSync(new URL(f, import.meta.url), 'utf8');
      // Komentar penjelas boleh menyebut larangan; yang dilarang adalah PEMAKAIAN.
      const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\/\/[^\n]*/g, '');
      assert.ok(!/(?<![\w.])eval\s*\(/.test(src), `${f}: eval(`);
      assert.ok(!/new\s+Function\s*\(/.test(src), `${f}: new Function(`);
      assert.ok(!/from\s+['"]expr-eval/.test(src) && !/from\s+['"]mathjs/.test(src), `${f}: impor terlarang`);
    }
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    assert.ok(!('expr-eval' in deps) && !('mathjs' in deps), 'package.json mengandung pustaka terlarang');
  });

  it('grammar tanpa akses properti: constructor/__proto__ ditolak sebagai nama tak dikenal', () => {
    assert.match(throwsAt('constructor').message, /tidak dikenal/);
    assert.throws(() => ev('x.__proto__'), ExprError);
  });
});
