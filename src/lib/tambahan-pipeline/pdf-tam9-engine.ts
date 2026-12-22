// Engine tulis pdf-lib TAM-9 (Fase 6): redaksi permanen
// (§5.2.2) + lapisan teks OCR tak terlihat (§5.2.6) +
// PDF contoh fiktif kedua tool. Di-import DINAMIS oleh
// komponen — chunk pdf-lib hanya di halaman pemakai.
// Berjalan identik di browser dan Node (unit test bukti).
//
// DISIPLIN REDAKSI: halaman yang diredaksi DIGANTI gambar
// raster (render pdf.js + kotak hitam dibakar ke piksel
// oleh komponen) — objek teks/gambar aslinya tidak ikut
// ke berkas hasil sama sekali, bukan ditutup kotak.
// Halaman lain di-embed vektor utuh sebagai Form XObject
// (bukan copyPages: probe membuktikan anotasi halaman
// salinan tertinggal sebagai objek yatim berisi teksnya
// di bytes hasil walau /Annots dihapus — embed tidak
// membawa anotasi/tautan/aksi halaman sama sekali);
// dokumen hasil dibangun baru sehingga metadata, outline,
// lampiran, dan riwayat revisi sumber tidak terbawa.
// Panel verifikasi + unit test membuktikan teks
// teredaksi absen dari ekstraksi dan dari seluruh objek
// + stream terdekode berkas hasil.
import {
  PDFArray, PDFDict, PDFDocument, PDFRef, PDFStream,
  StandardFonts, TextRenderingMode,
  degrees, rgb, setTextRenderingMode,
  type PDFObject,
} from 'pdf-lib';
import { PdfJobError } from '../pdf-pipeline/types.ts';
import { penempatanHalaman } from './pdf-tam2.ts';
import { saringWinAnsi, type KataPdf } from './pdf-tam9.ts';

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

/**
 * Buang objek indirek yang tidak terjangkau dari trailer
 * (Root + Info) sebelum save. Wajib untuk redaksi:
 * embedPage/pdf-lib menyalin halaman sumber ke konteks
 * hasil termasuk anotasinya; menghapus referensi /Annots
 * saja meninggalkan objek anotasi yatim berisi teksnya
 * di bytes berkas (terbukti probe TAM-9). GC jangkauan
 * ini memastikan yang tidak dirujuk tidak ikut tersimpan.
 */
export function buangObjekYatim(doc: PDFDocument): number {
  const context = doc.context;
  const terjangkau = new Set<string>();
  const antre: PDFObject[] = [];
  const trailer = context.trailerInfo;
  if (trailer.Root) antre.push(trailer.Root);
  if (trailer.Info) antre.push(trailer.Info);
  while (antre.length) {
    const obj = antre.pop()!;
    if (obj instanceof PDFRef) {
      const kunci = obj.toString();
      if (terjangkau.has(kunci)) continue;
      terjangkau.add(kunci);
      const isi = context.lookup(obj);
      if (isi) antre.push(isi);
    } else if (obj instanceof PDFStream) {
      antre.push(obj.dict);
    } else if (obj instanceof PDFDict) {
      for (const [, nilai] of obj.entries()) antre.push(nilai);
    } else if (obj instanceof PDFArray) {
      for (const nilai of obj.asArray()) antre.push(nilai);
    }
  }
  // indirectObjects privat di tipe pdf-lib; runtime Map biasa.
  const peta = (context as unknown as {
    indirectObjects: Map<PDFRef, PDFObject>;
  }).indirectObjects;
  let dibuang = 0;
  for (const ref of [...peta.keys()]) {
    if (!terjangkau.has(ref.toString())) {
      peta.delete(ref);
      dibuang++;
    }
  }
  return dibuang;
}

export interface HalamanRaster {
  /** Nomor halaman 1-based. */
  halaman: number;
  /** JPEG halaman sesudah kotak hitam dibakar ke piksel. */
  jpeg: Uint8Array;
  /** Dimensi tampil halaman (pt, sesudah rotasi). */
  lebarPt: number;
  tinggiPt: number;
}

/**
 * Susun PDF hasil redaksi: halaman teredaksi menjadi
 * halaman gambar raster seukuran tampil aslinya, halaman
 * lain di-embed vektor sebagai Form XObject (tanpa
 * anotasi/tautan/aksi), metadata bersih generik.
 * Urutan + jumlah halaman dipertahankan.
 */
export async function redaksiPdf(
  data: ArrayBuffer, nama: string, raster: HalamanRaster[],
): Promise<{ buffer: ArrayBuffer; halaman: number; diraster: number; objekYatimDibuang: number }> {
  const src = await loadPdf(data, nama);
  const total = src.getPageCount();
  const peta = new Map(raster.map((r) => [r.halaman, r]));
  if (!peta.size) {
    throw new PdfJobError('PAGE_RANGE_INVALID',
      'Belum ada area redaksi. Seret kotak di atas halaman atau pakai cari-teks dulu.');
  }
  for (const n of peta.keys()) {
    if (!Number.isInteger(n) || n < 1 || n > total) {
      throw new PdfJobError('PAGE_RANGE_INVALID',
        `Halaman redaksi ${n} di luar dokumen ${total} halaman.`);
    }
  }
  const out = await PDFDocument.create();
  const halamanSrc = src.getPages();
  const perluEmbed = halamanSrc
    .map((p, i) => ({ p, n: i + 1 }))
    .filter(({ n }) => !peta.has(n));
  const tertanam = new Map<number, Awaited<ReturnType<typeof out.embedPage>>>();
  for (const { p, n } of perluEmbed) {
    const cb = p.getCropBox();
    tertanam.set(n, await out.embedPage(p, {
      left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height,
    }));
  }
  for (let n = 1; n <= total; n++) {
    const r = peta.get(n);
    if (r) {
      const img = await out.embedJpg(r.jpeg);
      const page = out.addPage([r.lebarPt, r.tinggiPt]);
      page.drawImage(img, { x: 0, y: 0, width: r.lebarPt, height: r.tinggiPt });
    } else {
      const emb = tertanam.get(n)!;
      const rotasi = halamanSrc[n - 1].getRotation().angle;
      const tukar = ((rotasi % 360) + 360) % 360;
      const lebarTampil = tukar === 90 || tukar === 270 ? emb.height : emb.width;
      const tinggiTampil = tukar === 90 || tukar === 270 ? emb.width : emb.height;
      const page = out.addPage([lebarTampil, tinggiTampil]);
      const p = penempatanHalaman(emb.width, emb.height, rotasi,
        0, 0, lebarTampil, tinggiTampil);
      page.drawPage(emb, {
        x: p.x, y: p.y, width: p.width, height: p.height,
        rotate: degrees(p.rotate),
      });
    }
  }
  out.setTitle('Dokumen teredaksi');
  out.setCreator('free-toolkits redaksi-pdf');
  out.setProducer('free-toolkits redaksi-pdf');
  // Save pertama mem-flush embedder lazy pdf-lib (XObject
  // baru terhubung ke graf sesudahnya); GC lalu save kedua
  // membuang objek yatim salinan sumber (anotasi dsb.).
  await out.save();
  const objekYatimDibuang = buangObjekYatim(out);
  return { buffer: toBuffer(await out.save()), halaman: total, diraster: peta.size, objekYatimDibuang };
}

/**
 * Tambah lapisan teks OCR tak terlihat (mode render 3)
 * di atas salinan halaman sumber: halaman di-embed
 * sebagai Form XObject pada halaman baru seukuran tampil
 * (rotasi dikompensasi), kata digambar tak terlihat pada
 * posisi kotak OCR. Hasil benar-benar bisa dicari/disalin
 * (dibuktikan ekstraksi pdf.js di unit test). Anotasi +
 * metadata sumber tidak terbawa (dokumen baru).
 */
export async function tambahLapisanOcr(
  data: ArrayBuffer, nama: string,
  kataPerHalaman: Map<number, KataPdf[]>,
): Promise<{ buffer: ArrayBuffer; halaman: number; kata: number; objekYatimDibuang: number }> {
  const src = await loadPdf(data, nama);
  const total = src.getPageCount();
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  const halamanSrc = src.getPages();
  const kotak = halamanSrc.map((p) => {
    const cb = p.getCropBox();
    return { left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height };
  });
  const tertanam = await out.embedPages(halamanSrc, kotak);
  let jumlahKata = 0;
  for (let n = 1; n <= total; n++) {
    const emb = tertanam[n - 1];
    const rotasi = halamanSrc[n - 1].getRotation().angle;
    const tukar = ((rotasi % 360) + 360) % 360;
    const lebarTampil = tukar === 90 || tukar === 270 ? emb.height : emb.width;
    const tinggiTampil = tukar === 90 || tukar === 270 ? emb.width : emb.height;
    const page = out.addPage([lebarTampil, tinggiTampil]);
    const p = penempatanHalaman(emb.width, emb.height, rotasi,
      0, 0, lebarTampil, tinggiTampil);
    page.drawPage(emb, {
      x: p.x, y: p.y, width: p.width, height: p.height,
      rotate: degrees(p.rotate),
    });
    const kata = kataPerHalaman.get(n) ?? [];
    if (kata.length) {
      // Mode render 3 = teks tidak digambar sama sekali,
      // tetapi tetap ada untuk pencarian/seleksi/ekstraksi.
      page.pushOperators(setTextRenderingMode(TextRenderingMode.Invisible));
      for (const k of kata) {
        const teks = saringWinAnsi(k.teks);
        if (!teks) continue;
        page.drawText(teks, {
          x: k.x, y: k.y, size: k.ukuran, font,
        });
        jumlahKata++;
      }
      page.pushOperators(setTextRenderingMode(TextRenderingMode.Fill));
    }
  }
  out.setTitle(`${nama.replace(/\.pdf$/i, '')} — OCR`);
  out.setCreator('free-toolkits ocr-pdf');
  out.setProducer('free-toolkits ocr-pdf');
  await out.save();
  const objekYatimDibuang = buangObjekYatim(out);
  return { buffer: toBuffer(await out.save()), halaman: total, kata: jumlahKata, objekYatimDibuang };
}

/** Bungkus gambar halaman (JPEG) menjadi PDF — contoh scan OCR. */
export async function pdfDariGambarHalaman(
  gambar: Array<{ jpeg: Uint8Array; lebarPt: number; tinggiPt: number }>,
  judul: string,
): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  for (const g of gambar) {
    const img = await doc.embedJpg(g.jpeg);
    const page = doc.addPage([g.lebarPt, g.tinggiPt]);
    page.drawImage(img, { x: 0, y: 0, width: g.lebarPt, height: g.tinggiPt });
  }
  doc.setTitle(judul);
  return toBuffer(await doc.save());
}

// ---------- PDF contoh fiktif redaksi ----------

/**
 * Contoh redaksi: slip gaji fiktif 3 halaman dengan NIK,
 * nomor rekening, dan gaji yang sama di beberapa tempat
 * (cari-teks menemukan semua), halaman 3 tanpa data
 * sensitif (tetap vektor sesudah redaksi). Metadata judul
 * sengaja memuat nama + NIK agar pembersihan metadata
 * terlihat pada panel verifikasi.
 */
export async function contohRedaksi(
  locale: 'id' | 'en' = 'id',
): Promise<ArrayBuffer> {
  const en = locale === 'en';
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28; const H = 841.89;
  const halamanIsiEn: Array<{ judul: string; baris: Array<[string, boolean]> }> = [
    {
      judul: 'Payslip — Fictional Sample',
      baris: [
        ['Employee name: Budi Santoso (fictional)', false],
        ['National ID: 3201 0101 0190 0001', true],
        ['Position: Administration Staff', false],
        ['Period: November 2026', false],
        ['', false],
        ['Base salary: $8,500', true],
        ['Allowance: $1,250', false],
        ['Insurance deduction: $350', false],
        ['Total received: $9,400', true],
        ['', false],
        ['Transferred to account 1234567890', true],
        ['Sample Nusantara Bank', false],
      ],
    },
    {
      judul: 'Attendance Appendix',
      baris: [
        ['Budi Santoso attended 21 of 22 workdays.', false],
        ['Recorded ID: 3201010101900001', true],
        ['Overtime: 6 hours, paid with the base salary', false],
        ['of $8,500 for this period.', true],
        ['', false],
        ['Note: sample document for learning redaction.', false],
        ['Try searching "3201" or "8,500" then redact', false],
        ['every occurrence in one click.', false],
      ],
    },
    {
      judul: 'General Terms',
      baris: [
        ['This payslip is a fictional sample document.', false],
        ['This page contains no sensitive data,', false],
        ['so after redaction it stays vector', false],
        ['and its text remains searchable/copyable.', false],
        ['', false],
        ['Redacted pages become raster images:', false],
        ['text under the black box is truly gone', false],
        ['from the file, not merely covered.', false],
      ],
    },
  ];
  const halamanIsi: Array<{ judul: string; baris: Array<[string, boolean]> }> = en
    ? halamanIsiEn : [
    {
      judul: 'Slip Gaji — Contoh Fiktif',
      baris: [
        ['Nama karyawan: Budi Santoso (fiktif)', false],
        ['NIK: 3201 0101 0190 0001', true],
        ['Jabatan: Staf Administrasi', false],
        ['Periode: November 2026', false],
        ['', false],
        ['Gaji pokok: Rp 8.500.000', true],
        ['Tunjangan: Rp 1.250.000', false],
        ['Potongan BPJS: Rp 350.000', false],
        ['Total diterima: Rp 9.400.000', true],
        ['', false],
        ['Ditransfer ke rekening 1234567890', true],
        ['Bank Contoh Nusantara', false],
      ],
    },
    {
      judul: 'Lampiran Kehadiran',
      baris: [
        ['Budi Santoso hadir 21 dari 22 hari kerja.', false],
        ['NIK tercatat: 3201010101900001', true],
        ['Lembur: 6 jam, dibayar bersama gaji pokok', false],
        ['sebesar Rp 8.500.000 pada periode ini.', true],
        ['', false],
        ['Catatan: dokumen contoh untuk belajar redaksi.', false],
        ['Coba cari "3201" atau "8.500.000" lalu redaksi', false],
        ['semua kemunculan sekali klik.', false],
      ],
    },
    {
      judul: 'Ketentuan Umum',
      baris: [
        ['Slip ini adalah dokumen contoh fiktif.', false],
        ['Halaman ini tidak memuat data sensitif,', false],
        ['sehingga sesudah redaksi ia tetap vektor', false],
        ['dan teksnya tetap bisa dicari/disalin.', false],
        ['', false],
        ['Halaman yang diredaksi menjadi gambar raster:', false],
        ['teks di bawah kotak hitam benar-benar hilang', false],
        ['dari berkas, bukan sekadar tertutup.', false],
      ],
    },
  ];
  for (const isi of halamanIsi) {
    const page = doc.addPage([W, H]);
    page.drawRectangle({
      x: 36, y: 36, width: W - 72, height: H - 72,
      borderColor: rgb(0.94, 0.27, 0.27), borderWidth: 1.5,
    });
    page.drawText(isi.judul, {
      x: 56, y: H - 96, size: 24, font: tebal, color: rgb(0.07, 0.09, 0.15),
    });
    isi.baris.forEach(([teks, sensitif], i) => {
      if (!teks) return;
      page.drawText(teks, {
        x: 56, y: H - 150 - i * 30, size: 15,
        font: sensitif ? tebal : font,
        color: sensitif ? rgb(0.7, 0.1, 0.1) : rgb(0.2, 0.25, 0.35),
      });
    });
  }
  doc.setTitle(en
    ? 'Budi Santoso Payslip ID 3201010101900001'
    : 'Slip Gaji Budi Santoso NIK 3201010101900001');
  doc.setAuthor('Budi Santoso');
  doc.setSubject(en
    ? 'Salary $8,500 account 1234567890'
    : 'Gaji Rp 8.500.000 rekening 1234567890');
  return toBuffer(await doc.save());
}
