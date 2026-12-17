// pdf-pro.ts — mesin PDF Atur Halaman Pro (Wave B2, Jellykit §5.9):
// N-up, interleave hasil scan depan-belakang, crop/resize/margin,
// header-footer + nomor halaman + Bates, flatten form. pdf-lib
// diimpor statis di modul ini — komponen WAJIB mengimpor modul ini
// secara dinamis agar chunk pdf-lib hanya termuat saat dipakai
// (pola pdflib-engine). Rencana murni (layout/urutan/label) terpisah
// dari operasi agar bisa difixture tanpa berkas.
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PdfJobError } from './pdf-pipeline/types.ts';

export const PDF_PRO_MAX_BYTES = 100 * 1024 * 1024;
export const PDF_PRO_MAX_PAGES = 500;
export const NUP_OPTIONS = [2, 4, 6, 9] as const;
export type NUp = (typeof NUP_OPTIONS)[number];

export const PAPER_PT: Record<string, [number, number]> = {
  A4: [595.28, 841.89],
  A5: [419.53, 595.28],
  Letter: [612, 792],
  Legal: [612, 1008],
};

/** Grid N-up: 2=1×2 (landscape), 4=2×2, 6=2×3, 9=3×3. */
export function nupGrid(perSheet: number): { cols: number; rows: number } {
  switch (perSheet) {
    case 2: return { cols: 2, rows: 1 };
    case 4: return { cols: 2, rows: 2 };
    case 6: return { cols: 3, rows: 2 };
    case 9: return { cols: 3, rows: 3 };
    default: throw new PdfJobError('PAGE_RANGE_INVALID', `N-up hanya mendukung 2, 4, 6, atau 9 halaman per lembar (diterima ${perSheet}).`);
  }
}

export function nupSheetCount(pageCount: number, perSheet: number): number {
  nupGrid(perSheet);
  return Math.ceil(Math.max(0, pageCount) / perSheet);
}

export interface InterleaveStep { source: 'depan' | 'belakang'; index: number }

/**
 * Urutan interleave scan dua sisi: depan 1, belakang 1, depan 2, …
 * Hasil scan sisi belakang lazim terbalik (halaman terakhir di atas)
 * sehingga `belakangTerbalik` membalik urutannya lebih dulu. Sisa
 * halaman dari sisi yang lebih panjang ditempel di akhir apa adanya.
 */
export function interleaveOrder(depan: number, belakang: number, belakangTerbalik = true): InterleaveStep[] {
  const backIdx = Array.from({ length: belakang }, (_, i) => (belakangTerbalik ? belakang - 1 - i : i));
  const out: InterleaveStep[] = [];
  const n = Math.max(depan, belakang);
  for (let i = 0; i < n; i++) {
    if (i < depan) out.push({ source: 'depan', index: i });
    if (i < belakang) out.push({ source: 'belakang', index: backIdx[i] });
  }
  return out;
}

/** Label Bates: prefix + nomor ber-padding, mis. ABC-000123. */
export function batesLabel(prefix: string, start: number, digits: number, offset: number): string {
  const d = Math.min(10, Math.max(1, Math.floor(digits) || 6));
  const n = Math.max(0, Math.floor(start) || 0) + offset;
  return `${prefix}${String(n).padStart(d, '0')}`;
}

/** Templat header/footer: {page} {pages} {date} {file}. */
export function stampText(template: string, page: number, pages: number, date = '', file = ''): string {
  return template
    .replaceAll('{page}', String(page))
    .replaceAll('{pages}', String(pages))
    .replaceAll('{date}', date)
    .replaceAll('{file}', file);
}

export interface CropBox { x: number; y: number; width: number; height: number }

/** Kotak crop dari margin mm tiap sisi (dijepit agar tak negatif). */
export function cropBoxFromMargins(pageW: number, pageH: number, marginMm: number): CropBox {
  const m = Math.max(0, marginMm) * 72 / 25.4;
  const mx = Math.min(m, pageW / 2 - 1);
  const my = Math.min(m, pageH / 2 - 1);
  return { x: mx, y: my, width: pageW - 2 * mx, height: pageH - 2 * my };
}

async function load(data: ArrayBuffer, label: string): Promise<PDFDocument> {
  if (data.byteLength > PDF_PRO_MAX_BYTES) {
    throw new PdfJobError('INVALID_PDF', `${label} ${(data.byteLength / 1048576).toFixed(0)} MB melebihi batas 100 MB tool ini.`);
  }
  try {
    const doc = await PDFDocument.load(data.slice(0));
    if (doc.getPageCount() > PDF_PRO_MAX_PAGES) {
      throw new PdfJobError('INVALID_PDF', `${label} memiliki ${doc.getPageCount()} halaman, melebihi batas ${PDF_PRO_MAX_PAGES} halaman tool ini.`);
    }
    return doc;
  } catch (e) {
    if (e instanceof PdfJobError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    if (/encrypt/i.test(msg)) throw new PdfJobError('PASSWORD_REQUIRED', `${label} dilindungi sandi dan belum dapat diproses tool ini.`);
    throw new PdfJobError('INVALID_PDF', `${label} bukan PDF yang valid atau rusak.`);
  }
}

const toBuffer = (u8: Uint8Array): ArrayBuffer =>
  u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

export interface PdfProResult { buffer: ArrayBuffer; pages: number; note?: string }

/** N-up: beberapa halaman sumber per lembar kertas, urutan baca kiri→kanan, atas→bawah. */
export async function nUpPdf(data: ArrayBuffer, perSheet: number, paper = 'A4', marginPt = 24): Promise<PdfProResult> {
  const { cols, rows } = nupGrid(perSheet);
  const src = await load(data, 'File');
  const out = await PDFDocument.create();
  const [pw, ph] = PAPER_PT[paper] ?? PAPER_PT.A4;
  // 2-up lazim landscape; grid lain portrait.
  const [sheetW, sheetH] = perSheet === 2 ? [ph, pw] : [pw, ph];
  const cellW = (sheetW - marginPt * 2) / cols;
  const cellH = (sheetH - marginPt * 2) / rows;
  const embedded = await out.embedPdf(src, src.getPageIndices());
  for (let s = 0; s < embedded.length; s += perSheet) {
    const page = out.addPage([sheetW, sheetH]);
    for (let i = 0; i < perSheet && s + i < embedded.length; i++) {
      const ep = embedded[s + i];
      const scale = Math.min(cellW / ep.width, cellH / ep.height);
      const w = ep.width * scale;
      const h = ep.height * scale;
      const col = i % cols;
      const row = Math.floor(i / cols);
      page.drawPage(ep, {
        x: marginPt + col * cellW + (cellW - w) / 2,
        y: sheetH - marginPt - (row + 1) * cellH + (cellH - h) / 2,
        width: w, height: h,
      });
    }
  }
  return { buffer: toBuffer(await out.save()), pages: out.getPageCount() };
}

/** Interleave dua PDF hasil scan sisi depan & belakang. */
export async function interleavePdfs(depan: ArrayBuffer, belakang: ArrayBuffer, belakangTerbalik = true): Promise<PdfProResult> {
  const a = await load(depan, 'File depan');
  const b = await load(belakang, 'File belakang');
  const order = interleaveOrder(a.getPageCount(), b.getPageCount(), belakangTerbalik);
  const out = await PDFDocument.create();
  const copiedA = await out.copyPages(a, a.getPageIndices());
  const copiedB = await out.copyPages(b, b.getPageIndices());
  for (const step of order) out.addPage(step.source === 'depan' ? copiedA[step.index] : copiedB[step.index]);
  const selisih = Math.abs(a.getPageCount() - b.getPageCount());
  return {
    buffer: toBuffer(await out.save()), pages: out.getPageCount(),
    note: selisih ? `Jumlah halaman depan (${a.getPageCount()}) dan belakang (${b.getPageCount()}) berbeda — sisa ${selisih} halaman ditempel di akhir.` : undefined,
  };
}

export interface CropResizeOptions {
  marginMm: number;
  /** Kertas tujuan; kosong = ukuran asal (crop saja). */
  paper?: string;
  /** Skala isi saat resize: 'fit' muat utuh, 'fill' penuhi (bisa terpotong). */
  mode?: 'fit' | 'fill';
}

/** Crop margin semua halaman, opsional resize ke kertas lain via embed. */
export async function cropResizePdf(data: ArrayBuffer, opts: CropResizeOptions): Promise<PdfProResult> {
  const src = await load(data, 'File');
  if (!opts.paper) {
    for (const page of src.getPages()) {
      const { width, height } = page.getSize();
      const box = cropBoxFromMargins(width, height, opts.marginMm);
      page.setCropBox(box.x, box.y, box.width, box.height);
      page.setMediaBox(box.x, box.y, box.width, box.height);
    }
    return { buffer: toBuffer(await src.save()), pages: src.getPageCount(), note: 'Crop adalah kotak tampil (crop/media box) — isi di luar kotak tidak dihapus permanen dari berkas.' };
  }
  const [tw, th] = PAPER_PT[opts.paper] ?? PAPER_PT.A4;
  const out = await PDFDocument.create();
  const embedded = await out.embedPdf(src, src.getPageIndices());
  const m = Math.max(0, opts.marginMm) * 72 / 25.4;
  for (const ep of embedded) {
    const landscape = ep.width > ep.height;
    const [sheetW, sheetH] = landscape ? [th, tw] : [tw, th];
    const page = out.addPage([sheetW, sheetH]);
    const availW = sheetW - 2 * m;
    const availH = sheetH - 2 * m;
    const scale = opts.mode === 'fill'
      ? Math.max(availW / ep.width, availH / ep.height)
      : Math.min(availW / ep.width, availH / ep.height);
    const w = ep.width * scale;
    const h = ep.height * scale;
    page.drawPage(ep, { x: (sheetW - w) / 2, y: (sheetH - h) / 2, width: w, height: h });
  }
  return { buffer: toBuffer(await out.save()), pages: out.getPageCount() };
}

export interface StampOptions {
  header?: string;
  footer?: string;
  pageNumbers?: boolean;
  batesPrefix?: string;
  batesStart?: number;
  batesDigits?: number;
  fontSize?: number;
  fileName?: string;
}

/** Header/footer/nomor/Bates di margin halaman (Helvetica standar). */
export async function stampPdf(data: ArrayBuffer, opts: StampOptions): Promise<PdfProResult> {
  const doc = await load(data, 'File');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.min(24, Math.max(6, opts.fontSize ?? 9));
  const pages = doc.getPages();
  const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const color = rgb(0.25, 0.25, 0.3);
  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    const draw = (text: string, x: number, y: number) => {
      if (text) page.drawText(text, { x, y, size, font, color });
    };
    const centered = (text: string, y: number) => draw(text, (width - font.widthOfTextAtSize(text, size)) / 2, y);
    if (opts.header) centered(stampText(opts.header, i + 1, pages.length, date, opts.fileName ?? ''), height - 28);
    if (opts.footer) centered(stampText(opts.footer, i + 1, pages.length, date, opts.fileName ?? ''), 20);
    if (opts.pageNumbers) centered(`${i + 1} / ${pages.length}`, opts.footer ? 34 : 20);
    if (opts.batesPrefix !== undefined && opts.batesPrefix !== '') {
      const label = batesLabel(opts.batesPrefix, opts.batesStart ?? 1, opts.batesDigits ?? 6, i);
      draw(label, width - 36 - font.widthOfTextAtSize(label, size), 20);
    }
  });
  return { buffer: toBuffer(await doc.save()), pages: pages.length };
}

/**
 * Flatten form AcroForm: nilai field menjadi isi halaman permanen.
 * Jujur: PDF tanpa form dikembalikan apa adanya dengan catatan;
 * XFA tidak didukung pdf-lib dan dinyatakan.
 */
export async function flattenPdf(data: ArrayBuffer): Promise<PdfProResult> {
  const doc = await load(data, 'File');
  const form = doc.getForm();
  const fields = form.getFields();
  if (!fields.length) {
    return { buffer: toBuffer(await doc.save()), pages: doc.getPageCount(), note: 'PDF ini tidak memiliki field form AcroForm — berkas dikembalikan apa adanya. Form XFA tidak didukung.' };
  }
  form.flatten();
  return { buffer: toBuffer(await doc.save()), pages: doc.getPageCount(), note: `${fields.length} field form di-flatten menjadi isi halaman permanen.` };
}
