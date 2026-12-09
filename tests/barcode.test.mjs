// Tes FIN-5: helper check digit/validasi #140
// (finance-pipeline/barcode.ts) + gerbang vektor JsBarcode 3.12.3.
//
// Fixture check digit dihitung dari algoritme GS1 (bobot 3/1
// diangkur dari kanan) dan dikunci dua arah: helper murni repo DAN
// encoder JsBarcode yang benar-benar terpasang harus sepakat.
// - EAN-13 400638133393 → jumlah berbobot 89 → check 1 (vektor riset).
// - Contoh resmi GS1 931234567890 → check 7.
// - UPC-A 03600029145 → check 2 → 036000291452.
// - ITF-14 1001234500001 → check 7 → 10012345000017.
// - Code 128: "12345678" = 79 modul < "Hello123" = 123 modul (set C).
// - Pola modul EAN-13 4006381333931 = 95 modul persis string acuan
//   (identik dengan vektor halaman riset & probe boombuler, F9/F10).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  gs1CheckDigit, gs1WeightedSum,
  validateBarcode, validateCode128, validateEan13, validateItf, validateItf14, validateUpcA,
} from '../src/lib/finance-pipeline/index.ts';

const require = createRequire(import.meta.url);
const EAN13 = require('jsbarcode/bin/barcodes/EAN_UPC/EAN13.js').default;
const UPC = require('jsbarcode/bin/barcodes/EAN_UPC/UPC.js').default;
const ITF = require('jsbarcode/bin/barcodes/ITF/ITF.js').default;
const ITF14 = require('jsbarcode/bin/barcodes/ITF/ITF14.js').default;
const CODE128 = require('jsbarcode/bin/barcodes/CODE128/index.js').CODE128;

const modulesOf = (encoder) => {
  const enc = encoder.encode();
  return (Array.isArray(enc) ? enc : [enc]).reduce((acc, p) => acc + p.data, '');
};

describe('gs1CheckDigit — algoritme GS1 terkunci', () => {
  it('EAN-13 400638133393: jumlah berbobot 89 → check 1', () => {
    assert.equal(gs1WeightedSum('400638133393'), 89);
    assert.equal(gs1CheckDigit('400638133393'), 1);
  });
  it('contoh resmi GS1 931234567890 → check 7', () => {
    assert.equal(gs1CheckDigit('931234567890'), 7);
  });
  it('UPC-A 03600029145 → check 2', () => {
    assert.equal(gs1CheckDigit('03600029145'), 2);
  });
  it('ITF-14 1001234500001 → check 7', () => {
    assert.equal(gs1CheckDigit('1001234500001'), 7);
  });
});

describe('validateEan13 / validateUpcA / validateItf14 — pola GTIN', () => {
  it('EAN-13 12 digit: check dihitung dan dinyatakan', () => {
    const v = validateEan13('400638133393');
    assert.equal(v.ok, true);
    assert.equal(v.text, '4006381333931');
    assert.equal(v.checkDigit, 1);
    assert.equal(v.checkComputed, true);
  });
  it('EAN-13 13 digit benar: valid tanpa hitung ulang', () => {
    const v = validateEan13('4006381333931');
    assert.equal(v.ok, true);
    assert.equal(v.checkComputed, false);
    assert.equal(v.checkDigit, 1);
  });
  it('EAN-13 13 digit check salah (...932): DITOLAK, digit benar disebut, posisi ditunjuk', () => {
    const v = validateEan13('4006381333932');
    assert.equal(v.ok, false);
    assert.equal(v.expectedCheckDigit, 1);
    assert.equal(v.wrongDigitIndex, 12);
    assert.match(v.error, /yang benar.*1/);
  });
  it('UPC-A 03600029145 → 036000291452', () => {
    const v = validateUpcA('03600029145');
    assert.equal(v.ok, true);
    assert.equal(v.text, '036000291452');
    assert.equal(v.checkDigit, 2);
  });
  it('UPC-A 12 digit check salah ditolak', () => {
    const v = validateUpcA('036000291453');
    assert.equal(v.ok, false);
    assert.equal(v.expectedCheckDigit, 2);
  });
  it('ITF-14 1001234500001 → 10012345000017', () => {
    const v = validateItf14('1001234500001');
    assert.equal(v.ok, true);
    assert.equal(v.text, '10012345000017');
    assert.equal(v.checkDigit, 7);
  });
  it('panjang salah & karakter non-digit ditolak berpesan', () => {
    assert.equal(validateEan13('12345').ok, false);
    const v = validateEan13('40063813339A');
    assert.equal(v.ok, false);
    assert.match(v.error, /posisi 12/);
  });
});

describe('validateItf — paritas pasangan + opsi check berlabel', () => {
  it('12345 ganjil DITOLAK tanpa opsi check', () => {
    const v = validateItf('12345', false);
    assert.equal(v.ok, false);
    assert.match(v.error, /genap/);
  });
  it('123456 genap valid tanpa check', () => {
    const v = validateItf('123456', false);
    assert.equal(v.ok, true);
    assert.equal(v.text, '123456');
    assert.equal(v.checkDigit, null);
  });
  it('opsi check: badan ganjil dilengkapi check GS1 hingga genap', () => {
    const v = validateItf('12345', true);
    assert.equal(v.ok, true);
    assert.equal(v.checkComputed, true);
    assert.equal(v.text, `12345${gs1CheckDigit('12345')}`);
    assert.equal(v.text.length % 2, 0);
  });
  it('opsi check: nomor genap lengkap divalidasi, yang salah ditolak', () => {
    const good = `12345${gs1CheckDigit('12345')}`;
    assert.equal(validateItf(good, true).ok, true);
    const bad = validateItf('123450', true);
    assert.equal(bad.ok, false);
    assert.equal(bad.expectedCheckDigit, gs1CheckDigit('12345'));
  });
});

describe('validateCode128 — cakupan ASCII + catatan set', () => {
  it('digit genap panjang: catatan set C memadatkan', () => {
    const v = validateCode128('12345678');
    assert.equal(v.ok, true);
    assert.match(v.note, /set C/);
  });
  it('teks ASCII valid; karakter non-ASCII ditolak dengan posisi', () => {
    assert.equal(validateCode128('Hello123').ok, true);
    const v = validateCode128('Halo é');
    assert.equal(v.ok, false);
    assert.match(v.error, /posisi 6/);
  });
  it('kosong ditolak', () => {
    assert.equal(validateCode128('').ok, false);
  });
});

describe('gerbang encoder JsBarcode terpasang (bukan encoder kedua)', () => {
  it('EAN-13: pola modul 95 persis vektor acuan untuk 4006381333931', () => {
    const enc = new EAN13('400638133393', {});
    assert.equal(enc.valid(), true);
    assert.equal(
      modulesOf(enc),
      '10100011010100111010111101111010001001011001101010100001010000101000010111010010000101100110101',
    );
    assert.equal(modulesOf(enc).length, 95);
  });
  it('EAN-13: library menolak ...932 — sepakat dengan helper', () => {
    assert.equal(new EAN13('4006381333932', {}).valid(), false);
    assert.equal(validateEan13('4006381333932').ok, false);
  });
  it('UPC-A & ITF-14: library sepakat dengan check digit helper', () => {
    assert.equal(new UPC('03600029145', {}).valid(), true);
    assert.equal(new ITF14('1001234500001', {}).valid(), true);
    assert.equal(new ITF14('10012345000018', {}).valid(), false);
  });
  it('Code 128: "12345678" = 79 modul < "Hello123" = 123 modul (set C aktif)', () => {
    const digits = modulesOf(new CODE128('12345678', {}));
    const hello = modulesOf(new CODE128('Hello123', {}));
    assert.equal(digits.length, 79);
    assert.equal(hello.length, 123);
    assert.ok(digits.length < hello.length);
  });
  it('ITF: ganjil tidak valid di library, genap 63 modul', () => {
    assert.equal(new ITF('12345', {}).valid(), false);
    assert.equal(new ITF('123456', {}).valid(), true);
    assert.equal(modulesOf(new ITF('123456', {})).length, 63);
  });
  it('validateBarcode terpadu mengarah ke validator yang benar', () => {
    assert.equal(validateBarcode('ean13', '931234567890').text, '9312345678907');
    assert.equal(validateBarcode('itf', '12345').ok, false);
    assert.equal(validateBarcode('code128', 'Hello123').ok, true);
  });
});

describe('dependensi terkunci', () => {
  it('package.json memuat jsbarcode TEPAT "3.12.3" (pin eksak, tanpa ^/~)', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(pkg.dependencies.jsbarcode, '3.12.3');
  });
});
