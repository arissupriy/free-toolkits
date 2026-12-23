// Render PDF label pengiriman (dipisah dari label-pengiriman.ts pada
// gelombang 2): pdf-lib 411 KiB chunk hanya dimuat dinamis saat pengguna
// menekan tombol unduh PDF, bukan pada muat awal halaman.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { sanitizeWinAnsi } from './a4-text.ts';
import {
  MM, LABEL_MM, A4_MM, A4_4UP_SCALE, layoutLabel, code128Modules, isBlank,
  type LabelData, type LabelBlock,
} from './label-pengiriman.ts';

// ---- Render PDF ----

function drawBlock(page: PDFPage, block: LabelBlock, x: number, topY: number, innerW: number, scale: number, fonts: { regular: PDFFont; bold: PDFFont }) {
  let y = block.y;
  for (const ln of block.lines) {
    const font = ln.bold ? fonts.bold : fonts.regular;
    const size = ln.size * scale;
    const text = sanitizeWinAnsi(ln.text);
    const w = font.widthOfTextAtSize(text, size);
    const tx = ln.align === 'center' ? x + (innerW * scale - w) / 2
      : ln.align === 'right' ? x + innerW * scale - w : x;
    page.drawText(text, {
      x: tx, y: topY - (y + ln.size) * scale, size, font,
      color: ln.muted ? rgb(0.35, 0.35, 0.35) : rgb(0, 0, 0),
    });
    y += ln.size * block.lineHeight;
  }
  return y;
}

/** Gambar satu label; (x, topY) = sudut kiri-atas dalam koordinat PDF. */
function drawLabel(page: PDFPage, l: LabelData, x: number, topY: number, scale: number, fonts: { regular: PDFFont; bold: PDFFont }, locale: 'id' | 'en' = 'id') {
  const lay = layoutLabel(l, locale);
  const innerW = lay.width - lay.pad * 2;
  const ix = x + lay.pad * scale;
  const line = (yFromTop: number, thickness = 0.8) => page.drawLine({
    start: { x: ix, y: topY - yFromTop * scale },
    end: { x: ix + innerW * scale, y: topY - yFromTop * scale },
    thickness: thickness * scale, color: rgb(0, 0, 0),
  });

  drawBlock(page, lay.header, ix, topY, innerW, scale, fonts);
  if (!isBlank(l.layanan)) {
    const text = sanitizeWinAnsi(l.layanan.trim().toUpperCase());
    const size = 13 * scale;
    const w = fonts.bold.widthOfTextAtSize(text, size);
    page.drawRectangle({
      x: ix + innerW * scale - w - 12 * scale, y: topY - (lay.pad + 19) * scale,
      width: w + 12 * scale, height: 20 * scale,
      borderColor: rgb(0, 0, 0), borderWidth: 1.1 * scale,
    });
    page.drawText(text, { x: ix + innerW * scale - w - 6 * scale, y: topY - (lay.pad + 14.5) * scale, size, font: fonts.bold });
  }
  line(lay.pad + 24, 1.4);

  const modules = code128Modules(l.resi);
  if (modules) {
    const quiet = 10;
    const moduleW = (innerW * scale) / (modules.length + quiet * 2);
    const barsTop = topY - lay.barcodeY * scale;
    const barsH = 58 * scale;
    let runStart: number | null = null;
    for (let i = 0; i <= modules.length; i++) {
      const on = i < modules.length && modules[i] === '1';
      if (on && runStart === null) runStart = i;
      if (!on && runStart !== null) {
        page.drawRectangle({
          x: ix + (quiet + runStart) * moduleW, y: barsTop - barsH,
          width: (i - runStart) * moduleW, height: barsH, color: rgb(0, 0, 0),
        });
        runStart = null;
      }
    }
    const resiText = sanitizeWinAnsi(l.resi.trim());
    const size = 13 * scale;
    const w = fonts.bold.widthOfTextAtSize(resiText, size);
    page.drawText(resiText, { x: ix + (innerW * scale - w) / 2, y: barsTop - barsH - 15 * scale, size, font: fonts.bold });
  } else {
    const text = isBlank(l.resi) ? (locale === 'en' ? '- no tracking number -' : '- tanpa nomor resi -') : (locale === 'en' ? '- tracking cannot be barcoded -' : '- resi tidak dapat dibarcode -');
    const size = 11 * scale;
    const w = fonts.regular.widthOfTextAtSize(text, size);
    page.drawText(text, { x: ix + (innerW * scale - w) / 2, y: topY - (lay.barcodeY + 18) * scale, size, font: fonts.regular, color: rgb(0.35, 0.35, 0.35) });
  }
  line(lay.barcodeY + lay.barcodeH + 2, 0.7);

  drawBlock(page, lay.penerima, ix, topY, innerW, scale, fonts);
  if (lay.catatan) {
    const h = lay.catatan.lines.reduce((s, ln) => s + ln.size * 1.28, 0) + 8;
    page.drawRectangle({
      x: ix, y: topY - (lay.catatan.y + h) * scale,
      width: innerW * scale, height: h * scale,
      borderColor: rgb(0.45, 0.45, 0.45), borderWidth: 0.7 * scale,
    });
    drawBlock(page, { ...lay.catatan, y: lay.catatan.y + 4 }, ix + 6 * scale, topY, innerW - 12, scale, fonts);
  }

  line(lay.pengirim.y - 4, 0.7);
  drawBlock(page, lay.pengirim, ix, topY, innerW, scale, fonts);
  const footer = locale === 'en' ? 'Not an official courier label - tracking issued by the courier' : 'Bukan label resmi ekspedisi - resi diterbitkan ekspedisi';
  const fSize = 7 * scale;
  const fw = fonts.regular.widthOfTextAtSize(footer, fSize);
  page.drawText(footer, {
    x: ix + (innerW * scale - fw) / 2, y: topY - (lay.footerY + 7) * scale,
    size: fSize, font: fonts.regular, color: rgb(0.45, 0.45, 0.45),
  });
}

export type LabelPdfMode = 'thermal' | 'a4';

/**
 * PDF label: thermal = 1 halaman persis 100×150 mm per label;
 * a4 = 4 label per halaman A4 berskala A4_4UP_SCALE + garis potong.
 */
export async function renderLabelsPdf(labels: LabelData[], mode: LabelPdfMode, locale: 'id' | 'en' = 'id'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  if (mode === 'thermal') {
    for (const l of labels) {
      const page = doc.addPage([LABEL_MM.w * MM, LABEL_MM.h * MM]);
      drawLabel(page, l, 0, LABEL_MM.h * MM, 1, fonts, locale);
    }
  } else {
    const pageW = A4_MM.w * MM;
    const pageH = A4_MM.h * MM;
    const margin = 5 * MM;
    const cellW = (pageW - margin * 2) / 2;
    const cellH = (pageH - margin * 2) / 2;
    for (let i = 0; i < labels.length; i += 4) {
      const page = doc.addPage([pageW, pageH]);
      labels.slice(i, i + 4).forEach((l, j) => {
        const col = j % 2;
        const row = Math.floor(j / 2);
        const cellX = margin + col * cellW;
        const cellTop = pageH - margin - row * cellH;
        // Garis potong putus-putus mengelilingi sel.
        page.drawRectangle({
          x: cellX, y: cellTop - cellH, width: cellW, height: cellH,
          borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5, borderDashArray: [4, 4],
        });
        const lw = LABEL_MM.w * MM * A4_4UP_SCALE;
        const lh = LABEL_MM.h * MM * A4_4UP_SCALE;
        drawLabel(page, l, cellX + (cellW - lw) / 2, cellTop - (cellH - lh) / 2, A4_4UP_SCALE, fonts, locale);
      });
    }
  }
  return doc.save();
}
