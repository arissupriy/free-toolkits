// Tes Kategori 9 MAT-4: inti persen/perubahan/rasio #130 + inti Romawi
// #133. Fixture dihitung independen (definisi konsep §2 #130/#133):
// - Asimetri +50%/−50% TIDAK kembali ke awal (150 → 75).
// - Perbandingan 10% → 12% = +2 poin persentase DAN +20% relatif.
// - Pemulihan nilai awal MEMBAGI faktor, bukan mengurangi persen.
// - Romawi: round-trip properti atas SELURUH 1..3999 ditegakkan
//   programmatik; penolakan ketat beralasan IIII/VV/IC/IL/VIV/XM/VX.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parsePlainNumber, percentOf, whatPercent, percentChange,
  applyPercentChange, recoverOriginal, comparePercents,
  simplifyRatio, ratioShares, splitProportional, compoundPercents,
  toRoman, parseRoman, toRomanVinculum, parseRomanVinculum, ROMAN_ZERO_FACT,
} from '../src/lib/math-pipeline/index.ts';

const approx = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

describe('#130 parse angka polos (parser #125 TIDAK ditanam)', () => {
  it('angka polos diterima: desimal titik/koma, negatif, notasi ilmiah', () => {
    assert.equal(parsePlainNumber('12.5').value, 12.5);
    assert.equal(parsePlainNumber('12,5').value, 12.5);
    assert.equal(parsePlainNumber('-3').value, -3);
    assert.equal(parsePlainNumber('1e3').value, 1000);
  });
  it('ekspresi ditolak dengan saran ke #125', () => {
    for (const expr of ['2+3', 'sqrt(16)', '50% dari 200', '1/2']) {
      const p = parsePlainNumber(expr);
      assert.equal(p.ok, false, expr);
      assert.equal(p.kind, 'expression', expr);
      assert.match(p.message, /#125/);
    }
  });
  it('kosong & sampah dibedakan', () => {
    assert.equal(parsePlainNumber('  ').kind, 'empty');
    assert.equal(parsePlainNumber('abc!').ok, false);
  });
});

describe('#130 mode persen inti', () => {
  it('50% dari 200 = 100', () => assert.equal(percentOf(50, 200), 100));
  it('25 adalah 12,5% dari 200', () => assert.equal(whatPercent(25, 200), 12.5));
  it('berapa % dari 0 → tidak terdefinisi (null), bukan Infinity', () => {
    assert.equal(whatPercent(25, 0), null);
  });
  it('perubahan persen memakai basis nilai awal; basis 0 → null', () => {
    assert.equal(percentChange(200, 250), 25);
    assert.equal(percentChange(200, 150), -25);
    assert.equal(percentChange(0, 100), null);
    // Basis negatif: penyebut |A| — dari −50 ke 50 adalah +200%.
    assert.equal(percentChange(-50, 50), 200);
  });
  it('ASIMETRI: +50% lalu −50% TIDAK kembali ke awal (100 → 150 → 75)', () => {
    const up = applyPercentChange(100, 50);
    assert.equal(up, 150);
    const back = applyPercentChange(up, -50);
    assert.equal(back, 75);
    assert.notEqual(back, 100);
  });
  it('pemulihan nilai awal MEMBAGI faktor yang sama', () => {
    // Akhir 150 setelah naik 50% → awal 100 (= 150/1,5), BUKAN 150−50% = 75.
    assert.equal(recoverOriginal(150, 50), 100);
    assert.equal(recoverOriginal(80, -20), 100);
    // Perubahan −100% membuat faktor 0 → tidak dapat dipulihkan.
    assert.equal(recoverOriginal(0, -100), null);
  });
  it('poin persentase vs persen relatif: 10% → 12% = +2 poin DAN +20%', () => {
    const c = comparePercents(10, 12);
    assert.equal(c.points, 2);
    assert.equal(c.relative, 20);
    const down = comparePercents(12, 10);
    assert.equal(down.points, -2);
    assert.ok(approx(down.relative, -16.666666666666668));
    // Basis 0%: poin tetap terdefinisi, relatif tidak.
    const zero = comparePercents(0, 5);
    assert.equal(zero.points, 5);
    assert.equal(zero.relative, null);
  });
});

describe('#130 rasio', () => {
  it('6:4 menyederhana menjadi 3:2', () => {
    assert.deepEqual(simplifyRatio(6, 4), { a: 3, b: 2, scale: 1 });
  });
  it('desimal diskalakan dengan faktor yang dinyatakan: 0,5:1,5 (×10) → 1:3', () => {
    const r = simplifyRatio(0.5, 1.5);
    assert.equal(r.scale, 10);
    assert.deepEqual([r.a, r.b], [1, 3]);
  });
  it('0:0 tidak terdefinisi; 0:5 → 0:1', () => {
    assert.equal(simplifyRatio(0, 0), null);
    assert.deepEqual(simplifyRatio(0, 5), { a: 0, b: 1, scale: 1 });
  });
  it('rasio → persen pangsa: 3:2 → 60% / 40%', () => {
    const s = ratioShares(3, 2);
    assert.equal(s.aPct, 60);
    assert.equal(s.bPct, 40);
    assert.equal(ratioShares(0, 0), null);
  });
  it('pembagian proporsional 3:2 dari 100 → 60 / 40', () => {
    assert.deepEqual(splitProportional(100, [3, 2]), [60, 40]);
    assert.deepEqual(splitProportional(90, [1, 2, 3]), [15, 30, 45]);
    assert.equal(splitProportional(100, [0, 0]), null);
  });
  it('persen bertingkat berkompon BERURUTAN: diskon 20% + 10% = 28%, bukan 30%', () => {
    const c = compoundPercents(100, [-20, -10]);
    assert.equal(c.steps.length, 2);
    assert.equal(c.steps[0].after, 80);
    assert.ok(approx(c.steps[1].after, 72));
    assert.ok(approx(c.final, 72));
    // Efektif tepat −28% secara matematis; float64 memberi
    // −28.000000000000004 — artefak IEEE 754 yang memang dilabeli tool.
    assert.ok(approx(c.effectivePct, -28));
    // Markup bertingkat juga kompon: +10% +10% = +21%.
    assert.ok(approx(compoundPercents(100, [10, 10]).effectivePct, 21));
  });
});

describe('#133 angka → Romawi', () => {
  it('fixture kanonik: 1994 = MCMXCIV, 3999 = MMMCMXCIX, 58 = LVIII', () => {
    assert.equal(toRoman(1994).roman, 'MCMXCIV');
    assert.equal(toRoman(3999).roman, 'MMMCMXCIX');
    assert.equal(toRoman(58).roman, 'LVIII');
    assert.equal(toRoman(4).roman, 'IV');
    assert.equal(toRoman(9).roman, 'IX');
    assert.equal(toRoman(2026).roman, 'MMXXVI');
  });
  it('rincian kelompok menjumlah ke nilai', () => {
    const r = toRoman(1994);
    assert.deepEqual(r.groups.map((g) => g.symbol), ['M', 'CM', 'XC', 'IV']);
    assert.equal(r.groups.reduce((a, g) => a + g.value, 0), 1994);
  });
  it('di luar 1–3999 → null (0, negatif, 4000, non-integer)', () => {
    assert.equal(toRoman(0), null);
    assert.equal(toRoman(-5), null);
    assert.equal(toRoman(4000), null);
    assert.equal(toRoman(3.5), null);
  });
});

describe('#133 Romawi → angka: validasi ketat beralasan', () => {
  it('bentuk sah diterima; huruf kecil dinormalisasi', () => {
    assert.deepEqual(parseRoman('MCMXCIV'), { ok: true, value: 1994, canonical: 'MCMXCIV' });
    assert.equal(parseRoman('mcmxciv').value, 1994);
    assert.equal(parseRoman(' MMMCMXCIX ').value, 3999);
  });
  it('IIII ditolak dengan penjelasan tradisi jam + saran IV', () => {
    const p = parseRoman('IIII');
    assert.equal(p.ok, false);
    assert.equal(p.suggestion, 'IV');
    assert.match(p.message, /jam/);
    assert.match(p.message, /IV/);
  });
  it('VV ditolak: V tidak pernah berulang', () => {
    const p = parseRoman('VV');
    assert.equal(p.ok, false);
    assert.match(p.message, /tidak pernah berulang/);
    assert.equal(p.suggestion, 'X');
  });
  it('IC ditolak: pengurangan ilegal, 99 = XCIX', () => {
    const p = parseRoman('IC');
    assert.equal(p.ok, false);
    assert.equal(p.suggestion, 'XCIX');
    assert.match(p.message, /hanya boleh mengurangi/);
  });
  it('IL, XM, VX juga ditolak dengan alasan pasangan subtraktif', () => {
    for (const bad of ['IL', 'XM', 'VX']) {
      const p = parseRoman(bad);
      assert.equal(p.ok, false, bad);
      assert.equal(p.rule, 'subtraktif', bad);
    }
    assert.equal(parseRoman('IL').suggestion, 'XLIX');
    assert.equal(parseRoman('XM').suggestion, 'CMXC');
  });
  it('VIV ditolak: urutan/konteks subtraktif, saran IX', () => {
    const p = parseRoman('VIV');
    assert.equal(p.ok, false);
    assert.equal(p.suggestion, 'IX');
  });
  it('pengulangan >3 ditolak (XXXX, CCCC) dengan saran baku', () => {
    assert.equal(parseRoman('XXXX').suggestion, 'XL');
    assert.equal(parseRoman('CCCC').suggestion, 'CD');
  });
  it('karakter asing ditolak menyebut karakternya', () => {
    const p = parseRoman('AB');
    assert.equal(p.ok, false);
    assert.match(p.message, /"A"/);
  });
  it('round-trip properti atas SELURUH 1..3999', () => {
    for (let n = 1; n <= 3999; n++) {
      const { roman } = toRoman(n);
      const p = parseRoman(roman);
      assert.equal(p.ok, true, `${n} = ${roman}`);
      assert.equal(p.value, n, `${n} = ${roman}`);
    }
  });
});

describe('#133 vinculum — ekstensi terpisah, bukan standar', () => {
  it('4000 = I̅V̅ HANYA di mode ekstensi; 1.000.000 = M̅', () => {
    const v = toRomanVinculum(4000);
    assert.equal(v.text, 'I̅V̅');
    assert.equal(toRomanVinculum(1_000_000).text, 'M̅');
    assert.equal(toRomanVinculum(3_999_999).text.length > 0, true);
    assert.equal(toRomanVinculum(4_000_000), null);
    // Mode standar tidak pernah menghasilkan overline:
    assert.equal(toRoman(3999).roman.includes('̅'), false);
  });
  it('parse menerima notasi kurung (IV) dan huruf ber-overline', () => {
    assert.equal(parseRomanVinculum('(IV)').value, 4000);
    assert.equal(parseRomanVinculum('(IV)XXVI').value, 4026);
    assert.equal(parseRomanVinculum('I̅V̅').value, 4000);
    assert.equal(parseRomanVinculum('MMXXVI').value, 2026);
  });
  it('round-trip vinculum sampel tepi', () => {
    for (const n of [4000, 5000, 9999, 123456, 999999, 1000000, 3999999]) {
      const t = toRomanVinculum(n).text;
      assert.equal(parseRomanVinculum(t).value, n, `${n} = ${t}`);
    }
  });
  it('nol adalah FAKTA, bukan hasil konversi', () => {
    assert.match(ROMAN_ZERO_FACT, /tidak memiliki angka Romawi/);
    assert.equal(toRoman(0), null);
  });
});
