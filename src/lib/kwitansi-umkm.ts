// kwitansi-umkm — model nota/kwitansi kasir UMKM Kategori 14
// (Sprint GAJ-5, spec §4.6): item + qty + harga, total + terbilang,
// uang dibayar -> kembalian, cap LUNAS, kotak meterai ruang tempel,
// format thermal 58/80 mm + A5. Dibedakan dari mode kwitansi
// invoice-receipt-generator (dokumen komersial ber-PPN): ini alur
// kasir harian tanpa PPN. Tanpa dataset tarif.
//
// Anti-pemalsuan (sejajar slip-gaji): nota ini bukti transaksi yang
// dibuat penjual sendiri, bukan faktur pajak dan bukan bukti
// terverifikasi; peringatan tampil di workspace DAN kaki cetak.
// Tool tidak membuat meterai (kotaknya ruang tempel meterai fisik /
// e-meterai resmi), tidak menyediakan stempel/tanda tangan palsu —
// cap LUNAS adalah penanda status pembayaran pilihan penjual, dan
// baris tanda tangan tercetak kosong untuk ditandatangani tangan.
// Profil toko hanya disimpan dengan opt-in eksplisit
// free.kwitansi-umkm-profil.v1 (nama/alamat/telepon + nomor urut
// harian), dapat dihapus; isi nota tidak pernah disimpan/dikirim.
import { formatIDR, formatIDRPlain } from './finance-pipeline/money.ts';
import { kapitalAwal, terbilang } from './finance-pipeline/terbilang.ts';
import { escapeHtml } from './finance-pipeline/invoice.ts';
import { translatePayroll } from './payroll-i18n.ts';

export const PERINGATAN_KWITANSI =
  'Nota ini dibuat sendiri oleh penjual dengan free-toolkits — bukan faktur pajak dan bukan bukti transaksi yang terverifikasi. Dilarang memakai nota ini untuk memalsukan transaksi: pemalsuan dokumen adalah tindak pidana. Kotak meterai adalah ruang tempel meterai fisik/e-meterai resmi; tool ini tidak membuat meterai.';

export type FormatNota = '58' | '80' | 'A5';
export type MetodeBayar = 'Tunai' | 'QRIS' | 'Transfer';

export interface ItemNota { nama: string; qty: number; harga: number }

export interface NotaModel {
  toko: string;
  alamatToko?: string;
  teleponToko?: string;
  pembeli?: string;
  nomor: string;
  tanggalTeks: string;
  items: ItemNota[];
  dibayar: number;
  metode: MetodeBayar;
  lunas: boolean;
  meterai: boolean;
  catatan?: string;
  format: FormatNota;
  contoh?: boolean;
  locale?: 'id' | 'en';
}

const bulat = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0);

export function hitungNota(items: ItemNota[], dibayar: number) {
  const baris = items.map((it) => {
    const qty = Math.max(0, bulat(it.qty));
    const harga = Math.max(0, bulat(it.harga));
    return { nama: it.nama, qty, harga, jumlah: qty * harga };
  });
  const total = baris.reduce((s, b) => s + b.jumlah, 0);
  const bayar = Math.max(0, bulat(dibayar));
  const kembalian = bayar - total;
  let terbilangTotal: string | null = null;
  try { terbilangTotal = terbilang(total); } catch { terbilangTotal = null; }
  return { baris, total, dibayar: bayar, kembalian, kurang: kembalian < 0, terbilangTotal };
}

export type HasilNota = ReturnType<typeof hitungNota>;

/** Nomor nota urut harian: "20261213-007". */
export function formatNomorNota(tanggal: Date, urut: number): string {
  const y = tanggal.getFullYear();
  const m = String(tanggal.getMonth() + 1).padStart(2, '0');
  const d = String(tanggal.getDate()).padStart(2, '0');
  return `${y}${m}${d}-${String(Math.max(1, bulat(urut))).padStart(3, '0')}`;
}

// ---------- Profil toko opt-in + nomor urut harian ----------

export const PROFIL_KWITANSI_KEY = 'free.kwitansi-umkm-profil.v1';

export interface ProfilToko {
  toko: string; alamat: string; telepon: string;
  /** Tanggal (YYYY-MM-DD lokal) nomor urut terakhir + urutnya. */
  nomorTanggal: string; nomorUrut: number;
}

interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function loadProfilToko(storage: StorageLike): ProfilToko | null {
  try {
    const raw = storage.getItem(PROFIL_KWITANSI_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.toko !== 'string') return null;
    return {
      toko: p.toko, alamat: String(p.alamat ?? ''), telepon: String(p.telepon ?? ''),
      nomorTanggal: String(p.nomorTanggal ?? ''), nomorUrut: bulat(p.nomorUrut) || 1,
    };
  } catch { return null; }
}

export function saveProfilToko(storage: StorageLike, profil: ProfilToko): boolean {
  try { storage.setItem(PROFIL_KWITANSI_KEY, JSON.stringify(profil)); return true; }
  catch { return false; }
}

export function clearProfilToko(storage: StorageLike): void {
  try { storage.removeItem(PROFIL_KWITANSI_KEY); } catch { /* abaikan */ }
}

/** Kunci tanggal lokal YYYY-MM-DD untuk reset nomor urut harian. */
export function kunciTanggal(tanggal: Date): string {
  const m = String(tanggal.getMonth() + 1).padStart(2, '0');
  const d = String(tanggal.getDate()).padStart(2, '0');
  return `${tanggal.getFullYear()}-${m}-${d}`;
}

/**
 * Urut berikutnya untuk hari ini: naik dari urut tersimpan bila
 * tanggalnya sama, mulai lagi dari 1 di hari baru.
 */
export function urutBerikutnya(
  tersimpan: { nomorTanggal: string; nomorUrut: number } | null,
  hariIni: Date,
): number {
  if (!tersimpan || tersimpan.nomorTanggal !== kunciTanggal(hariIni)) return 1;
  return Math.max(1, bulat(tersimpan.nomorUrut)) + 1;
}

// ---------- Teks WhatsApp ----------

export function teksNotaWhatsApp(model: NotaModel): string {
  const h = hitungNota(model.items, model.dibayar);
  const en = model.locale === 'en';
  if (en) {
    const garisEn = h.baris.filter((b) => b.qty > 0)
      .map((b) => `${b.nama || 'Item'} x${b.qty} — ${formatIDR(b.jumlah)}`);
    return [
      `*${model.toko || 'Sales note'}*`,
      `Note ${model.nomor} · ${model.tanggalTeks}`,
      ...garisEn,
      `Total: *${formatIDR(h.total)}*${h.terbilangTotal ? ` (${kapitalAwal(h.terbilangTotal)} rupiah — amount in words in Indonesian)` : ''}`,
      `Paid (${translatePayroll(model.metode)}): ${formatIDR(h.dibayar)}`,
      h.kurang ? `Short: ${formatIDR(-h.kembalian)}` : `Change: ${formatIDR(h.kembalian)}`,
      model.lunas ? 'Status: PAID (LUNAS)' : 'Status: not yet paid',
      'Thank you.',
    ].join('\n');
  }
  const garis = h.baris
    .filter((b) => b.qty > 0)
    .map((b) => `${b.nama || 'Item'} x${b.qty} — ${formatIDR(b.jumlah)}`);
  return [
    `*${model.toko || 'Nota penjualan'}*`,
    `Nota ${model.nomor} · ${model.tanggalTeks}`,
    ...garis,
    `Total: *${formatIDR(h.total)}*${h.terbilangTotal ? ` (${kapitalAwal(h.terbilangTotal)} rupiah)` : ''}`,
    `Bayar (${model.metode}): ${formatIDR(h.dibayar)}`,
    h.kurang ? `Kurang: ${formatIDR(-h.kembalian)}` : `Kembali: ${formatIDR(h.kembalian)}`,
    model.lunas ? 'Status: LUNAS' : 'Status: belum lunas',
    'Terima kasih.',
  ].join('\n');
}

// ---------- Badan nota (pratinjau layar = dokumen cetak) ----------

export function buildNotaBodyHtml(model: NotaModel): string {
  const esc = escapeHtml;
  const en = model.locale === 'en';
  const h = hitungNota(model.items, model.dibayar);
  const thermal = model.format !== 'A5';
  const rows = h.baris.filter((b) => b.qty > 0).map((b) => `
      <tr><td>${esc(b.nama || 'Item')}<br><span class="nota-sub">${b.qty} × ${esc(formatIDRPlain(b.harga))}</span></td><td class="num">${esc(formatIDRPlain(b.jumlah))}</td></tr>`).join('');
  return `<div class="nota${thermal ? ' nota-thermal' : ''}">
    ${model.contoh ? `<div class="nota-contoh" aria-hidden="true">${en ? 'EXAMPLE' : 'CONTOH'}</div>` : ''}
    <div class="nota-head">
      <p class="nota-toko">${esc(model.toko || (en ? 'Shop name' : 'Nama toko'))}</p>
      ${model.alamatToko ? `<p class="nota-meta">${esc(model.alamatToko)}</p>` : ''}
      ${model.teleponToko ? `<p class="nota-meta">${esc(model.teleponToko)}</p>` : ''}
    </div>
    <p class="nota-meta nota-nomor">${en ? 'Note' : 'Nota'} ${esc(model.nomor)}<br>${esc(model.tanggalTeks)}${model.pembeli ? `<br>${en ? 'Buyer' : 'Pembeli'}: ${esc(model.pembeli)}` : ''}</p>
    <table class="nota-tabel">${rows || `<tr><td>${en ? 'No items yet' : 'Belum ada item'}</td><td class="num">0</td></tr>`}</table>
    <table class="nota-total">
      <tr class="grand"><td>TOTAL</td><td class="num">${esc(formatIDR(h.total))}</td></tr>
      <tr><td>${en ? 'Paid' : 'Bayar'} (${esc(en ? translatePayroll(model.metode) : model.metode)})</td><td class="num">${esc(formatIDRPlain(h.dibayar))}</td></tr>
      <tr><td>${h.kurang ? (en ? 'Short' : 'Kurang') : (en ? 'Change' : 'Kembali')}</td><td class="num">${esc(formatIDRPlain(Math.abs(h.kembalian)))}</td></tr>
    </table>
    ${h.terbilangTotal ? `<p class="nota-terbilang">${en ? 'Amount in words (Indonesian terbilang)' : 'Terbilang'}: ${esc(kapitalAwal(h.terbilangTotal))} rupiah.</p>` : ''}
    ${model.catatan ? `<p class="nota-meta">${esc(model.catatan)}</p>` : ''}
    <div class="nota-bawah">
      ${model.lunas ? `<span class="nota-lunas">${en ? 'PAID (LUNAS)' : 'LUNAS'}</span>` : `<span class="nota-belum">${en ? 'NOT YET PAID' : 'BELUM LUNAS'}</span>`}
      ${model.meterai ? `<span class="nota-meterai">Meterai<br><span class="nota-sub">${en ? 'attach here' : 'tempel di sini'}</span></span>` : ''}
      <span class="nota-ttd">${en ? 'With regards,' : 'Hormat kami,'}<br><br><br>(${esc(model.toko || (en ? 'seller' : 'penjual'))})</span>
    </div>
    <p class="nota-terima">${en ? 'Thank you for your visit.' : 'Terima kasih atas kunjungan Anda.'}</p>
    <p class="nota-foot">${en ? 'This note was made by the seller themselves with free-toolkits — not a tax invoice (faktur pajak) and not verified proof of transaction. Do not use this note to falsify transactions: document forgery is a criminal offence. The meterai box is space to attach a physical meterai (stamp duty)/official e-meterai; this tool does not create meterai.' : esc(PERINGATAN_KWITANSI)}</p>
  </div>`;
}

export const NOTA_PRINT_CSS = `
body { font-family: ui-monospace, "Courier New", monospace; color: #111; margin: 0; }
.nota { position: relative; font-size: 12.5px; line-height: 1.5; padding: 4mm; }
.nota-contoh { position: absolute; top: 40%; left: 0; right: 0; text-align: center; font-size: 44px; font-weight: 800; letter-spacing: .18em; color: rgba(161,98,7,.18); transform: rotate(-18deg); }
.nota-head { text-align: center; border-bottom: 1px dashed #111; padding-bottom: 6px; }
.nota-toko { font-size: 16px; font-weight: 800; margin: 0; overflow-wrap: anywhere; }
.nota-meta { color: #333; font-size: 11.5px; margin: 2px 0; overflow-wrap: anywhere; }
.nota-nomor { border-bottom: 1px dashed #111; padding: 6px 0; }
table.nota-tabel, table.nota-total { width: 100%; border-collapse: collapse; }
table.nota-tabel td { padding: 4px 2px; vertical-align: top; overflow-wrap: anywhere; }
table.nota-total td { padding: 3px 2px; }
table.nota-total { border-top: 1px dashed #111; margin-top: 6px; }
table.nota-total tr.grand td { font-weight: 800; font-size: 15px; }
.nota .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.nota-sub { color: #555; font-size: 11px; }
.nota-terbilang { font-style: italic; border: 1px dashed #999; border-radius: 4px; padding: 5px 7px; overflow-wrap: anywhere; }
.nota-bawah { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-top: 12px; }
.nota-lunas { border: 2.5px solid #15803d; color: #15803d; font-weight: 800; font-size: 17px; letter-spacing: .12em; padding: 3px 12px; border-radius: 5px; transform: rotate(-7deg); }
.nota-belum { border: 2px solid #a16207; color: #a16207; font-weight: 800; font-size: 13px; letter-spacing: .08em; padding: 3px 9px; border-radius: 5px; transform: rotate(-7deg); }
.nota-meterai { border: 1.5px dashed #666; color: #555; text-align: center; font-size: 11px; padding: 10px 8px; min-width: 74px; }
.nota-ttd { text-align: center; font-size: 11.5px; overflow-wrap: anywhere; }
.nota-terima { text-align: center; margin: 12px 0 4px; }
.nota-foot { border-top: 1px dashed #999; padding-top: 6px; font-size: 9.5px; color: #666; line-height: 1.5; }
`;

/**
 * Dokumen cetak: @page mengikuti format terpilih (58/80 mm thermal
 * atau A5). Cetak thermal sesungguhnya bergantung printer/driver
 * pengguna — dinyatakan di UI.
 */
export function buildNotaDocument(model: NotaModel): string {
  const page = model.format === 'A5'
    ? '@page { size: A5; margin: 10mm; }'
    : `@page { size: ${model.format}mm auto; margin: 2mm; } .nota { width: ${Number(model.format) - 6}mm; }`;
  return `<!DOCTYPE html><html lang="${model.locale === 'en' ? 'en' : 'id'}"><head><meta charset="utf-8"><title>${model.locale === 'en' ? 'Note' : 'Nota'} ${escapeHtml(model.nomor)} — free-toolkits</title><style>${page}\n${NOTA_PRINT_CSS}</style></head><body>${buildNotaBodyHtml(model)}</body></html>`;
}
