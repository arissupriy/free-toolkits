// Engine pdf-lib untuk operasi halaman PDF (keputusan hybrid 2026-12-05):
// merge, split, images-to-pdf, rotate-reorder, delete-pages. Modul ini
// di-import DINAMIS oleh komponen tool — chunk pdf-lib (~0,4 MB) hanya
// dimuat di halaman tool PDF saat dibutuhkan, tidak pernah di beranda/
// katalog. Berjalan identik di browser dan Node (untuk unit test).
import { PDFDocument, StandardFonts, degrees, rgb, type RGB } from 'pdf-lib';
import { PdfJobError } from './types.ts';

export interface NamedBuffer {
  name: string;
  buffer: ArrayBuffer;
}

export interface SplitOptions {
  mode: 'span' | 'ranges';
  span?: number;
  ranges?: string;
}

export interface ImagesOptions {
  /** "fit" atau nama kertas: A4 | A5 | Letter | Legal. */
  pageSize?: string;
  /** auto | portrait | landscape (ukuran kertas saja). */
  orientation?: string;
  /** DPI untuk mode fit: titik = piksel * 72 / DPI. */
  dpi?: number;
}

function isEncryptedError(e: unknown): boolean {
  const name = (e as { name?: string })?.name ?? '';
  const msg = e instanceof Error ? e.message : String(e);
  return /encrypt/i.test(name) || /encrypt/i.test(msg);
}

async function loadPdf(data: ArrayBuffer, label: string): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(data.slice(0));
  } catch (e) {
    if (isEncryptedError(e)) {
      throw new PdfJobError('PASSWORD_REQUIRED', `${label} dilindungi sandi dan belum dapat diproses oleh tool ini.`);
    }
    throw new PdfJobError('INVALID_PDF', `${label} bukan PDF yang valid atau rusak.`);
  }
}

function toBuffer(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

function baseNoExt(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name;
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}

/** Jumlah halaman satu PDF (untuk meta/validasi). */
export async function pdfPageCount(data: ArrayBuffer): Promise<number> {
  const doc = await loadPdf(data, 'File');
  return doc.getPageCount();
}

/** #21 Merge: gabungkan >= 2 PDF, urutan mengikuti urutan file. */
export async function mergePdfs(files: NamedBuffer[]): Promise<{ buffer: ArrayBuffer; pages: number }> {
  if (files.length < 2) throw new PdfJobError('INVALID_PDF', 'Merge membutuhkan minimal 2 file PDF.');
  const out = await PDFDocument.create();
  for (const f of files) {
    const src = await loadPdf(f.buffer, f.name);
    const pages = await out.copyPages(src, src.getPageIndices());
    for (const p of pages) out.addPage(p);
  }
  return { buffer: toBuffer(await out.save()), pages: out.getPageCount() };
}

function parseRanges(spec: string, pageCount: number): Array<[number, number]> {
  const invalid = () => new PdfJobError(
    'PAGE_RANGE_INVALID',
    `Rentang halaman tidak valid. Dokumen memiliki ${pageCount} halaman; contoh format: 1-3,5,8.`,
  );
  const ranges: Array<[number, number]> = [];
  for (const raw of spec.split(',')) {
    const tok = raw.trim();
    if (!tok) throw invalid();
    if (tok.includes('-')) {
      const [a, b] = tok.split('-', 2).map((s) => Number(s.trim()));
      if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || b < a || b > pageCount) throw invalid();
      ranges.push([a, b]);
    } else {
      const n = Number(tok);
      if (!Number.isInteger(n) || n < 1 || n > pageCount) throw invalid();
      ranges.push([n, n]);
    }
  }
  if (!ranges.length) throw invalid();
  return ranges;
}

/** #22 Split: mode span (per N halaman) atau ranges (satu output per rentang). */
export async function splitPdf(
  file: NamedBuffer,
  opts: SplitOptions,
): Promise<{ parts: Array<{ filename: string; buffer: ArrayBuffer }>; pages: number }> {
  const src = await loadPdf(file.buffer, file.name);
  const total = src.getPageCount();
  const base = baseNoExt(file.name);
  let spans: Array<[number, number]>;
  if (opts.mode === 'ranges') {
    spans = parseRanges(opts.ranges ?? '', total);
  } else {
    const span = opts.span ?? 1;
    if (!Number.isInteger(span) || span < 1) {
      throw new PdfJobError('PAGE_RANGE_INVALID', 'Jumlah halaman per bagian harus minimal 1.');
    }
    spans = [];
    for (let from = 1; from <= total; from += span) spans.push([from, Math.min(total, from + span - 1)]);
  }
  const parts: Array<{ filename: string; buffer: ArrayBuffer }> = [];
  for (const [from, thru] of spans) {
    const doc = await PDFDocument.create();
    const indices = Array.from({ length: thru - from + 1 }, (_, i) => from - 1 + i);
    const pages = await doc.copyPages(src, indices);
    for (const p of pages) doc.addPage(p);
    const label = opts.mode === 'ranges'
      ? (from === thru ? `${from}` : `${from}-${thru}`)
      : (from === thru ? `${from}` : `${from}-${thru}`);
    parts.push({ filename: `${base}-hal${label}.pdf`, buffer: toBuffer(await doc.save()) });
  }
  return { parts, pages: total };
}

export interface RotateReorderOptions {
  /** Nomor halaman asal (1-based) dalam urutan baru. */
  order: number[];
  /** Delta rotasi per nomor halaman asal (derajat, kelipatan 90). */
  rotations?: Record<number, number>;
}

function normDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

/** #24 Rotate & Reorder: susun ulang halaman via copyPages dalam urutan
 * pilihan pengguna, lalu terapkan rotasi kumulatif (rotasi bawaan halaman
 * + delta dari UI) via setRotation. */
export async function rotateReorderPdf(
  file: NamedBuffer,
  opts: RotateReorderOptions,
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  const src = await loadPdf(file.buffer, file.name);
  const total = src.getPageCount();
  if (!opts.order.length || opts.order.some((n) => !Number.isInteger(n) || n < 1 || n > total)) {
    throw new PdfJobError('PAGE_RANGE_INVALID', `Urutan halaman tidak valid untuk dokumen ${total} halaman.`);
  }
  if (new Set(opts.order).size !== opts.order.length) {
    throw new PdfJobError('PAGE_RANGE_INVALID', 'Urutan halaman mengandung duplikat.');
  }
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, opts.order.map((n) => n - 1));
  copied.forEach((page, i) => {
    out.addPage(page);
    const delta = opts.rotations?.[opts.order[i]] ?? 0;
    if (delta) page.setRotation(degrees(normDeg(page.getRotation().angle + delta)));
  });
  return { buffer: toBuffer(await out.save()), pages: out.getPageCount() };
}

/** #25 Delete Pages: hapus halaman yang ditandai (1-based). Menolak dengan
 * ALL_PAGES_DELETED bila semua halaman ditandai — PDF kosong tidak pernah
 * dihasilkan. removePage dipanggil dari indeks terbesar agar indeks lain
 * tidak bergeser. */
export async function deletePdfPages(
  file: NamedBuffer,
  pagesToDelete: number[],
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  const doc = await loadPdf(file.buffer, file.name);
  const total = doc.getPageCount();
  const marked = [...new Set(pagesToDelete)];
  if (marked.some((n) => !Number.isInteger(n) || n < 1 || n > total)) {
    throw new PdfJobError('PAGE_RANGE_INVALID', `Nomor halaman di luar jangkauan 1–${total}.`);
  }
  if (marked.length >= total) {
    throw new PdfJobError(
      'ALL_PAGES_DELETED',
      'Semua halaman ditandai untuk dihapus — sebuah PDF harus memiliki minimal 1 halaman. Sisakan setidaknya satu halaman.',
    );
  }
  for (const n of marked.sort((a, b) => b - a)) doc.removePage(n - 1);
  return { buffer: toBuffer(await doc.save()), pages: doc.getPageCount() };
}

function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new PdfJobError('PAGE_RANGE_INVALID', `Warna tidak valid: ${hex}`);
  const n = parseInt(m[1], 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function clampOpacity(v: number): number {
  if (!Number.isFinite(v)) return 0.35;
  return Math.min(1, Math.max(0.05, v));
}

export interface WatermarkOptions {
  kind: 'text' | 'image';
  /** Teks watermark (kind=text). */
  text?: string;
  /** Ukuran font teks dalam pt (kind=text). */
  fontSize?: number;
  /** Warna teks hex #rrggbb (kind=text). */
  colorHex?: string;
  /** Sudut teks dalam derajat; diagonal klasik -45 (kind=text). */
  rotationDeg?: number;
  /** Gambar logo PNG/JPG (kind=image). */
  image?: NamedBuffer;
  /** Lebar logo sebagai persen lebar halaman (kind=image). */
  scalePct?: number;
  /** 0.05..1 — nilai di luar rentang di-clamp. */
  opacity: number;
  /** all = semua halaman, first = halaman pertama saja. */
  scope: 'all' | 'first';
}

/** #28 Watermark: cap teks diagonal/tegak atau logo gambar di tengah
 * halaman, digambar DI ATAS konten (onTop) dengan opacity pilihan. */
export async function watermarkPdf(
  file: NamedBuffer,
  opts: WatermarkOptions,
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  const doc = await loadPdf(file.buffer, file.name);
  const opacity = clampOpacity(opts.opacity);
  const total = doc.getPageCount();
  const targets = opts.scope === 'first' ? doc.getPages().slice(0, 1) : doc.getPages();

  if (opts.kind === 'text') {
    const text = (opts.text ?? '').trim();
    if (!text) throw new PdfJobError('PAGE_RANGE_INVALID', 'Isi teks watermark terlebih dahulu.');
    const size = opts.fontSize && opts.fontSize > 0 ? opts.fontSize : 48;
    const color = hexToRgb(opts.colorHex ?? '#808080');
    const rot = normDeg(opts.rotationDeg ?? -45);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const textWidth = font.widthOfTextAtSize(text, size);
    for (const page of targets) {
      const { width, height } = page.getSize();
      page.drawText(text, {
        x: width / 2 - textWidth / 2,
        y: height / 2 - size * 0.35,
        size,
        font,
        color,
        opacity,
        rotate: degrees(rot),
      });
    }
  } else {
    if (!opts.image) throw new PdfJobError('PAGE_RANGE_INVALID', 'Pilih gambar logo untuk watermark.');
    const bytes = new Uint8Array(opts.image.buffer);
    let img;
    try {
      if (bytes[0] === 0xff && bytes[1] === 0xd8) img = await doc.embedJpg(bytes);
      else if (bytes[0] === 0x89 && bytes[1] === 0x50) img = await doc.embedPng(bytes);
      else throw new Error('unknown image signature');
    } catch {
      throw new PdfJobError('INVALID_PDF', `${opts.image.name}: format gambar tidak didukung (pakai JPG/PNG).`);
    }
    const scalePct = opts.scalePct && opts.scalePct > 0 ? Math.min(100, opts.scalePct) : 40;
    for (const page of targets) {
      const { width, height } = page.getSize();
      const w = (width * scalePct) / 100;
      const h = (w / img.width) * img.height;
      page.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity });
    }
  }
  return { buffer: toBuffer(await doc.save()), pages: total };
}

export interface PageNumberOptions {
  /** n = "1", n-of-N = "1 / 3", halaman = "Halaman 1 dari 3". */
  format: 'n' | 'n-of-N' | 'halaman';
  /** Posisi: t/b (atas/bawah) + l/c/r (kiri/tengah/kanan). */
  position: 'bl' | 'bc' | 'br' | 'tl' | 'tc' | 'tr';
  fontSize: number;
  /** Jarak dari tepi halaman (pt). */
  margin: number;
  /** Angka yang tercetak di halaman bernomor pertama. */
  startAt: number;
  /** Halaman pertama tidak diberi nomor (dan tidak dihitung). */
  skipFirst: boolean;
}

export function pageNumberLabel(opts: PageNumberOptions, display: number, total: number): string {
  if (opts.format === 'n-of-N') return `${display} / ${total}`;
  if (opts.format === 'halaman') return `Halaman ${display} dari ${total}`;
  return `${display}`;
}

/** #29 Page Numbering: nomor halaman teks (Helvetica) di salah satu dari
 * 6 posisi; halaman pertama dapat dilewati tanpa menggeser penomoran. */
export async function addPageNumbers(
  file: NamedBuffer,
  opts: PageNumberOptions,
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  const doc = await loadPdf(file.buffer, file.name);
  const total = doc.getPageCount();
  const size = opts.fontSize > 0 ? opts.fontSize : 10;
  const margin = opts.margin >= 0 ? opts.margin : 36;
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  for (let i = 0; i < pages.length; i++) {
    if (opts.skipFirst && i === 0) continue;
    const display = opts.startAt + (opts.skipFirst ? i - 1 : i);
    const label = pageNumberLabel(opts, display, total);
    const page = pages[i];
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(label, size);
    const horiz = opts.position[1];
    const x = horiz === 'l' ? margin : horiz === 'r' ? width - margin - tw : (width - tw) / 2;
    const y = opts.position[0] === 't' ? height - margin - size : margin;
    page.drawText(label, { x, y, size, font, color: rgb(0.25, 0.25, 0.25) });
  }
  return { buffer: toBuffer(await doc.save()), pages: total };
}

export interface PdfMetadata {
  title?: string;
  author?: string;
  subject?: string;
  /** Kata kunci sebagai satu string (dipisah koma saat ditulis). */
  keywords?: string;
  creator?: string;
  producer?: string;
  /** ISO 8601 bila tanggal tersedia. */
  creationDate?: string;
  modificationDate?: string;
  pages: number;
}

export interface PdfMetadataEdits {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
}

/** #32 Metadata (baca): field InfoDict standar lewat pdf-lib. */
export async function readPdfMetadata(data: ArrayBuffer): Promise<PdfMetadata> {
  const doc = await loadPdf(data, 'File');
  const iso = (d?: Date) => (d ? d.toISOString() : undefined);
  return {
    title: doc.getTitle(),
    author: doc.getAuthor(),
    subject: doc.getSubject(),
    keywords: doc.getKeywords(),
    creator: doc.getCreator(),
    producer: doc.getProducer(),
    creationDate: iso(doc.getCreationDate()),
    modificationDate: iso(doc.getModificationDate()),
    pages: doc.getPageCount(),
  };
}

/** #32 Metadata (tulis): perbarui field yang bisa disunting; string kosong
 * membersihkan field. Tanggal modifikasi diperbarui ke waktu simpan. */
export async function writePdfMetadata(
  file: NamedBuffer,
  edits: PdfMetadataEdits,
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  const doc = await loadPdf(file.buffer, file.name);
  doc.setTitle(edits.title);
  doc.setAuthor(edits.author);
  doc.setSubject(edits.subject);
  doc.setCreator(edits.creator);
  doc.setKeywords(edits.keywords.split(',').map((s) => s.trim()).filter(Boolean));
  doc.setModificationDate(new Date());
  return { buffer: toBuffer(await doc.save()), pages: doc.getPageCount() };
}

const PAPER: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
};

/** #26 Images to PDF: satu halaman per gambar (JPG/PNG; format lain harus
 * dikonversi pemanggil via Canvas dulu). */
export async function imagesToPdf(
  images: NamedBuffer[],
  opts: ImagesOptions = {},
): Promise<{ buffer: ArrayBuffer; pages: number }> {
  if (!images.length) throw new PdfJobError('INVALID_PDF', 'Pilih minimal 1 gambar.');
  const dpi = opts.dpi && opts.dpi > 0 ? opts.dpi : 96;
  const pageSize = (opts.pageSize ?? 'fit').trim() || 'fit';
  const orientation = opts.orientation ?? 'auto';
  const doc = await PDFDocument.create();
  for (const f of images) {
    const bytes = new Uint8Array(f.buffer);
    let img;
    try {
      if (bytes[0] === 0xff && bytes[1] === 0xd8) img = await doc.embedJpg(bytes);
      else if (bytes[0] === 0x89 && bytes[1] === 0x50) img = await doc.embedPng(bytes);
      else throw new Error('unknown image signature');
    } catch {
      throw new PdfJobError('INVALID_PDF', `${f.name}: format gambar tidak didukung (pakai JPG/PNG).`);
    }
    let pageW: number, pageH: number;
    if (pageSize === 'fit') {
      pageW = (img.width * 72) / dpi;
      pageH = (img.height * 72) / dpi;
      const page = doc.addPage([pageW, pageH]);
      page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
    } else {
      const paper = PAPER[pageSize];
      if (!paper) throw new PdfJobError('PAGE_RANGE_INVALID', `Ukuran kertas tidak dikenal: ${pageSize}`);
      [pageW, pageH] = paper;
      if (orientation === 'landscape' && pageW < pageH) [pageW, pageH] = [pageH, pageW];
      else if (orientation === 'auto' && (img.width > img.height) !== (pageW > pageH)) [pageW, pageH] = [pageH, pageW];
      const page = doc.addPage([pageW, pageH]);
      const scaled = img.scaleToFit(pageW, pageH);
      page.drawImage(img, {
        x: (pageW - scaled.width) / 2,
        y: (pageH - scaled.height) / 2,
        width: scaled.width,
        height: scaled.height,
      });
    }
  }
  return { buffer: toBuffer(await doc.save()), pages: doc.getPageCount() };
}
