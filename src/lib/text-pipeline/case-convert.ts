// Logika murni #72 Case Converter: pemetaan kasus FULL Unicode murni
// JS (Jebakan 3+4 konsep: Go/TinyGo salah pada ß→SS, İ, dan final
// sigma — tool ini TERKUNCI di JS oleh bukti itu). Pemisah kata
// memakai aturan transisi akronim yang dikunci golden-test:
// urutan kapital = satu akronim; transisi akronim→Kapital+kecil
// memecah SEBELUM kapital terakhir (HTTPResponse → [HTTP, Response]).
export type CaseLocale = '' | 'tr' | 'az' | 'de' | 'el' | 'lt';

export function up(s: string, locale: CaseLocale = ''): string {
  return locale ? s.toLocaleUpperCase(locale) : s.toUpperCase();
}

export function lo(s: string, locale: CaseLocale = ''): string {
  return locale ? s.toLocaleLowerCase(locale) : s.toLowerCase();
}

const IS_UPPER = /\p{Lu}/u;
const IS_LOWER = /\p{Ll}/u;
const IS_LETTER = /\p{L}/u;
const IS_DIGIT = /\p{Nd}/u;

type CharClass = 'upper' | 'lower' | 'digit' | 'other';

function classOf(ch: string): CharClass {
  if (IS_UPPER.test(ch)) return 'upper';
  if (IS_LOWER.test(ch)) return 'lower';
  if (IS_DIGIT.test(ch)) return 'digit';
  if (IS_LETTER.test(ch)) return 'other'; // huruf tanpa kasus (CJK, Ibrani, ...)
  return 'other';
}

// splitWords memecah teks menjadi token kata: pemisah non-alfanumerik
// dibuang; di dalam satu run alfanumerik, batas dibuat pada transisi
// huruf↔digit, kecil→Kapital, dan akronim→Kata (…P|Response).
export function splitWords(text: string): string[] {
  const tokens: string[] = [];
  for (const chunk of text.split(/[^\p{L}\p{N}]+/u)) {
    if (chunk === '') continue;
    const chars = [...chunk];
    let start = 0;
    for (let i = 1; i < chars.length; i++) {
      const prev = classOf(chars[i - 1]);
      const cur = classOf(chars[i]);
      const next = i + 1 < chars.length ? classOf(chars[i + 1]) : null;
      let boundary = false;
      if (prev !== 'digit' && cur === 'digit') boundary = true;
      else if (prev === 'digit' && cur !== 'digit') boundary = true;
      else if (prev === 'lower' && cur === 'upper') boundary = true;
      else if (prev === 'upper' && cur === 'upper' && next === 'lower') boundary = true;
      if (boundary) {
        tokens.push(chars.slice(start, i).join(''));
        start = i;
      }
    }
    tokens.push(chars.slice(start).join(''));
  }
  return tokens;
}

function capToken(token: string, locale: CaseLocale): string {
  const chars = [...token];
  if (chars.length === 0) return '';
  return up(chars[0], locale) + lo(chars.slice(1).join(''), locale);
}

// Daftar kata-kecil MILIK TOOL untuk Title mode Editorial (Inggris +
// Indonesia). Jebakan 5 konsep: daftar resmi AP/Chicago TIDAK
// terverifikasi (stylebook berbayar) — UI melabeli daftar ini sebagai
// milik tool, BUKAN "persis AP/Chicago".
export const SMALL_WORDS: ReadonlySet<string> = new Set([
  // Inggris
  'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'so', 'yet',
  'at', 'by', 'in', 'into', 'of', 'off', 'on', 'onto', 'to', 'up',
  'via', 'per', 'as', 'from', 'with', 'over', 'under',
  // Indonesia
  'yang', 'dan', 'atau', 'tapi', 'di', 'ke', 'dari', 'untuk', 'dengan',
  'pada', 'dalam', 'oleh', 'ini', 'itu', 'sebagai', 'antara', 'hingga',
  'sampai', 'karena', 'agar', 'jika', 'saat', 'ketika', 'secara',
]);

export type CaseMode =
  | 'upper' | 'lower' | 'title' | 'sentence'
  | 'camel' | 'pascal' | 'snake' | 'kebab' | 'constant' | 'dot' | 'path'
  | 'invert';

export interface CaseOptions {
  locale: CaseLocale;
  titleStyle: 'simple' | 'editorial';
}

const WORD_RUN = /[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu;

function titleCase(text: string, opts: CaseOptions): string {
  const words = [...text.matchAll(WORD_RUN)];
  if (words.length === 0) return text;
  const firstIdx = words[0].index ?? 0;
  const lastIdx = (words[words.length - 1].index ?? 0) + words[words.length - 1][0].length;
  return text.replace(WORD_RUN, (word, offset: number) => {
    const isEdge = offset === firstIdx || offset + word.length === lastIdx;
    if (opts.titleStyle === 'editorial' && !isEdge && SMALL_WORDS.has(lo(word))) {
      return lo(word, opts.locale);
    }
    return capToken(word, opts.locale);
  });
}

function sentenceCase(text: string, locale: CaseLocale): string {
  const lowered = lo(text, locale);
  // Kapitalkan huruf pertama teks dan huruf pertama setelah
  // terminator kalimat (. ! ? …) yang diikuti spasi/baris baru.
  return lowered.replace(
    /(^\s*\p{L})|([.!?…]+["'”’)\]]*\s+\p{L})/gu,
    (m) => {
      const chars = [...m];
      const last = chars[chars.length - 1];
      chars[chars.length - 1] = up(last, locale);
      return chars.join('');
    },
  );
}

function invertCase(text: string, locale: CaseLocale): string {
  let out = '';
  for (const ch of text) {
    const u = up(ch, locale);
    const l = lo(ch, locale);
    if (ch === u && ch !== l) out += l;
    else if (ch === l && ch !== u) out += u;
    else out += ch;
  }
  return out;
}

export function convertCase(text: string, mode: CaseMode, opts: CaseOptions): string {
  const { locale } = opts;
  switch (mode) {
    case 'upper':
      return up(text, locale);
    case 'lower':
      return lo(text, locale);
    case 'title':
      return titleCase(text, opts);
    case 'sentence':
      return sentenceCase(text, locale);
    case 'invert':
      return invertCase(text, locale);
    case 'camel': {
      const tokens = splitWords(text);
      return tokens.map((t, i) => (i === 0 ? lo(t, locale) : capToken(t, locale))).join('');
    }
    case 'pascal':
      return splitWords(text).map((t) => capToken(t, locale)).join('');
    case 'snake':
      return splitWords(text).map((t) => lo(t, locale)).join('_');
    case 'kebab':
      return splitWords(text).map((t) => lo(t, locale)).join('-');
    case 'constant':
      return splitWords(text).map((t) => up(t, locale)).join('_');
    case 'dot':
      return splitWords(text).map((t) => lo(t, locale)).join('.');
    case 'path':
      return splitWords(text).map((t) => lo(t, locale)).join('/');
  }
}
