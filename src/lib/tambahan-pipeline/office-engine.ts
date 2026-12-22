// Engine TAM-10 (Fase 6): mammoth 1.13.1 (BSD-2-Clause)
// DOCX->HTML semantik + docx 9.16.2 (MIT) tulis DOCX +
// pdf-lib render blok menjadi PDF vektor. Di-import
// DINAMIS oleh komponen word-ke-pdf/pdf-ke-word — chunk
// engine hanya di halaman pemakai, beranda/katalog bersih.
// Berjalan identik di browser dan Node (unit test bukti).
//
// Disiplin keamanan: DOCX/PDF tak tepercaya diparse lokal;
// gambar mammoth hanya dari isi berkas (data URI), tidak
// ada pemuatan sumber daya eksternal; entri zip diperiksa
// daftar + ukuran tak-terkompresinya sebelum mammoth
// membuka isinya (anggaran anti zip-bomb).
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { strToU8, unzipSync, zipSync } from 'fflate';
import {
  CAP_BLOK, dataUriKeBytes, htmlKeBlok, layoutBlok,
  peringatanDariEntriDocx, teksRun,
  type Blok, type OpsiLayout, type Run,
} from './office.ts';
import { saringWinAnsi } from './pdf-tam9.ts';

const CAP_ENTRI = 2000;
const CAP_TAK_TERKOMPRESI = 150 * 1024 * 1024;

export interface HasilBacaDocx {
  blocks: Blok[];
  peringatan: string[];
  pesanMammoth: string[];
}

/**
 * Baca DOCX menjadi blok semantik. Melempar Error
 * berpesan Indonesia bila bukan DOCX / zip-bomb.
 */
export async function bacaDocx(buffer: ArrayBuffer): Promise<HasilBacaDocx> {
  const bytes = new Uint8Array(buffer);
  const entri: Array<{ name: string; originalSize: number }> = [];
  try {
    unzipSync(bytes, {
      filter: (f) => {
        entri.push({ name: f.name, originalSize: f.originalSize });
        return false; // hanya daftar, tanpa dekompresi
      },
    });
  } catch {
    throw new Error('Berkas ini bukan DOCX yang valid (arsip zip-nya rusak).');
  }
  if (!entri.some((e) => e.name === 'word/document.xml')) {
    throw new Error(
      'Arsip ini tidak berisi word/document.xml — bukan dokumen Word .docx '
      + '(mungkin .xlsx/.pptx atau zip biasa).');
  }
  const totalAsli = entri.reduce((a, e) => a + e.originalSize, 0);
  if (entri.length > CAP_ENTRI || totalAsli > CAP_TAK_TERKOMPRESI) {
    throw new Error(
      'Dokumen ditolak: isi tak-terkompresinya terlalu besar untuk diparse '
      + 'aman di browser (anggaran anti zip-bomb).');
  }
  const mammoth = (await import('mammoth')).default;
  const hasil = await mammoth.convertToHtml(
    // Browser membaca arrayBuffer, Node membaca buffer.
    { arrayBuffer: buffer.slice(0), buffer: new Uint8Array(buffer) },
    {
      // Gambar hanya dari dalam berkas -> data URI lokal.
      convertImage: mammoth.images.imgElement(async (image) => ({
        src: `data:${image.contentType};base64,${await image.read('base64')}`,
      })),
    },
  );
  const { blocks, peringatan } = htmlKeBlok(hasil.value);
  const semuaPeringatan = [
    ...peringatanDariEntriDocx(entri.map((e) => e.name)),
    ...peringatan,
  ];
  if (blocks.length > CAP_BLOK) {
    semuaPeringatan.push(
      `Dokumen sangat panjang: hanya ${CAP_BLOK} blok pertama yang diproses.`);
  }
  return {
    blocks: blocks.slice(0, CAP_BLOK),
    peringatan: semuaPeringatan,
    pesanMammoth: hasil.messages.map((m) => m.message),
  };
}

// ---- Blok -> PDF vektor (pdf-lib, font standar) ----
export interface HasilRenderPdf {
  buffer: ArrayBuffer;
  halaman: number;
  terpotong: boolean;
  gambarDilewati: number;
}

export async function renderPdfDariBlok(
  blocks: Blok[], opsi: OpsiLayout, judul: string,
): Promise<HasilRenderPdf> {
  const { halaman, terpotong } = layoutBlok(blocks, opsi);
  const doc = await PDFDocument.create();
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  const miring = await doc.embedFont(StandardFonts.HelveticaOblique);
  const tebalMiring = await doc.embedFont(StandardFonts.HelveticaBoldOblique);
  const pilihFont = (bold?: boolean, italic?: boolean) =>
    bold && italic ? tebalMiring : bold ? tebal : italic ? miring : biasa;
  let gambarDilewati = 0;
  const cacheGambar = new Map<string, Awaited<ReturnType<typeof doc.embedPng>> | null>();

  for (const h of halaman) {
    const page = doc.addPage([h.lebar, h.tinggi]);
    for (const op of h.ops) {
      if (op.jenis === 'teks') {
        for (const run of op.runs) {
          const teks = saringWinAnsi(run.teks);
          if (!teks) continue;
          const font = pilihFont(run.bold, run.italic);
          page.drawText(teks, {
            x: run.x, y: h.tinggi - op.y, size: op.ukuran, font,
            color: rgb(0.09, 0.11, 0.16),
          });
          if (run.underline) {
            page.drawLine({
              start: { x: run.x, y: h.tinggi - op.y - 1.6 },
              end: {
                x: run.x + font.widthOfTextAtSize(teks, op.ukuran),
                y: h.tinggi - op.y - 1.6,
              },
              thickness: 0.7, color: rgb(0.09, 0.11, 0.16),
            });
          }
        }
      } else if (op.jenis === 'garis') {
        page.drawLine({
          start: { x: op.x, y: h.tinggi - op.y },
          end: { x: op.x + op.lebar, y: h.tinggi - op.y },
          thickness: 0.8, color: rgb(0.55, 0.6, 0.68),
        });
      } else if (op.jenis === 'kotak') {
        page.drawRectangle({
          x: op.x, y: h.tinggi - op.y - op.tinggi,
          width: op.lebar, height: op.tinggi,
          borderWidth: 0.6, borderColor: rgb(0.62, 0.67, 0.75),
          color: op.isi ? rgb(0.9, 0.93, 0.98) : undefined,
        });
      } else if (op.jenis === 'gambar') {
        let tertanam = op.dataUri ? cacheGambar.get(op.dataUri) : null;
        if (op.dataUri && tertanam === undefined) {
          const bytes = dataUriKeBytes(op.dataUri);
          try {
            if (!bytes) throw new Error('data uri rusak');
            tertanam = op.dataUri.startsWith('data:image/png')
              ? await doc.embedPng(bytes)
              : op.dataUri.startsWith('data:image/jpeg')
                || op.dataUri.startsWith('data:image/jpg')
                ? await doc.embedJpg(bytes)
                : null;
          } catch { tertanam = null; }
          cacheGambar.set(op.dataUri, tertanam);
        }
        if (tertanam) {
          page.drawImage(tertanam, {
            x: op.x, y: h.tinggi - op.y - op.tinggi,
            width: op.lebar, height: op.tinggi,
          });
        } else {
          gambarDilewati++;
          page.drawRectangle({
            x: op.x, y: h.tinggi - op.y - op.tinggi,
            width: op.lebar, height: op.tinggi,
            borderWidth: 0.8, borderColor: rgb(0.75, 0.55, 0.2),
            color: rgb(0.99, 0.96, 0.9),
          });
          const label = saringWinAnsi(
            `Gambar tidak terbawa${op.alt ? `: ${op.alt}` : ''}`)
            .slice(0, 72);
          page.drawText(label, {
            x: op.x + 8, y: h.tinggi - op.y - op.tinggi / 2,
            size: 9.5, font: miring, color: rgb(0.5, 0.38, 0.12),
          });
        }
      }
    }
  }
  doc.setTitle(judul || 'Dokumen');
  doc.setProducer('free-toolkits (konversi lokal di browser)');
  doc.setCreator('free-toolkits word-ke-pdf');
  const bytes = await doc.save();
  return {
    buffer: bytes.buffer.slice(
      bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    halaman: halaman.length, terpotong, gambarDilewati,
  };
}

// ---- Blok per halaman -> DOCX (docx 9.16.2) ----
export async function buatDocxDariHalaman(
  halamanBlok: Blok[][],
): Promise<Blob> {
  const docx = await import('docx');
  const {
    AlignmentType, BorderStyle, Document, HeadingLevel, Packer,
    Paragraph, ShadingType, Table, TableCell, TableRow, TextRun,
  } = docx;
  const runsKeTextRun = (runs: Run[]) => runs
    .filter((r) => r.teks)
    .map((r) => new TextRun({
      text: r.teks, bold: r.bold, italics: r.italic,
      underline: r.underline ? {} : undefined,
    }));
  const levelJudul = [
    HeadingLevel.HEADING_1, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2,
    HeadingLevel.HEADING_3, HeadingLevel.HEADING_4,
    HeadingLevel.HEADING_5, HeadingLevel.HEADING_6,
  ];
  const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];
  halamanBlok.forEach((blocks, hi) => {
    if (hi > 0) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
    }
    for (const blok of blocks) {
      if (blok.jenis === 'judul') {
        children.push(new Paragraph({
          heading: levelJudul[Math.min(6, Math.max(1, blok.level))],
          children: runsKeTextRun(blok.runs),
        }));
      } else if (blok.jenis === 'paragraf' || blok.jenis === 'kutipan') {
        children.push(new Paragraph({
          children: runsKeTextRun(blok.runs),
          alignment: AlignmentType.LEFT,
          indent: blok.jenis === 'kutipan' ? { left: 720 } : undefined,
        }));
      } else if (blok.jenis === 'daftar') {
        for (const item of blok.items) {
          children.push(new Paragraph({
            children: runsKeTextRun(item.runs),
            bullet: blok.terurut ? undefined : { level: Math.min(2, item.level) },
            numbering: blok.terurut
              ? { reference: 'daftar-nomor', level: Math.min(2, item.level) }
              : undefined,
          }));
        }
      } else if (blok.jenis === 'tabel') {
        const tepi = {
          style: BorderStyle.SINGLE, size: 4, color: '9AA7B8',
        };
        children.push(new Table({
          borders: {
            top: tepi, bottom: tepi, left: tepi, right: tepi,
            insideHorizontal: tepi, insideVertical: tepi,
          },
          rows: blok.baris.map((selBaris, ri) => new TableRow({
            tableHeader: ri === 0 && blok.header,
            children: selBaris.map((sel) => new TableCell({
              shading: ri === 0 && blok.header
                ? { type: ShadingType.CLEAR, fill: 'E3EAF5' } : undefined,
              children: [new Paragraph({
                children: runsKeTextRun(
                  ri === 0 && blok.header
                    ? sel.map((r) => ({ ...r, bold: true })) : sel),
              })],
            })),
          })),
        }));
        children.push(new Paragraph({ children: [] }));
      } else if (blok.jenis === 'garis') {
        children.push(new Paragraph({
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: '9AA7B8' },
          },
          children: [],
        }));
      } else if (blok.jenis === 'gambar') {
        children.push(new Paragraph({
          children: [new TextRun({
            text: `[Gambar tidak terbawa${blok.alt ? `: ${blok.alt}` : ''}]`,
            italics: true,
          })],
        }));
      }
    }
  });
  if (!children.length) {
    children.push(new Paragraph({ children: [new TextRun('')] }));
  }
  const dokumen = new Document({
    creator: 'free-toolkits pdf-ke-word',
    title: 'Hasil konversi PDF ke Word',
    numbering: {
      config: [{
        reference: 'daftar-nomor',
        levels: [0, 1, 2].map((level) => ({
          level, format: docx.LevelFormat.DECIMAL,
          text: `%${level + 1}.`, alignment: AlignmentType.LEFT,
        })),
      }],
    },
    sections: [{ children }],
  });
  return Packer.toBlob(dokumen);
}

// ---- Contoh fiktif (dibangun lokal, tanpa berkas luar) ----
const escXml = (s: string) => s.replace(/&/g, '&amp;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** DOCX contoh surat + tabel + daftar (OOXML minimal). */
export function contohDocx(locale: 'id' | 'en' = 'id'): ArrayBuffer {
  const en = locale === 'en';
  const p = (teks: string, gaya?: string, bold = false) =>
    `<w:p>${gaya ? `<w:pPr><w:pStyle w:val="${gaya}"/></w:pPr>` : ''}`
    + `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}`
    + `<w:t xml:space="preserve">${escXml(teks)}</w:t></w:r></w:p>`;
  const sel = (teks: string, bold = false) =>
    `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${p(teks, undefined, bold)}</w:tc>`;
  const barisTabel = (selBaris: string[], bold = false) =>
    `<w:tr>${selBaris.map((s) => sel(s, bold)).join('')}</w:tr>`;
  const documentXmlId = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${p('Surat Keterangan Contoh', 'Heading1')}
${p('Nomor: 001/CONTOH/2026 — dokumen fiktif untuk mencoba konverter.')}
${p('Yang bertanda tangan di bawah ini menerangkan bahwa Budi Santoso adalah karyawan contoh pada PT Maju Bersama, dan surat ini dibuat untuk keperluan administrasi yang sah. Paragraf panjang ini sengaja ditulis berlarut agar pembungkusan baris dan pergantian halaman pratinjau terlihat bekerja sebagaimana mestinya di kertas A4.')}
${p('Rincian', 'Heading2')}
${p('Gaji pokok dan tunjangan dirinci pada tabel berikut. Angka-angka ini fiktif.')}
<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>
${barisTabel(['Komponen', 'Nominal', 'Keterangan'], true)}
${barisTabel(['Gaji pokok', 'Rp 6.500.000', 'Per bulan'])}
${barisTabel(['Tunjangan transport', 'Rp 750.000', 'Per bulan'])}
${barisTabel(['Tunjangan makan', 'Rp 550.000', '22 hari kerja'])}
</w:tbl>
${p('Catatan', 'Heading2')}
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Surat ini berlaku tiga bulan sejak diterbitkan.</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>Salinan disimpan oleh bagian personalia.</w:t></w:r></w:p>
${p('Demikian surat keterangan contoh ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.')}
${p('Jakarta, 14 Desember 2026')}
${p('PT Maju Bersama', undefined, true)}
</w:body></w:document>`;
  const documentXmlEn = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
${p('Sample Reference Letter', 'Heading1')}
${p('Number: 001/SAMPLE/2026 — a fictional document for trying the converter.')}
${p('The undersigned certifies that Budi Santoso is a sample employee at PT Maju Bersama, and this letter is made for legitimate administrative purposes. This long paragraph is deliberately written at length so line wrapping and page breaks in the preview can be seen working as they should on A4 paper.')}
${p('Details', 'Heading2')}
${p('Base salary and allowances are detailed in the following table. These figures are fictional.')}
<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr>
${barisTabel(['Component', 'Amount', 'Note'], true)}
${barisTabel(['Base salary', '$6,500', 'Per month'])}
${barisTabel(['Transport allowance', '$750', 'Per month'])}
${barisTabel(['Meal allowance', '$550', '22 workdays'])}
</w:tbl>
${p('Notes', 'Heading2')}
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>This letter is valid for three months from issuance.</w:t></w:r></w:p>
<w:p><w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr><w:r><w:t>A copy is kept by the personnel department.</w:t></w:r></w:p>
${p('This sample reference letter is made truthfully to be used as appropriate.')}
${p('Jakarta, 14 December 2026')}
${p('PT Maju Bersama', undefined, true)}
</w:body></w:document>`;
  const documentXml = en ? documentXmlEn : documentXmlId;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/></w:style>
</w:styles>`;
  const numberingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl></w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
</w:numbering>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>`;
  const zip = zipSync({
    '[Content_Types].xml': strToU8(contentTypes),
    '_rels/.rels': strToU8(rels),
    'word/document.xml': strToU8(documentXml),
    'word/styles.xml': strToU8(stylesXml),
    'word/numbering.xml': strToU8(numberingXml),
    'word/_rels/document.xml.rels': strToU8(docRels),
  });
  return zip.buffer.slice(
    zip.byteOffset, zip.byteOffset + zip.byteLength) as ArrayBuffer;
}

/** PDF contoh laporan 2 halaman: judul, paragraf, tabel. */
export async function contohPdfLaporan(locale: 'id' | 'en' = 'id'): Promise<ArrayBuffer> {
  const en = locale === 'en';
  const doc = await PDFDocument.create();
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);
  const tulis = (
    page: ReturnType<typeof doc.addPage>, teks: string,
    x: number, y: number, size: number, bold = false,
  ) => page.drawText(teks, {
    x, y, size, font: bold ? tebal : biasa, color: rgb(0.1, 0.12, 0.18),
  });
  const p1 = doc.addPage([595.28, 841.89]);
  tulis(p1, en ? 'Sample Sales Report' : 'Laporan Penjualan Contoh', 56, 770, 20, true);
  tulis(p1, en ? 'November 2026 period — a fictional document for trying the converter.' : 'Periode November 2026 — dokumen fiktif untuk mencoba konverter.', 56, 742, 11);
  tulis(p1, en ? 'Summary' : 'Ringkasan', 56, 706, 15, true);
  tulis(p1, en ? 'Sales rose this month compared with last month, mainly' : 'Penjualan bulan ini naik dibanding bulan lalu, terutama', 56, 684, 11);
  tulis(p1, en ? 'from the online channel. The following table details sales by' : 'dari kanal daring. Tabel berikut merinci penjualan per', 56, 668, 11);
  tulis(p1, en ? 'product category during the current period.' : 'kategori produk selama periode berjalan.', 56, 652, 11);
  const kolomX = [56, 250, 380, 470];
  const tabel = en ? [
    ['Category', 'Units', 'Revenue', 'Margin'],
    ['Electronics', '1,240', '$310k', '18%'],
    ['Clothing', '2,860', '$214k', '24%'],
    ['Food', '5,430', '$162k', '15%'],
    ['Other', '640', '$48k', '12%'],
  ] : [
    ['Kategori', 'Unit', 'Omzet', 'Margin'],
    ['Elektronik', '1.240', 'Rp 310 jt', '18%'],
    ['Pakaian', '2.860', 'Rp 214 jt', '24%'],
    ['Makanan', '5.430', 'Rp 162 jt', '15%'],
    ['Lainnya', '640', 'Rp 48 jt', '12%'],
  ];
  tabel.forEach((baris, ri) => {
    baris.forEach((selTeks, ci) => {
      tulis(p1, selTeks, kolomX[ci], 612 - ri * 22, 11, ri === 0);
    });
  });
  tulis(p1, en ? 'Notes' : 'Catatan', 56, 472, 15, true);
  tulis(p1, en ? 'The figures above are samples and do not represent any' : 'Angka di atas adalah contoh dan tidak mewakili perusahaan', 56, 450, 11);
  tulis(p1, en ? 'company. The converter reconstructs these paragraphs and' : 'mana pun. Konverter merekonstruksi paragraf dan tabel ini', 56, 434, 11);
  tulis(p1, en ? 'table into an editable Word document.' : 'menjadi dokumen Word yang bisa disunting.', 56, 418, 11);
  const p2 = doc.addPage([595.28, 841.89]);
  tulis(p2, en ? 'Appendix' : 'Lampiran', 56, 770, 20, true);
  tulis(p2, en ? 'Second sample page: closing paragraph and signature.' : 'Halaman kedua contoh: paragraf penutup dan tanda tangan.', 56, 742, 11);
  tulis(p2, en ? 'This sample report is prepared for testing PDF to Word' : 'Demikian laporan contoh ini disusun untuk keperluan', 56, 706, 11);
  tulis(p2, en ? 'conversion without upload.' : 'pengujian konversi PDF ke Word tanpa unggah.', 56, 690, 11);
  tulis(p2, en ? 'Jakarta, 14 December 2026' : 'Jakarta, 14 Desember 2026', 56, 640, 11);
  tulis(p2, en ? 'Sample Sales Team' : 'Tim Penjualan Contoh', 56, 600, 11, true);
  doc.setTitle(en ? 'Sample Sales Report' : 'Laporan Penjualan Contoh');
  const bytes = await doc.save();
  return bytes.buffer.slice(
    bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** PDF contoh hasil scan: gambar saja, tanpa lapisan teks. */
export async function contohPdfScan(locale: 'id' | 'en' = 'id'): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595.28, 841.89]);
  page.drawRectangle({
    x: 56, y: 300, width: 483, height: 420,
    color: rgb(0.93, 0.94, 0.96), borderWidth: 1,
    borderColor: rgb(0.6, 0.65, 0.72),
  });
  for (let r = 0; r < 12; r++) {
    page.drawRectangle({
      x: 86, y: 660 - r * 28, width: 420 - (r % 3) * 60, height: 9,
      color: rgb(0.45, 0.5, 0.58),
    });
  }
  doc.setTitle(locale === 'en' ? 'Sample scan without a text layer' : 'Contoh scan tanpa lapisan teks');
  const bytes = await doc.save();
  return bytes.buffer.slice(
    bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export { teksRun };
