// Tes Kategori 9 MAT-1: inti BigInt math-pipeline untuk #126.
// Aturan yang dikunci (konsep §2 #126, Jebakan 12 & 13):
// - BigInt murni sampai render: (2^128) round-trip EKSAK; nilai > 2^53
//   digitnya tidak berubah — tidak ada jalur Number di mesin ini.
// - Digit tak sah DITOLAK dengan pesan yang menunjuk digit + posisinya.
// - Pecahan rasional eksak; pecahan berulang DIPOTONG pada batas
//   kebijakan 64 digit DAN ditandai truncated — tidak dibulatkan diam-diam.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBaseValue,
  convertParsedValue,
  baseConvert,
  bigintToBase,
  detectPrefix,
  groupDigits,
  BaseConvertError,
  MAX_FRAC_DIGITS,
} from '../src/lib/math-pipeline/index.ts';

describe('konversi integer BigInt', () => {
  it('(2^128) round-trip EKSAK desimal → heks → biner → desimal', () => {
    const dec = (2n ** 128n).toString();
    assert.equal(dec, '340282366920938463463374607431768211456');
    const hex = baseConvert(dec, 10, 16);
    assert.equal(hex.text, '1' + '0'.repeat(32));
    const bin = baseConvert(dec, 10, 2);
    assert.equal(bin.text, '1' + '0'.repeat(128));
    assert.equal(baseConvert(hex.text, 16, 10).text, dec);
    assert.equal(baseConvert(bin.text, 2, 10).text, dec);
  });

  it('baseConvert("ff",16,10) = "255" (fixture riset)', () => {
    assert.equal(baseConvert('ff', 16, 10).text, '255');
    assert.equal(baseConvert('FF', 16, 10).text, '255'); // tak peka huruf besar
    assert.equal(baseConvert('255', 10, 16).text, 'ff'); // keluaran huruf kecil konsisten
  });

  it('nilai > 2^53 digitnya TIDAK berubah (tidak ada jalur Number)', () => {
    const big = '9007199254740993'; // 2^53 + 1 — Number akan membulatkannya ke ...992
    assert.equal(baseConvert(big, 10, 16).text, '20000000000001');
    assert.equal(baseConvert('20000000000001', 16, 10).text, big);
    const huge = '123456789012345678901234567890123456789';
    assert.equal(baseConvert(baseConvert(huge, 10, 36).text, 36, 10).text, huge);
  });

  it('basis 36 memakai digit 0-9a-z penuh', () => {
    assert.equal(baseConvert('z', 36, 10).text, '35');
    assert.equal(baseConvert('35', 10, 36).text, 'z');
    assert.equal(bigintToBase(0n, 2), '0');
    assert.equal(bigintToBase(-255n, 16), '-ff');
  });

  it('negatif sign-magnitude', () => {
    assert.equal(baseConvert('-ff', 16, 10).text, '-255');
    assert.equal(baseConvert('-255', 10, 2).text, '-11111111');
    assert.equal(baseConvert('-0', 10, 2).text, '0'); // nol tidak bertanda
  });

  it('leading zero dinormalisasi', () => {
    assert.equal(baseConvert('000123', 10, 10).text, '123');
    assert.equal(baseConvert('0', 10, 2).text, '0');
  });
});

describe('pecahan rasional eksak', () => {
  it('baseConvert("0.5",10,2) = "0.1" EKSAK (fixture konsep)', () => {
    const r = baseConvert('0.5', 10, 2);
    assert.equal(r.text, '0.1');
    assert.equal(r.exact, true);
    assert.equal(r.truncated, false);
  });

  it('0.1 desimal → biner: berulang, terpotong BERLABEL pada 64 digit', () => {
    const r = baseConvert('0.1', 10, 2);
    assert.equal(r.exact, false);
    assert.equal(r.truncated, true);
    assert.equal(r.fracPart.length, MAX_FRAC_DIGITS);
    assert.equal(MAX_FRAC_DIGITS, 64);
    assert.ok(r.fracPart.startsWith('0001100110011'));
  });

  it('1/3 desimal (0.1 basis 3) → desimal terpotong berlabel', () => {
    const r = baseConvert('0.1', 3, 10);
    assert.equal(r.truncated, true);
    assert.equal(r.fracPart, '3'.repeat(64));
  });

  it('pecahan yang berhenti eksak tidak ditandai terpotong', () => {
    const r = baseConvert('0.25', 10, 2);
    assert.equal(r.text, '0.01');
    assert.equal(r.exact, true);
    const back = baseConvert('0.1', 2, 10);
    assert.equal(back.text, '0.5');
    assert.equal(back.exact, true);
  });

  it('campuran integer + pecahan negatif', () => {
    const r = baseConvert('-2.5', 10, 2);
    assert.equal(r.text, '-10.1');
    assert.equal(r.negative, true);
  });
});

describe('validasi digit per basis — ditolak MENUNJUK digitnya', () => {
  it('digit "2" pada biner ditolak dengan posisi', () => {
    assert.throws(
      () => parseBaseValue('102', 2),
      (e) => e instanceof BaseConvertError && e.digit === '2' && e.position === 2 && /basis 2/.test(e.message),
    );
  });

  it('digit "g" pada heksadesimal ditolak', () => {
    assert.throws(
      () => parseBaseValue('1g', 16),
      (e) => e instanceof BaseConvertError && e.digit === 'g' && e.position === 1,
    );
  });

  it('digit pecahan tak sah menunjuk posisi setelah titik', () => {
    assert.throws(
      () => parseBaseValue('0.2', 2),
      (e) => e instanceof BaseConvertError && e.digit === '2',
    );
  });

  it('input kosong / dua titik / basis di luar 2–36 ditolak', () => {
    assert.throws(() => parseBaseValue('', 10), BaseConvertError);
    assert.throws(() => parseBaseValue('1.2.3', 10), BaseConvertError);
    assert.throws(() => parseBaseValue('10', 37), BaseConvertError);
    assert.throws(() => parseBaseValue('10', 1), BaseConvertError);
  });
});

describe('awalan basis yang dinyatakan', () => {
  it('0x/0b/0o dikenali sebagai petunjuk basis', () => {
    assert.deepEqual(detectPrefix('0xff'), { base: 16, body: 'ff', prefix: '0x' });
    assert.deepEqual(detectPrefix('0b101'), { base: 2, body: '101', prefix: '0b' });
    assert.deepEqual(detectPrefix('-0o17'), { base: 8, body: '-17', prefix: '0o' });
    assert.equal(detectPrefix('ff'), null);
    assert.equal(detectPrefix('0'), null);
  });
});

describe('pengelompokan digit tampilan', () => {
  it('biner dikelompokkan per 4 dari kanan', () => {
    assert.deepEqual(groupDigits('11111111', 4), ['1111', '1111']);
    assert.deepEqual(groupDigits('1011111111', 4), ['10', '1111', '1111']);
    assert.deepEqual(groupDigits('101', 4), ['101']);
  });
});

describe('parse → rasional', () => {
  it('0.1 desimal = 1/10 persis sebagai BigInt', () => {
    const v = parseBaseValue('0.1', 10);
    assert.equal(v.fracNum, 1n);
    assert.equal(v.fracDen, 10n);
    const h = parseBaseValue('ff.8', 16);
    assert.equal(h.intValue, 255n);
    assert.equal(h.fracNum, 8n);
    assert.equal(h.fracDen, 16n);
    assert.equal(convertParsedValue(h, 10).text, '255.5');
  });
});
