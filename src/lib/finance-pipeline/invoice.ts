// invoice.ts — model dokumen + hitungan + pembangun dokumen cetak
// #135 (delta 10-08). Fungsi MURNI, dapat difixture di Node:
//
// - computeInvoiceTotals(model) adalah SUMBER KEBENARAN TUNGGAL
//   hitungan: kanvas pratinjau layar dan dokumen cetak memakai fungsi
//   yang sama, sehingga yang dilihat pengguna persis yang tercetak.
// - buildInvoiceDocument(model) mengembalikan dokumen HTML LENGKAP
//   (kepala + INVOICE_PRINT_CSS + badan) untuk jalur cetak print-iframe
//   pola MarkdownPdfTool (blob URL + iframe 1px + print) — BUKAN
//   pdf-lib. buildInvoiceBodyHtml(model) adalah badan yang sama,
//   dipakai pratinjau layar dengan CSS layar bergaya A4.
// - SEMUA string pengguna di-escape HTML (delta 10-08): nama, alamat,
//   deskripsi item adalah input bebas — tidak ada HTML mentah pengguna
//   yang lolos ke dokumen maupun pratinjau.
// - Tarif pajak datang DARI MODEL (taxRatePct + taxLabel) — tidak ada
//   tarif yang ditanam di modul ini; preset berlabel sumber hidup di
//   TAX_PRESETS untuk dipilih pengguna (delta 10-09).
// - Penyimpanan: default TANPA penyimpanan. Template opt-in hanya
//   menyimpan identitas penjual + tarif/label + pola nomor ke
//   free.invoice-template.v1 (delta 10-08/10-20) — isi item dan data
//   pembeli TIDAK pernah ikut disimpan.

import { formatIDR, roundIDR } from './money.ts';
import { kapitalAwal, terbilang } from './terbilang.ts';

/** Pernyataan wajib (Jebakan 1): tampil di halaman tool DAN dokumen. */
export const NOT_TAX_INVOICE_STATEMENT =
  'Invoice ini adalah dokumen komersial, bukan faktur pajak. Faktur pajak yang sah diterbitkan melalui e-Faktur DJP.';

/**
 * Preset PPN berlabel sumber (delta 10-09, keputusan §7.1 konsep).
 * Tarif resmi 12% × DPP nilai lain 11/12 = efektif 11% untuk BKP/JKP
 * selain barang mewah (PMK 131/2024 Pasal 2–3); barang mewah memakai
 * DPP penuh. Preset hanya jalan pintas input — tarif bebas tetap
 * dapat diketik pengguna.
 */
export const TAX_PRESETS: { ratePct: number; label: string }[] = [
  { ratePct: 11, label: 'PPN efektif 11% (DPP nilai lain, PMK 131/2024 — non-mewah)' },
  { ratePct: 12, label: 'PPN 12% (barang mewah)' },
  { ratePct: 0, label: '0% / non-PKP' },
];

export interface InvoiceParty {
  name: string;
  address?: string;
  npwp?: string;
  contact?: string;
}

export interface InvoiceItem {
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  /** Diskon per baris dalam persen (0–100); opsional. */
  discountPct?: number;
}

export type InvoiceStatus = 'paid' | 'unpaid';

export interface InvoiceModel {
  mode: 'invoice' | 'receipt';
  seller: InvoiceParty;
  buyer: InvoiceParty;
  number: string;
  /** Tanggal terbit, format bebas ditampilkan apa adanya bila bukan ISO. */
  issueDate: string;
  /** Jatuh tempo (mode invoice). */
  dueDate?: string;
  items: InvoiceItem[];
  /** Diskon global dalam persen dari subtotal (0–100). */
  globalDiscountPct?: number;
  /** Diskon global nominal rupiah; bila > 0, dipakai menggantikan persen. */
  globalDiscountAmount?: number;
  /** Tarif pajak dalam persen — DARI MODEL, bukan konstanta modul. */
  taxRatePct: number;
  /** Label tarif (mis. label preset terpilih) — ikut tercetak. */
  taxLabel: string;
  notes?: string;
  paymentInfo?: string;
  status: InvoiceStatus;
  /** Mode kwitansi: tanggal pembayaran. */
  paymentDate?: string;
  /** Mode kwitansi: metode pembayaran (tunai/transfer/dll). */
  paymentMethod?: string;
  /** Logo sebagai object URL lokal (tidak pernah diunggah). */
  logoUrl?: string;
}

export interface InvoiceLineTotal extends InvoiceItem {
  /** roundIDR(qty × unitPrice × (1 − discountPct/100)). */
  lineTotal: number;
}

export interface InvoiceTotals {
  lines: InvoiceLineTotal[];
  subtotal: number;
  globalDiscount: number;
  /** Dasar Pengenaan Pajak = subtotal − diskon global (≥ 0). */
  dpp: number;
  tax: number;
  total: number;
  /** Ejaan total; null bila total di luar rentang terbilang. */
  terbilangTotal: string | null;
}

const clampPct = (v: number | undefined): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;

/**
 * Hitung total invoice dari model. Pembulatan roundIDR PER BARIS
 * (dokumen rupiah): total baris = roundIDR(qty × harga × (1 −
 * diskon%)); subtotal = Σ baris; DPP = subtotal − diskon global;
 * PPN = roundIDR(taxRatePct/100 × DPP); total = DPP + PPN.
 */
export function computeInvoiceTotals(model: InvoiceModel): InvoiceTotals {
  const lines: InvoiceLineTotal[] = model.items.map((item) => {
    const qty = Number.isFinite(item.qty) ? item.qty : 0;
    const unitPrice = Number.isFinite(item.unitPrice) ? item.unitPrice : 0;
    const disc = clampPct(item.discountPct);
    return {
      ...item,
      qty,
      unitPrice,
      discountPct: item.discountPct,
      lineTotal: roundIDR(qty * unitPrice * (1 - disc / 100)),
    };
  });
  const subtotal = lines.reduce((acc, l) => acc + l.lineTotal, 0);
  let globalDiscount = 0;
  if (typeof model.globalDiscountAmount === 'number' && model.globalDiscountAmount > 0) {
    globalDiscount = roundIDR(model.globalDiscountAmount);
  } else if (clampPct(model.globalDiscountPct) > 0) {
    globalDiscount = roundIDR((subtotal * clampPct(model.globalDiscountPct)) / 100);
  }
  globalDiscount = Math.min(globalDiscount, Math.max(0, subtotal));
  const dpp = subtotal - globalDiscount;
  const rate = Number.isFinite(model.taxRatePct) ? model.taxRatePct : 0;
  const tax = roundIDR((rate / 100) * dpp);
  const total = dpp + tax;
  let terbilangTotal: string | null = null;
  try {
    terbilangTotal = terbilang(total);
  } catch {
    terbilangTotal = null;
  }
  return { lines, subtotal, globalDiscount, dpp, tax, total, terbilangTotal };
}

/** Escape HTML untuk SEMUA string pengguna yang masuk dokumen. */
export function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** Format tanggal ISO (YYYY-MM-DD) ke "9 Desember 2026"; string lain apa adanya. */
function formatTanggalID(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!m) return iso;
  const bulan = BULAN_ID[Number(m[2]) - 1];
  if (!bulan) return iso;
  return `${Number(m[3])} ${bulan} ${m[1]}`;
}

const pctLabel = (v: number): string =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(v);

/**
 * Stylesheet cetak khusus invoice (delta 10-08): @page A4,
 * print-color-adjust exact, tipografi dokumen bisnis. TIDAK dibagikan
 * dengan PRINT_CSS MarkdownPdfTool — yang dibagikan hanya mekanisme
 * iframe-nya.
 */
export const INVOICE_PRINT_CSS = `
  @page { size: A4; margin: 1.6cm; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #14201a; font-size: 10.5pt; line-height: 1.5; margin: 0; }
  .inv-head { display: flex; justify-content: space-between; gap: 16pt; align-items: flex-start; border-bottom: 2.5pt solid #059669; padding-bottom: 10pt; }
  .inv-seller { font-size: 15pt; font-weight: 700; margin: 0; }
  .inv-meta { color: #475569; font-size: 9.5pt; white-space: pre-line; }
  .inv-logo { max-height: 54pt; max-width: 150pt; }
  .inv-title { font-size: 20pt; font-weight: 800; letter-spacing: .04em; margin: 14pt 0 2pt; color: #065f46; }
  .inv-number { font-size: 11pt; color: #334155; margin: 0 0 10pt; }
  .inv-cols { display: flex; justify-content: space-between; gap: 18pt; margin: 8pt 0 12pt; }
  .inv-cols h3 { font-size: 9pt; text-transform: uppercase; letter-spacing: .08em; color: #64748b; margin: 0 0 3pt; }
  .inv-cols p { margin: 0; white-space: pre-line; }
  table.inv-items { width: 100%; border-collapse: collapse; margin: 6pt 0 12pt; }
  table.inv-items th { background: #ecfdf5; border-bottom: 1.5pt solid #059669; text-align: left; padding: 5pt 6pt; font-size: 9.5pt; }
  table.inv-items td { border-bottom: .5pt solid #cbd5e1; padding: 5pt 6pt; vertical-align: top; }
  table.inv-items .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .inv-totals { margin-left: auto; width: 46%; border-collapse: collapse; }
  .inv-totals td { padding: 3.5pt 6pt; border-bottom: .5pt solid #e2e8f0; }
  .inv-totals .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .inv-totals .grand td { border-top: 1.5pt solid #059669; border-bottom: none; font-weight: 800; font-size: 12pt; }
  .inv-terbilang { background: #f0fdf4; border: .75pt solid #a7f3d0; border-radius: 4pt; padding: 7pt 9pt; margin: 12pt 0; font-style: italic; }
  .inv-stamp { display: inline-block; border: 2.5pt solid #059669; color: #059669; font-weight: 800; font-size: 15pt; letter-spacing: .12em; padding: 3pt 12pt; border-radius: 4pt; transform: rotate(-6deg); margin: 10pt 0; }
  .inv-stamp.unpaid { border-color: #b45309; color: #b45309; }
  .inv-block { margin: 10pt 0; }
  .inv-block h3 { font-size: 9pt; text-transform: uppercase; letter-spacing: .08em; color: #64748b; margin: 0 0 3pt; }
  .inv-block p { margin: 0; white-space: pre-line; }
  .inv-foot { margin-top: 18pt; border-top: .75pt solid #cbd5e1; padding-top: 7pt; font-size: 8.5pt; color: #64748b; }
  @media print { .inv-stamp, .inv-terbilang, table.inv-items th { break-inside: avoid; } }
`;

/**
 * Badan dokumen (HTML) — dipakai dokumen cetak DAN pratinjau layar,
 * selalu dari computeInvoiceTotals yang sama. Semua string pengguna
 * sudah di-escape di sini.
 */
export function buildInvoiceBodyHtml(model: InvoiceModel): string {
  const t = computeInvoiceTotals(model);
  const isReceipt = model.mode === 'receipt';
  const esc = escapeHtml;
  const money = (v: number) => esc(formatIDR(v));

  const sellerLines = [
    model.seller.address ?? '',
    model.seller.npwp ? `NPWP ${model.seller.npwp}` : '',
    model.seller.contact ?? '',
  ].filter(Boolean).join('\n');
  const buyerLines = [model.buyer.address ?? ''].filter(Boolean).join('\n');

  const stamp = model.status === 'paid'
    ? '<div class="inv-stamp">LUNAS · PAID</div>'
    : '<div class="inv-stamp unpaid">BELUM LUNAS</div>';

  const rows = t.lines.map((l, i) => {
    const discNote = l.discountPct && l.discountPct > 0
      ? `<br><span style="color:#64748b">Diskon ${esc(pctLabel(l.discountPct))}%</span>`
      : '';
    return `<tr>
      <td>${i + 1}</td>
      <td>${esc(l.description)}${discNote}</td>
      <td class="num">${esc(pctLabel(l.qty))}${l.unit ? ` ${esc(l.unit)}` : ''}</td>
      <td class="num">${money(l.unitPrice)}</td>
      <td class="num">${money(l.lineTotal)}</td>
    </tr>`;
  }).join('\n');

  const datesBlock = isReceipt
    ? `<h3>Pembayaran</h3><p>Tanggal: ${esc(formatTanggalID(model.paymentDate || model.issueDate))}${model.paymentMethod ? `\nMetode: ${esc(model.paymentMethod)}` : ''}</p>`
    : `<h3>Tanggal</h3><p>Terbit: ${esc(formatTanggalID(model.issueDate))}${model.dueDate ? `\nJatuh tempo: ${esc(formatTanggalID(model.dueDate))}` : ''}</p>`;

  const terbilangLine = t.terbilangTotal !== null
    ? `<div class="inv-terbilang">Terbilang: # ${esc(kapitalAwal(t.terbilangTotal))} rupiah #</div>`
    : '<div class="inv-terbilang">Terbilang: (total di luar rentang ejaan terbilang)</div>';

  const notesBlock = model.notes
    ? `<div class="inv-block"><h3>Catatan</h3><p>${esc(model.notes)}</p></div>`
    : '';
  const paymentBlock = model.paymentInfo
    ? `<div class="inv-block"><h3>Info pembayaran</h3><p>${esc(model.paymentInfo)}</p></div>`
    : '';

  return `
  <div class="inv-head">
    <div>
      <p class="inv-seller">${esc(model.seller.name || 'Penjual')}</p>
      ${sellerLines ? `<p class="inv-meta">${esc(sellerLines)}</p>` : ''}
    </div>
    ${model.logoUrl ? `<img class="inv-logo" src="${esc(model.logoUrl)}" alt="">` : ''}
  </div>
  <h1 class="inv-title">${isReceipt ? 'KWITANSI' : 'INVOICE'}</h1>
  <p class="inv-number">Nomor: ${esc(model.number || '—')}</p>
  <div class="inv-cols">
    <div>
      <h3>${isReceipt ? 'Diterima dari' : 'Ditagihkan kepada'}</h3>
      <p><strong>${esc(model.buyer.name || '—')}</strong>${buyerLines ? `\n${esc(buyerLines)}` : ''}</p>
    </div>
    <div>${datesBlock}</div>
  </div>
  ${isReceipt ? `<p>Untuk pembayaran: ${esc(model.items[0]?.description || '—')}${model.items.length > 1 ? ` dkk. (${model.items.length} item)` : ''}</p>` : ''}
  <table class="inv-items">
    <thead><tr><th style="width:5%">No</th><th>Deskripsi</th><th class="num" style="width:16%">Qty</th><th class="num" style="width:20%">Harga satuan</th><th class="num" style="width:22%">Jumlah</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <table class="inv-totals">
    <tr><td>Subtotal</td><td class="num">${money(t.subtotal)}</td></tr>
    ${t.globalDiscount > 0 ? `<tr><td>Diskon</td><td class="num">−${money(t.globalDiscount)}</td></tr>` : ''}
    <tr><td>DPP (Dasar Pengenaan Pajak)</td><td class="num">${money(t.dpp)}</td></tr>
    <tr><td>${esc(model.taxLabel || 'PPN')} (${esc(pctLabel(model.taxRatePct))}%)</td><td class="num">${money(t.tax)}</td></tr>
    <tr class="grand"><td>Total</td><td class="num">${money(t.total)}</td></tr>
  </table>
  ${terbilangLine}
  ${stamp}
  ${notesBlock}
  ${paymentBlock}
  <p class="inv-foot">${esc(NOT_TAX_INVOICE_STATEMENT)}</p>`;
}

/** Dokumen HTML lengkap untuk jalur cetak print-iframe. */
export function buildInvoiceDocument(model: InvoiceModel): string {
  const title = model.mode === 'receipt' ? 'Kwitansi' : 'Invoice';
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${title} ${escapeHtml(model.number || '')} — free-toolkits</title><style>${INVOICE_PRINT_CSS}</style></head><body>${buildInvoiceBodyHtml(model)}</body></html>`;
}

// ---- Template opt-in (delta 10-08/10-20) -------------------------------
// HANYA identitas penjual + tarif/label pajak + pola nomor. Fungsi ini
// tidak dipanggil kecuali pengguna menyalakan opt-in secara eksplisit.

export const INVOICE_TEMPLATE_KEY = 'free.invoice-template.v1';

export interface InvoiceTemplate {
  sellerName: string;
  sellerAddress: string;
  sellerNpwp: string;
  sellerContact: string;
  taxRatePct: number;
  taxLabel: string;
  numberPattern: string;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Baca template tersimpan; null bila belum ada / rusak. Tidak menulis. */
export function loadInvoiceTemplate(storage: KeyValueStorage): InvoiceTemplate | null {
  try {
    const raw = storage.getItem(INVOICE_TEMPLATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<InvoiceTemplate>;
    if (typeof parsed.sellerName !== 'string') return null;
    return {
      sellerName: parsed.sellerName,
      sellerAddress: typeof parsed.sellerAddress === 'string' ? parsed.sellerAddress : '',
      sellerNpwp: typeof parsed.sellerNpwp === 'string' ? parsed.sellerNpwp : '',
      sellerContact: typeof parsed.sellerContact === 'string' ? parsed.sellerContact : '',
      taxRatePct: typeof parsed.taxRatePct === 'number' ? parsed.taxRatePct : 11,
      taxLabel: typeof parsed.taxLabel === 'string' ? parsed.taxLabel : '',
      numberPattern: typeof parsed.numberPattern === 'string' ? parsed.numberPattern : '',
    };
  } catch {
    return null;
  }
}

/** Tulis template (hanya dipanggil saat opt-in aktif). True bila berhasil. */
export function saveInvoiceTemplate(storage: KeyValueStorage, tpl: InvoiceTemplate): boolean {
  try {
    storage.setItem(INVOICE_TEMPLATE_KEY, JSON.stringify(tpl));
    return true;
  } catch {
    return false;
  }
}

/** Hapus template (opt-in dimatikan). */
export function clearInvoiceTemplate(storage: KeyValueStorage): void {
  try {
    storage.removeItem(INVOICE_TEMPLATE_KEY);
  } catch {
    /* abaikan — penghapusan gagal tidak boleh crash */
  }
}

/**
 * Terapkan pola nomor: token {YYYY} {MM} {DD} {NO} (nomor urut apa
 * adanya) — pola bebas pengguna, TANPA klaim standar resmi.
 */
export function applyNumberPattern(pattern: string, dateISO: string, seq: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateISO.trim());
  const yyyy = m ? m[1] : '';
  const mm = m ? m[2] : '';
  const dd = m ? m[3] : '';
  return pattern
    .replaceAll('{YYYY}', yyyy)
    .replaceAll('{MM}', mm)
    .replaceAll('{DD}', dd)
    .replaceAll('{NO}', seq);
}
