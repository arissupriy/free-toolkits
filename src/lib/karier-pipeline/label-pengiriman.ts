// Label pengiriman olshop (Sprint KAR-7, spec §2.10): model label
// thermal 100×150 mm, layout teks berpenyusutan font bertahap,
// barcode resi Code128 (encoder jsbarcode existing — data modul yang
// sama untuk pratinjau SVG dan bar vektor PDF), pemetaan batch CSV,
// Render PDF presisi mm hidup di label-pdf.ts (diimpor dinamis saat
// tombol unduh ditekan agar pdf-lib tidak membebani muat awal —
// gelombang 2; thermal persis 100×150; A4 4-up
// diperkecil terhitung karena 2×2 label 100×150 = 200×300 mm tidak
// muat di A4 210×297 — skala dinyatakan jujur, bukan diklaim persis).
// Label ini BUKAN label resmi ekspedisi/marketplace dan tidak
// menerbitkan nomor resi. Alamat pembeli hanya hidup di memori
// halaman; satu-satunya penyimpanan adalah profil pengirim lokal
// berlabel yang dapat dihapus (di komponen).
import JsBarcode from 'jsbarcode';
import { approxMeasure, sanitizeWinAnsi } from './a4-text.ts';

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

export const isBlank = (s: string) => s.trim() === '';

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

export function layoutLabel(l: LabelData, locale: 'id' | 'en' = 'id'): LabelLayout {
  const width = LABEL_MM.w * MM;
  const height = LABEL_MM.h * MM;
  const pad = 4 * MM;
  const innerW = width - pad * 2;
  const hasResi = !isBlank(l.resi);

  const header: LabelBlock = {
    y: pad, lineHeight: 20,
    lines: [{ text: sanitizeWinAnsi(l.ekspedisi.trim() || (locale === 'en' ? 'Courier' : 'Ekspedisi')), size: 17, bold: true, align: 'left' }],
  };
  const barcodeY = pad + 26;
  const barcodeH = hasResi ? 78 : 30;

  // Blok pengirim dipaku di bawah; tingginya dihitung dulu.
  const pengirimNama = wrap(l.pengirim || '—', 11.5, true, innerW, 1);
  const pengirimAlamat = wrap(l.pengirimAlamat, 10, false, innerW, 2);
  const pengirimLines: LabelLine[] = [
    { text: locale === 'en' ? 'FROM:' : 'DARI:', size: 8.5, bold: true, align: 'left', muted: true },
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
      { text: locale === 'en' ? 'TO:' : 'KEPADA:', size: 8.5, bold: true, align: 'left', muted: true },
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
