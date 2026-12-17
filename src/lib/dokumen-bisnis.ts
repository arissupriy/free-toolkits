// dokumen-bisnis.ts — mesin Dokumen Bisnis UMKM (Wave B2, Jellykit
// §5.8): penawaran/quotation, purchase order, surat jalan/packing
// slip, expense report, dan credit note dalam satu editor. Fungsi
// MURNI: hitungan tunggal untuk pratinjau layar + dokumen cetak
// (pola invoice.ts), semua string pengguna di-escape, terbilang
// tulisan tangan dipakai ulang. Bukan faktur pajak — pernyataan itu
// ikut tercetak. Draft lokal hanya atas autosave eksplisit di UI.
import { formatIDR, roundIDR } from './finance-pipeline/money.ts';
import { kapitalAwal, terbilang } from './finance-pipeline/terbilang.ts';
import { escapeHtml, applyNumberPattern } from './finance-pipeline/invoice.ts';

export { escapeHtml, applyNumberPattern };

export type JenisDokumen = 'penawaran' | 'purchase-order' | 'surat-jalan' | 'expense' | 'credit-note';

export interface JenisMeta {
  id: JenisDokumen;
  label: string;
  judul: string;
  prefix: string;
  pihakDari: string;
  pihakKe: string;
  /** Surat jalan lazim tanpa harga; tetap bisa dinyalakan pengguna. */
  hargaDefault: boolean;
  pajakDefault: boolean;
  tandaTangan: [string, string];
  keterangan: string;
}

export const JENIS_DOKUMEN: JenisMeta[] = [
  { id: 'penawaran', label: 'Penawaran', judul: 'SURAT PENAWARAN', prefix: 'PNW', pihakDari: 'Dari', pihakKe: 'Kepada', hargaDefault: true, pajakDefault: true, tandaTangan: ['Hormat kami,', 'Disetujui pelanggan,'], keterangan: 'Quotation harga untuk calon pelanggan, lengkap masa berlaku.' },
  { id: 'purchase-order', label: 'Purchase Order', judul: 'PURCHASE ORDER', prefix: 'PO', pihakDari: 'Pemesan', pihakKe: 'Kepada pemasok', hargaDefault: true, pajakDefault: true, tandaTangan: ['Pemesan,', 'Dikonfirmasi pemasok,'], keterangan: 'Pesanan pembelian resmi ke pemasok/supplier.' },
  { id: 'surat-jalan', label: 'Surat Jalan', judul: 'SURAT JALAN', prefix: 'SJ', pihakDari: 'Pengirim', pihakKe: 'Penerima', hargaDefault: false, pajakDefault: false, tandaTangan: ['Pengirim,', 'Penerima,'], keterangan: 'Packing slip pengiriman barang; harga disembunyikan secara default.' },
  { id: 'expense', label: 'Expense Report', judul: 'LAPORAN PENGELUARAN', prefix: 'EXP', pihakDari: 'Diajukan oleh', pihakKe: 'Untuk', hargaDefault: true, pajakDefault: false, tandaTangan: ['Pengaju,', 'Disetujui,'], keterangan: 'Rekap pengeluaran operasional untuk penggantian/persetujuan.' },
  { id: 'credit-note', label: 'Credit Note', judul: 'CREDIT NOTE', prefix: 'CN', pihakDari: 'Dari', pihakKe: 'Kepada', hargaDefault: true, pajakDefault: true, tandaTangan: ['Hormat kami,', 'Diterima pelanggan,'], keterangan: 'Nota kredit: pengurang tagihan (retur, koreksi, potongan susulan).' },
];

export const jenisMeta = (id: JenisDokumen): JenisMeta =>
  JENIS_DOKUMEN.find((j) => j.id === id) ?? JENIS_DOKUMEN[0];

export interface BarisDokumen {
  deskripsi: string;
  qty: number;
  satuan: string;
  harga: number;
  diskonPersen?: number;
}

export interface DokumenBisnis {
  jenis: JenisDokumen;
  nomor: string;
  tanggal: string;
  /** Penawaran: berlaku hingga. PO: tanggal kirim diminta. Expense: periode. */
  tanggalKedua: string;
  dariNama: string;
  dariDetail: string;
  keNama: string;
  keDetail: string;
  /** Credit note: nomor invoice asal. PO/surat jalan: referensi bebas. */
  referensi: string;
  baris: BarisDokumen[];
  tampilkanHarga: boolean;
  diskonPersen: number;
  ppnPersen: number;
  ongkir: number;
  catatan: string;
  syarat: string;
}

export function dokumenContoh(jenis: JenisDokumen = 'penawaran', tanggal = ''): DokumenBisnis {
  const m = jenisMeta(jenis);
  return {
    jenis, nomor: `${m.prefix}/${tanggal.slice(0, 4) || '2026'}/001`, tanggal,
    tanggalKedua: '', dariNama: 'Toko Berkah Jaya', dariDetail: 'Jl. Merdeka No. 10, Yogyakarta\n0812-3456-7890',
    keNama: 'PT Pelanggan Setia', keDetail: 'Jl. Sudirman Kav. 5, Jakarta', referensi: '',
    baris: [
      { deskripsi: 'Kopi arabika sangrai 1 kg', qty: 10, satuan: 'kg', harga: 185000 },
      { deskripsi: 'Kemasan pouch 250 g', qty: 40, satuan: 'pcs', harga: 4500, diskonPersen: 5 },
    ],
    tampilkanHarga: m.hargaDefault, diskonPersen: 0,
    ppnPersen: m.pajakDefault ? 11 : 0, ongkir: 0,
    catatan: '', syarat: jenis === 'penawaran' ? 'Harga berlaku selama masa penawaran. Pembayaran 50% di muka, pelunasan sebelum pengiriman.' : '',
  };
}

export interface TotalDokumen {
  baris: Array<BarisDokumen & { jumlah: number }>;
  subtotal: number;
  diskon: number;
  dpp: number;
  ppn: number;
  ongkir: number;
  total: number;
  totalQty: number;
  terbilangTotal: string | null;
}

const clampPersen = (v: number) => (Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0);

/**
 * Hitungan tunggal: jumlah baris = roundIDR(qty×harga×(1−diskon
 * baris)); diskon global dari subtotal; DPP = subtotal−diskon;
 * PPN dari DPP; ongkir ditambah SETELAH PPN (bukan bagian DPP di
 * model ini — dinyatakan di dokumen). Credit note totalnya tetap
 * positif sebagai nilai kredit; judul + referensi yang membedakan.
 */
export function hitungDokumen(d: DokumenBisnis): TotalDokumen {
  const baris = d.baris.map((b) => {
    const qty = Number.isFinite(b.qty) ? Math.max(0, b.qty) : 0;
    const harga = Number.isFinite(b.harga) ? Math.max(0, b.harga) : 0;
    return { ...b, qty, harga, jumlah: roundIDR(qty * harga * (1 - clampPersen(b.diskonPersen ?? 0) / 100)) };
  });
  const subtotal = baris.reduce((s, b) => s + b.jumlah, 0);
  const diskon = Math.min(subtotal, roundIDR(subtotal * clampPersen(d.diskonPersen) / 100));
  const dpp = subtotal - diskon;
  const ppn = roundIDR(dpp * clampPersen(d.ppnPersen) / 100);
  const ongkir = Math.max(0, roundIDR(Number.isFinite(d.ongkir) ? d.ongkir : 0));
  const total = dpp + ppn + ongkir;
  let terbilangTotal: string | null = null;
  try { terbilangTotal = terbilang(total); } catch { terbilangTotal = null; }
  return { baris, subtotal, diskon, dpp, ppn, ongkir, total, totalQty: baris.reduce((s, b) => s + b.qty, 0), terbilangTotal };
}

/** Nomor berikutnya dari pola PREFIX/{YYYY}/{MM}/{NO} — tanpa klaim standar resmi. */
export function nomorDokumen(jenis: JenisDokumen, tanggalISO: string, urut: number): string {
  return applyNumberPattern(`${jenisMeta(jenis).prefix}/{YYYY}/{MM}/{NO}`, tanggalISO, String(Math.max(1, Math.floor(urut) || 1)).padStart(3, '0'));
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
export function formatTanggalID(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso || '').trim());
  if (!m || !BULAN[Number(m[2]) - 1]) return iso || '—';
  return `${Number(m[3])} ${BULAN[Number(m[2]) - 1]} ${m[1]}`;
}

const labelTanggalKedua = (j: JenisDokumen) =>
  j === 'penawaran' ? 'Berlaku hingga' : j === 'purchase-order' ? 'Kirim diminta' : j === 'expense' ? 'Periode' : j === 'surat-jalan' ? 'Tanggal kirim' : 'Tanggal kredit';

export const DOKUMEN_PRINT_CSS = `
  @page { size: A4; margin: 1.6cm; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #14201a; font-size: 10.5pt; line-height: 1.5; margin: 0; }
  .db-head { display:flex; justify-content:space-between; gap:16pt; border-bottom:2.5pt solid #0f766e; padding-bottom:10pt; }
  .db-dari { font-size:15pt; font-weight:700; margin:0; }
  .db-meta { color:#475569; font-size:9.5pt; white-space:pre-line; margin:2pt 0 0; }
  .db-title { font-size:20pt; font-weight:800; letter-spacing:.04em; margin:14pt 0 2pt; color:#115e59; }
  .db-number { font-size:11pt; color:#334155; margin:0 0 10pt; }
  .db-cols { display:flex; justify-content:space-between; gap:18pt; margin:8pt 0 12pt; }
  .db-cols h3, .db-block h3 { font-size:9pt; text-transform:uppercase; letter-spacing:.08em; color:#64748b; margin:0 0 3pt; }
  .db-cols p, .db-block p { margin:0; white-space:pre-line; }
  table.db-items { width:100%; border-collapse:collapse; margin:6pt 0 12pt; }
  table.db-items th { background:#f0fdfa; border-bottom:1.5pt solid #0f766e; text-align:left; padding:5pt 6pt; font-size:9.5pt; }
  table.db-items td { border-bottom:.5pt solid #cbd5e1; padding:5pt 6pt; vertical-align:top; }
  .num { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  table.db-totals { margin-left:auto; width:46%; border-collapse:collapse; }
  table.db-totals td { padding:3.5pt 6pt; border-bottom:.5pt solid #e2e8f0; }
  table.db-totals .grand td { border-top:1.5pt solid #0f766e; border-bottom:none; font-weight:800; font-size:12pt; }
  .db-terbilang { background:#f0fdfa; border:.75pt solid #99f6e4; border-radius:4pt; padding:7pt 9pt; margin:12pt 0; font-style:italic; }
  .db-sign { display:flex; justify-content:space-between; gap:24pt; margin-top:28pt; }
  .db-sign div { width:42%; }
  .db-sign .db-space { height:56pt; }
  .db-sign .db-name { border-top:.75pt solid #94a3b8; padding-top:4pt; }
  .db-block { margin:10pt 0; }
  .db-foot { margin-top:18pt; border-top:.75pt solid #cbd5e1; padding-top:7pt; font-size:8.5pt; color:#64748b; }
`;

export function buildDokumenBodyHtml(d: DokumenBisnis): string {
  const m = jenisMeta(d.jenis);
  const t = hitungDokumen(d);
  const esc = escapeHtml;
  const money = (v: number) => esc(formatIDR(v));
  const qtyFmt = (v: number) => esc(new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(v));
  const rows = t.baris.map((b, i) => `<tr><td>${i + 1}</td><td>${esc(b.deskripsi || '—')}${b.diskonPersen ? `<br><span style="color:#64748b">Diskon ${qtyFmt(b.diskonPersen)}%</span>` : ''}</td><td class="num">${qtyFmt(b.qty)}${b.satuan ? ` ${esc(b.satuan)}` : ''}</td>${d.tampilkanHarga ? `<td class="num">${money(b.harga)}</td><td class="num">${money(b.jumlah)}</td>` : ''}</tr>`).join('\n');
  const totals = d.tampilkanHarga ? `
  <table class="db-totals">
    <tr><td>Subtotal</td><td class="num">${money(t.subtotal)}</td></tr>
    ${t.diskon > 0 ? `<tr><td>Diskon ${qtyFmt(d.diskonPersen)}%</td><td class="num">−${money(t.diskon)}</td></tr>` : ''}
    <tr><td>DPP</td><td class="num">${money(t.dpp)}</td></tr>
    <tr><td>PPN ${qtyFmt(d.ppnPersen)}%</td><td class="num">${money(t.ppn)}</td></tr>
    ${t.ongkir > 0 ? `<tr><td>Ongkos kirim</td><td class="num">${money(t.ongkir)}</td></tr>` : ''}
    <tr class="grand"><td>${d.jenis === 'credit-note' ? 'Total kredit' : 'Total'}</td><td class="num">${money(t.total)}</td></tr>
  </table>
  <div class="db-terbilang">Terbilang: # ${t.terbilangTotal ? `${esc(kapitalAwal(t.terbilangTotal))} rupiah` : '(di luar rentang terbilang)'} #</div>`
    : `<p><strong>Total kuantitas: ${qtyFmt(t.totalQty)}</strong> — harga sengaja tidak ditampilkan pada dokumen ini.</p>`;
  return `
  <div class="db-head"><div><p class="db-dari">${esc(d.dariNama || '—')}</p>${d.dariDetail ? `<p class="db-meta">${esc(d.dariDetail)}</p>` : ''}</div></div>
  <h1 class="db-title">${esc(m.judul)}</h1>
  <p class="db-number">Nomor: ${esc(d.nomor || '—')}${d.referensi ? ` · Referensi: ${esc(d.referensi)}` : ''}</p>
  <div class="db-cols">
    <div><h3>${esc(m.pihakKe)}</h3><p><strong>${esc(d.keNama || '—')}</strong>${d.keDetail ? `\n${esc(d.keDetail)}` : ''}</p></div>
    <div><h3>Tanggal</h3><p>Terbit: ${esc(formatTanggalID(d.tanggal))}${d.tanggalKedua ? `\n${esc(labelTanggalKedua(d.jenis))}: ${esc(formatTanggalID(d.tanggalKedua))}` : ''}</p></div>
  </div>
  <table class="db-items"><thead><tr><th style="width:5%">No</th><th>Deskripsi</th><th class="num" style="width:16%">Qty</th>${d.tampilkanHarga ? '<th class="num" style="width:20%">Harga satuan</th><th class="num" style="width:22%">Jumlah</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
  ${totals}
  ${d.syarat ? `<div class="db-block"><h3>Syarat &amp; ketentuan</h3><p>${esc(d.syarat)}</p></div>` : ''}
  ${d.catatan ? `<div class="db-block"><h3>Catatan</h3><p>${esc(d.catatan)}</p></div>` : ''}
  <div class="db-sign"><div><p>${esc(m.tandaTangan[0])}</p><div class="db-space"></div><p class="db-name">${esc(d.dariNama || '(nama & tanda tangan)')}</p></div><div><p>${esc(m.tandaTangan[1])}</p><div class="db-space"></div><p class="db-name">${esc(d.keNama || '(nama & tanda tangan)')}</p></div></div>
  <p class="db-foot">Dokumen komersial yang dibuat lokal di perangkat pengguna — bukan faktur pajak. PPN adalah tarif yang diisi pengguna; ongkos kirim ditambahkan setelah PPN dan bukan bagian DPP dalam model dokumen ini.</p>`;
}

export function buildDokumenDocument(d: DokumenBisnis): string {
  const m = jenisMeta(d.jenis);
  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(m.judul)} ${escapeHtml(d.nomor)} — free-toolkits</title><style>${DOKUMEN_PRINT_CSS}</style></head><body>${buildDokumenBodyHtml(d)}</body></html>`;
}

// Draft lokal: serialisasi ber-validasi; UI yang memutuskan menyimpan.
export const DRAFT_KEY = 'free.dokumen-bisnis-draft.v1';
export function serializeDraft(d: DokumenBisnis): string { return JSON.stringify(d); }
export function parseDraft(raw: string | null): DokumenBisnis | null {
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Partial<DokumenBisnis>;
    if (!JENIS_DOKUMEN.some((j) => j.id === p.jenis) || !Array.isArray(p.baris)) return null;
    const base = dokumenContoh(p.jenis as JenisDokumen);
    const str = (v: unknown, fb: string) => (typeof v === 'string' ? v : fb);
    const num = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
    return {
      ...base, jenis: p.jenis as JenisDokumen,
      nomor: str(p.nomor, base.nomor), tanggal: str(p.tanggal, ''), tanggalKedua: str(p.tanggalKedua, ''),
      dariNama: str(p.dariNama, ''), dariDetail: str(p.dariDetail, ''), keNama: str(p.keNama, ''), keDetail: str(p.keDetail, ''),
      referensi: str(p.referensi, ''), tampilkanHarga: p.tampilkanHarga !== false,
      diskonPersen: num(p.diskonPersen, 0), ppnPersen: num(p.ppnPersen, 0), ongkir: num(p.ongkir, 0),
      catatan: str(p.catatan, ''), syarat: str(p.syarat, ''),
      baris: p.baris.slice(0, 200).map((b) => ({
        deskripsi: str((b as BarisDokumen)?.deskripsi, ''), qty: num((b as BarisDokumen)?.qty, 1),
        satuan: str((b as BarisDokumen)?.satuan, ''), harga: num((b as BarisDokumen)?.harga, 0),
        diskonPersen: num((b as BarisDokumen)?.diskonPersen, 0),
      })),
    };
  } catch { return null; }
}
