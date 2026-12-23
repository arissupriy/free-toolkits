// pesangon — mesin kalkulator-pesangon Kategori 14 (Sprint GAJ-5,
// spec §4.4) di atas dataset beku src/data/id-pesangon.json
// (PP 35/2021 Pasal 40-59, PP 36/2021 Pasal 66-67, PP 68/2009 +
// PMK 16/PMK.03/2010 untuk PPh final). Fungsi murni, integer rupiah
// di semua keluaran; jumlah komponen menutup total persis.
//
// Kejujuran topik sensitif (spec §4.4 mengikat): hasil adalah
// estimasi hak minimum menurut aturan yang dimodelkan — BUKAN
// nasihat hukum dan BUKAN putusan. Alasan PHK menentukan faktor;
// tool tidak menentukan alasan pengguna. Sengketa diarahkan ke
// perundingan bipartit, lalu mekanisme penyelesaian perselisihan
// hubungan industrial (PP 35/2021 Pasal 39 ayat 2-3) / Disnaker.
// Faktor dapat ditimpa pemanggil (perjanjian bersama dapat lebih
// baik); timpaan menandai `faktorKustom: true`.
import data from '../../data/id-pesangon.json' with { type: 'json' };
import { formatIDR } from '../finance-pipeline/money.ts';
import { kapitalAwal, terbilang } from '../finance-pipeline/terbilang.ts';
import { escapeHtml } from '../finance-pipeline/invoice.ts';
import { translatePayroll } from '../payroll-i18n.ts';

export const PESANGON_META = data.meta;
export const ALASAN_PHK = data.alasan;
export const UPH_KOMPONEN = data.uphKomponen;
export const KOMPONEN_UPAH_DASAR = data.komponenUpahDasar;

export const DISCLAIMER_PESANGON =
  'Estimasi hak minimum menurut aturan yang dimodelkan — bukan nasihat hukum dan bukan putusan. Alasan PHK menentukan faktor pengalinya, dan tool ini tidak menentukan alasanmu: bila alasan atau besarannya diperselisihkan, tempuh perundingan bipartit dengan perusahaan lebih dulu, lalu mekanisme penyelesaian perselisihan hubungan industrial (Disnaker / Pengadilan Hubungan Industrial) sesuai PP 35/2021 Pasal 39. Perjanjian kerja, peraturan perusahaan, atau PKB yang lebih baik dari minimum tetap berlaku.';

const roundIDR = (x: number) => Math.floor(x + 0.5);

export function labelProvenansPesangon(): string {
  return `Aturan per snapshot ${data.meta.frozenAt} · sumber resmi (PP 35/2021, PP 36/2021, PP 68/2009 + PMK 16/PMK.03/2010) · faktor bisa diedit manual`;
}

/** Banner basi: snapshot melewati umur maksimum 12 bulan (validUntil). */
export function pesangonBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${data.meta.validUntil}T00:00:00+07:00`).getTime();
}

export type AlasanPhk = (typeof data.alasan)[number];

export function alasanById(id: string): AlasanPhk {
  return data.alasan.find((a) => a.id === id) ?? data.alasan[4];
}

/** Bulan upah tangga UP Pasal 40 ayat (2) untuk masa kerja (bulan). */
export function bulanUpahUp(masaKerjaBulan: number): number {
  const tahun = Math.max(0, masaKerjaBulan) / 12;
  let hasil = data.up[0].bulanUpah;
  for (const t of data.up) if (tahun >= t.masaTahunDari) hasil = t.bulanUpah;
  return hasil;
}

/** Bulan upah tangga UPMK Pasal 40 ayat (3); 0 di bawah 3 tahun. */
export function bulanUpahUpmk(masaKerjaBulan: number): number {
  const tahun = Math.max(0, masaKerjaBulan) / 12;
  let hasil = 0;
  for (const t of data.upmk) if (tahun >= t.masaTahunDari) hasil = t.bulanUpah;
  return hasil;
}

export interface BarisUph { label: string; jumlah: number }

export interface PesangonInput {
  /** Upah sebulan dasar: pokok + tunjangan tetap (PP 36/2021 Pasal 66). */
  upahSebulan: number;
  masaKerjaBulan: number;
  alasanId: string;
  /** Timpaan faktor UP (perjanjian lebih baik); menandai kustom. */
  faktorUpKustom?: number;
  faktorUpmkKustom?: number;
  /** Baris UPH Pasal 40 ayat (4): cuti, ongkos pulang, lain-lain PK/PP/PKB. */
  uphBaris?: BarisUph[];
  /** Uang pisah menurut PK/PP/PKB (input manual; hanya alasan ber-uang-pisah). */
  uangPisah?: number;
}

export interface LapisanPph {
  dari: number; sampai: number | null; tarifPersen: number;
  dasar: number; pajak: number;
}

/**
 * PPh 21 final pesangon PP 68/2009 Pasal 4: lapisan 0/5/15/25% atas
 * penghasilan bruto kumulatif yang dibayar sekaligus (dianggap
 * sekaligus bila dibayar dalam paling lama 2 tahun kalender, Pasal 2
 * ayat 2). Definisi uang pesangon termasuk UPMK + UPH (Pasal 1
 * angka 4), jadi dasarnya total kotor UP+UPMK+UPH+uang pisah.
 */
export function pphFinalPesangon(kotor: number): { pph: number; lapisan: LapisanPph[] } {
  const bruto = Math.max(0, roundIDR(kotor));
  const lapisan = data.pphFinal.lapisan.map((l) => {
    const atas = l.sampai === null ? bruto : Math.min(bruto, l.sampai);
    const dasar = Math.max(0, atas - l.dari);
    return { ...l, dasar, pajak: roundIDR(dasar * l.tarifPersen / 100) };
  });
  return { pph: lapisan.reduce((s, l) => s + l.pajak, 0), lapisan };
}

export function hitungPesangon(input: PesangonInput) {
  const alasan = alasanById(input.alasanId);
  const upah = Math.max(0, roundIDR(input.upahSebulan));
  const masa = Math.max(0, input.masaKerjaBulan);
  const faktorUp = input.faktorUpKustom ?? alasan.faktorUp;
  const faktorUpmk = input.faktorUpmkKustom ?? alasan.faktorUpmk;
  const faktorKustom = faktorUp !== alasan.faktorUp || faktorUpmk !== alasan.faktorUpmk;
  const bulanUp = bulanUpahUp(masa);
  const bulanUpmk = bulanUpahUpmk(masa);
  const up = roundIDR(bulanUp * faktorUp * upah);
  const upmk = roundIDR(bulanUpmk * faktorUpmk * upah);
  const uphBaris = (input.uphBaris ?? []).map((b) => ({
    label: b.label, jumlah: Math.max(0, roundIDR(b.jumlah)),
  }));
  const uph = uphBaris.reduce((s, b) => s + b.jumlah, 0);
  // Uang pisah hanya untuk alasan yang memang berhak menurut teks
  // resmi; di alasan lain inputnya diabaikan (dinyatakan di UI).
  const uangPisah = alasan.uangPisah ? Math.max(0, roundIDR(input.uangPisah ?? 0)) : 0;
  const kotor = up + upmk + uph + uangPisah;
  const { pph, lapisan } = pphFinalPesangon(kotor);
  const bersih = kotor - pph;
  let terbilangBersih: string | null = null;
  try { terbilangBersih = terbilang(bersih); } catch { terbilangBersih = null; }
  return {
    alasan, upahSebulan: upah, masaKerjaBulan: masa,
    bulanUp, bulanUpmk, faktorUp, faktorUpmk, faktorKustom,
    up, upmk, uphBaris, uph, uangPisah,
    kotor, pph, lapisanPph: lapisan, bersih, terbilangBersih,
  };
}

export type HasilPesangon = ReturnType<typeof hitungPesangon>;

/** Label faktor untuk UI: "1×", "0,5×", "1,75×", "—" untuk nol. */
export function labelFaktor(faktor: number): string {
  if (faktor === 0) return '—';
  return `${String(faktor).replace('.', ',')}×`;
}

// ---------- Dokumen rincian cetak (pola invoice/slip: blob+iframe) ----------

export interface PesangonDocModel {
  hasil: HasilPesangon;
  masaKerjaTeks: string;
  contoh?: boolean;
  locale?: 'id' | 'en';
}

export function buildPesangonBodyHtml(model: PesangonDocModel): string {
  const esc = escapeHtml;
  const h = model.hasil;
  const en = model.locale === 'en';
  const tr = (x: string) => (en ? translatePayroll(x) : x);
  const baris = (label: string, jumlah: number, kuat = false) =>
    `<tr${kuat ? ' class="grand"' : ''}><td>${esc(label)}</td><td class="num">${esc(formatIDR(jumlah))}</td></tr>`;
  const lapisan = h.lapisanPph.filter((l) => l.dasar > 0).map((l) =>
    baris(en ? `Final PPh ${l.tarifPersen}% × ${formatIDR(l.dasar)}` : `PPh final ${l.tarifPersen}% × ${formatIDR(l.dasar)}`, l.pajak)).join('');
  return `<div class="pesangon">
    ${model.contoh ? `<div class="pesangon-contoh" aria-hidden="true">${en ? 'EXAMPLE' : 'CONTOH'}</div>` : ''}
    <h1 class="pesangon-title">${en ? 'Severance Estimate Breakdown (PHK, Indonesia)' : 'Rincian Estimasi Pesangon (PHK)'}</h1>
    <p class="pesangon-meta">${en ? 'Reason' : 'Alasan'}: ${esc(tr(h.alasan.label))} (PP 35/2021 ${esc(tr(h.alasan.pasal))})<br>
    ${en ? 'Length of service' : 'Masa kerja'}: ${esc(tr(model.masaKerjaTeks))} · ${en ? "Base one month's wages (base + fixed allowances)" : 'Upah sebulan dasar (pokok + tunjangan tetap)'}: ${esc(formatIDR(h.upahSebulan))}</p>
    <table class="pesangon-tabel">
      ${baris(en ? `Severance pay (UP): ${h.bulanUp} months' wages × factor ${labelFaktor(h.faktorUp)}` : `Uang pesangon (UP): ${h.bulanUp} bulan upah × faktor ${labelFaktor(h.faktorUp)}`, h.up)}
      ${baris(en ? `Long-service award (UPMK): ${h.bulanUpmk} months' wages × factor ${labelFaktor(h.faktorUpmk)}` : `Uang penghargaan masa kerja (UPMK): ${h.bulanUpmk} bulan upah × faktor ${labelFaktor(h.faktorUpmk)}`, h.upmk)}
      ${h.uphBaris.map((b) => baris(en ? `Compensation of rights (UPH) — ${tr(b.label)}` : `Uang penggantian hak — ${b.label}`, b.jumlah)).join('')}
      ${h.uangPisah > 0 ? baris(en ? 'Separation payment (uang pisah, under PK/PP/PKB)' : 'Uang pisah (menurut PK/PP/PKB)', h.uangPisah) : ''}
      ${baris(en ? 'Gross total' : 'Total kotor', h.kotor, true)}
      ${lapisan}
      ${baris(en ? 'Total final PPh 21 (PP 68/2009)' : 'Total PPh 21 final (PP 68/2009)', -h.pph)}
      ${baris(en ? 'Total net received' : 'Total bersih diterima', h.bersih, true)}
    </table>
    ${h.terbilangBersih ? `<p class="pesangon-terbilang">${en ? 'Amount in words (Indonesian terbilang)' : 'Terbilang'}: ${esc(kapitalAwal(h.terbilangBersih))} rupiah.</p>` : ''}
    <p class="pesangon-foot">${en ? 'An estimate of the minimum entitlement under the modelled rules — not legal advice and not a ruling. The termination reason determines the multiplier factor, and this tool does not determine your reason: if the reason or amount is disputed, pursue bipartite negotiation with the company first, then the industrial-relations dispute mechanism (Disnaker / Industrial Relations Court) under PP 35/2021 Article 39. A better employment agreement, company regulation, or PKB than the minimum still applies.' : esc(DISCLAIMER_PESANGON)} ${en ? 'Rule basis: PP 35/2021 Articles 40-57, PP 36/2021 Article 66, PP 68/2009 Article 4' : 'Dasar aturan: PP 35/2021 Pasal 40-57, PP 36/2021 Pasal 66, PP 68/2009 Pasal 4'} (snapshot ${esc(data.meta.frozenAt)}). ${en ? 'This breakdown was made by the user themselves with free-toolkits as discussion material — not an official company document and not proof of payment.' : 'Rincian ini dibuat sendiri oleh pengguna dengan free-toolkits untuk bahan diskusi — bukan dokumen resmi perusahaan dan bukan bukti pembayaran.'}</p>
  </div>`;
}

export const PESANGON_PRINT_CSS = `
@page { size: A4; margin: 16mm; }
body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #14201a; margin: 0; }
.pesangon { position: relative; font-size: 13.5px; line-height: 1.55; }
.pesangon-contoh { position: absolute; top: 38%; left: 0; right: 0; text-align: center; font-size: 72px; font-weight: 800; letter-spacing: .18em; color: rgba(161,98,7,.16); transform: rotate(-18deg); }
.pesangon-title { font-size: 21px; margin: 0 0 4px; color: #166534; }
.pesangon-meta { color: #334155; margin: 0 0 12px; }
table.pesangon-tabel { width: 100%; border-collapse: collapse; }
table.pesangon-tabel td { border-bottom: 1px solid #cbd5e1; padding: 6px 8px; }
table.pesangon-tabel .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
table.pesangon-tabel tr.grand td { border-top: 2px solid #15803d; font-weight: 800; font-size: 15px; }
.pesangon-terbilang { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 10px; font-style: italic; }
.pesangon-foot { margin-top: 16px; border-top: 1px solid #cbd5e1; padding-top: 8px; font-size: 10.5px; color: #64748b; line-height: 1.55; }
`;

export function buildPesangonDocument(model: PesangonDocModel): string {
  const en = model.locale === 'en';
  return `<!DOCTYPE html><html lang="${en ? 'en' : 'id'}"><head><meta charset="utf-8"><title>${en ? 'Severance Estimate Breakdown' : 'Rincian Estimasi Pesangon'} — free-toolkits</title><style>${PESANGON_PRINT_CSS}</style></head><body>${buildPesangonBodyHtml(model)}</body></html>`;
}
