// Tes Kategori 9 MAT-3: inti statistik #129 + inti matriks #128.
// Fixture dihitung INDEPENDEN (tangan / paket acuan yang terdokumentasi):
// - Kuartil dataset pembeda [3,7,8,12,15,19,21,26,30,34] cocok dengan
//   demo halaman riset: Type 7 → 9/24,75; Type 6 → 7,75/27; Tukey → 8/26.
// - Varians populasi vs sampel berbeda tepat faktor n/(n−1).
// - Matriks singular = JAWABAN singular di kedua mode, bukan angka sampah.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDataset, summarize, quartiles, outliers, histogram,
  Fraction, parseFraction, MatrixError,
  addFloat, subFloat, multiplyFloat, transposeFloat, scalarFloat, traceFloat,
  determinantFloat, inverseFloat,
  addExact, multiplyExact, transposeExact, scalarExact, traceExact,
  determinantExact, inverseExact, parseMatrixText, parseMatrixTextExact,
  MAX_EXACT_DIM,
} from '../src/lib/math-pipeline/index.ts';

const DEMO = [3, 7, 8, 12, 15, 19, 21, 26, 30, 34];
const approx = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

describe('#129 parsing dataset', () => {
  it('pemisah koma + token tak valid dihitung & dilaporkan per posisi', () => {
    const p = parseDataset('1, abc, 2, 3.5', { separator: 'comma', decimalComma: false });
    assert.deepEqual(p.values, [1, 2, 3.5]);
    assert.equal(p.invalid.length, 1);
    assert.equal(p.invalid[0].index, 2);
    assert.equal(p.invalid[0].raw, 'abc');
    assert.equal(p.tokenCount, 4);
  });

  it('koma desimal EKPLISIT: "3,5" per baris = 3.5; "1.234,5" = 1234.5', () => {
    const p = parseDataset('3,5\n1.234,5\n7', { separator: 'newline', decimalComma: true });
    assert.deepEqual(p.values, [3.5, 1234.5, 7]);
    assert.equal(p.invalid.length, 0);
  });

  it('tanpa koma desimal, "3,5" berpemisah baris DITOLAK sebagai tak valid (tidak ditebak)', () => {
    const p = parseDataset('3,5', { separator: 'newline', decimalComma: false });
    assert.equal(p.values.length, 0);
    assert.equal(p.invalid.length, 1);
  });

  it('pemisah titik koma & spasi bekerja; token kosong tidak dihitung', () => {
    assert.deepEqual(parseDataset('1;2; 3', { separator: 'semicolon', decimalComma: false }).values, [1, 2, 3]);
    assert.deepEqual(parseDataset('1  2\n3', { separator: 'whitespace', decimalComma: false }).values, [1, 2, 3]);
  });
});

describe('#129 kuartil empat metode', () => {
  const sorted = [...DEMO].sort((a, b) => a - b);
  it('Type 7 (default): Q1=9, Q3=24.75, IQR=15.75', () => {
    const q = quartiles(sorted, 'type7');
    assert.ok(approx(q.q1, 9) && approx(q.q3, 24.75) && approx(q.iqr, 15.75));
  });
  it('Type 6: Q1=7.75, Q3=27, IQR=19.25', () => {
    const q = quartiles(sorted, 'type6');
    assert.ok(approx(q.q1, 7.75) && approx(q.q3, 27) && approx(q.iqr, 19.25));
  });
  it('Tukey: Q1=8, Q3=26, IQR=18', () => {
    const q = quartiles(sorted, 'tukey');
    assert.ok(approx(q.q1, 8) && approx(q.q3, 26) && approx(q.iqr, 18));
  });
  it('Moore–McCabe pada n genap = Tukey: Q1=8, Q3=26', () => {
    const q = quartiles(sorted, 'moore-mccabe');
    assert.ok(approx(q.q1, 8) && approx(q.q3, 26));
  });
  it('fixture 1..9 membedakan metode ganjil: T7 3/7 · T6 2.5/7.5 · Tukey 3/7 · MM 2.5/7.5', () => {
    const d = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const t7 = quartiles(d, 'type7'); assert.ok(approx(t7.q1, 3) && approx(t7.q3, 7));
    const t6 = quartiles(d, 'type6'); assert.ok(approx(t6.q1, 2.5) && approx(t6.q3, 7.5));
    const tk = quartiles(d, 'tukey'); assert.ok(approx(tk.q1, 3) && approx(tk.q3, 7));
    const mm = quartiles(d, 'moore-mccabe'); assert.ok(approx(mm.q1, 2.5) && approx(mm.q3, 7.5));
  });
  it('median konvensional tersendiri: data demo median 17 (bukan dari metode kuartil)', () => {
    assert.equal(summarize(DEMO).median, 17);
    assert.equal(summarize(DEMO).mean, 17.5);
  });
  it('pencilan pagar 1.5×IQR (konvensi Tukey): 100 pada demo+100 terdeteksi', () => {
    const d = [...DEMO, 100].sort((a, b) => a - b);
    const o = outliers(d, quartiles(d, 'type7'));
    assert.deepEqual(o.high, [100]);
    assert.deepEqual(o.low, []);
    assert.ok(approx(o.upperFence, 55));
  });
});

describe('#129 ringkasan statistik', () => {
  it('varians populasi vs sampel berdampingan, beda faktor n/(n−1)', () => {
    const s = summarize([2, 4, 4, 4, 5, 5, 7, 9]); // mean 5, Σd² = 32
    assert.equal(s.variancePopulation, 4);
    assert.equal(s.sdPopulation, 2);
    assert.ok(approx(s.varianceSample.value, 32 / 7));
    assert.ok(approx(s.varianceSample.value, s.variancePopulation * 8 / 7));
    assert.ok(approx(s.sdSample.value, Math.sqrt(32 / 7)));
  });

  it('varians adversarial offset besar: [1e9+1 … 1e9+10] varPop = 8.25 (dua lintasan)', () => {
    const data = Array.from({ length: 10 }, (_, i) => 1e9 + 1 + i);
    const s = summarize(data);
    assert.ok(Math.abs(s.variancePopulation - 8.25) < 1e-6, `varPop=${s.variancePopulation}`);
    assert.ok(Math.abs(s.mean - (1e9 + 5.5)) < 1e-6);
  });

  it('n=1: statistik sampel "—" beralasan; n<3: skewness terkoreksi "—"', () => {
    const s1 = summarize([42]);
    assert.equal(s1.varianceSample.value, null);
    assert.match(s1.varianceSample.reason, /n ≥ 2/);
    assert.equal(s1.sdSample.value, null);
    const s2 = summarize([1, 3]);
    assert.equal(s2.skewnessG1Corrected.value, null);
    assert.match(s2.skewnessG1Corrected.reason, /n ≥ 3/);
  });

  it('modus jamak tampil SEMUA; semua unik → tidak ada modus', () => {
    assert.deepEqual(summarize([1, 2, 2, 3, 3]).modes, [2, 3]);
    assert.equal(summarize([1, 2, 3]).modes, null);
  });

  it('skewness g1 utama + G1 terkoreksi berdampingan; kurtosis excess + mentah', () => {
    const s = summarize([1, 1, 2, 3, 7]); // g1 ≈ 1.1211, G1 ≈ 1.6712 (hitung tangan)
    assert.ok(approx(s.skewnessG1.value, 1.1211, 1e-3), `g1=${s.skewnessG1.value}`);
    assert.ok(approx(s.skewnessG1Corrected.value, 1.6712, 1e-3), `G1=${s.skewnessG1Corrected.value}`);
    const sym = summarize([1, 2, 3, 4, 5]); // simetris: g1=0; kurt mentah 1.7, excess −1.3
    assert.ok(approx(sym.skewnessG1.value, 0));
    assert.ok(approx(sym.kurtosisRaw.value, 1.7));
    assert.ok(approx(sym.kurtosisExcess.value, -1.3));
  });

  it('semua nilai sama: skewness/kurtosis "—" beralasan (sebaran 0)', () => {
    const s = summarize([5, 5, 5]);
    assert.equal(s.skewnessG1.value, null);
    assert.match(s.skewnessG1.reason, /sebaran 0/);
  });

  it('mean geometrik & harmonik dengan domain jujur', () => {
    const s = summarize([1, 3, 9]);
    assert.ok(approx(s.geometricMean.value, 3));
    assert.ok(approx(summarize([1, 2, 4]).harmonicMean.value, 3 / 1.75));
    const bad = summarize([1, 0, 3]);
    assert.equal(bad.geometricMean.value, null);
    assert.match(bad.geometricMean.reason, /> 0/);
    assert.equal(bad.harmonicMean.value, null);
  });

  it('histogram lebar-sama: 1..10 dalam 5 bin → 2 per bin; bin terakhir memuat max', () => {
    const bins = histogram([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    assert.deepEqual(bins.map((b) => b.count), [2, 2, 2, 2, 2]);
    assert.equal(bins.reduce((s, b) => s + b.count, 0), 10);
  });
});

describe('#128 Fraction eksak', () => {
  it('parseFraction: "0.1" = 1/10 EKSAK; "3/4"; "-1.25" = −5/4; sampah → null', () => {
    assert.equal(parseFraction('0.1').toString(), '1/10');
    assert.equal(parseFraction('3/4').toString(), '3/4');
    assert.equal(parseFraction('-1.25').toString(), '-5/4');
    assert.equal(parseFraction('6/8').toString(), '3/4'); // tereduksi gcd
    assert.equal(parseFraction('abc'), null);
    assert.equal(parseFraction('1/0'), null);
  });
  it('aritmetika ternormalisasi tanda & gcd', () => {
    const a = new Fraction(1n, 2n), b = new Fraction(1n, 3n);
    assert.equal(a.add(b).toString(), '5/6');
    assert.equal(a.mul(b).toString(), '1/6');
    assert.equal(new Fraction(1n, -2n).toString(), '-1/2');
    assert.equal(a.div(b).toString(), '3/2');
  });
});

describe('#128 matriks float', () => {
  const A = [[1, 2], [3, 4]], B = [[5, 6], [7, 8]];
  it('tambah/kurang/kali/transpos/skalar/trace', () => {
    assert.deepEqual(addFloat(A, B), [[6, 8], [10, 12]]);
    assert.deepEqual(subFloat(B, A), [[4, 4], [4, 4]]);
    assert.deepEqual(multiplyFloat(A, B), [[19, 22], [43, 50]]);
    assert.deepEqual(transposeFloat(A), [[1, 3], [2, 4]]);
    assert.deepEqual(scalarFloat(A, 2), [[2, 4], [6, 8]]);
    assert.equal(traceFloat(A), 5);
  });
  it('det([[1,2],[3,4]]) = −2; jejak langkah tercatat', () => {
    const r = determinantFloat(A);
    assert.ok(approx(r.det, -2));
    assert.equal(r.singular, false);
    assert.ok(r.steps.length >= 2);
  });
  it('invers 2×2 dikenal: [[−2,1],[3/2,−1/2]] + residu ≈ 0', () => {
    const r = inverseFloat(A);
    assert.ok(approx(r.inverse[0][0], -2) && approx(r.inverse[0][1], 1));
    assert.ok(approx(r.inverse[1][0], 1.5) && approx(r.inverse[1][1], -0.5));
    assert.ok(r.residualMax < 1e-12);
    assert.ok(r.steps.length >= 3);
  });
  it('A·A⁻¹ = I untuk 3×3 (kedua mode diverifikasi)', () => {
    const M = [[2, 1, 1], [1, 3, 2], [1, 0, 0]]; // det = −1
    const inv = inverseFloat(M).inverse;
    const prod = multiplyFloat(M, inv);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      assert.ok(approx(prod[i][j], i === j ? 1 : 0, 1e-9), `prod[${i}][${j}]=${prod[i][j]}`);
  });
  it('singular [[1,2],[2,4]]: det menjawab singular; invers MELEMPAR jawaban singular', () => {
    const d = determinantFloat([[1, 2], [2, 4]]);
    assert.equal(d.singular, true);
    assert.equal(d.det, 0);
    assert.throws(() => inverseFloat([[1, 2], [2, 4]]),
      (e) => e instanceof MatrixError && e.kind === 'singular' && /singular/.test(e.message));
  });
  it('partial pivoting: [[1e-20,1],[1,1]] det ≈ −1 & invers benar (tanpa pivoting = sampah)', () => {
    const M = [[1e-20, 1], [1, 1]];
    const d = determinantFloat(M);
    assert.ok(approx(d.det, -1, 1e-9), `det=${d.det}`);
    const inv = inverseFloat(M).inverse;
    assert.ok(approx(inv[0][0], -1, 1e-9) && approx(inv[0][1], 1, 1e-9));
    assert.ok(approx(inv[1][0], 1, 1e-9) && approx(inv[1][1], -1e-20, 1e-9));
  });
  it('dimensi tak cocok → error dimension beralasan (sebelum hitung)', () => {
    assert.throws(() => multiplyFloat([[1, 2, 3], [4, 5, 6]], [[1, 2], [3, 4]]),
      (e) => e instanceof MatrixError && e.kind === 'dimension' && /kolom A \(3\) ≠ baris B \(2\)/.test(e.message));
    assert.throws(() => addFloat([[1, 2]], [[1], [2]]), (e) => e.kind === 'dimension');
    assert.throws(() => determinantFloat([[1, 2, 3], [4, 5, 6]]), (e) => e.kind === 'not-square');
  });
});

describe('#128 matriks eksak (BigInt Fraction)', () => {
  const A = parseMatrixTextExact('1 2\n3 4');
  it('det eksak = −2 (Fraction); invers eksak p/q tereduksi', () => {
    const d = determinantExact(A);
    assert.equal(d.det.toString(), '-2');
    const inv = inverseExact(A);
    assert.deepEqual(inv.map((r) => r.map((f) => f.toString())), [['-2', '1'], ['3/2', '-1/2']]);
  });
  it('A·A⁻¹ = I EKSAK (setiap sel Fraction persis 0/1)', () => {
    const M = parseMatrixTextExact('2 1 1\n1 3 2\n1 0 0');
    const prod = multiplyExact(M, inverseExact(M));
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
      assert.equal(prod[i][j].toString(), i === j ? '1' : '0');
  });
  it('singular eksak: det 0 berlabel singular; invers melempar jawaban singular', () => {
    const S = parseMatrixTextExact('1 2\n2 4');
    const d = determinantExact(S);
    assert.equal(d.singular, true);
    assert.equal(d.det.toString(), '0');
    assert.throws(() => inverseExact(S), (e) => e.kind === 'singular');
  });
  it('operasi eksak: tambah/kali/transpos/skalar/trace', () => {
    const B = parseMatrixTextExact('0.5 0\n0 0.5');
    assert.deepEqual(addExact(B, B).map((r) => r.map((f) => f.toString())), [['1', '0'], ['0', '1']]);
    assert.equal(traceExact(A).toString(), '5');
    assert.deepEqual(transposeExact(A).map((r) => r.map((f) => f.toString())), [['1', '3'], ['2', '4']]);
    assert.deepEqual(scalarExact(B, new Fraction(2n)).map((r) => r.map((f) => f.toString())), [['1', '0'], ['0', '1']]);
    assert.equal(multiplyExact(B, B)[0][0].toString(), '1/4');
  });
  it('kebijakan eksak: 6×6 DITOLAK berpesan (tidak jatuh diam-diam ke float)', () => {
    const big = Array.from({ length: MAX_EXACT_DIM + 1 }, (_, i) =>
      Array.from({ length: MAX_EXACT_DIM + 1 }, (_, j) => new Fraction(i === j ? 1n : 0n)));
    assert.throws(() => determinantExact(big),
      (e) => e instanceof MatrixError && e.kind === 'policy' && /kebijakan tool/.test(e.message));
    // mode float pada ukuran yang sama tetap sah:
    const bigF = big.map((r) => r.map((f) => f.toNumber()));
    assert.equal(determinantFloat(bigF).det, 1);
  });
  it('parse teks matriks float & eksak; baris tak rata ditolak', () => {
    assert.deepEqual(parseMatrixText('1, 2\n3 4'), [[1, 2], [3, 4]]);
    assert.throws(() => parseMatrixText('1 2\n3'), (e) => e.kind === 'parse');
    assert.throws(() => parseMatrixTextExact('1 x\n3 4'), (e) => e.kind === 'parse');
  });
});
