// Tes Kategori 9 MAT-1: mesin IEEE 754 math-pipeline untuk #127.
// Aturan yang dikunci (konsep §2 #127, Jebakan 17):
// - Pola bit 0.1 = 0x3FB999999999999A; nilai EKSAK BigInt-nya persis
//   string konsep — Number.toString() tidak pernah disebut eksak.
// - Bias binary64 = 1023, binary32 = 127 (bukan tertukar).
// - Tetangga ULP dari pola bit (Math.nextafter TIDAK ADA di JS):
//   tetangga atas 0.1 = 0.10000000000000002 (shortest round-trip).
// - ±0 adalah dua pola bit berbeda; kelas subnormal/Infinity/NaN benar
//   pada vektor tepi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  decomposeValue,
  decomposeBits,
  valueToBits,
  bitsToValue,
  stepBits,
  nextUp,
  nextDown,
  parseHexBits,
  FLOAT_SPECS,
} from '../src/lib/math-pipeline/index.ts';

describe('dekomposisi binary64', () => {
  it('0.1: pola bit, bidang eksponen, nilai eksak PERSIS string konsep', () => {
    const d = decomposeValue(0.1, 'f64');
    assert.equal(d.hex, '3FB999999999999A');
    assert.equal(d.bits, 0x3FB999999999999An);
    assert.equal(d.sign, 0);
    assert.equal(d.expField, 1019);
    assert.equal(d.bias, 1023);
    assert.equal(d.expUnbiased, -4);
    assert.equal(d.cls, 'normal');
    assert.equal(d.exact, '0.1000000000000000055511151231257827021181583404541015625');
    // shortest round-trip BUKAN nilai eksak — keduanya harus berbeda di sini.
    assert.equal(d.shortest, '0.1');
    assert.notEqual(d.shortest, d.exact);
  });

  it('1.0: eksak "1", ULP = 2^-52 eksak', () => {
    const d = decomposeValue(1, 'f64');
    assert.equal(d.hex, '3FF0000000000000');
    assert.equal(d.exact, '1');
    assert.equal(d.expUnbiased, 0);
    assert.equal(d.ulpExact, '0.0000000000000002220446049250313080847263336181640625');
  });

  it('bilangan bulat besar eksak tanpa notasi ilmiah', () => {
    const d = decomposeValue(2 ** 60, 'f64');
    assert.equal(d.exact, '1152921504606846976');
  });
});

describe('bias per mode (Jebakan 17)', () => {
  it('binary64 bias 1023; binary32 bias 127', () => {
    assert.equal(FLOAT_SPECS.f64.bias, 1023);
    assert.equal(FLOAT_SPECS.f32.bias, 127);
    const d32 = decomposeValue(0.1, 'f32');
    assert.equal(d32.bias, 127);
    assert.equal(d32.expField, 123); // 0.1f32: eksponen −4 → 123
    assert.equal(d32.expUnbiased, -4);
    assert.equal(d32.hex, '3DCCCCCD');
    assert.equal(d32.exact, '0.100000001490116119384765625');
  });
});

describe('kelas tepi', () => {
  it('±0: dua pola bit berbeda, sama-sama kelas zero', () => {
    const pos = decomposeValue(0, 'f64');
    const neg = decomposeValue(-0, 'f64');
    assert.equal(pos.bits, 0n);
    assert.equal(neg.bits, 0x8000000000000000n);
    assert.notEqual(pos.bits, neg.bits);
    assert.equal(pos.cls, 'zero');
    assert.equal(neg.cls, 'zero');
    assert.equal(pos.exact, '0');
    assert.equal(neg.sign, 1);
  });

  it('subnormal terkecil f64: 5e-324, eksak = 2^-1074', () => {
    const d = decomposeValue(Number.MIN_VALUE, 'f64');
    assert.equal(d.bits, 1n);
    assert.equal(d.cls, 'subnormal');
    assert.equal(d.expField, 0);
    assert.ok(d.exact.startsWith('0.000000000000000000000000000000000000000000000000000'));
    assert.ok(d.exact.endsWith('5'));
    // 2^-1074 memiliki tepat 1074 digit pecahan desimal.
    assert.equal(d.exact.split('.')[1].length, 1074);
  });

  it('Infinity dan NaN dari pola bit', () => {
    const inf = decomposeValue(Infinity, 'f64');
    assert.equal(inf.cls, 'infinity');
    assert.equal(inf.exact, 'Infinity');
    const ninf = decomposeValue(-Infinity, 'f64');
    assert.equal(ninf.exact, '-Infinity');
    const nan = decomposeBits(0x7FF8000000000000n, 'f64');
    assert.equal(nan.cls, 'nan');
    assert.equal(nan.exact, 'NaN');
    assert.ok(Number.isNaN(nan.value));
    // Payload NaN lain tetap kelas NaN.
    assert.equal(decomposeBits(0x7FF0000000000001n, 'f64').cls, 'nan');
  });

  it('finite terbesar f64 tetangga Infinity', () => {
    const max = decomposeValue(Number.MAX_VALUE, 'f64');
    assert.equal(max.cls, 'normal');
    assert.equal(nextUp(max.bits, 'f64').cls, 'infinity');
  });
});

describe('tetangga ULP dari pola bit', () => {
  it('tetangga atas 0.1 = 0.10000000000000002 (shortest)', () => {
    const d = decomposeValue(0.1, 'f64');
    const up = nextUp(d.bits, 'f64');
    assert.equal(up.bits, d.bits + 1n);
    assert.equal(up.shortest, '0.10000000000000002');
    const down = nextDown(d.bits, 'f64');
    assert.equal(down.bits, d.bits - 1n);
    assert.equal(down.shortest, '0.09999999999999999');
  });

  it('langkah bolak-balik kembali ke pola asal', () => {
    for (const v of [0.1, 1, -1, 1234.5678, -0.001, 1e300]) {
      const bits = valueToBits(v, 'f64');
      assert.equal(stepBits(stepBits(bits, 1, 'f64'), -1, 'f64'), bits);
      assert.equal(stepBits(stepBits(bits, -1, 'f64'), 1, 'f64'), bits);
    }
  });

  it('menyeberangi nol: −0 naik ke +0; +0 turun ke −0', () => {
    const negZero = valueToBits(-0, 'f64');
    assert.equal(stepBits(negZero, 1, 'f64'), 0n);
    assert.equal(stepBits(0n, -1, 'f64'), negZero);
    // Di bawah −0 adalah subnormal negatif terkecil.
    const below = nextDown(negZero, 'f64');
    assert.equal(below.bits, 0x8000000000000001n);
    assert.equal(below.cls, 'subnormal');
  });

  it('negatif: tetangga atas berarti pola bit MENGECIL', () => {
    const bits = valueToBits(-2, 'f64');
    const up = nextUp(bits, 'f64');
    assert.equal(up.bits, bits - 1n);
    assert.ok(up.value > -2);
  });

  it('Infinity diam di tempat ke luar, masuk ke finite terbesar ke dalam', () => {
    const inf = valueToBits(Infinity, 'f64');
    assert.equal(stepBits(inf, 1, 'f64'), inf);
    assert.equal(stepBits(inf, -1, 'f64'), valueToBits(Number.MAX_VALUE, 'f64'));
  });

  it('f32: satu ULP dari 1.0f = 1.00000011920928955078125 eksak', () => {
    const one = decomposeValue(1, 'f32');
    const up = nextUp(one.bits, 'f32');
    assert.equal(up.exact, '1.00000011920928955078125');
  });
});

describe('hex pola bit', () => {
  it('parse hex ↔ bits konsisten; hex tak sah → null', () => {
    assert.equal(parseHexBits('3FB999999999999A', 'f64'), 0x3FB999999999999An);
    assert.equal(parseHexBits('0x3dcccccd', 'f32'), 0x3DCCCCCDn);
    assert.equal(parseHexBits('zz', 'f64'), null);
    assert.equal(parseHexBits('1'.repeat(17), 'f64'), null);
    assert.equal(bitsToValue(0x3FF0000000000000n, 'f64'), 1);
  });
});
