// Label pengiriman olshop (Sprint KAR-7, spec §2.10): model label
// thermal 100×150 mm, layout teks berpenyusutan font bertahap,
// barcode resi Code128 (encoder jsbarcode existing — data modul yang
// sama untuk pratinjau SVG dan bar vektor PDF), pemetaan batch CSV,
// dan render PDF presisi mm (thermal persis 100×150; A4 4-up
// diperkecil terhitung karena 2×2 label 100×150 = 200×300 mm tidak
// muat di A4 210×297 — skala dinyatakan jujur, bukan diklaim persis).
// Label ini BUKAN label resmi ekspedisi/marketplace dan tidak
// menerbitkan nomor resi. Alamat pembeli hanya hidup di memori
// halaman; satu-satunya penyimpanan adalah profil pengirim lokal
// berlabel yang dapat dihapus (di komponen).
import JsBarcode from 'jsbarcode';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { approxMeasure, sanitizeWinAnsi } from './a4.ts';

export const MM = 72 / 25.4;
export const LABEL_MM = { w: 100, h: 150 } as const;
export const A4_MM = { w: 210, h: 297 } as const;
/** Skala A4 4-up: sel (210−10)/2 × (297−10)/2 mm untuk label 100×150. */
export const A4_4UP_SCALE = Math.min(100 / LABEL_MM.w, 143.5 / LABEL_MM.h);
export const A4_4UP_LABEL_MM = {
  w: Math.round(LABEL_MM.w * A4_4UP_SCALE * 10) / 10,
  h: Math.round(LABEL_MM.h * A4_4UP_SCALE * 10) / 10,
};
export const BATCH_CAP = 500;
export const SENDER_STORE_KEY = 'free.label-pengiriman.pengirim.v1';
export const EKSPEDISI_CHIPS = ['JNE', 'J&T Express', 'SiCepat', 'AnterAja', 'POS Indonesia', 'TIKI', 'Ninja Xpress', 'Lion Parcel'];

export interface LabelData {
  ekspedisi: string;
  layanan: string;
  resi: string;
  penerima: string;
  penerimaAlamat: string;
  penerimaHp: string;
  catatan: string;
  pengirim: string;
  pengirimAlamat: string;
  pengirimHp: string;
}

export const emptyLabel = (): LabelData => ({
  ekspedisi: '', layanan: '', resi: '',
  penerima: '', penerimaAlamat: '', penerimaHp: '', catatan: '',
  pengirim: '', pengirimAlamat: '', pengirimHp: '',
});

/** Contoh SINTETIS berlabel contoh di UI — bukan data orang nyata. */
export const EXAMPLE_LABEL: LabelData = {
  ekspedisi: 'JNE', layanan: 'REG', resi: 'JNE1234567890CONTOH',
  penerima: 'Sari Contoh', penerimaAlamat: 'Jl. Merdeka No. 10, RT 03/RW 05, Kel. Sukamaju, Kec. Coblong, Kota Bandung 40135',
  penerimaHp: '0812-0000-0000', catatan: 'Isi: 1 pcs kaos (contoh) — jangan dibanting',
  pengirim: 'Toko Contoh Sejahtera', pengirimAlamat: 'Jl. Asia Afrika No. 8, Kota Bandung',
  pengirimHp: '0821-0000-0000',
};

const isBlank = (s: string) => s.trim() === '';

/** Masalah label tunggal; fatal = tidak layak cetak. */
export function validateLabel(l: LabelData): { fatal: string[]; warn: string[] } {
  const fatal: string[] = [];
  const warn: string[] = [];
  if (isBlank(l.penerima)) fatal.push('Nama penerima kosong');
  if (isBlank(l.penerimaAlamat)) fatal.push('Alamat penerima kosong');
  if (isBlank(l.resi)) warn.push('Tanpa nomor resi — barcode tidak digambar');
  else if (!/^[\x20-\x7E]+$/.test(l.resi.trim())) warn.push('Resi mengandung karakter non-ASCII — Code128 tidak bisa mengkodekannya');
  else if (l.resi.trim().length > 40) warn.push('Resi lebih dari 40 karakter — bar barcode jadi sangat tipis');
  if (isBlank(l.pengirim)) warn.push('Nama pengirim kosong');
  return { fatal, warn };
}

/**
 * Data modul Code128 ('1' = bar) dari encoder jsbarcode yang sama
 * dengan pratinjau. Null bila resi kosong / tak terkode.
 */
export function code128Modules(resi: string): string | null {
  const text = resi.trim();
  if (!text || !/^[\x20-\x7E]+$/.test(text)) return null;
  const el: { encodings?: { text: string; data: string }[] } = {};
  try {
    JsBarcode(el, text, { format: 'CODE128', displayValue: false });
  } catch {
    return null;
  }
  const enc = el.encodings?.[0];
  return enc && enc.text === text && /^[01]+$/.test(enc.data) ? enc.data : null;
}

// ---- Layout label (satuan pt, y dari atas) ----

export interface LabelLine { text: string; size: number; bold: boolean; align: 'left' | 'center' | 'right'; muted?: boolean }
export interface LabelBlock { y: number; lines: LabelLine[]; lineHeight: number }
export interface LabelLayout {
  width: number; height: number; pad: number;
  header: LabelBlock; barcodeY: number; barcodeH: number;
  penerima: LabelBlock; catatan: LabelBlock | null;
  pengirim: LabelBlock; footerY: number;
  /** 0 = ukuran penuh; >0 = font penerima menyusut bertahap. */
  shrinkStep: number;
  /** Teks tetap meluber pada ukuran terkecil (baris terpotong). */
  overflow: boolean;
  truncatedLines: number;
}

function wrap(text: string, size: number, bold: boolean, maxWidth: number, maxLines: number): { lines: string[]; truncated: number } {
  const out: string[] = [];
  for (const raw of sanitizeWinAnsi(text).split('\n')) {
    const words = raw.split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let cur = '';
    for (const word of words) {
      const cand = cur ? `${cur} ${word}` : word;
      if (approxMeasure(cand, size, bold) <= maxWidth) { cur = cand; continue; }
      if (cur) out.push(cur);
      // Kata tunggal lebih lebar dari baris: pecah per karakter.
      let rest = word;
      while (approxMeasure(rest, size, bold) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && approxMeasure(rest.slice(0, cut), size, bold) > maxWidth) cut--;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      cur = rest;
    }
    if (cur) out.push(cur);
  }
  const truncated = Math.max(0, out.length - maxLines);
  return { lines: out.slice(0, maxLines), truncated };
}

const SHRINK = [1, 0.92, 0.85, 0.78];

export function layoutLabel(l: LabelData): LabelLayout {
  const width = LABEL_MM.w * MM;
  const height = LABEL_MM.h * MM;
  const pad = 4 * MM;
  const innerW = width - pad * 2;
  const hasResi = !isBlank(l.resi);

  const header: LabelBlock = {
    y: pad, lineHeight: 20,
    lines: [{ text: sanitizeWinAnsi(l.ekspedisi.trim() || 'Ekspedisi'), size: 17, bold: true, align: 'left' }],
  };
  const barcodeY = pad + 26;
  const barcodeH = hasResi ? 78 : 30;

  // Blok pengirim dipaku di bawah; tingginya dihitung dulu.
  const pengirimNama = wrap(l.pengirim || '—', 11.5, true, innerW, 1);
  const pengirimAlamat = wrap(l.pengirimAlamat, 10, false, innerW, 2);
  const pengirimLines: LabelLine[] = [
    { text: 'DARI:', size: 8.5, bold: true, align: 'left', muted: true },
    ...pengirimNama.lines.map((t) => ({ text: t, size: 11.5, bold: true, align: 'left' as const })),
    ...pengirimAlamat.lines.map((t) => ({ text: t, size: 10, bold: false, align: 'left' as const })),
  ];
  if (!isBlank(l.pengirimHp)) pengirimLines.push({ text: `HP ${l.pengirimHp.trim()}`, size: 10, bold: false, align: 'left' });
  const pengirimH = pengirimLines.reduce((s, ln) => s + ln.size * 1.28, 0) + 8;
  const footerY = height - pad - 8;
  const pengirim: LabelBlock = { y: footerY - pengirimH, lines: pengirimLines, lineHeight: 1.28 };

  const penerimaY = barcodeY + barcodeH + 8;
  const available = pengirim.y - 8 - penerimaY;

  let chosen: { block: LabelBlock; catatan: LabelBlock | null; step: number; truncated: number; fits: boolean } | null = null;
  for (let step = 0; step < SHRINK.length; step++) {
    const k = SHRINK[step];
    const namaSize = 17 * k;
    const alamatSize = 12 * k;
    const nama = wrap(l.penerima || '—', namaSize, true, innerW, 2);
    const alamat = wrap(l.penerimaAlamat || '—', alamatSize, false, innerW, 6);
    const lines: LabelLine[] = [
      { text: 'KEPADA:', size: 8.5, bold: true, align: 'left', muted: true },
      ...nama.lines.map((t) => ({ text: t, size: namaSize, bold: true, align: 'left' as const })),
      ...alamat.lines.map((t) => ({ text: t, size: alamatSize, bold: false, align: 'left' as const })),
    ];
    if (!isBlank(l.penerimaHp)) lines.push({ text: `HP ${l.penerimaHp.trim()}`, size: 11.5 * k, bold: true, align: 'left' });
    let h = lines.reduce((s, ln) => s + ln.size * 1.28, 0);
    let catatan: LabelBlock | null = null;
    let truncated = nama.truncated + alamat.truncated;
    if (!isBlank(l.catatan)) {
      const c = wrap(l.catatan, 10 * k, false, innerW - 12, 2);
      truncated += c.truncated;
      catatan = {
        y: penerimaY + h + 6, lineHeight: 1.28,
        lines: c.lines.map((t) => ({ text: t, size: 10 * k, bold: false, align: 'left' as const })),
      };
      h += 6 + c.lines.length * 10 * k * 1.28 + 8;
    }
    const fits = h <= available && truncated === 0;
    chosen = { block: { y: penerimaY, lines, lineHeight: 1.28 }, catatan, step, truncated, fits };
    if (fits) break;
  }
  const c = chosen!;
  return {
    width, height, pad, header, barcodeY, barcodeH,
    penerima: c.block, catatan: c.catatan, pengirim, footerY,
    shrinkStep: c.step, overflow: !c.fits, truncatedLines: c.truncated,
  };
}

// ---- Batch CSV ----

export type CsvField = 'penerima' | 'penerimaAlamat' | 'penerimaHp' | 'resi' | 'ekspedisi' | 'layanan' | 'catatan';
export const CSV_FIELDS: { id: CsvField; label: string; synonyms: string[] }[] = [
  { id: 'penerima', label: 'Nama penerima', synonyms: ['penerima', 'nama penerima', 'nama', 'pembeli', 'recipient', 'name', 'customer'] },
  { id: 'penerimaAlamat', label: 'Alamat penerima', synonyms: ['alamat penerima', 'alamat', 'address', 'alamat lengkap'] },
  { id: 'penerimaHp', label: 'No. HP penerima', synonyms: ['hp penerima', 'no hp', 'hp', 'telepon', 'phone', 'whatsapp', 'wa', 'no telepon'] },
  { id: 'resi', label: 'Nomor resi', synonyms: ['no resi', 'resi', 'awb', 'tracking', 'nomor resi', 'no awb'] },
  { id: 'ekspedisi', label: 'Ekspedisi', synonyms: ['ekspedisi', 'kurir', 'courier', 'jasa kirim'] },
  { id: 'layanan', label: 'Layanan', synonyms: ['layanan', 'service', 'paket'] },
  { id: 'catatan', label: 'Catatan / isi paket', synonyms: ['catatan', 'isi paket', 'isi', 'note', 'keterangan'] },
];
export type CsvMapping = Partial<Record<CsvField, string>>;

const normHeader = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function guessMapping(headers: string[]): CsvMapping {
  const mapping: CsvMapping = {};
  const used = new Set<string>();
  for (const field of CSV_FIELDS) {
    const exact = headers.find((h) => !used.has(h) && field.synonyms.includes(normHeader(h)));
    const partial = exact ?? headers.find((h) => !used.has(h) && field.synonyms.some((s) => normHeader(h).includes(s)));
    if (partial) { mapping[field.id] = partial; used.add(partial); }
  }
  return mapping;
}

export interface BatchRow { index: number; label: LabelData; fatal: string[]; warn: string[] }

export function mapCsvRows(
  rows: Record<string, string>[],
  mapping: CsvMapping,
  sender: Pick<LabelData, 'pengirim' | 'pengirimAlamat' | 'pengirimHp' | 'ekspedisi' | 'layanan'>,
): BatchRow[] {
  const seenResi = new Map<string, number>();
  return rows.slice(0, BATCH_CAP).map((row, i) => {
    const get = (f: CsvField) => (mapping[f] ? String(row[mapping[f]!] ?? '').trim() : '');
    const label: LabelData = {
      ...emptyLabel(), ...sender,
      penerima: get('penerima'), penerimaAlamat: get('penerimaAlamat'),
      penerimaHp: get('penerimaHp'), resi: get('resi'),
      ekspedisi: get('ekspedisi') || sender.ekspedisi,
      layanan: get('layanan') || sender.layanan,
      catatan: get('catatan'),
    };
    const { fatal, warn } = validateLabel(label);
    const resiKey = label.resi.trim().toUpperCase();
    if (resiKey) {
      const first = seenResi.get(resiKey);
      if (first !== undefined) warn.push(`Resi duplikat dengan baris ${first + 1}`);
      else seenResi.set(resiKey, i);
    }
    if (layoutLabel(label).overflow) warn.push('Teks meluber dari label — perpendek alamat/catatan');
    return { index: i, label, fatal, warn };
  });
}

export const CSV_TEMPLATE =
  'penerima,alamat,hp,resi,ekspedisi,layanan,catatan\n' +
  '"Sari Contoh","Jl. Merdeka No. 10, Kota Bandung 40135",081200000000,JNE1234567890CONTOH,JNE,REG,"Isi: 1 pcs kaos (contoh)"\n' +
  '"Budi Contoh","Jl. Sudirman No. 25, Jakarta Pusat 10220",082100000000,JNE1234567891CONTOH,JNE,REG,"Isi: 2 pcs buku (contoh)"\n';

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
function drawLabel(page: PDFPage, l: LabelData, x: number, topY: number, scale: number, fonts: { regular: PDFFont; bold: PDFFont }) {
  const lay = layoutLabel(l);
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
    const text = isBlank(l.resi) ? '- tanpa nomor resi -' : '- resi tidak dapat dibarcode -';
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
  const footer = 'Bukan label resmi ekspedisi - resi diterbitkan ekspedisi';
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
export async function renderLabelsPdf(labels: LabelData[], mode: LabelPdfMode): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  if (mode === 'thermal') {
    for (const l of labels) {
      const page = doc.addPage([LABEL_MM.w * MM, LABEL_MM.h * MM]);
      drawLabel(page, l, 0, LABEL_MM.h * MM, 1, fonts);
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
        drawLabel(page, l, cellX + (cellW - lw) / 2, cellTop - (cellH - lh) / 2, A4_4UP_SCALE, fonts);
      });
    }
  }
  return doc.save();
}
