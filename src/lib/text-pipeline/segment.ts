// Segmentasi UAX #29 bersama Kategori 5 (delta 05-14/05-17):
// Intl.Segmenter adalah API platform (Baseline Widely Available sejak
// 16 Okt 2026) dan mengikuti ICU browser pengguna — hasil dapat
// berbeda antar browser dan selalu dilabeli metode + locale di UI.
// Segmenter di-cache per (locale, granularity) karena konstruksinya
// tidak gratis; objek Segmenter aman dipakai berulang.
const cache = new Map<string, Intl.Segmenter>();

export function getSegmenter(locale: string, granularity: 'grapheme' | 'word' | 'sentence'): Intl.Segmenter {
  const key = `${locale}|${granularity}`;
  let seg = cache.get(key);
  if (!seg) {
    seg = new Intl.Segmenter(locale, { granularity });
    cache.set(key, seg);
  }
  return seg;
}

export function graphemeList(text: string, locale = 'id'): string[] {
  return Array.from(getSegmenter(locale, 'grapheme').segment(text), (s) => s.segment);
}

export function graphemeCount(text: string, locale = 'id'): number {
  let n = 0;
  for (const _ of getSegmenter(locale, 'grapheme').segment(text)) n++;
  return n;
}

export interface WordSegment {
  segment: string;
  isWordLike: boolean;
}

export function wordSegments(text: string, locale = 'id'): WordSegment[] {
  return Array.from(getSegmenter(locale, 'word').segment(text), (s) => ({
    segment: s.segment,
    isWordLike: Boolean(s.isWordLike),
  }));
}

// Segmen kalimat yang "berisi kata" — segmen sisa berisi spasi/tanda
// baca saja tidak dihitung sebagai kalimat. CATATAN METODE (Jebakan
// 17): segmenter TIDAK punya daftar singkatan — "Mr. Smith …" pecah
// menjadi segmen tersendiri di "Mr. ". Itu keterbatasan yang diakui
// di UI #71, bukan bug yang disembunyikan.
export function sentenceSegments(text: string, locale = 'id'): string[] {
  const wordSeg = getSegmenter(locale, 'word');
  const out: string[] = [];
  for (const s of getSegmenter(locale, 'sentence').segment(text)) {
    let hasWord = false;
    for (const w of wordSeg.segment(s.segment)) {
      if (w.isWordLike) {
        hasWord = true;
        break;
      }
    }
    if (hasWord) out.push(s.segment);
  }
  return out;
}
