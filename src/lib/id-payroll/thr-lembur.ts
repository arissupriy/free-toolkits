// thr-lembur — mesin THR + lembur Kategori 14 (Sprint GAJ-4) di atas
// dataset beku src/data/id-thr-lembur.json (Permenaker 6/2016 +
// PP 36/2021 untuk THR; PP 35/2021 Pasal 26/31/32/33 untuk lembur)
// dan mesin TER id-payroll untuk PPh 21 THR (penghasilan tidak
// teratur digabung bruto bulan pembayaran, PMK 168/2023).
// Fungsi murni, integer rupiah di semua keluaran; hasil estimasi
// hak minimum yang dimodelkan, bukan ketetapan. Pengali lembur dapat
// ditimpa pemanggil; timpaan menandai `tarifKustom: true`.
import data from '../../data/id-thr-lembur.json' with { type: 'json' };
import { pphTerBulanan, type StatusPtkp } from './index.ts';
export { masaKerjaBulan } from './masa-kerja.ts';

export const THR_LEMBUR_META = data.meta;
const roundIDR = (x: number) => Math.floor(x + 0.5);

export function labelProvenansThrLembur(): string {
  return `Aturan per snapshot ${data.meta.frozenAt} · sumber resmi (Permenaker 6/2016, PP 36/2021, PP 35/2021) · bisa diedit manual`;
}

/** Banner basi: snapshot melewati umur maksimum 12 bulan (validUntil). */
export function thrLemburBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${data.meta.validUntil}T00:00:00+07:00`).getTime();
}

// ---------- THR ----------
export interface ThrInput {
  /** Upah 1 bulan: upah pokok + tunjangan tetap, atau upah bersih tanpa tunjangan. */
  upahSebulan: number;
  masaKerjaBulan: number;
  status: StatusPtkp;
  /** Bruto gaji bulan THR dibayar (tanpa THR) untuk PPh; default upahSebulan. */
  brutoBulanThr?: number;
}

export function hitungThr(input: ThrInput) {
  const { masaKerjaMinBulan, masaKerjaPenuhBulan, pembagiProporsional } = data.thr;
  const masa = Math.max(0, input.masaKerjaBulan);
  const berhak = masa >= masaKerjaMinBulan;
  const statusThr = !berhak ? 'belum' : masa >= masaKerjaPenuhBulan ? 'penuh' : 'proporsional';
  const porsi = berhak ? Math.min(masa, masaKerjaPenuhBulan) / pembagiProporsional : 0;
  const thrKotor = berhak ? roundIDR(input.upahSebulan * porsi) : 0;
  // PPh 21 THR: selisih TER atas (bruto bulan pembayaran + THR)
  // terhadap TER atas bruto tanpa THR — THR menaikkan lapisan TER
  // bulan itu; Desember direkalkulasi Pasal 17 (dinyatakan di UI).
  const bruto = input.brutoBulanThr ?? input.upahSebulan;
  const tanpaThr = pphTerBulanan(input.status, bruto);
  const denganThr = pphTerBulanan(input.status, bruto + thrKotor);
  const pphThr = Math.max(0, denganThr.pph - tanpaThr.pph);
  return {
    berhak,
    statusThr,
    masaKerjaBulan: masa,
    porsi,
    upahSebulan: input.upahSebulan,
    thrKotor,
    brutoBulanThr: bruto,
    kategoriTer: denganThr.kategoriTer,
    tarifTerTanpaThrPersen: tanpaThr.tarifPersen,
    tarifTerDenganThrPersen: denganThr.tarifPersen,
    pphBulanTanpaThr: tanpaThr.pph,
    pphBulanDenganThr: denganThr.pph,
    pphThr,
    thrBersih: thrKotor - pphThr,
  };
}

/** Tanggal paling lambat THR dibayar: H-7 hari raya (Pasal 5 ayat 4). */
export function tenggatThr(hariRaya: Date): Date {
  const d = new Date(hariRaya.getFullYear(), hariRaya.getMonth(), hariRaya.getDate());
  d.setDate(d.getDate() - data.thr.tenggatHariSebelumHariRaya);
  return d;
}

// ---------- Lembur ----------
export type PolaKerja = 5 | 6;
export type JenisHariLembur = 'kerja' | 'libur' | 'liburTerpendek';

export interface BarisLembur { jenis: JenisHariLembur; jam: number }
export interface PengaliKustom { kali15?: number; kali2?: number; kali3?: number; kali4?: number }

function tiersUntuk(jenis: JenisHariLembur, pola: PolaKerja) {
  const p = data.lembur.pengali;
  if (jenis === 'kerja') return p.hariKerja;
  if (jenis === 'liburTerpendek') return p.liburPola6Terpendek;
  return pola === 6 ? p.liburPola6 : p.liburPola5;
}

/** Pengali resmi jam ke-n; di luar tangga Pasal 31 meneruskan yang terakhir. */
export function pengaliJamKe(jenis: JenisHariLembur, pola: PolaKerja, jamKe: number, kustom: PengaliKustom = {}): number {
  const tiers = tiersUntuk(jenis, pola);
  let kali = tiers.at(-1)!.kali;
  for (const t of tiers) {
    if (t.jamSampai === null || jamKe <= t.jamSampai) { kali = t.kali; break; }
  }
  if (kali === 1.5) return kustom.kali15 ?? kali;
  if (kali === 2) return kustom.kali2 ?? kali;
  if (kali === 3) return kustom.kali3 ?? kali;
  return kustom.kali4 ?? kali;
}

export interface LemburInput {
  upahPokok: number;
  tunjanganTetap?: number;
  tunjanganTidakTetap?: number;
  pola: PolaKerja;
  baris: BarisLembur[];
  pengaliKustom?: PengaliKustom;
}

export function hitungLembur(input: LemburInput) {
  const tetap = input.tunjanganTetap ?? 0;
  const tidakTetap = input.tunjanganTidakTetap ?? 0;
  const keseluruhan = input.upahPokok + tetap + tidakTetap;
  const pokokTetap = input.upahPokok + tetap;
  // Pasal 32 ayat 3-4: dasar 100% (pokok + tunjangan tetap); bila ada
  // tunjangan tidak tetap dan pokok+tetap < 75% keseluruhan, dasar
  // = 75% keseluruhan upah.
  const pakai75 = tidakTetap > 0
    && pokokTetap * 100 < data.lembur.dasarMinimumPersenKeseluruhan * keseluruhan;
  const dasarSebulan = pakai75
    ? roundIDR((keseluruhan * data.lembur.dasarMinimumPersenKeseluruhan) / 100)
    : pokokTetap;
  const pembagi = data.lembur.pembagiUpahSejam;
  const upahSejamTampil = roundIDR(dasarSebulan / pembagi);
  const kustom = input.pengaliKustom ?? {};

  const baris = input.baris.map((b) => {
    const jam = Math.max(0, Math.floor(b.jam));
    const perJam = Array.from({ length: jam }, (_, i) =>
      pengaliJamKe(b.jenis, input.pola, i + 1, kustom));
    const totalKali = perJam.reduce((s, x) => s + x, 0);
    // Integer rupiah per baris dari nilai eksak dasar/173 (bukan dari
    // upah sejam yang sudah dibulatkan tampilan).
    const jumlah = roundIDR((dasarSebulan * totalKali) / pembagi);
    return { jenis: b.jenis, jam, perJam, totalKali, jumlah };
  });
  const total = baris.reduce((s, b) => s + b.jumlah, 0);
  const jamHariKerja = baris.filter((b) => b.jenis === 'kerja').reduce((s, b) => s + b.jam, 0);
  const jamLibur = baris.filter((b) => b.jenis !== 'kerja').reduce((s, b) => s + b.jam, 0);
  const peringatan: string[] = [];
  if (baris.some((b) => b.jenis === 'kerja' && b.jam > data.lembur.batasJamPerHari)) {
    peringatan.push(`Ada hari kerja lembur di atas ${data.lembur.batasJamPerHari} jam — batas PP 35/2021 Pasal 26 ayat (1) adalah paling lama ${data.lembur.batasJamPerHari} jam sehari di luar hari istirahat/libur resmi. Hitungan tetap jalan sebagai estimasi.`);
  }
  if (jamHariKerja > data.lembur.batasJamPerMinggu) {
    peringatan.push(`Total lembur hari kerja ${jamHariKerja} jam melewati batas ${data.lembur.batasJamPerMinggu} jam seminggu (PP 35/2021 Pasal 26 ayat (1), di luar istirahat mingguan/libur resmi). Hitungan tetap jalan sebagai estimasi.`);
  }
  return {
    keseluruhan,
    pokokTetap,
    pakai75,
    dasarSebulan,
    pembagi,
    upahSejamTampil,
    pola: input.pola,
    baris,
    total,
    jamHariKerja,
    jamLibur,
    totalJam: jamHariKerja + jamLibur,
    peringatan,
    tarifKustom: Object.keys(kustom).length > 0,
  };
}
