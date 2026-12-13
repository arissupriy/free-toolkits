// Fondasi bersama Kategori 13 (Sprint KAR-1): render dokumen A4
// teks asli dengan pdf-lib (font standar, tanpa embed font) untuk
// cv-ats, generator-surat-resmi, dan sampul gabung-berkas-lamaran.
//
// Dua lapis: layoutA4() murni (model blok -> halaman berisi baris
// terposisi, pengukur teks terinjeksi sehingga terfixture di tes
// dan bisa dipakai pratinjau HTML), renderA4Pdf() menggambar hasil
// layout ke PDF. Teks hasil adalah teks asli yang terekstrak
// (syarat ATS), bukan gambar.
//
// Modul ini di-import DINAMIS oleh komponen tool — chunk pdf-lib
// hanya dimuat di halaman tool yang membutuhkannya.

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/** A4 dalam point PDF (210 x 297 mm). */
export const A4 = { width: 595.28, height: 841.89, margin: 56.7 } as const; // margin 20 mm

/** Warna tinta RGB 0..1 (template visual cv-ats; default hitam). */
export type A4Color = readonly [number, number, number];

export type A4Align = 'left' | 'center' | 'right' | 'justify';

export type A4Block =
  | { kind: 'heading'; text: string; size?: number; align?: A4Align; spaceBefore?: number; spaceAfter?: number; color?: A4Color; indent?: number }
  | { kind: 'paragraph'; text: string; size?: number; bold?: boolean; align?: A4Align; spaceBefore?: number; spaceAfter?: number; color?: A4Color; indent?: number }
  | { kind: 'spacer'; height: number }
  | { kind: 'rule'; spaceBefore?: number; spaceAfter?: number; color?: A4Color }
  // Gambar PNG (tanda tangan KAR-4): `src` data-URL untuk pratinjau
  // HTML, `png` bytes untuk PDF. sideBoxLabel menggambar kotak
  // putus-putus berlabel di kiri gambar (kotak meterai surat resmi).
  | { kind: 'image'; width: number; height: number; align?: 'left' | 'center' | 'right'; spaceBefore?: number; spaceAfter?: number; src?: string; png?: Uint8Array; sideBoxLabel?: string }
  // Kotak putus-putus berlabel (kotak meterai tanpa gambar tanda tangan).
  | { kind: 'box'; width: number; height: number; align?: 'left' | 'center' | 'right'; spaceBefore?: number; spaceAfter?: number; label: string };

export interface A4Line {
  text: string;
  /** Posisi kiri teks (pt dari tepi kiri halaman). */
  x: number;
  /** Baseline teks (pt dari tepi bawah halaman, koordinat PDF). */
  y: number;
  size: number;
  bold: boolean;
  /** Lebar teks terukur (pt) — untuk pratinjau. */
  width: number;
  color?: A4Color;
  /** Baris rata kanan-kiri (justify): spasi antar kata direnggangkan
   *  sampai targetWidth (pt). Baris terakhir paragraf tidak di-justify. */
  justify?: boolean;
  targetWidth?: number;
}

export interface A4PlacedImage {
  x: number; y: number; width: number; height: number;
  src?: string; png?: Uint8Array;
  /** Kotak meterai di kiri gambar (x/width pt), bila diminta. */
  sideBox?: { x: number; width: number; label: string };
}

export interface A4PlacedBox {
  x: number; y: number; width: number; height: number; label: string;
}

export interface A4Page {
  lines: A4Line[];
  /** Garis horizontal (rule) sebagai y dari tepi bawah (+ warna opsional). */
  rules: { y: number; color?: A4Color }[];
  images: A4PlacedImage[];
  boxes: A4PlacedBox[];
}

export interface A4LayoutOptions {
  /** Lebar teks dalam pt pada ukuran & ketebalan tertentu. */
  measure: (text: string, size: number, bold: boolean) => number;
  margin?: number;
  /** Pengali tinggi baris terhadap ukuran font. Default 1.45. */
  lineHeight?: number;
}

const DEFAULTS = {
  heading: { size: 14, spaceBefore: 14, spaceAfter: 6 },
  paragraph: { size: 11, spaceBefore: 0, spaceAfter: 6 },
  rule: { spaceBefore: 4, spaceAfter: 10 },
} as const;

/**
 * Font standar PDF hanya mendukung WinAnsi (Latin-1 + tanda baca
 * umum). Petakan tanda baca pintar ke padanan ASCII dan buang
 * karakter yang tidak terdukung (emoji dll) agar pdf-lib tidak
 * melempar error di tengah render.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2022]/g, ''); // • = WinAnsi 0x95
}

function wrapText(
  text: string,
  size: number,
  bold: boolean,
  maxWidth: number,
  measure: A4LayoutOptions['measure'],
): string[] {
  const lines: string[] = [];
  for (const rawLine of text.split('\n')) {
    const words = rawLine.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    const pushWord = (word: string) => {
      // Kata tunggal lebih lebar dari baris: pecah per karakter.
      while (measure(word, size, bold) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && measure(word.slice(0, cut), size, bold) > maxWidth) cut--;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      current = word;
    };
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate, size, bold) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = '';
        pushWord(word);
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

/** Susun blok menjadi halaman A4 berisi baris terposisi (murni). */
export function layoutA4(blocks: A4Block[], opts: A4LayoutOptions): A4Page[] {
  const margin = opts.margin ?? A4.margin;
  const lineHeight = opts.lineHeight ?? 1.45;
  const contentWidth = A4.width - 2 * margin;
  const top = A4.height - margin;
  const bottom = margin;

  const pages: A4Page[] = [{ lines: [], rules: [], images: [], boxes: [] }];
  let cursor = top; // y (dari bawah) untuk baseline berikutnya dihitung dari sini
  const page = () => pages[pages.length - 1];
  const newPage = () => {
    pages.push({ lines: [], rules: [], images: [], boxes: [] });
    cursor = top;
  };
  const alignX = (align: 'left' | 'center' | 'right', width: number) =>
    align === 'center' ? margin + (contentWidth - width) / 2
      : align === 'right' ? margin + contentWidth - width
        : margin;

  for (const block of blocks) {
    if (block.kind === 'spacer') {
      cursor -= block.height;
      if (cursor < bottom) newPage();
      continue;
    }
    if (block.kind === 'rule') {
      cursor -= block.spaceBefore ?? DEFAULTS.rule.spaceBefore;
      if (cursor < bottom) newPage();
      page().rules.push({ y: cursor, color: block.color });
      cursor -= block.spaceAfter ?? DEFAULTS.rule.spaceAfter;
      continue;
    }
    if (block.kind === 'image' || block.kind === 'box') {
      if (cursor < top) cursor -= block.spaceBefore ?? 0;
      if (cursor - block.height < bottom && (page().lines.length > 0 || page().images.length > 0)) newPage();
      cursor -= block.height;
      const x = alignX(block.align ?? 'left', block.width);
      if (block.kind === 'box') {
        page().boxes.push({ x, y: cursor, width: block.width, height: block.height, label: block.label });
      } else {
        const sideBox = block.sideBoxLabel
          ? { x: Math.max(margin, x - 78), width: 70, label: block.sideBoxLabel }
          : undefined;
        page().images.push({ x, y: cursor, width: block.width, height: block.height, src: block.src, png: block.png, sideBox });
      }
      cursor -= block.spaceAfter ?? 0;
      continue;
    }
    const d = DEFAULTS[block.kind];
    const size = block.size ?? d.size;
    const bold = block.kind === 'heading' ? true : (block.bold ?? false);
    const align = block.align ?? 'left';
    const text = sanitizeWinAnsi(block.text);
    const indent = block.indent ?? 0;
    const wrapped = wrapText(text, size, bold, contentWidth - indent, opts.measure);
    // spaceBefore tidak berlaku di puncak halaman.
    if (cursor < top) cursor -= block.spaceBefore ?? d.spaceBefore;
    wrapped.forEach((lineText, li) => {
      const lh = size * lineHeight;
      if (cursor - lh < bottom && page().lines.length > 0) newPage();
      cursor -= lh;
      const width = opts.measure(lineText, size, bold);
      const x =
        align === 'center'
          ? margin + indent + (contentWidth - indent - width) / 2
          : align === 'right'
            ? margin + contentWidth - width
            : margin + indent;
      // Justify: semua baris kecuali baris terakhir paragraf, dan
      // hanya bila ada minimal dua kata untuk direnggangkan.
      const justify = align === 'justify' && li < wrapped.length - 1 && lineText.includes(' ');
      // Baseline: turunkan dari puncak kotak baris sebesar ascent ~0.8em.
      page().lines.push({
        text: lineText, x, y: cursor + lh - size * 0.8, size, bold, width, color: block.color,
        ...(justify ? { justify: true, targetWidth: contentWidth - indent } : {}),
      });
    });
    cursor -= block.spaceAfter ?? d.spaceAfter;
  }
  return pages;
}

export interface RenderA4Options {
  fontFamily?: 'helvetica' | 'times';
  margin?: number;
  lineHeight?: number;
  /** Nomor halaman "n / total" di tengah kaki halaman. */
  pageNumbers?: boolean;
  title?: string;
}

/** Render blok menjadi PDF A4 teks asli (bytes). */
export async function renderA4Pdf(blocks: A4Block[], opts: RenderA4Options = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  if (opts.title) doc.setTitle(sanitizeWinAnsi(opts.title));
  const family = opts.fontFamily ?? 'helvetica';
  const regular = await doc.embedFont(family === 'times' ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
  const bold = await doc.embedFont(family === 'times' ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
  const margin = opts.margin ?? A4.margin;
  const pages = layoutA4(blocks, {
    margin,
    lineHeight: opts.lineHeight,
    measure: (text, size, isBold) => (isBold ? bold : regular).widthOfTextAtSize(text, size),
  });
  const ink = rgb(0.09, 0.09, 0.11);
  const drawBox = (page: ReturnType<typeof doc.addPage>, x: number, y: number, width: number, height: number, label: string) => {
    page.drawRectangle({
      x, y, width, height, borderWidth: 0.7, borderColor: rgb(0.45, 0.45, 0.5),
      borderDashArray: [4, 3],
    });
    const labelLines = sanitizeWinAnsi(label).split('\n');
    labelLines.forEach((text, li) => {
      const size = 7.5;
      page.drawText(text, {
        x: x + (width - regular.widthOfTextAtSize(text, size)) / 2,
        y: y + height / 2 + (labelLines.length - 1 - li) * 10 - 3,
        size, font: regular, color: rgb(0.4, 0.4, 0.45),
      });
    });
  };
  for (let i = 0; i < pages.length; i++) {
    const layout = pages[i];
    const page = doc.addPage([A4.width, A4.height]);
    for (const rule of layout.rules) {
      page.drawLine({ start: { x: margin, y: rule.y }, end: { x: A4.width - margin, y: rule.y }, thickness: 0.7, color: rule.color ? rgb(...rule.color) : ink });
    }
    for (const box of layout.boxes) drawBox(page, box.x, box.y, box.width, box.height, box.label);
    for (const image of layout.images) {
      if (image.sideBox) drawBox(page, image.sideBox.x, image.y, image.sideBox.width, image.height, image.sideBox.label);
      if (image.png) {
        const embedded = await doc.embedPng(image.png);
        page.drawImage(embedded, { x: image.x, y: image.y, width: image.width, height: image.height });
      }
    }
    for (const line of layout.lines) {
      if (!line.text) continue;
      const font = line.bold ? bold : regular;
      const color = line.color ? rgb(...line.color) : ink;
      if (line.justify && line.targetWidth) {
        // Rata kanan-kiri: gambar per kata dengan spasi direnggangkan
        // merata sampai tepi kanan (pdf-lib tanpa wordSpacing).
        const words = line.text.split(' ');
        const natural = font.widthOfTextAtSize(line.text, line.size);
        const extra = Math.max(0, line.targetWidth - natural) / Math.max(1, words.length - 1);
        let x = line.x;
        for (const word of words) {
          page.drawText(word, { x, y: line.y, size: line.size, font, color });
          x += font.widthOfTextAtSize(word, line.size) + font.widthOfTextAtSize(' ', line.size) + extra;
        }
      } else {
        page.drawText(line.text, { x: line.x, y: line.y, size: line.size, font, color });
      }
    }
    if (opts.pageNumbers) {
      const label = `${i + 1} / ${pages.length}`;
      page.drawText(label, {
        x: (A4.width - regular.widthOfTextAtSize(label, 9)) / 2,
        y: margin / 2,
        size: 9,
        font: regular,
        color: rgb(0.4, 0.4, 0.45),
      });
    }
  }
  return doc.save();
}

/**
 * Pengukur teks perkiraan untuk pratinjau (lebar karakter Helvetica/
 * Times rata-rata). PDF memakai metrik font persis pdf-lib; perkiraan
 * ini sedikit konservatif (lebih lebar) agar indikator halaman tidak
 * menjanjikan lebih ringkas dari hasil PDF. (Dipindah dari cv-ats
 * KAR-4 agar generator-surat-resmi memakai fondasi yang sama.)
 */
export function approxMeasure(text: string, size: number, bold: boolean): number {
  let em = 0;
  for (const ch of text) {
    if (ch === ' ') em += 0.278;
    else if ('ilj.,:;!|\''.includes(ch)) em += 0.30;
    else if ('mwMW'.includes(ch)) em += 0.88;
    else if (ch >= 'A' && ch <= 'Z') em += 0.68;
    else if (ch >= '0' && ch <= '9') em += 0.556;
    else if ('•-–—/()'.includes(ch)) em += 0.38;
    else em += 0.52;
  }
  return em * size * (bold ? 1.03 : 1);
}

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
/** Tanggal format Indonesia: "12 Desember 2026". */
export function indonesianDate(d: Date): string {
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}
