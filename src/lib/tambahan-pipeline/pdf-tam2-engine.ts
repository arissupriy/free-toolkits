// Engine tulis pdf-lib TAM-2 (Fase 6): susun booklet/N-up
// (§5.2.8), potong margin/crop (§5.2.9), dan PDF contoh
// fiktif untuk keadaan hidup ketiga tool. Di-import DINAMIS
// oleh komponen — chunk pdf-lib hanya di halaman pemakai.
// Berjalan identik di browser dan Node (unit test fixture).
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { PdfJobError } from '../pdf-pipeline/types.ts';
import {
  KERTAS, kotakCropPdf, mmKePt, penempatanHalaman, sisiUntukMode,
  ukuranLembar, type CropFraksi, type KertasId, type ModeBooklet,
  type Orientasi,
} from './pdf-tam2.ts';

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
      throw new PdfJobError('PASSWORD_REQUIRED',
        `${label} dilindungi sandi. Buka dulu dengan tool Unlock PDF, lalu coba lagi di sini.`);
    }
    throw new PdfJobError('INVALID_PDF', `${label} bukan PDF yang valid atau rusak.`);
  }
}

const toBuffer = (u8: Uint8Array): ArrayBuffer =>
  u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

export interface OpsiBooklet {
  mode: ModeBooklet;
  kertas: KertasId;
  orientasi: Orientasi;
  /** Margin tepi lembar + separuh celah antar sel (mm). */
  marginMm: number;
}

/**
 * Susun halaman sumber ke lembar booklet/2-up/4-up.
 * Halaman di-embed dengan CropBox sebagai bounding box
 * (bukan MediaBox penuh) dan rotasi sumber dikompensasi
 * penempatanHalaman, jadi halaman berotasi/tercrop tampil
 * seperti di viewer. Skala muat-sel (fit), tidak memotong.
 */
export async function susunBooklet(
  data: ArrayBuffer, nama: string, opts: OpsiBooklet,
): Promise<{ buffer: ArrayBuffer; lembar: number; halaman: number }> {
  const src = await loadPdf(data, nama);
  const total = src.getPageCount();
  const sisi = sisiUntukMode(opts.mode, total);
  const lembar = ukuranLembar(opts.kertas, opts.orientasi);
  const margin = mmKePt(Math.min(20, Math.max(0, opts.marginMm)));
  const kolom = opts.mode === '4up' ? 2 : 2;
  const baris = opts.mode === '4up' ? 2 : 1;
  const selW = (lembar.w - margin * 2) / kolom;
  const selH = (lembar.h - margin * 2) / baris;

  const out = await PDFDocument.create();
  const halamanSrc = src.getPages();
  const kotak = halamanSrc.map((p) => {
    const cb = p.getCropBox();
    return { left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height };
  });
  const tertanam = await out.embedPages(halamanSrc, kotak);

  for (const s of sisi) {
    const page = out.addPage([lembar.w, lembar.h]);
    s.sel.forEach((nomor, idx) => {
      if (nomor === null) return;
      const kol = idx % kolom;
      const bar = Math.floor(idx / kolom);
      // Sel dibaca kiri->kanan, atas->bawah; y PDF dari bawah.
      const cx = margin + kol * selW;
      const cy = lembar.h - margin - (bar + 1) * selH;
      const emb = tertanam[nomor - 1];
      const rotasi = halamanSrc[nomor - 1].getRotation().angle;
      const p = penempatanHalaman(emb.width, emb.height, rotasi, cx, cy, selW, selH);
      page.drawPage(emb, {
        x: p.x, y: p.y, width: p.width, height: p.height,
        rotate: degrees(p.rotate),
      });
    });
  }
  out.setTitle(`${nama.replace(/\.pdf$/i, '')} — ${opts.mode === 'booklet' ? 'booklet' : opts.mode}`);
  return { buffer: toBuffer(await out.save()), lembar: sisi.length, halaman: total };
}

export interface OpsiCrop {
  crop: CropFraksi;
  /** Nomor halaman 1-based yang dipotong. */
  halaman: number[];
}

/**
 * Potong margin: CropBox + MediaBox (+ Trim/Bleed/Art bila
 * ada) digeser ke kotak baru per halaman target. Ini
 * MENYEMBUNYIKAN isi di luar kotak, bukan menghapusnya dari
 * berkas — UI wajib menyatakan crop bukan redaksi.
 */
export async function potongMarginPdf(
  data: ArrayBuffer, nama: string, opts: OpsiCrop,
): Promise<{ buffer: ArrayBuffer; halaman: number; dipotong: number }> {
  const doc = await loadPdf(data, nama);
  const total = doc.getPageCount();
  const target = [...new Set(opts.halaman)]
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= total);
  if (!target.length) {
    throw new PdfJobError('PAGE_RANGE_INVALID',
      `Tidak ada halaman target yang valid untuk dokumen ${total} halaman.`);
  }
  for (const n of target) {
    const page = doc.getPage(n - 1);
    const kotak = kotakCropPdf(page.getCropBox(), page.getRotation().angle, opts.crop);
    page.setCropBox(kotak.x, kotak.y, kotak.width, kotak.height);
    page.setMediaBox(kotak.x, kotak.y, kotak.width, kotak.height);
    page.setTrimBox(kotak.x, kotak.y, kotak.width, kotak.height);
    page.setBleedBox(kotak.x, kotak.y, kotak.width, kotak.height);
    page.setArtBox(kotak.x, kotak.y, kotak.width, kotak.height);
  }
  return { buffer: toBuffer(await doc.save()), halaman: total, dipotong: target.length };
}

// ---------- PDF contoh fiktif (keadaan hidup + fixture) ----------

async function buatDokumen(
  halaman: Array<{ w: number; h: number; judul: string; baris: string[]; rotasi?: number }>,
): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const h of halaman) {
    const page = doc.addPage([h.w, h.h]);
    page.drawRectangle({
      x: 36, y: 36, width: h.w - 72, height: h.h - 72,
      borderColor: rgb(0.85, 0.47, 0.02), borderWidth: 1.5,
    });
    page.drawText(h.judul, { x: 56, y: h.h - 96, size: 30, font: tebal, color: rgb(0.07, 0.09, 0.15) });
    h.baris.forEach((b, i) => {
      page.drawText(b, { x: 56, y: h.h - 140 - i * 26, size: 14, font, color: rgb(0.2, 0.25, 0.35) });
    });
    if (h.rotasi) page.setRotation(degrees(h.rotasi));
  }
  return toBuffer(await doc.save());
}

const A5 = { w: 419.53, h: 595.28 };
const A4 = { w: KERTAS.A4.w, h: KERTAS.A4.h };

/** Contoh booklet: modul 8 halaman A5 bernomor besar. */
export function contohBooklet(locale: 'id' | 'en' = 'id'): Promise<ArrayBuffer> {
  const en = locale === 'en';
  const judul = en
    ? ['Module Cover', 'Contents', 'Chapter 1 · Start', 'Chapter 2 · Tools',
      'Chapter 3 · Practice', 'Chapter 4 · Quiz', 'Summary', 'Back Cover']
    : ['Sampul Modul', 'Daftar Isi', 'Bab 1 · Mulai', 'Bab 2 · Alat',
      'Bab 3 · Latihan', 'Bab 4 · Kuis', 'Ringkasan', 'Sampul Belakang'];
  return buatDokumen(judul.map((j, i) => ({
    ...A5, judul: j,
    baris: en
      ? [`Page ${i + 1} of 8`, 'Fictional sample for the booklet preview.', 'Replace it with your own module PDF.']
      : [`Halaman ${i + 1} dari 8`, 'Contoh fiktif untuk pratinjau booklet.', 'Ganti dengan PDF modulmu sendiri.'],
  })));
}

/** Contoh crop: 3 halaman A4 dengan margin putih lebar. */
export function contohCrop(locale: 'id' | 'en' = 'id'): Promise<ArrayBuffer> {
  const en = locale === 'en';
  return buatDokumen([1, 2, 3].map((n) => ({
    ...A4, judul: en ? `Sample Document ${n}` : `Dokumen Contoh ${n}`,
    baris: en ? [
      'This text sits in the middle of the page',
      'with wide white margins on every edge.',
      'Drag the crop frame to discard the edges,',
      'or use the Auto margin preset.',
      '',
      'A body paragraph of the sample document,',
      'spread down near the foot of the page, like',
      'a real document usually is.',
      '', '', '', '', '', '', '',
      'Closing line near the foot of the page.',
      `— page ${n} of 3 —`,
    ] : [
      'Teks ini berada di tengah halaman',
      'dengan margin putih yang lebar di semua tepi.',
      'Seret bingkai potong untuk membuang tepinya,',
      'atau pakai preset Margin otomatis.',
      '',
      'Paragraf isi dokumen contoh yang sengaja',
      'menyebar sampai dekat kaki halaman, seperti',
      'dokumen sungguhan pada umumnya.',
      '', '', '', '', '', '', '',
      'Baris penutup di dekat kaki halaman.',
      `— halaman ${n} dari 3 —`,
    ],
  })));
}

/** Contoh bandingkan: revisi A 4 halaman vs B 5 halaman
 * (halaman berubah + halaman baru), teks fiktif. */
export async function contohBanding(
  locale: 'id' | 'en' = 'id',
): Promise<{ a: ArrayBuffer; b: ArrayBuffer }> {
  const dasar = (judul: string, baris: string[]) => ({ ...A4, judul, baris });
  if (locale === 'en') {
    const a = await buatDokumen([
      dasar('Cooperation Agreement', ['Article 1 · The parties agree to cooperate', 'for twelve months from signing.']),
      dasar('Article 2 · Fees', ['The service fee is five million rupiah', 'paid at the start of each month.']),
      dasar('Article 3 · Term', ['The agreement runs until 31 December 2026', 'and can be extended in writing.']),
      dasar('Closing', ['This agreement is made in duplicate.', 'Signed in Bandung.']),
    ]);
    const b = await buatDokumen([
      dasar('Cooperation Agreement', ['Article 1 · The parties agree to cooperate', 'for twelve months from signing.']),
      dasar('Article 2 · Fees', ['The service fee is six million rupiah', 'paid at the start of each month, tax included.']),
      dasar('Article 3 · Term', ['The agreement runs until 30 June 2027', 'and can be extended in writing.']),
      dasar('Closing', ['This agreement is made in duplicate.', 'Signed in Bandung.']),
      dasar('New Appendix', ['This appendix was added in the revision.', 'It lists the additional services.']),
    ]);
    return { a, b };
  }
  const a = await buatDokumen([
    dasar('Perjanjian Kerja Sama', ['Pasal 1 · Para pihak sepakat bekerja sama', 'selama dua belas bulan sejak ditandatangani.']),
    dasar('Pasal 2 · Biaya', ['Biaya layanan sebesar lima juta rupiah', 'dibayar setiap awal bulan.']),
    dasar('Pasal 3 · Jangka Waktu', ['Perjanjian berlaku sampai 31 Desember 2026', 'dan dapat diperpanjang tertulis.']),
    dasar('Penutup', ['Demikian perjanjian ini dibuat rangkap dua.', 'Ditandatangani di Bandung.']),
  ]);
  const b = await buatDokumen([
    dasar('Perjanjian Kerja Sama', ['Pasal 1 · Para pihak sepakat bekerja sama', 'selama dua belas bulan sejak ditandatangani.']),
    dasar('Pasal 2 · Biaya', ['Biaya layanan sebesar enam juta rupiah', 'dibayar setiap awal bulan, termasuk pajak.']),
    dasar('Pasal 3 · Jangka Waktu', ['Perjanjian berlaku sampai 30 Juni 2027', 'dan dapat diperpanjang tertulis.']),
    dasar('Penutup', ['Demikian perjanjian ini dibuat rangkap dua.', 'Ditandatangani di Bandung.']),
    dasar('Lampiran Baru', ['Lampiran ini baru ditambahkan pada revisi.', 'Berisi daftar layanan tambahan.']),
  ]);
  return { a, b };
}
