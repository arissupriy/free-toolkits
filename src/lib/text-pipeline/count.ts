// Logika murni #71 Word Counter: empat hitungan karakter yang TIDAK
// dicampur (code unit UTF-16, code point, grapheme cluster, byte
// UTF-8), kata/kalimat dari Intl.Segmenter (UAX #29), dan waktu baca
// dari wpm yang SELALU berlabel sumber (delta 05-07: default 238 wpm
// "dewasa, Bahasa Inggris, non-fiksi — Brysbaert 2019"; label
// "rata-rata orang Indonesia" DILARANG — angka itu tidak
// terverifikasi). Berjalan di JS Worker (text-count-worker) per
// chunk untuk dokumen besar; fungsi di sini murni dan teruji di Node.
import { getSegmenter } from './segment.ts';

export interface TextCounts {
  codeUnits: number;
  codePoints: number;
  graphemes: number;
  bytesUtf8: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  uniqueWords: number;
  avgWordLength: number; // grapheme per kata, 1 desimal
  avgWordsPerSentence: number; // 1 desimal
}

const EMPTY: TextCounts = {
  codeUnits: 0,
  codePoints: 0,
  graphemes: 0,
  bytesUtf8: 0,
  words: 0,
  sentences: 0,
  paragraphs: 0,
  lines: 0,
  uniqueWords: 0,
  avgWordLength: 0,
  avgWordsPerSentence: 0,
};

// Accumulator agar counting per chunk (dokumen besar) menghasilkan
// angka yang sama dengan counting utuh: teks dipecah di batas
// paragraf (baris kosong) — segmen kata/grapheme/kalimat tidak pernah
// melintasi baris kosong, jadi penjumlahan per blok eksak. Kata unik
// diakumulasi dalam satu Set bersama.
class Accumulator {
  private codeUnits = 0;
  private codePoints = 0;
  private graphemes = 0;
  private bytesUtf8 = 0;
  private words = 0;
  private sentences = 0;
  private paragraphs = 0;
  private lines = 0;
  private wordGraphemes = 0;
  private readonly unique = new Set<string>();
  private readonly encoder = new TextEncoder();

  add(text: string, locale: string): void {
    if (text === '') return;
    this.codeUnits += text.length;
    this.bytesUtf8 += this.encoder.encode(text).length;
    let cps = 0;
    for (const _ of text) cps++;
    this.codePoints += cps;

    const gSeg = getSegmenter(locale, 'grapheme');
    let g = 0;
    for (const _ of gSeg.segment(text)) g++;
    this.graphemes += g;

    const wSeg = getSegmenter(locale, 'word');
    const sSeg = getSegmenter(locale, 'sentence');
    let sentenceCount = 0;
    for (const s of sSeg.segment(text)) {
      let hasWord = false;
      for (const w of wSeg.segment(s.segment)) {
        if (w.isWordLike) {
          hasWord = true;
          break;
        }
      }
      if (hasWord) sentenceCount++;
    }
    this.sentences += sentenceCount;

    for (const w of wSeg.segment(text)) {
      if (!w.isWordLike) continue;
      this.words++;
      this.unique.add(w.segment.toLowerCase());
      let wg = 0;
      for (const _ of gSeg.segment(w.segment)) wg++;
      this.wordGraphemes += wg;
    }

    // Paragraf: blok non-kosong yang dipisah baris kosong. Blok yang
    // hanya berisi whitespace bukan paragraf.
    for (const block of text.split(/\n[ \t]*\n/)) {
      if (block.trim() !== '') this.paragraphs++;
    }
    // Baris: newline terakhir bukan baris ekstra (konsisten dengan
    // semantik baris tool #73/#74).
    const parts = text.split('\n');
    this.lines += text.endsWith('\n') ? parts.length - 1 : parts.length;
  }

  finish(): TextCounts {
    if (this.words === 0 && this.codeUnits === 0) return { ...EMPTY };
    return {
      codeUnits: this.codeUnits,
      codePoints: this.codePoints,
      graphemes: this.graphemes,
      bytesUtf8: this.bytesUtf8,
      words: this.words,
      sentences: this.sentences,
      paragraphs: this.paragraphs,
      lines: this.lines,
      uniqueWords: this.unique.size,
      avgWordLength: this.words ? Math.round((this.wordGraphemes / this.words) * 10) / 10 : 0,
      avgWordsPerSentence: this.sentences ? Math.round((this.words / this.sentences) * 10) / 10 : 0,
    };
  }
}

export function countText(text: string, locale = 'id'): TextCounts {
  const acc = new Accumulator();
  acc.add(text, locale);
  return acc.finish();
}

// countTextChunked memecah teks di batas paragraf menjadi blok
// <= targetBytes (byte UTF-8 perkiraan via code unit — cukup untuk
// penjadwalan), lalu menjumlahkan. Hasil WAJIB sama dengan countText
// untuk teks yang sama (dikunci tes).
export function countTextChunked(text: string, locale = 'id', targetChunkChars = 256 * 1024): TextCounts {
  const acc = new Accumulator();
  if (text.length <= targetChunkChars) {
    acc.add(text, locale);
    return acc.finish();
  }
  // Pecah dengan mempertahankan pemisah baris kosong di blok
  // sebelumnya (segmen kalimat menyerap newline penutupnya — sama
  // seperti segmentasi utuh).
  const blocks = text.split(/(?<=\n[ \t]*\n)/);
  let buf = '';
  for (const block of blocks) {
    if (buf !== '' && buf.length + block.length > targetChunkChars) {
      acc.add(buf, locale);
      buf = '';
    }
    buf += block;
  }
  if (buf !== '') acc.add(buf, locale);
  return acc.finish();
}

// Waktu baca/bicara: detik mentah dari jumlah kata + wpm.
export function readingSeconds(words: number, wpm: number): number {
  if (words <= 0 || wpm <= 0) return 0;
  return (words / wpm) * 60;
}

// formatDuration: "±45 dtk", "±3 mnt", "±3 mnt 20 dtk", "±1 j 5 mnt".
export function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  if (s <= 0) return '0 dtk';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} j`);
  if (m > 0) parts.push(`${m} mnt`);
  if (sec > 0 && h === 0) parts.push(`${sec} dtk`);
  return parts.join(' ');
}
