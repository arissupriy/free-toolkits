// slip-gaji — model dokumen + hitungan + batch CSV + pembangun dokumen
// cetak (Sprint GAJ-3, spec §4.5). Fungsi murni terfixture Node:
// pratinjau layar dan dokumen cetak memakai hitungSlip() yang sama.
//
// Anti-pemalsuan (spec §4.5 mengikat): slip hasil tool ini adalah
// dokumen buatan pengguna sendiri, BUKAN slip resmi perusahaan dan
// BUKAN bukti penghasilan terverifikasi. Peringatan tampil di workspace
// DAN kaki dokumen cetak; tidak ada stempel/tanda tangan palsu, tidak
// meniru kop perusahaan tertentu. Data karyawan tidak dikirim dan
// tidak disimpan tanpa opt-in profil perusahaan (nama+alamat saja).
//
// Potongan otomatis = mesin yang sama dengan gaji-bersih
// (hitungGajiBersih: PPh 21 TER + BPJS pekerja dari dataset beku yang
// sama) — satu sumber tarif, tidak ada salinan kedua.
import Papa from 'papaparse';
import { formatIDR, parseMoneyInput } from '../finance-pipeline/money.ts';
import { kapitalAwal, terbilang } from '../finance-pipeline/terbilang.ts';
import { escapeHtml } from '../finance-pipeline/invoice.ts';
import { hitungGajiBersih } from './gaji-bersih.ts';
import type { StatusPtkp } from './index.ts';
import { translatePayroll } from '../payroll-i18n.ts';

export const PERINGATAN_SLIP =
  'Dokumen ini dibuat sendiri oleh pengguna dengan generator free-toolkits — bukan slip resmi perusahaan dan bukan bukti penghasilan yang terverifikasi. Dilarang memakai dokumen ini untuk memalsukan penghasilan (mis. pengajuan kredit): pemalsuan dokumen adalah tindak pidana, dan bank/lembaga berhak memverifikasi langsung ke perusahaan.';

export interface BarisSlip { label: string; jumlah: number }

export interface SlipModel {
  perusahaan: string;
  alamatPerusahaan?: string;
  karyawan: string;
  jabatan?: string;
  nik?: string;
  periode: string;
  penghasilan: BarisSlip[];
  potongan: BarisSlip[];
  /** Contoh berlabel CONTOH di pratinjau + dokumen. */
  contoh?: boolean;
  /** Kertas cetak. */
  kertas?: 'A5' | 'A4';
  locale?: 'id' | 'en';
}

export interface HasilSlip {
  totalPenghasilan: number;
  totalPotongan: number;
  bersih: number;
  terbilangBersih: string | null;
}

const bulat = (n: number) => (Number.isFinite(n) ? Math.round(n) : 0);

/** Total slip menutup persis: bersih = Σ penghasilan − Σ potongan. */
export function hitungSlip(model: Pick<SlipModel, 'penghasilan' | 'potongan'>): HasilSlip {
  const totalPenghasilan = model.penghasilan.reduce((s, b) => s + bulat(b.jumlah), 0);
  const totalPotongan = model.potongan.reduce((s, b) => s + bulat(b.jumlah), 0);
  const bersih = totalPenghasilan - totalPotongan;
  let terbilangBersih: string | null = null;
  try { terbilangBersih = terbilang(bersih); } catch { terbilangBersih = null; }
  return { totalPenghasilan, totalPotongan, bersih, terbilangBersih };
}

export interface PotonganOtomatisInput {
  gajiPokok: number;
  tunjanganTetap?: number;
  tunjanganTidakTetap?: number;
  iuranPensiunPekerja?: number;
  status: StatusPtkp;
}

/**
 * Baris potongan otomatis dari mesin gaji-bersih yang sama persis:
 * PPh 21 TER + BPJS Kesehatan/JHT/JP sisi pekerja (+ iuran pensiun
 * bila ada). Jumlahnya = potonganPekerja mesin.
 */
export function barisPotonganOtomatis(input: PotonganOtomatisInput) {
  const h = hitungGajiBersih(input);
  const baris: BarisSlip[] = [
    { label: `PPh 21 (TER ${h.kategoriTer})`, jumlah: h.pph21 },
    { label: 'BPJS Kesehatan (pekerja)', jumlah: h.bpjs.kesehatan.pekerja },
    { label: 'JHT (pekerja)', jumlah: h.bpjs.jht.pekerja },
    { label: 'JP (pekerja)', jumlah: h.bpjs.jp.pekerja },
    ...(h.iuranPensiun > 0
      ? [{ label: 'Iuran pensiun pegawai', jumlah: h.iuranPensiun }]
      : []),
  ];
  return { baris, hasil: h };
}

// ---- Batch CSV ----------------------------------------------------------
// Kolom (header wajib, alias diterima): nama, jabatan, nik,
// status_ptkp, gaji_pokok, tunjangan_tetap, tunjangan_tidak_tetap,
// potongan_lain. Pemisah , ; atau tab terdeteksi papaparse (parser CSV
// proyek). Angka menerima grup ribuan id-ID ("10.000.000"), polos, dan
// awalan Rp. Baris bermasalah DILAPORKAN per baris, tidak pernah
// dibuang diam-diam dan tidak membatalkan baris lain.

export interface KaryawanBatch {
  baris: number;
  nama: string;
  jabatan: string;
  nik: string;
  status: StatusPtkp;
  gajiPokok: number;
  tunjanganTetap: number;
  tunjanganTidakTetap: number;
  potonganLain: number;
}

export interface GalatBatch { baris: number; pesan: string }
export interface HasilBatch { karyawan: KaryawanBatch[]; galat: GalatBatch[] }

const STATUS_VALID = ['TK/0', 'TK/1', 'TK/2', 'TK/3', 'K/0', 'K/1', 'K/2', 'K/3'];
const ALIAS: Record<string, string[]> = {
  nama: ['nama', 'karyawan', 'nama_karyawan', 'employee'],
  jabatan: ['jabatan', 'posisi', 'jabatan_karyawan'],
  nik: ['nik', 'id', 'id_karyawan', 'nip'],
  status: ['status_ptkp', 'ptkp', 'status'],
  gajiPokok: ['gaji_pokok', 'gaji', 'upah', 'gaji_kotor'],
  tunjanganTetap: ['tunjangan_tetap'],
  tunjanganTidakTetap: ['tunjangan_tidak_tetap', 'tunjangan'],
  potonganLain: ['potongan_lain', 'potongan'],
};
const normHeader = (h: string) => h.trim().toLowerCase().replace(/[\s-]+/g, '_');

/** Angka CSV: "Rp10.000.000" / "10.000.000" / "10000000" / "10,000,000". */
export function parseAngkaCsv(raw: string): number | null {
  let s = String(raw ?? '').trim().replace(/^rp\.?\s*/i, '');
  if (!s) return null;
  // Grup ribuan gaya US hanya bila polanya persis (koma tiap 3 digit).
  if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, '');
  const v = parseMoneyInput(s);
  return v === null ? null : Math.round(v);
}

export function parseBatchCsv(teks: string): HasilBatch {
  const karyawan: KaryawanBatch[] = [];
  const galat: GalatBatch[] = [];
  const parsed = Papa.parse<Record<string, string>>(teks.trim(), {
    header: true, skipEmptyLines: 'greedy',
    transformHeader: normHeader,
  });
  const fields = parsed.meta.fields ?? [];
  const kolom: Record<string, string | undefined> = {};
  for (const [kunci, alias] of Object.entries(ALIAS)) {
    kolom[kunci] = alias.find((a) => fields.includes(a));
  }
  if (!kolom.nama || !kolom.gajiPokok) {
    return {
      karyawan: [],
      galat: [{
        baris: 1,
        pesan: 'Header CSV wajib memuat kolom nama dan gaji_pokok (kolom opsional: jabatan, nik, status_ptkp, tunjangan_tetap, tunjangan_tidak_tetap, potongan_lain).',
      }],
    };
  }
  const terlihat = new Map<string, number>();
  parsed.data.forEach((row, i) => {
    const baris = i + 2; // baris 1 = header
    const ambil = (k: string) => (kolom[k] ? String(row[kolom[k]!] ?? '').trim() : '');
    const nama = ambil('nama');
    const masalah: string[] = [];
    if (!nama) masalah.push('nama kosong');
    const gajiPokok = parseAngkaCsv(ambil('gajiPokok'));
    if (gajiPokok === null) masalah.push(`gaji_pokok "${ambil('gajiPokok')}" bukan angka`);
    else if (gajiPokok <= 0) masalah.push('gaji_pokok harus di atas Rp0');
    const angkaOpsional = (k: string, label: string): number => {
      const raw = ambil(k);
      if (!raw) return 0;
      const v = parseAngkaCsv(raw);
      if (v === null || v < 0) { masalah.push(`${label} "${raw}" bukan angka ≥ 0`); return 0; }
      return v;
    };
    const tunjanganTetap = angkaOpsional('tunjanganTetap', 'tunjangan_tetap');
    const tunjanganTidakTetap = angkaOpsional('tunjanganTidakTetap', 'tunjangan_tidak_tetap');
    const potonganLain = angkaOpsional('potonganLain', 'potongan_lain');
    const statusRaw = ambil('status').toUpperCase().replace(/\s/g, '') || 'TK/0';
    if (!STATUS_VALID.includes(statusRaw)) {
      masalah.push(`status_ptkp "${ambil('status')}" tidak dikenal (pakai TK/0–TK/3 atau K/0–K/3)`);
    }
    const nik = ambil('nik');
    const kunciDuplikat = `${nama.toLowerCase()}|${nik.toLowerCase()}`;
    if (nama && terlihat.has(kunciDuplikat)) {
      masalah.push(`duplikat baris ${terlihat.get(kunciDuplikat)} (nama${nik ? ' + NIK' : ''} sama) — periksa, baris ini tidak ikut dicetak`);
    }
    if (masalah.length) {
      galat.push({ baris, pesan: masalah.join('; ') });
      return;
    }
    terlihat.set(kunciDuplikat, baris);
    karyawan.push({
      baris, nama, jabatan: ambil('jabatan'), nik,
      status: statusRaw as StatusPtkp,
      gajiPokok: gajiPokok!, tunjanganTetap, tunjanganTidakTetap, potonganLain,
    });
  });
  for (const e of parsed.errors) {
    const baris = (e.row ?? 0) + 2;
    // Galat struktur papaparse pada baris yang sudah dilaporkan
    // validasi kolom tidak digandakan.
    if (galat.some((g) => g.baris === baris)) continue;
    galat.push({ baris, pesan: `CSV tidak terbaca: ${e.message}` });
  }
  galat.sort((a, b) => a.baris - b.baris);
  return { karyawan, galat };
}

/** Model slip satu karyawan batch (potongan otomatis mesin yang sama). */
export function slipDariBatch(
  k: KaryawanBatch,
  perusahaan: string,
  alamatPerusahaan: string,
  periode: string,
  kertas: 'A5' | 'A4',
): SlipModel {
  const { baris } = barisPotonganOtomatis({
    gajiPokok: k.gajiPokok, tunjanganTetap: k.tunjanganTetap,
    tunjanganTidakTetap: k.tunjanganTidakTetap, status: k.status,
  });
  return {
    perusahaan, alamatPerusahaan, karyawan: k.nama, jabatan: k.jabatan,
    nik: k.nik, periode, kertas,
    penghasilan: [
      { label: 'Gaji pokok', jumlah: k.gajiPokok },
      ...(k.tunjanganTetap > 0 ? [{ label: 'Tunjangan tetap', jumlah: k.tunjanganTetap }] : []),
      ...(k.tunjanganTidakTetap > 0 ? [{ label: 'Tunjangan tidak tetap', jumlah: k.tunjanganTidakTetap }] : []),
    ],
    potongan: [
      ...baris,
      ...(k.potonganLain > 0 ? [{ label: 'Potongan lain', jumlah: k.potonganLain }] : []),
    ],
  };
}

// ---- Dokumen cetak (pola invoice: blob + iframe 1px + print) -----------

export const SLIP_PRINT_CSS = `
  @page { size: A5; margin: 1.2cm; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #14201a; font-size: 10.5pt; line-height: 1.5; margin: 0; }
  .slip { position: relative; page-break-after: always; }
  .slip:last-child { page-break-after: auto; }
  .slip-contoh { position: absolute; top: 42%; left: 0; right: 0; text-align: center; font-size: 54pt; font-weight: 800; letter-spacing: .18em; color: rgba(161,98,7,.16); transform: rotate(-18deg); pointer-events: none; }
  .slip-head { display: flex; justify-content: space-between; gap: 14pt; align-items: flex-start; border-bottom: 2.5pt solid #15803d; padding-bottom: 8pt; }
  .slip-perusahaan { font-size: 14pt; font-weight: 700; margin: 0; }
  .slip-meta { color: #475569; font-size: 9pt; white-space: pre-line; margin: 2pt 0 0; }
  .slip-title { font-size: 16pt; font-weight: 800; letter-spacing: .04em; margin: 10pt 0 2pt; color: #166534; }
  .slip-periode { color: #334155; margin: 0 0 8pt; }
  .slip-identitas { display: flex; gap: 22pt; flex-wrap: wrap; margin: 6pt 0 10pt; }
  .slip-identitas h3 { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .08em; color: #64748b; margin: 0 0 2pt; }
  .slip-identitas p { margin: 0; }
  table.slip-tabel { width: 100%; border-collapse: collapse; margin: 4pt 0 8pt; }
  table.slip-tabel th { background: #f0fdf4; border-bottom: 1.5pt solid #15803d; text-align: left; padding: 4pt 6pt; font-size: 9.5pt; }
  table.slip-tabel td { border-bottom: .5pt solid #cbd5e1; padding: 4pt 6pt; }
  table.slip-tabel .num, table.slip-total .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  table.slip-total { margin-left: auto; width: 58%; border-collapse: collapse; }
  table.slip-total td { padding: 3.5pt 6pt; border-bottom: .5pt solid #e2e8f0; }
  table.slip-total .grand td { border-top: 1.5pt solid #15803d; border-bottom: none; font-weight: 800; font-size: 12.5pt; }
  .slip-terbilang { background: #f0fdf4; border: .75pt solid #bbf7d0; border-radius: 4pt; padding: 6pt 8pt; margin: 10pt 0; font-style: italic; }
  .slip-foot { margin-top: 16pt; border-top: .75pt solid #cbd5e1; padding-top: 6pt; font-size: 8pt; color: #64748b; }
`;

/** Badan satu slip (HTML ter-escape) — pratinjau layar + cetak sama. */
export function buildSlipBodyHtml(model: SlipModel): string {
  const t = hitungSlip(model);
  const esc = escapeHtml;
  const en = model.locale === 'en';
  const tr = (x: string) => (en ? translatePayroll(x) : x);
  const money = (v: number) => esc(formatIDR(v));
  const tabel = (judul: string, baris: BarisSlip[]) => `
    <table class="slip-tabel">
      <thead><tr><th>${judul}</th><th class="num">${en ? 'Amount' : 'Jumlah'}</th></tr></thead>
      <tbody>${baris.map((b) => `<tr><td>${esc(tr(b.label || '—'))}</td><td class="num">${money(bulat(b.jumlah))}</td></tr>`).join('') || '<tr><td>—</td><td class="num">Rp0</td></tr>'}</tbody>
    </table>`;
  const identitas = [
    [en ? 'Employee' : 'Karyawan', model.karyawan || '—'],
    ...(model.jabatan ? [[en ? 'Position' : 'Jabatan', model.jabatan]] : []),
    ...(model.nik ? [['NIK/ID', model.nik]] : []),
  ].map(([k, v]) => `<div><h3>${esc(k)}</h3><p><strong>${esc(v)}</strong></p></div>`).join('');
  return `<div class="slip">
    ${model.contoh ? `<div class="slip-contoh" aria-hidden="true">${en ? 'EXAMPLE' : 'CONTOH'}</div>` : ''}
    <div class="slip-head">
      <div>
        <p class="slip-perusahaan">${esc(model.perusahaan || (en ? 'Company name' : 'Nama perusahaan'))}</p>
        ${model.alamatPerusahaan ? `<p class="slip-meta">${esc(model.alamatPerusahaan)}</p>` : ''}
      </div>
    </div>
    <h1 class="slip-title">${en ? 'PAYSLIP (SLIP GAJI)' : 'SLIP GAJI'}</h1>
    <p class="slip-periode">${en ? 'Period' : 'Periode'}: ${esc(model.periode || '—')}</p>
    <div class="slip-identitas">${identitas}</div>
    ${tabel(en ? 'Income' : 'Penghasilan', model.penghasilan)}
    ${tabel(en ? 'Deductions' : 'Potongan', model.potongan)}
    <table class="slip-total">
      <tr><td>${en ? 'Total income' : 'Total penghasilan'}</td><td class="num">${money(t.totalPenghasilan)}</td></tr>
      <tr><td>${en ? 'Total deductions' : 'Total potongan'}</td><td class="num">−${money(t.totalPotongan)}</td></tr>
      <tr class="grand"><td>${en ? 'Net pay received' : 'Gaji bersih diterima'}</td><td class="num">${money(t.bersih)}</td></tr>
    </table>
    <div class="slip-terbilang">${en ? 'Amount in words (Indonesian terbilang)' : 'Terbilang'}: # ${t.terbilangBersih ? `${esc(kapitalAwal(t.terbilangBersih))} rupiah` : (en ? '(outside the amount-in-words spelling range)' : '(di luar rentang ejaan terbilang)')} #</div>
    <p class="slip-foot">${en ? 'This document was made by the user themselves with the free-toolkits generator — not an official company payslip and not verified proof of income. Do not use this document to falsify income (e.g. for a credit application): document forgery is a criminal offence, and banks/institutions may verify directly with the company.' : esc(PERINGATAN_SLIP)}</p>
  </div>`;
}

/** Dokumen cetak lengkap satu atau banyak slip berurutan (batch). */
export function buildSlipDocument(models: SlipModel[]): string {
  const kertas = models[0]?.kertas ?? 'A5';
  const css = SLIP_PRINT_CSS.replace('size: A5', `size: ${kertas}`);
  const en = models[0]?.locale === 'en';
  const judul = models.length > 1
    ? (en ? `Payslips for ${models.length} employees` : `Slip gaji ${models.length} karyawan`)
    : (en ? `Payslip ${models[0]?.karyawan ?? ''}` : `Slip gaji ${models[0]?.karyawan ?? ''}`);
  return `<!DOCTYPE html><html lang="${en ? 'en' : 'id'}"><head><meta charset="utf-8"><title>${escapeHtml(judul)} — free-toolkits</title><style>${css}</style></head><body>${models.map(buildSlipBodyHtml).join('\n')}</body></html>`;
}

// ---- Profil perusahaan opt-in -------------------------------------------
// HANYA nama + alamat perusahaan. Data karyawan/gaji tidak pernah ikut.
// Default tanpa penyimpanan; ditulis hanya saat opt-in dinyalakan.

export const SLIP_PROFIL_KEY = 'free.slip-gaji-profil.v1';
export interface ProfilPerusahaan { perusahaan: string; alamatPerusahaan: string }
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export function loadProfilPerusahaan(storage: KeyValueStorage): ProfilPerusahaan | null {
  try {
    const raw = storage.getItem(SLIP_PROFIL_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<ProfilPerusahaan>;
    if (typeof p.perusahaan !== 'string') return null;
    return {
      perusahaan: p.perusahaan,
      alamatPerusahaan: typeof p.alamatPerusahaan === 'string' ? p.alamatPerusahaan : '',
    };
  } catch { return null; }
}
export function saveProfilPerusahaan(storage: KeyValueStorage, profil: ProfilPerusahaan): void {
  storage.setItem(SLIP_PROFIL_KEY, JSON.stringify(profil));
}
export function clearProfilPerusahaan(storage: KeyValueStorage): void {
  storage.removeItem(SLIP_PROFIL_KEY);
}
