// Logika murni #82 Text Reverser. Jebakan 1 konsep: membalik per
// code unit / code point MERUSAK teks (surrogate pecah, emoji ZWJ
// terbongkar, combining mark berpindah) — tool ini HANYA menawarkan
// pembalikan per grapheme cluster (Intl.Segmenter). Mode code
// unit/point DILARANG ditawarkan di UI.
import { getSegmenter } from './segment.ts';
import { splitLines } from './lines-js.ts';

export function reverseGraphemes(text: string, locale = 'id'): string {
  const parts = Array.from(getSegmenter(locale, 'grapheme').segment(text), (s) => s.segment);
  return parts.reverse().join('');
}

// Balik urutan baris; trailing newline dipertahankan posisinya
// (bukan baris ekstra — semantik baris yang sama dengan tool lain).
export function reverseLines(text: string): string {
  const { lines, trailingNL } = splitLines(text);
  const out = [...lines].reverse().join('\n');
  return trailingNL && lines.length > 0 ? out + '\n' : out;
}

// Balik urutan KATA per keseluruhan teks: segmen non-kata (spasi,
// tanda baca) tetap di tempatnya; kata-kata (isWordLike) mengisi
// slot kata dalam urutan terbalik.
export function reverseWords(text: string, locale = 'id'): string {
  const segs = Array.from(getSegmenter(locale, 'word').segment(text));
  const words = segs.filter((s) => s.isWordLike).map((s) => s.segment);
  if (words.length <= 1) return text;
  const reversed = [...words].reverse();
  let wi = 0;
  return segs.map((s) => (s.isWordLike ? reversed[wi++] : s.segment)).join('');
}

// Tabel upside-down MILIK TOOL (bukan standar Unicode — dilabeli
// demikian di UI). Karakter tanpa padanan mengikuti kebijakan
// pengguna (pertahankan / hilangkan) dan selalu dilaporkan.
export const FLIP_MAP: Readonly<Record<string, string>> = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ',
  i: 'ı', j: 'ɾ', k: 'ʞ', l: 'ʃ', m: 'ɯ', n: 'u', o: 'o', p: 'd',
  q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x',
  y: 'ʎ', z: 'z',
  A: '∀', B: 'ꓭ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H',
  I: 'I', J: 'ſ', K: 'ʞ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ',
  Q: 'Ꝺ', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X',
  Y: '⅄', Z: 'Z',
  '0': '0', '1': 'Ɩ', '2': 'ƻ', '3': 'Ɛ', '4': 'ᔭ', '5': 'Ƽ',
  '6': '9', '7': 'ㄥ', '8': '8', '9': '6',
  '.': '˙', ',': "'", "'": ',', '"': '„', '?': '¿', '!': '¡',
  '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{',
  '<': '>', '>': '<', '&': '⅋', '_': '‾', ';': ';', ':': ':',
  '/': '/', '\\': '\\', '-': '-', '+': '+', '=': '=', '*': '*',
};

const COMBINING = /\p{M}/u;

export interface FlipResult {
  result: string;
  unmapped: Array<{ char: string; count: number }>;
}

// flipText: urutan grapheme dibalik (teks terbalik dibaca dari sisi
// lain), lalu setiap code point dipetakan. Combining mark selalu
// dipertahankan menempel pada basenya (tidak pernah dihitung
// sebagai "tanpa padanan"). Hasil TIDAK reversibel sempurna —
// sebagian padanan bersifat satu arah (mis. ʃ tidak memetakan
// balik ke l) — dan UI menyatakan itu.
export function flipText(text: string, policy: 'keep' | 'drop', locale = 'id'): FlipResult {
  const clusters = Array.from(getSegmenter(locale, 'grapheme').segment(text), (s) => s.segment);
  const unmappedCounts = new Map<string, number>();
  const flipped = clusters.reverse().map((cluster) => {
    let out = '';
    for (const ch of cluster) {
      const mapped = FLIP_MAP[ch];
      if (mapped !== undefined) {
        out += mapped;
      } else if (COMBINING.test(ch) || /\s/u.test(ch)) {
        out += ch;
      } else {
        unmappedCounts.set(ch, (unmappedCounts.get(ch) ?? 0) + 1);
        if (policy === 'keep') out += ch;
      }
    }
    return out;
  });
  return {
    result: flipped.join(''),
    unmapped: [...unmappedCounts.entries()].map(([char, count]) => ({ char, count })),
  };
}
