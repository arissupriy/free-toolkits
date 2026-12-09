// barcode.ts — helper validasi + check digit MURNI untuk #140
// (delta 10-07). Rendering pola modul SELALU JsBarcode (lazy di
// komponen tool) — modul ini BUKAN encoder kedua. Tugasnya:
// menghitung check digit GS1, memvalidasi input per simbologi, dan
// MENJELASKAN hasilnya (digit mana yang salah, digit benarnya
// berapa) sebelum JsBarcode menggambar apa pun.
//
// Algoritme check digit GS1 (F12 konsep): bobot 3/1 DIANGKUR DARI
// KANAN — digit tepat di kiri check digit selalu ×3, lalu bergantian
// ×1, ×3, …; check digit = pelengkap jumlah ke kelipatan 10
// berikutnya. Berlaku sama untuk EAN-13, UPC-A, dan ITF-14 (GTIN).
//
// Vektor terkunci (gerbang uji konsep §2 #140):
// - EAN-13 badan 400638133393 → jumlah berbobot 89 → check 1.
// - Contoh resmi GS1 931234567890 → check 7.
// - UPC-A 03600029145 → check 2 → 036000291452.
// - ITF-14 1001234500001 → check 7 → 10012345000017.
// - ITF: digit dikode berpasangan → panjang HARUS genap.

export type BarcodeSymbology = 'ean13' | 'upc' | 'code128' | 'itf' | 'itf14';

export interface BarcodeValidation {
  ok: boolean;
  /** Teks lengkap yang dirender JsBarcode (check digit sudah termasuk bila dihitung). */
  text: string;
  /** Check digit yang berlaku untuk teks final (null untuk simbologi tanpa check). */
  checkDigit: number | null;
  /** True bila check digit DIHITUNG tool dari badan tanpa check (aksi "lengkapi" yang dinyatakan). */
  checkComputed: boolean;
  /** Indeks digit yang salah pada input pengguna (mode validasi: check digit tidak cocok). */
  wrongDigitIndex: number | null;
  /** Check digit yang BENAR menurut perhitungan (diisi bila input membawa check yang salah). */
  expectedCheckDigit: number | null;
  /** Pesan kesalahan berbahasa pengguna (diisi bila ok = false). */
  error: string | null;
  /** Catatan perilaku yang akan terjadi (mis. pemadatan set C Code 128). */
  note: string | null;
}

const fail = (error: string): BarcodeValidation => ({
  ok: false, text: '', checkDigit: null, checkComputed: false,
  wrongDigitIndex: null, expectedCheckDigit: null, error, note: null,
});

/**
 * Check digit GS1 atas badan digit (tanpa check digit): bobot ×3
 * untuk digit tepat di kiri posisi check, bergantian ×1/×3 ke kiri.
 */
export function gs1CheckDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10;
}

/** Jumlah berbobot GS1 (untuk transparansi perhitungan di UI/tes). */
export function gs1WeightedSum(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    const d = body.charCodeAt(body.length - 1 - i) - 48;
    sum += d * (i % 2 === 0 ? 3 : 1);
  }
  return sum;
}

/** Tolak karakter non-digit dengan menyebut karakter + posisinya. */
function digitError(raw: string): string | null {
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c < '0' || c > '9') {
      return `Karakter "${c}" pada posisi ${i + 1} bukan digit — simbologi ini hanya menerima angka 0–9.`;
    }
  }
  return null;
}

/**
 * Pola bersama simbologi GTIN berbadan tetap: badan N digit →
 * check dihitung; N+1 digit → check divalidasi (salah = ditolak,
 * digit yang benar disebutkan, tidak pernah diperbaiki diam-diam).
 */
function validateGtin(raw: string, bodyLen: number, name: string): BarcodeValidation {
  const de = digitError(raw);
  if (de) return fail(de);
  if (raw.length === bodyLen) {
    const check = gs1CheckDigit(raw);
    return {
      ok: true, text: raw + String(check), checkDigit: check, checkComputed: true,
      wrongDigitIndex: null, expectedCheckDigit: null, error: null,
      note: `Check digit ${check} dihitung dari ${bodyLen} digit badan dan ditambahkan — nomor lengkapnya ${raw}${check}.`,
    };
  }
  if (raw.length === bodyLen + 1) {
    const body = raw.slice(0, bodyLen);
    const expected = gs1CheckDigit(body);
    const given = raw.charCodeAt(bodyLen) - 48;
    if (given === expected) {
      return {
        ok: true, text: raw, checkDigit: expected, checkComputed: false,
        wrongDigitIndex: null, expectedCheckDigit: null, error: null,
        note: 'Check digit cocok — nomor lengkap valid secara format.',
      };
    }
    return {
      ok: false, text: raw, checkDigit: null, checkComputed: false,
      wrongDigitIndex: bodyLen, expectedCheckDigit: expected,
      error: `Check digit tidak cocok: digit terakhir yang kamu berikan ${given}, yang benar menurut perhitungan GS1 adalah ${expected}. Barcode tidak digambar agar nomor yang salah tidak beredar.`,
      note: null,
    };
  }
  return fail(
    `${name} menerima ${bodyLen} digit (check digit dihitung tool) atau ${bodyLen + 1} digit lengkap — kamu memasukkan ${raw.length} digit.`,
  );
}

/** EAN-13: badan 12 digit → check dihitung; 13 digit → divalidasi. */
export function validateEan13(raw: string): BarcodeValidation {
  return validateGtin(raw, 12, 'EAN-13');
}

/** UPC-A (GTIN-12): badan 11 digit → check dihitung; 12 digit → divalidasi. */
export function validateUpcA(raw: string): BarcodeValidation {
  return validateGtin(raw, 11, 'UPC-A');
}

/** ITF-14 (GTIN-14): badan 13 digit → check dihitung; 14 digit → divalidasi. Check digit WAJIB. */
export function validateItf14(raw: string): BarcodeValidation {
  return validateGtin(raw, 13, 'ITF-14');
}

/**
 * ITF polos: digit dikode berpasangan sehingga total digit HARUS
 * genap. Tanpa opsi check: dirender apa adanya. Dengan opsi check
 * digit (berlabel): input ganjil diperlakukan sebagai badan dan
 * check GS1 ditambahkan; input genap diperlakukan sebagai nomor
 * lengkap yang check-nya divalidasi.
 */
export function validateItf(raw: string, withCheckDigit: boolean): BarcodeValidation {
  const de = digitError(raw);
  if (de) return fail(de);
  if (raw.length < 2) return fail('ITF memerlukan minimal 2 digit (satu pasangan).');
  if (!withCheckDigit) {
    if (raw.length % 2 !== 0) {
      return fail(
        `ITF mengkode digit berpasangan — panjang harus genap, kamu memasukkan ${raw.length} digit. Tambahkan satu digit, atau nyalakan opsi check digit agar digit terakhir dihitung tool.`,
      );
    }
    return {
      ok: true, text: raw, checkDigit: null, checkComputed: false,
      wrongDigitIndex: null, expectedCheckDigit: null, error: null,
      note: 'ITF polos tanpa check digit — nomor dirender apa adanya.',
    };
  }
  if (raw.length % 2 === 1) {
    if (raw.length < 3) return fail('Untuk opsi check digit, ITF memerlukan minimal 3 digit (2 badan + 1 check).');
    const check = gs1CheckDigit(raw);
    return {
      ok: true, text: raw + String(check), checkDigit: check, checkComputed: true,
      wrongDigitIndex: null, expectedCheckDigit: null, error: null,
      note: `Check digit GS1 ${check} dihitung dan ditambahkan agar total panjang genap (${raw.length + 1} digit).`,
    };
  }
  const body = raw.slice(0, -1);
  const expected = gs1CheckDigit(body);
  const given = raw.charCodeAt(raw.length - 1) - 48;
  if (given === expected) {
    return {
      ok: true, text: raw, checkDigit: expected, checkComputed: false,
      wrongDigitIndex: null, expectedCheckDigit: null, error: null,
      note: 'Check digit cocok — nomor ITF lengkap valid secara format.',
    };
  }
  return {
    ok: false, text: raw, checkDigit: null, checkComputed: false,
    wrongDigitIndex: raw.length - 1, expectedCheckDigit: expected,
    error: `Check digit tidak cocok: digit terakhir yang kamu berikan ${given}, yang benar menurut perhitungan GS1 adalah ${expected}.`,
    note: null,
  };
}

/**
 * Code 128 (ISO/IEC 15417): JsBarcode memilih code set A/B/C secara
 * otomatis. Helper memvalidasi cakupan karakter ASCII (0–127) dan
 * melaporkan perilaku pemadatan yang akan terjadi — check digit
 * modulo-103 dihitung & diverifikasi oleh encoder, bukan di sini.
 */
export function validateCode128(raw: string): BarcodeValidation {
  if (raw.length === 0) return fail('Code 128 memerlukan minimal 1 karakter.');
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code > 127) {
      return fail(
        `Karakter "${raw[i]}" pada posisi ${i + 1} berada di luar ASCII — Code 128 hanya mengkode karakter ASCII (0–127). Ganti dengan padanan ASCII-nya.`,
      );
    }
  }
  const allDigits = /^[0-9]+$/.test(raw);
  let note: string;
  if (allDigits && raw.length >= 4 && raw.length % 2 === 0) {
    note = 'Semua digit dan genap: code set C memadatkan tiap pasangan digit menjadi satu simbol — barcode lebih pendek.';
  } else if (allDigits) {
    note = 'Semua digit: code set C memadatkan pasangan digit; satu digit sisa memakai set B.';
  } else if (/^[\x20-\x7e]+$/.test(raw)) {
    note = 'Teks ASCII tercetak: code set B (dengan set C otomatis pada deretan digit panjang).';
  } else {
    note = 'Mengandung karakter kontrol: code set A dilibatkan oleh encoder secara otomatis.';
  }
  return {
    ok: true, text: raw, checkDigit: null, checkComputed: false,
    wrongDigitIndex: null, expectedCheckDigit: null, error: null, note,
  };
}

/** Validasi terpadu per simbologi (dipakai komponen tool). */
export function validateBarcode(
  symbology: BarcodeSymbology,
  raw: string,
  opts: { itfCheckDigit?: boolean } = {},
): BarcodeValidation {
  switch (symbology) {
    case 'ean13': return validateEan13(raw);
    case 'upc': return validateUpcA(raw);
    case 'itf14': return validateItf14(raw);
    case 'itf': return validateItf(raw, opts.itfCheckDigit ?? false);
    case 'code128': return validateCode128(raw);
  }
}

/** Nama format JsBarcode per simbologi. */
export const JSBARCODE_FORMAT: Record<BarcodeSymbology, string> = {
  ean13: 'EAN13',
  upc: 'UPC',
  code128: 'CODE128',
  itf: 'ITF',
  itf14: 'ITF14',
};
