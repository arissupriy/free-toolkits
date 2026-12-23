// Gabung Berkas Lamaran (Sprint KAR-5, spec §2.6): model meja susun
// + perakitan PDF pdf-lib (salin halaman, gambar jadi halaman A4
// bermargin berlabel, sampul + daftar isi dari fondasi A4 KAR-1).
// Urutan saran adalah kebiasaan umum, bukan aturan instansi —
// pengumuman resmi menang. PDF terenkripsi/rusak dinyatakan jujur
// per berkas, tidak membatalkan berkas lain. Zero-upload: modul ini
// di-import dinamis oleh komponen, chunk hanya di halaman tool ini.

import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { A4, approxMeasure, layoutA4, renderA4Pdf, sanitizeWinAnsi, type A4Block } from './a4.ts';

export type DocKind =
  | 'surat-lamaran' | 'cv' | 'ijazah' | 'transkrip'
  | 'ktp' | 'pas-foto' | 'sertifikat' | 'lainnya';

export interface DocKindInfo { id: DocKind; label: string; rank: number }

/** Jenis dokumen + urutan saran spec §2.6 (surat → CV → ijazah →
 *  transkrip → KTP → pas foto → sertifikat → lainnya). */
export const DOC_KINDS: DocKindInfo[] = [
  { id: 'surat-lamaran', label: 'Surat Lamaran', rank: 0 },
  { id: 'cv', label: 'CV', rank: 1 },
  { id: 'ijazah', label: 'Ijazah', rank: 2 },
  { id: 'transkrip', label: 'Transkrip', rank: 3 },
  { id: 'ktp', label: 'KTP', rank: 4 },
  { id: 'pas-foto', label: 'Pas Foto', rank: 5 },
  { id: 'sertifikat', label: 'Sertifikat', rank: 6 },
  { id: 'lainnya', label: 'Lainnya', rank: 7 },
];

export function kindLabel(kind: DocKind): string {
  return DOC_KINDS.find((k) => k.id === kind)?.label ?? 'Lainnya';
}

/** Tebak jenis dari nama berkas (pengguna selalu bisa mengganti). */
export function guessKind(fileName: string): DocKind {
  const n = fileName.toLowerCase();
  if (/surat.*lamaran|lamaran|cover.?letter/.test(n)) return 'surat-lamaran';
  if (/(^|[^a-z])cv([^a-z]|$)|curriculum|resume|daftar.?riwayat/.test(n)) return 'cv';
  if (/ijazah|diploma/.test(n)) return 'ijazah';
  if (/transkrip|transcript|nilai/.test(n)) return 'transkrip';
  if (/ktp|identitas|e-?ktp/.test(n)) return 'ktp';
  if (/pas.?foto|pasfoto|foto/.test(n)) return 'pas-foto';
  if (/sertifikat|certificate|skck|toefl|ielts|str\b/.test(n)) return 'sertifikat';
  return 'lainnya';
}

export interface BundleItem {
  id: number;
  name: string;
  kind: DocKind;
  /** 'pdf' multi-halaman dipertahankan; 'image' jadi 1 halaman A4. */
  type: 'pdf' | 'image';
  pages: number;
  size: number;
  rotation: 0 | 90 | 180 | 270;
  error?: string;
}

/** Urutan saran satu ketuk: stabil, seri mempertahankan urutan kini. */
export function suggestedOrder<T extends { kind: DocKind }>(items: T[]): T[] {
  const rank = (k: DocKind) => DOC_KINDS.find((d) => d.id === k)?.rank ?? 99;
  return items
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item.kind) - rank(b.item.kind) || a.i - b.i)
    .map((x) => x.item);
}

export interface TocEntry { label: string; name: string; startPage: number; pages: number }

/** Nomor halaman awal tiap dokumen, sesudah halaman sampul. */
export function tocEntries(items: BundleItem[], coverPages: number): TocEntry[] {
  let page = coverPages + 1;
  return items.filter((i) => !i.error).map((i) => {
    const entry = { label: kindLabel(i.kind), name: i.name, startPage: page, pages: i.pages };
    page += i.pages;
    return entry;
  });
}

export function totalPages(items: BundleItem[], coverPages: number): number {
  return coverPages + items.filter((i) => !i.error).reduce((a, i) => a + i.pages, 0);
}

/** Perkiraan ukuran hasil sebelum proses (meter hidup). PDF gabungan
 *  kurang-lebih sebesar jumlah masukan + sampul; kompres target MB
 *  membatasi perkiraan pada target. Selalu dilabeli perkiraan di UI. */
export function estimateBytes(items: BundleItem[], cover: boolean, targetMb: number | null): number {
  const sum = items.filter((i) => !i.error).reduce((a, i) => a + i.size, 0) + (cover ? 18_000 : 0);
  if (targetMb && targetMb > 0) return Math.min(sum, Math.round(targetMb * 1048576));
  return sum;
}

/** Cap memori berlabel (pola Kategori 11): di atas ini peringatan
 *  tampil sebelum proses, bukan kegagalan diam-diam. */
export const MAX_TOTAL_BYTES = 150 * 1048576;
export const MAX_FILES = 50;

/** Klasifikasi kegagalan buka PDF: terenkripsi vs rusak/bukan PDF. */
export function classifyPdfError(err: unknown): string {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  if (/encrypt|password/i.test(msg)) {
    return 'PDF terenkripsi / berpassword — tidak dapat digabung. Buka kuncinya dulu di aplikasi PDF-mu, lalu tambahkan lagi.';
  }
  return 'Berkas rusak atau bukan PDF/gambar yang valid — tidak dapat dibaca. Berkas lain tetap bisa digabung.';
}

/** Blok sampul + daftar isi (fondasi A4). Nomor halaman dari toc. */
const KIND_LABEL_EN: Record<string, string> = {
  'Surat Lamaran': 'Cover Letter', CV: 'CV', Ijazah: 'Ijazah (Diploma)',
  Transkrip: 'Transcript', KTP: 'KTP (ID Card)', 'Pas Foto': 'ID Photo (Pas Foto)',
  Sertifikat: 'Certificate', Lainnya: 'Other',
};

export function coverBlocks(name: string, position: string, toc: TocEntry[], locale: 'id' | 'en' = 'id'): A4Block[] {
  const en = locale === 'en';
  const blocks: A4Block[] = [
    { kind: 'spacer', height: 90 },
    { kind: 'heading', text: en ? 'APPLICATION FILES' : 'BERKAS LAMARAN', size: 26, align: 'center', spaceAfter: 10 },
  ];
  if (position.trim()) {
    blocks.push({ kind: 'paragraph', text: position.trim(), size: 13, align: 'center', spaceAfter: 4 });
  }
  if (name.trim()) {
    blocks.push({ kind: 'paragraph', text: name.trim(), size: 16, bold: true, align: 'center', spaceAfter: 4 });
  }
  blocks.push(
    { kind: 'rule', spaceBefore: 14, spaceAfter: 16 },
    { kind: 'heading', text: en ? 'Table of Contents' : 'Daftar Isi', size: 14, spaceAfter: 8 },
  );
  toc.forEach((entry, i) => {
    const range = entry.pages > 1 ? `${en ? 'p.' : 'hlm.'} ${entry.startPage}–${entry.startPage + entry.pages - 1}` : `${en ? 'p.' : 'hlm.'} ${entry.startPage}`;
    blocks.push({
      kind: 'paragraph',
      text: `${i + 1}.  ${en ? (KIND_LABEL_EN[entry.label] ?? entry.label) : entry.label} — ${range}`,
      size: 11.5, spaceAfter: 3,
    });
  });
  blocks.push(
    { kind: 'spacer', height: 18 },
    { kind: 'paragraph', text: en ? 'File order and contents follow the official announcement of the destination institution; this table of contents is only an arranging aid.' : 'Urutan dan isi berkas mengikuti pengumuman resmi instansi tujuan; daftar isi ini hanya alat bantu susun.', size: 9.5, spaceAfter: 0 },
  );
  return blocks;
}

/** Berapa halaman sampul+daftar isi (daftar panjang bisa 2 halaman;
 *  nomor isi dihitung ulang sampai stabil). */
export function coverPageCount(name: string, position: string, items: BundleItem[], locale: 'id' | 'en' = 'id'): number {
  let cover = 1;
  for (let i = 0; i < 4; i++) {
    const pages = layoutA4(coverBlocks(name, position, tocEntries(items, cover), locale), { measure: approxMeasure }).length;
    if (pages === cover) return cover;
    cover = pages;
  }
  return cover;
}

export interface AssembleSource {
  item: BundleItem;
  /** Bytes PDF sumber, atau bytes gambar (JPEG/PNG) untuk type image. */
  bytes: Uint8Array;
  imageType?: 'jpg' | 'png';
}

export interface AssembleOptions {
  cover: boolean;
  name: string;
  position: string;
  locale?: 'id' | 'en';
}

/**
 * Rakit PDF gabungan: sampul+daftar isi (bila aktif), lalu tiap
 * berkas sesuai urutan — halaman PDF disalin apa adanya (rotasi per
 * kartu ditambahkan), gambar menjadi halaman A4 bermargin dengan
 * label jenis + nama berkas di bawahnya.
 */
export async function assemblePdf(sources: AssembleSource[], opts: AssembleOptions): Promise<Uint8Array> {
  const ok = sources.filter((s) => !s.item.error);
  const doc = await PDFDocument.create();
  doc.setTitle(sanitizeWinAnsi(`${opts.locale === 'en' ? 'Application Files' : 'Berkas Lamaran'}${opts.name.trim() ? ' — ' + opts.name.trim() : ''}`));
  const font = await doc.embedFont(StandardFonts.Helvetica);

  if (opts.cover) {
    const items = ok.map((s) => s.item);
    const cover = coverPageCount(opts.name, opts.position, items, opts.locale);
    const coverBytes = await renderA4Pdf(coverBlocks(opts.name, opts.position, tocEntries(items, cover), opts.locale), {
      title: opts.locale === 'en' ? 'Application Files Cover' : 'Sampul Berkas Lamaran',
    });
    const coverDoc = await PDFDocument.load(coverBytes);
    const copied = await doc.copyPages(coverDoc, coverDoc.getPageIndices());
    copied.forEach((p) => doc.addPage(p));
  }

  for (const source of ok) {
    const { item } = source;
    if (item.type === 'pdf') {
      const src = await PDFDocument.load(source.bytes, { ignoreEncryption: false });
      const copied = await doc.copyPages(src, src.getPageIndices());
      for (const page of copied) {
        if (item.rotation) {
          const current = page.getRotation().angle;
          page.setRotation(degrees((current + item.rotation) % 360));
        }
        doc.addPage(page);
      }
    } else {
      const image = source.imageType === 'png'
        ? await doc.embedPng(source.bytes)
        : await doc.embedJpg(source.bytes);
      const page = doc.addPage([A4.width, A4.height]);
      const margin = 42.5; // 15 mm
      const labelH = 26;
      const maxW = A4.width - 2 * margin;
      const maxH = A4.height - 2 * margin - labelH;
      const rotated = item.rotation === 90 || item.rotation === 270;
      const iw = rotated ? image.height : image.width;
      const ih = rotated ? image.width : image.height;
      const scale = Math.min(maxW / iw, maxH / ih);
      const w = image.width * scale;
      const h = image.height * scale;
      const cx = A4.width / 2;
      const cy = margin + labelH + maxH / 2;
      // pdf-lib memutar gambar terhadap titik (x,y) sudut kiri-bawah
      // pra-rotasi; hitung agar hasil rotasi terpusat di (cx, cy).
      const rad = (item.rotation * Math.PI) / 180;
      const cos = Math.cos(rad); const sin = Math.sin(rad);
      const x = cx - (w / 2) * cos + (h / 2) * sin;
      const y = cy - (w / 2) * sin - (h / 2) * cos;
      page.drawImage(image, { x, y, width: w, height: h, rotate: degrees(item.rotation) });
      const kindText = kindLabel(item.kind);
      const label = sanitizeWinAnsi(`${opts.locale === 'en' ? (KIND_LABEL_EN[kindText] ?? kindText) : kindText} — ${item.name}`);
      const size = 9.5;
      page.drawText(label, {
        x: Math.max(margin, (A4.width - font.widthOfTextAtSize(label, size)) / 2),
        y: margin,
        size, font, color: rgb(0.35, 0.35, 0.4),
      });
    }
  }
  return doc.save();
}

/** Anggaran byte per halaman untuk kompres target MB (raster). */
export function compressBudgetPerPage(targetMb: number, pages: number): number {
  return Math.max(12_000, Math.floor((targetMb * 1048576) / Math.max(1, pages)));
}

/** PDF dari halaman-halaman JPEG hasil raster kompres (hasil berupa
 *  gambar, teks asli hilang — wajib dilabeli di UI). */
export async function jpegsToPdf(jpegs: Uint8Array[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(sanitizeWinAnsi(title));
  for (const bytes of jpegs) {
    const image = await doc.embedJpg(bytes);
    const page = doc.addPage([A4.width, A4.height]);
    const scale = Math.min(A4.width / image.width, A4.height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, { x: (A4.width - w) / 2, y: (A4.height - h) / 2, width: w, height: h });
  }
  return doc.save();
}
