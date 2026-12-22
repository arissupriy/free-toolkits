// Editor Excel XLSX (Gelombang G chunk 4): logika murni grid editor —
// parse masukan sel, tampilan nilai + format angka umum, gaya sel ke
// CSS, nama sheet. Workbook-nya sendiri dipegang ExcelJS 4.4.0 (lazy,
// hanya di komponen); modul ini tidak mengimpor ExcelJS agar teruji di
// Node (tests/xlsx-editor.test.mjs) dan ringan di muat awal halaman.
//
// Kejujuran rumus: tidak ada mesin hitung di sini. Sel rumus
// menampilkan nilai tersimpan terakhir dari berkas; ekspor menyetel
// fullCalcOnLoad agar Excel/LibreOffice menghitung ulang saat dibuka.

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_RENDER_ROWS = 300;
export const MAX_RENDER_COLS = 60;

/** 1 -> A, 26 -> Z, 27 -> AA. */
export function colLetter(col: number): string {
  let s = '';
  let n = col;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s || 'A';
}

export type ParsedCell =
  | { kind: 'empty' }
  | { kind: 'formula'; formula: string }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'date'; value: Date }
  | { kind: 'text'; value: string };

/**
 * Parse teks suntingan sel. Aturan dinyatakan di UI:
 * - kosong -> sel dikosongkan
 * - diawali "=" -> rumus (tanpa hasil hitung; Excel menghitung ulang)
 * - angka polos / format Indonesia (1.250.000, 3,5) -> angka
 * - TRUE/FALSE -> boolean; yyyy-mm-dd -> tanggal
 * - diawali "'" -> teks apa adanya sesudah apostrof (escape)
 * - selain itu teks. Kode berawalan nol (00123) tetap teks.
 */
export function parseCellInput(raw: string): ParsedCell {
  const t = raw.trim();
  if (t === '') return { kind: 'empty' };
  if (t.startsWith("'")) return { kind: 'text', value: t.slice(1) };
  if (t.startsWith('=') && t.length > 1) return { kind: 'formula', formula: t.slice(1) };
  if (/^(true|false)$/i.test(t)) return { kind: 'boolean', value: t.toLowerCase() === 'true' };
  const dm = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dm) {
    const d = new Date(Date.UTC(+dm[1], +dm[2] - 1, +dm[3]));
    if (!Number.isNaN(d.getTime())) return { kind: 'date', value: d };
  }
  if (/^-?0\d/.test(t)) return { kind: 'text', value: t }; // kode berawalan nol
  // Angka Indonesia: 1.250.000 / 1.250.000,50 / 3,5 — hanya bila polanya pas.
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) || /^-?\d+,\d+$/.test(t)) {
    return { kind: 'number', value: Number(t.replace(/\./g, '').replace(',', '.')) };
  }
  if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(t)) return { kind: 'number', value: Number(t) };
  return { kind: 'text', value: t };
}

export interface FormulaValue { formula?: string; sharedFormula?: string; result?: unknown }
export interface RichTextValue { richText: { text: string }[] }
export interface HyperlinkValue { text?: string; hyperlink?: string }

export function isFormulaValue(v: unknown): v is FormulaValue {
  return typeof v === 'object' && v !== null && ('formula' in v || 'sharedFormula' in v);
}

/** Teks mentah untuk formula bar / suntingan (rumus tampil sebagai =…). */
export function rawCellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (isFormulaValue(v)) return '=' + (v.formula ?? v.sharedFormula ?? '');
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    const o = v as RichTextValue & HyperlinkValue & { error?: string };
    if (Array.isArray(o.richText)) return o.richText.map((r) => r.text).join('');
    if (typeof o.text === 'string') return o.text;
    if (typeof o.error === 'string') return o.error;
    return '';
  }
  return String(v);
}

const nfId = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 10 });
const nfId2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfEn = new Intl.NumberFormat('en-US', { maximumFractionDigits: 10 });
const nfEn2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Tampilan sel di grid: nilai + format angka umum Excel yang dikenali
 * (ribuan, desimal tetap, persen, mata uang Rp/$/€, tanggal). Format
 * lain tampil nilai polos — dinyatakan sebagai pendekatan tampilan,
 * format aslinya tetap utuh di berkas ekspor.
 */
export function displayCellText(v: unknown, numFmt?: string, locale: 'id' | 'en' = 'id'): string {
  if (v === null || v === undefined) return '';
  if (isFormulaValue(v)) return displayCellText(v.result, numFmt, locale);
  const nf = locale === 'en' ? nfEn : nfId;
  const nf2 = locale === 'en' ? nfEn2 : nfId2;
  if (v instanceof Date) {
    return v.toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') {
    const f = (numFmt ?? '').toLowerCase();
    if (f.includes('%')) return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: 2 }).format(v * 100) + '%';
    if (/rp|idr/.test(f)) return 'Rp' + nf.format(Math.round(v));
    if (f.includes('$')) return '$' + nf2.format(v);
    if (f.includes('€')) return '€' + nf2.format(v);
    if (/0\.00/.test(f)) return nf2.format(v);
    if (/#,##0/.test(f)) return nf.format(v);
    return String(v);
  }
  return rawCellText(v);
}

/** ARGB Excel (AARRGGBB) -> CSS; alpha 00 / theme tak dikenal -> null. */
export function argbToCss(argb?: string): string | null {
  if (!argb || typeof argb !== 'string') return null;
  const m = argb.match(/^(?:([0-9a-f]{2}))?([0-9a-f]{6})$/i);
  if (!m) return null;
  if (m[1] && m[1].toLowerCase() === '00') return null;
  return '#' + m[2].toLowerCase();
}

interface FontLike { bold?: boolean; italic?: boolean; size?: number; color?: { argb?: string }; name?: string; underline?: unknown; strike?: boolean }
interface FillLike { type?: string; pattern?: string; fgColor?: { argb?: string }; bgColor?: { argb?: string } }
interface AlignLike { horizontal?: string; vertical?: string; wrapText?: boolean }

/** Gaya sel ExcelJS -> deklarasi CSS sebaris (pendekatan tampilan grid). */
export function styleToCss(font?: FontLike, fill?: FillLike, alignment?: AlignLike): string {
  const out: string[] = [];
  if (font?.bold) out.push('font-weight:700');
  if (font?.italic) out.push('font-style:italic');
  if (font?.size) out.push(`font-size:${Math.min(28, Math.max(10, font.size))}px`);
  const fc = argbToCss(font?.color?.argb);
  if (fc) out.push(`color:${fc}`);
  if (font?.underline) out.push('text-decoration:underline');
  if (font?.strike) out.push('text-decoration:line-through');
  if (fill?.type === 'pattern' && fill.pattern && fill.pattern !== 'none') {
    const bg = argbToCss(fill.fgColor?.argb) ?? argbToCss(fill.bgColor?.argb);
    if (bg) out.push(`background:${bg}`);
  }
  const h = alignment?.horizontal;
  if (h === 'center' || h === 'right' || h === 'left' || h === 'justify') out.push(`text-align:${h}`);
  if (alignment?.wrapText) out.push('white-space:normal;word-break:break-word');
  return out.join(';');
}

/** Nama sheet sah menurut Excel: 1–31 char, tanpa \ / ? * [ ] : */
export function validateSheetName(name: string, existing: string[], self?: string): string | null {
  const t = name.trim();
  if (!t) return 'Nama sheet tidak boleh kosong.';
  if (t.length > 31) return 'Nama sheet maks 31 karakter (aturan Excel).';
  if (/[\\/?*[\]:]/.test(t)) return 'Nama sheet tidak boleh memuat \\ / ? * [ ] :';
  if (existing.some((e) => e.toLowerCase() === t.toLowerCase() && e !== self)) {
    return `Sheet “${t}” sudah ada.`;
  }
  return null;
}

/** Nama berkas ekspor: nama asal + "-diedit.xlsx". */
export function exportName(fileName: string): string {
  const base = fileName.replace(/\.(xlsx|xlsm|xls)$/i, '').trim() || 'workbook';
  return `${base}-diedit.xlsx`;
}
