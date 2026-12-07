// Logika murni #77: konversi teks <-> representasi byte UTF-8
// (biner/oktal/desimal/hex byte) + hex code point + kode Morse
// ITU-R M.1677-1. Semua kesalahan dekode DILAPORKAN dengan posisi
// grupnya — tidak ada karakter yang dibuang diam-diam (prinsip
// kejujuran metode kategori ini). Audio tidak di sini; modul ini
// hanya menghitung tabel + linimasa PARIS untuk pemutar WebAudio
// di komponen.

// Tabel Morse mengikuti ITU-R M.1677-1: 26 huruf + É, 10 angka, dan
// tanda baca standar. UI menampilkan tabel ini apa adanya sebagai
// "tabel Morse tool ini" tanpa klaim hitungan prosign (konsep §6.B).
export const MORSE_TABLE: Readonly<Record<string, string>> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.',
  H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.',
  O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-',
  V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  'É': '..-..',
  '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.', '0': '-----',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--',
  '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...',
  ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-',
  '"': '.-..-.', '$': '...-..-', '@': '.--.-.',
};

export const MORSE_REVERSE: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(MORSE_TABLE).map(([ch, code]) => [code, ch]),
);

export interface MorseEncodeResult {
  code: string;
  unsupported: Array<{ char: string; index: number }>;
}

// textToMorse: huruf dipisah satu spasi, kata dipisah " / "
// (pemisah kata dapat diganti pemanggil lewat wordSep, mis. " // ").
// Karakter di luar tabel dikumpulkan sebagai unsupported dengan
// indeks code point-nya — tidak ditebak, tidak dibuang diam-diam.
export function textToMorse(text: string, wordSep = ' / '): MorseEncodeResult {
  const unsupported: Array<{ char: string; index: number }> = [];
  const words: string[][] = [];
  let current: string[] = [];
  let cpIndex = 0;
  for (const ch of text) {
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      if (current.length > 0) {
        words.push(current);
        current = [];
      }
    } else {
      const code = MORSE_TABLE[ch.toUpperCase()];
      if (code) current.push(code);
      else unsupported.push({ char: ch, index: cpIndex });
    }
    cpIndex++;
  }
  if (current.length > 0) words.push(current);
  return { code: words.map((w) => w.join(' ')).join(wordSep), unsupported };
}

export interface DecodeError {
  index: number; // indeks grup/token (0-based) di input
  token: string;
  reason: string;
}

export interface MorseDecodeResult {
  text: string;
  errors: DecodeError[];
}

// morseToText menerima pemisah kata "/" (dengan spasi bebas di
// sekitarnya) atau 2+ spasi; huruf dipisah tepat satu spasi/tab.
// Token tak dikenal dilaporkan, bukan ditebak.
export function morseToText(code: string): MorseDecodeResult {
  const errors: DecodeError[] = [];
  const words = code.trim().split(/\s*\/\s*|\s{2,}/).filter((w) => w !== '');
  const outWords: string[] = [];
  let tokenIndex = 0;
  for (const word of words) {
    let out = '';
    for (const token of word.split(/\s+/)) {
      if (token === '') continue;
      const ch = MORSE_REVERSE[token];
      if (ch) out += ch;
      else errors.push({ index: tokenIndex, token, reason: 'bukan kode Morse yang dikenal' });
      tokenIndex++;
    }
    outWords.push(out);
  }
  return { text: outWords.join(' '), errors };
}

// Timing PARIS: kata "PARIS" = 50 unit; unit_ms = 1200 / WPM
// (20 WPM = 60 ms — dikunci tes).
export function morseUnitMs(wpm: number): number {
  return 1200 / wpm;
}

export interface MorseEvent {
  on: boolean;
  units: number;
}

// morseTimeline mengubah kode Morse menjadi urutan bunyi/jeda dalam
// unit PARIS: titik 1, garis 3, jeda antar-simbol 1, antar-huruf 3,
// antar-kata 7.
export function morseTimeline(code: string): MorseEvent[] {
  const events: MorseEvent[] = [];
  const push = (on: boolean, units: number) => {
    const last = events[events.length - 1];
    if (last && last.on === on) last.units += units;
    else events.push({ on, units });
  };
  const words = code.split(/\s*\/\s*|\s{2,}/).filter((w) => w.trim() !== '');
  words.forEach((word, wi) => {
    if (wi > 0) push(false, 7);
    const letters = word.trim().split(/\s+/).filter((t) => t !== '');
    letters.forEach((token, li) => {
      if (li > 0) push(false, 3);
      [...token].forEach((sym, si) => {
        if (si > 0) push(false, 1);
        push(true, sym === '-' ? 3 : 1);
      });
    });
  });
  return events;
}

export function timelineTotalMs(events: MorseEvent[], wpm: number): number {
  const unit = morseUnitMs(wpm);
  return events.reduce((sum, e) => sum + e.units * unit, 0);
}

// --- Konversi byte UTF-8 ---
export type ByteBase = 2 | 8 | 10 | 16;

const BYTE_FORMAT: Record<ByteBase, { radix: number; width: number; pattern: RegExp; label: string }> = {
  2: { radix: 2, width: 8, pattern: /^[01]+$/, label: 'biner' },
  8: { radix: 8, width: 3, pattern: /^[0-7]+$/, label: 'oktal' },
  10: { radix: 10, width: 0, pattern: /^\d+$/, label: 'desimal' },
  16: { radix: 16, width: 2, pattern: /^[0-9a-fA-F]+$/, label: 'hex' },
};

export function textToBytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function bytesToGroups(bytes: Uint8Array, base: ByteBase): string {
  const fmt = BYTE_FORMAT[base];
  const parts: string[] = [];
  for (const b of bytes) {
    let s = b.toString(fmt.radix);
    if (fmt.width > 0) s = s.padStart(fmt.width, '0');
    if (base === 16) s = s.toUpperCase();
    parts.push(s);
  }
  return parts.join(' ');
}

export function textToByteGroups(text: string, base: ByteBase): string {
  return bytesToGroups(textToBytes(text), base);
}

export interface ByteDecodeResult {
  text: string;
  bytes: Uint8Array;
  errors: DecodeError[];
}

// groupsToBytes mem-parse grup byte yang dipisah spasi. Untuk hex,
// string rapat tanpa spasi juga diterima (dipecah per 2 digit).
// Setiap grup tidak valid menjadi entri errors dengan indeksnya;
// grup valid tetap diproses agar pengguna melihat hasil parsial
// beserta laporannya.
export function groupsToBytes(input: string, base: ByteBase): ByteDecodeResult {
  const fmt = BYTE_FORMAT[base];
  const errors: DecodeError[] = [];
  const bytes: number[] = [];
  const trimmed = input.trim();
  if (trimmed === '') return { text: '', bytes: new Uint8Array(), errors };
  let tokens: string[];
  if (base === 16 && !/\s/.test(trimmed)) {
    if (trimmed.length % 2 !== 0) {
      errors.push({ index: 0, token: trimmed, reason: 'hex rapat harus berjumlah digit genap' });
      return { text: '', bytes: new Uint8Array(), errors };
    }
    tokens = trimmed.match(/.{2}/g) ?? [];
  } else {
    tokens = trimmed.split(/\s+/);
  }
  tokens.forEach((token, i) => {
    if (!fmt.pattern.test(token)) {
      errors.push({ index: i, token, reason: `bukan angka ${fmt.label} yang valid` });
      return;
    }
    if (base === 2 && token.length > 8) {
      errors.push({ index: i, token, reason: 'grup biner melebihi 8 bit' });
      return;
    }
    if ((base === 8 || base === 10 || base === 16) && token.length > (base === 10 ? 3 : base === 8 ? 3 : 2)) {
      errors.push({ index: i, token, reason: `grup ${fmt.label} terlalu panjang untuk satu byte` });
      return;
    }
    const value = parseInt(token, fmt.radix);
    if (value > 255) {
      errors.push({ index: i, token, reason: `nilai ${value} melebihi 255 (satu byte)` });
      return;
    }
    bytes.push(value);
  });
  const arr = new Uint8Array(bytes);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(arr);
  } catch {
    text = new TextDecoder('utf-8').decode(arr);
    errors.push({ index: -1, token: '', reason: 'urutan byte bukan UTF-8 yang valid — karakter pengganti (�) ditampilkan pada posisi yang rusak' });
  }
  return { text, bytes: arr, errors };
}

// --- Hex code point (mode alternatif hex #77, dilabeli terpisah) ---
export function textToCodePointHex(text: string): string {
  return [...text]
    .map((ch) => (ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

export function codePointHexToText(input: string): ByteDecodeResult {
  const errors: DecodeError[] = [];
  const trimmed = input.trim();
  if (trimmed === '') return { text: '', bytes: new Uint8Array(), errors };
  const tokens = trimmed.split(/\s+/);
  let text = '';
  tokens.forEach((token, i) => {
    if (!/^[0-9a-fA-F]+$/.test(token)) {
      errors.push({ index: i, token, reason: 'bukan hex yang valid' });
      return;
    }
    const cp = parseInt(token, 16);
    if (cp > 0x10ffff) {
      errors.push({ index: i, token, reason: `U+${cp.toString(16).toUpperCase()} di luar rentang Unicode (maks U+10FFFF)` });
      return;
    }
    if (cp >= 0xd800 && cp <= 0xdfff) {
      errors.push({ index: i, token, reason: 'code point surrogate (U+D800–U+DFFF) tidak dapat berdiri sendiri' });
      return;
    }
    text += String.fromCodePoint(cp);
  });
  return { text, bytes: textToBytes(text), errors };
}

// asciiTable: rincian per karakter untuk tampilan "kode ASCII" —
// kode desimal per BYTE UTF-8 (dilabeli di UI), dan penanda eksplisit
// untuk karakter non-ASCII (byte >= 128 bukan ASCII).
export interface AsciiRow {
  char: string;
  byte: number;
  isAscii: boolean;
}

export function asciiRows(text: string): AsciiRow[] {
  const rows: AsciiRow[] = [];
  const encoder = new TextEncoder();
  for (const ch of text) {
    for (const b of encoder.encode(ch)) {
      rows.push({ char: ch, byte: b, isAscii: b < 128 });
    }
  }
  return rows;
}
