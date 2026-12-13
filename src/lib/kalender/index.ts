// kalender — mesin kalender bersama Kategori 15 (ISL-4,
// delta D-4/D-6). Mesin utama Hijriah = aritmetika tabular
// civil tulisan tangan (deterministik, dua arah, identik di
// semua browser); Intl umalqura hanya pembanding berlabel
// bila probe resolvedOptions membuktikan variannya —
// `islamic` generik dilarang (algoritma tak dispesifikasi).
// Kalender Jawa kurup Asapon berjangkar 1 Sura 1867 =
// Selasa Pon 24 Maret 1936, dukungan 1936–2052 dinyatakan;
// di luar rentang weton/pasaran tetap dihitung (siklus 35
// hari tak putus) tetapi tanggal Jawa ditolak berpesan.
// Semua tanggal Hijriah-turunan berlabel hisab ±1 hari vs
// keputusan isbat pemerintah. Weton/neptu = framing budaya,
// bukan ramalan dan bukan penentu jodoh.
//
// Sumber fixture (dicek 2026-12-13, dicatat di tes):
// - Kurup Asapon 1867–1986 J / 24 Mar 1936–25 Agu 2052 +
//   tabel jatuhnya 1 tiap bulan per nama tahun windu:
//   https://jv.wikipedia.org/wiki/Kurup_Asapon (dibuka);
//   silang Museum Sonobudoyo + tesis UIN Walisongo (plan
//   docs/plans/15-islami-budaya.md).
// - 17 Agu 1945 = Jumat Legi neptu 11, 9 Pasa 1876 Ehe:
//   https://kalkulab.id/kalkulator/weton (dibuka langsung).
// - Neptu hari/pasaran konsisten ≥2 sumber tertulis (plan).
// - islamic-civil = tabular epoch sipil (MDN, plan D-6).

export const LABEL_HISAB =
  'Hisab tabular — dapat beda ±1 hari dari keputusan isbat pemerintah.';
export const LABEL_VARIAN =
  'Varian yang dipakai: tabular civil (epoch sipil, siklus 30 tahun), dihitung lokal di perangkatmu.';

// ---------- Helper tanggal Masehi (ISO YYYY-MM-DD) ----------
export const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const NAMA_BULAN_MASEHI = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const MS_HARI = 86400000;
export const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
};
export const isoDariUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const utcMsDariIso = (iso: string) => {
  const { y, m, d } = parseIso(iso);
  return Date.UTC(y, m - 1, d);
};
/** Tanggal ISO sah? (menolak 2026-02-30 dsb.) */
export function isoSah(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { y, m, d } = parseIso(iso);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export const tambahHari = (iso: string, hari: number) =>
  isoDariUtcMs(utcMsDariIso(iso) + hari * MS_HARI);
export const selisihHari = (dari: string, ke: string) =>
  Math.round((utcMsDariIso(ke) - utcMsDariIso(dari)) / MS_HARI);
/** 0 = Minggu … 6 = Sabtu. */
export const hariDalamPekan = (iso: string) => new Date(utcMsDariIso(iso)).getUTCDay();
export const labelMasehi = (iso: string) => {
  const { y, m, d } = parseIso(iso);
  return `${NAMA_HARI[hariDalamPekan(iso)]}, ${d} ${NAMA_BULAN_MASEHI[m - 1]} ${y}`;
};
export const labelMasehiPendek = (iso: string) => {
  const { y, m, d } = parseIso(iso);
  return `${d} ${NAMA_BULAN_MASEHI[m - 1]} ${y}`;
};
/** Hari ini menurut zona perangkat (bukan UTC). */
export function tanggalHariIniLokal(sekarang = new Date()): string {
  const y = sekarang.getFullYear();
  const m = String(sekarang.getMonth() + 1).padStart(2, '0');
  const d = String(sekarang.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// --- Hijriah tabular civil (dipindah utuh dari falak ISL-1,
// delta D-4/D-6; hasil jadwal/imsakiyah tidak berubah).
// Mesin aritmetika tabular epoch sipil, deterministik di semua
// browser; label hisab ±1 hari vs isbat wajib tampil di UI.
export interface Hijriah {
  tahun: number; bulan: number; tanggal: number;
  namaBulan: string; isRamadan: boolean; label: string;
}
export const NAMA_BULAN_HIJRIAH = [
  'Muharram', 'Safar', 'Rabiulawal', 'Rabiulakhir', 'Jumadilawal', 'Jumadilakhir',
  'Rajab', 'Syaban', 'Ramadan', 'Syawal', 'Dzulkaidah', 'Dzulhijjah',
];
const jdnDariGregorian = (y: number, m: number, d: number) => {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2
    + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
};
export function hijriahTabular(tanggal: string): Hijriah {
  const [y, m, d] = tanggal.split('-').map(Number);
  // Epoch tabular civil: 1 Muharram 1 H = JDN 1948440.
  let sisa = jdnDariGregorian(y, m, d) - 1948440;
  const siklus = Math.floor(sisa / 10631); // 30 tahun = 10631 hari
  sisa -= siklus * 10631;
  let tahunDalamSiklus = 0;
  for (;;) {
    const panjang = (11 * (tahunDalamSiklus + 1) + 14) % 30 < 11 ? 355 : 354;
    if (sisa < panjang) break;
    sisa -= panjang;
    tahunDalamSiklus++;
  }
  const tahun = siklus * 30 + tahunDalamSiklus + 1;
  let bulan = 0;
  for (;;) {
    const panjangBulan = bulan === 11
      ? ((11 * tahun + 14) % 30 < 11 ? 30 : 29)
      : (bulan % 2 === 0 ? 30 : 29);
    if (sisa < panjangBulan) break;
    sisa -= panjangBulan;
    bulan++;
  }
  const tgl = sisa + 1;
  return {
    tahun, bulan: bulan + 1, tanggal: tgl,
    namaBulan: NAMA_BULAN_HIJRIAH[bulan],
    isRamadan: bulan === 8,
    label: `${tgl} ${NAMA_BULAN_HIJRIAH[bulan]} ${tahun} H`,
  };
}

/** Panjang bulan Hijriah tabular civil (bulan 1..12). */
export function panjangBulanHijriah(tahun: number, bulan: number): number {
  if (bulan === 12) return (11 * tahun + 14) % 30 < 11 ? 30 : 29;
  return bulan % 2 === 1 ? 30 : 29;
}

/** Kebalikan hijriahTabular: tanggal Hijriah -> ISO Masehi. */
export function tanggalDariHijriah(tahun: number, bulan: number, tanggal: number): string {
  // Hari sejak epoch tabular civil (1 Muharram 1 H = JDN 1948440).
  let hari = Math.floor((tahun - 1) / 30) * 10631;
  for (let t = Math.floor((tahun - 1) / 30) * 30 + 1; t < tahun; t++) {
    hari += (11 * t + 14) % 30 < 11 ? 355 : 354;
  }
  for (let b = 1; b < bulan; b++) hari += panjangBulanHijriah(tahun, b);
  hari += tanggal - 1;
  // JDN -> Gregorian (algoritma Fliegel-Van Flandern).
  const jdn = 1948440 + hari;
  const l = jdn + 68569;
  const n = Math.floor((4 * l) / 146097);
  const l2 = l - Math.floor((146097 * n + 3) / 4);
  const i = Math.floor((4000 * (l2 + 1)) / 1461001);
  const l3 = l2 - Math.floor((1461 * i) / 4) + 31;
  const j = Math.floor((80 * l3) / 2447);
  const d = l3 - Math.floor((2447 * j) / 80);
  const l4 = Math.floor(j / 11);
  const m = j + 2 - 12 * l4;
  const y = 100 * (n - 49) + i + l4;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const hijriahSah = (tahun: number, bulan: number, tanggal: number) =>
  Number.isInteger(tahun) && tahun >= 1 && bulan >= 1 && bulan <= 12
  && tanggal >= 1 && tanggal <= panjangBulanHijriah(tahun, bulan);

/**
 * Probe pembanding Intl umalqura (delta D-6): hanya bila
 * resolvedOptions().calendar membuktikan 'islamic-umalqura'
 * benar tersedia; selain itu tidak ditampilkan sama sekali.
 * Bukan mesin utama — hasil tabular yang dipakai tool.
 */
export interface ProbeUmalqura { tersedia: boolean; label: string | null; sama: boolean | null }
export function probeUmalqura(iso: string): ProbeUmalqura {
  try {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
    });
    if (fmt.resolvedOptions().calendar !== 'islamic-umalqura') {
      return { tersedia: false, label: null, sama: null };
    }
    const parts = Object.fromEntries(
      fmt.formatToParts(new Date(utcMsDariIso(iso) + 12 * 3600000))
        .map((p) => [p.type, p.value]),
    );
    const bulan = Number(parts.month); const tanggal = Number(parts.day);
    const tahun = Number(String(parts.year).replace(/\D/g, ''));
    if (!bulan || !tanggal || !tahun) return { tersedia: false, label: null, sama: null };
    const tab = hijriahTabular(iso);
    return {
      tersedia: true,
      label: `${tanggal} ${NAMA_BULAN_HIJRIAH[bulan - 1]} ${tahun} H`,
      sama: tab.tahun === tahun && tab.bulan === bulan && tab.tanggal === tanggal,
    };
  } catch {
    return { tersedia: false, label: null, sama: null };
  }
}

// ---------- Jawa kurup Asapon + pasaran/weton/neptu ----------
export const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
export const NEPTU_HARI: Record<string, number> = {
  Minggu: 5, Senin: 4, Selasa: 3, Rabu: 7, Kamis: 8, Jumat: 6, Sabtu: 9,
};
export const NEPTU_PASARAN: Record<string, number> = {
  Legi: 5, Pahing: 9, Pon: 7, Wage: 4, Kliwon: 8,
};
export const NAMA_BULAN_JAWA = [
  'Sura', 'Sapar', 'Mulud', 'Bakdamulud', 'Jumadilawal', 'Jumadilakir',
  'Rejeb', 'Ruwah', 'Pasa', 'Sawal', 'Dulkaidah', 'Besar',
];
export const NAMA_TAHUN_WINDU = [
  'Alip', 'Ehe', 'Jimawal', 'Je', 'Dal', 'Be', 'Wawu', 'Jimakir',
];
/** Panjang tahun per nama windu (Ehe/Dal/Jimakir panjang 355). */
export const PANJANG_TAHUN_WINDU = [354, 355, 354, 354, 355, 354, 354, 355];
export const JANGKAR_ASAPON = '1936-03-24'; // 1 Sura 1867 Alip, Selasa Pon
export const RENTANG_JAWA = {
  mulai: '1936-03-24', selesai: '2052-08-25',
  tahunMulai: 1867, tahunSelesai: 1986,
  label: '24 Maret 1936 – 25 Agustus 2052 (1 Sura 1867 – 29 Besar 1986, kurup Asapon)',
};

export interface Weton {
  hari: string; pasaran: string; weton: string;
  neptuHari: number; neptuPasaran: number; neptu: number;
}
/** Weton dari siklus 35 hari; berlaku di luar rentang Asapon juga. */
export function wetonDariTanggal(iso: string): Weton {
  const hari = NAMA_HARI[hariDalamPekan(iso)];
  // Jangkar 24 Mar 1936 = Selasa Pon (indeks Pon = 2).
  const pasaran = PASARAN[(((selisihHari(JANGKAR_ASAPON, iso) + 2) % 5) + 5) % 5];
  return {
    hari, pasaran, weton: `${hari} ${pasaran}`,
    neptuHari: NEPTU_HARI[hari], neptuPasaran: NEPTU_PASARAN[pasaran],
    neptu: NEPTU_HARI[hari] + NEPTU_PASARAN[pasaran],
  };
}

/** Panjang bulan Jawa; Besar 30 hanya tahun panjang, kecuali
 *  1986 (tahun terakhir kurup dipotong: 29 Besar = akhir). */
export function panjangBulanJawa(tahun: number, bulan: number): number {
  if (bulan === 12) {
    if (tahun === RENTANG_JAWA.tahunSelesai) return 29;
    return PANJANG_TAHUN_WINDU[(tahun - RENTANG_JAWA.tahunMulai) % 8] === 355 ? 30 : 29;
  }
  return bulan % 2 === 1 ? 30 : 29;
}
export const namaTahunJawa = (tahun: number) =>
  NAMA_TAHUN_WINDU[(((tahun - RENTANG_JAWA.tahunMulai) % 8) + 8) % 8];
export const panjangTahunJawa = (tahun: number) =>
  tahun === RENTANG_JAWA.tahunSelesai
    ? 354
    : PANJANG_TAHUN_WINDU[(((tahun - RENTANG_JAWA.tahunMulai) % 8) + 8) % 8];

export interface TanggalJawa {
  tahun: number; bulan: number; tanggal: number;
  namaBulan: string; namaTahun: string; label: string;
}
/** Tanggal Jawa Asapon; null di luar rentang dukungan. */
export function jawaDariTanggal(iso: string): TanggalJawa | null {
  let sisa = selisihHari(RENTANG_JAWA.mulai, iso);
  if (sisa < 0 || iso > RENTANG_JAWA.selesai) return null;
  let tahun = RENTANG_JAWA.tahunMulai;
  while (sisa >= panjangTahunJawa(tahun)) { sisa -= panjangTahunJawa(tahun); tahun++; }
  let bulan = 1;
  while (sisa >= panjangBulanJawa(tahun, bulan)) { sisa -= panjangBulanJawa(tahun, bulan); bulan++; }
  const tanggal = sisa + 1;
  return {
    tahun, bulan, tanggal,
    namaBulan: NAMA_BULAN_JAWA[bulan - 1], namaTahun: namaTahunJawa(tahun),
    label: `${tanggal} ${NAMA_BULAN_JAWA[bulan - 1]} ${tahun} ${namaTahunJawa(tahun)}`,
  };
}
/** Kebalikan jawaDariTanggal; null bila di luar rentang/tidak sah. */
export function tanggalDariJawa(tahun: number, bulan: number, tanggal: number): string | null {
  if (!Number.isInteger(tahun) || tahun < RENTANG_JAWA.tahunMulai
    || tahun > RENTANG_JAWA.tahunSelesai || bulan < 1 || bulan > 12
    || tanggal < 1 || tanggal > panjangBulanJawa(tahun, bulan)) return null;
  let hari = 0;
  for (let t = RENTANG_JAWA.tahunMulai; t < tahun; t++) hari += panjangTahunJawa(t);
  for (let b = 1; b < bulan; b++) hari += panjangBulanJawa(tahun, b);
  return tambahHari(RENTANG_JAWA.mulai, hari + tanggal - 1);
}

/** Teks salin tanggal lengkap (ketiga kalender + weton). */
export function teksTanggalLengkap(iso: string): string {
  const h = hijriahTabular(iso);
  const w = wetonDariTanggal(iso);
  const j = jawaDariTanggal(iso);
  const baris = [
    labelMasehi(iso),
    `Hijriah: ${h.label} (${LABEL_HISAB.toLowerCase().replace(/\.$/, '')})`,
    j
      ? `Jawa: ${j.label} (kurup Asapon)`
      : `Jawa: di luar rentang dukungan kurup Asapon (${RENTANG_JAWA.label})`,
    `Weton: ${w.weton} — neptu ${w.neptu} (${w.hari} ${w.neptuHari} + ${w.pasaran} ${w.neptuPasaran}; tradisi budaya Jawa, bukan ramalan)`,
  ];
  return baris.join('\n');
}

// ---------- Aturan puasa & hari besar ----------
export type JenisHari = 'ramadan' | 'sunnah' | 'hari-besar' | 'haram' | 'syawal' | 'konflik';
export interface PenandaHari {
  jenis: JenisHari; nama: string; keterangan: string;
}
const HARI_BESAR: Record<string, [string, string]> = {
  '1-1': ['Tahun Baru Hijriah', '1 Muharram — awal tahun Hijriah (hisab tabular).'],
  '3-12': ['Maulid Nabi Muhammad SAW', '12 Rabiulawal — peringatan kelahiran Nabi Muhammad SAW.'],
  '7-27': ['Isra Mikraj', '27 Rajab — peringatan Isra Mikraj Nabi Muhammad SAW.'],
  '9-1': ['Awal Ramadan', '1 Ramadan — awal puasa Ramadan (hisab; ketetapan isbat pemerintah).'],
  '9-17': ['Nuzulul Quran (tradisi)', '17 Ramadan — diperingati sebagai Nuzulul Quran menurut tradisi; bukan ketetapan tanggal wahyu pertama.'],
  '10-1': ['Idul Fitri', '1 Syawal — hari raya Idul Fitri; haram berpuasa.'],
  '12-10': ['Idul Adha', '10 Dzulhijjah — hari raya Idul Adha; haram berpuasa.'],
};

/** Semua penanda satu tanggal Masehi (puasa/hari besar/haram). */
export function penandaHari(iso: string): PenandaHari[] {
  const h = hijriahTabular(iso);
  const dow = hariDalamPekan(iso);
  const out: PenandaHari[] = [];
  const haram = (h.bulan === 10 && h.tanggal === 1)
    || (h.bulan === 12 && h.tanggal >= 10 && h.tanggal <= 13);
  const besar = HARI_BESAR[`${h.bulan}-${h.tanggal}`];
  if (besar) out.push({ jenis: 'hari-besar', nama: besar[0], keterangan: besar[1] });
  if (h.bulan === 12 && h.tanggal >= 11 && h.tanggal <= 13) {
    out.push({
      jenis: 'haram', nama: 'Hari Tasyrik — haram puasa',
      keterangan: `${h.tanggal} Dzulhijjah termasuk hari Tasyrik; dilarang berpuasa.`,
    });
  } else if (haram) {
    out.push({
      jenis: 'haram', nama: 'Haram berpuasa',
      keterangan: h.bulan === 10
        ? '1 Syawal (Idul Fitri) adalah hari yang diharamkan berpuasa.'
        : '10 Dzulhijjah (Idul Adha) adalah hari yang diharamkan berpuasa.',
    });
  }
  if (h.isRamadan) {
    out.push({
      jenis: 'ramadan', nama: 'Puasa Ramadan (wajib)',
      keterangan: `${h.label} — puasa Ramadan wajib bagi yang mampu (hisab tabular ±1 hari vs isbat).`,
    });
  }
  const sunnah: PenandaHari[] = [];
  if (dow === 1 || dow === 4) {
    sunnah.push({
      jenis: 'sunnah', nama: `Puasa ${NAMA_HARI[dow]}`,
      keterangan: `Puasa sunnah ${NAMA_HARI[dow]} mingguan.`,
    });
  }
  if (h.tanggal >= 13 && h.tanggal <= 15) {
    sunnah.push({
      jenis: 'sunnah', nama: 'Ayyamul Bidh',
      keterangan: `${h.tanggal} ${h.namaBulan} — puasa Ayyamul Bidh (13–15 Hijriah).`,
    });
  }
  if (h.bulan === 12 && h.tanggal === 9) {
    sunnah.push({
      jenis: 'sunnah', nama: 'Puasa Arafah',
      keterangan: '9 Dzulhijjah — puasa sunnah Arafah bagi yang tidak berhaji.',
    });
  }
  if (h.bulan === 1 && h.tanggal === 9) {
    sunnah.push({
      jenis: 'sunnah', nama: 'Puasa Tasua',
      keterangan: '9 Muharram — puasa sunnah Tasua, sehari sebelum Asyura.',
    });
  }
  if (h.bulan === 1 && h.tanggal === 10) {
    sunnah.push({
      jenis: 'sunnah', nama: 'Puasa Asyura',
      keterangan: '10 Muharram — puasa sunnah Asyura.',
    });
    out.push({
      jenis: 'hari-besar', nama: 'Hari Asyura',
      keterangan: '10 Muharram — hari Asyura.',
    });
  }
  if (!h.isRamadan) {
    for (const s of sunnah) {
      if (haram) {
        out.push({
          jenis: 'konflik', nama: `${s.nama} — jatuh hari haram`,
          keterangan: `${s.keterangan} Tanggal ini hari haram puasa, jadi puasa sunnah itu tidak dilakukan hari ini.`,
        });
      } else {
        out.push(s);
      }
    }
  }
  if (h.bulan === 10 && h.tanggal >= 2 && h.tanggal <= 7) {
    out.push({
      jenis: 'syawal', nama: 'Anjuran 6 hari Syawal (rentang)',
      keterangan: 'Jendela awal anjuran puasa enam hari di bulan Syawal sesudah Idul Fitri — boleh hari mana pun di Syawal, bukan tanggal pasti per orang.',
    });
  }
  const urut: Record<JenisHari, number> = {
    haram: 0, 'hari-besar': 1, ramadan: 2, konflik: 3, sunnah: 4, syawal: 5,
  };
  return out.sort((a, b) => urut[a.jenis] - urut[b.jenis]);
}

/** Hitung mundur Ramadan/Idul terdekat dari tanggal acuan. */
export interface HitungMundur { nama: string; tanggal: string; sisaHari: number; hijriah: string }
export function hitungMundur(isoHariIni: string): HitungMundur[] {
  const h = hijriahTabular(isoHariIni);
  const target: [string, number, number][] = [
    ['Ramadan', 9, 1], ['Idul Fitri', 10, 1], ['Idul Adha', 12, 10],
  ];
  return target.map(([nama, bulan, tanggal]) => {
    let tahun = h.tahun;
    let tgl = tanggalDariHijriah(tahun, bulan, tanggal);
    if (tgl < isoHariIni) { tahun++; tgl = tanggalDariHijriah(tahun, bulan, tanggal); }
    return {
      nama, tanggal: tgl, sisaHari: selisihHari(isoHariIni, tgl),
      hijriah: `${tanggal} ${NAMA_BULAN_HIJRIAH[bulan - 1]} ${tahun} H`,
    };
  }).sort((a, b) => a.sisaHari - b.sisaHari);
}

// ---------- .ics (RFC 5545, tulisan tangan) ----------
export interface AcaraIcs { tanggal: string; ringkasan: string; deskripsi: string }
const lolosIcs = (s: string) => s
  .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
  .replace(/\r?\n/g, '\\n');
function lipatIcs(baris: string): string {
  // Lipat <=73 oktet-ish per baris (lanjutan diawali spasi).
  const potong: string[] = [];
  let sisa = baris;
  while (sisa.length > 73) { potong.push(sisa.slice(0, 73)); sisa = ' ' + sisa.slice(73); }
  potong.push(sisa);
  return potong.join('\r\n');
}
/** Berkas .ics acara sehari penuh; deskripsi wajib memuat label hisab. */
export function buatIcs(acara: AcaraIcs[], dtstamp: string): string {
  const baris = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'PRODID:-//free-toolkits//kalender-puasa//ID',
    'CALSCALE:GREGORIAN',
  ];
  acara.forEach((a, i) => {
    const mulai = a.tanggal.replace(/-/g, '');
    const selesai = tambahHari(a.tanggal, 1).replace(/-/g, '');
    baris.push(
      'BEGIN:VEVENT',
      `UID:${mulai}-${i}@arc.ai.id`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${mulai}`,
      `DTEND;VALUE=DATE:${selesai}`,
      `SUMMARY:${lolosIcs(a.ringkasan)}`,
      `DESCRIPTION:${lolosIcs(a.deskripsi)}`,
      'END:VEVENT',
    );
  });
  baris.push('END:VCALENDAR');
  return baris.map(lipatIcs).join('\r\n') + '\r\n';
}

/** Acara .ics satu tanggal (dari penandanya). */
export function acaraDariTanggal(iso: string): AcaraIcs | null {
  const penanda = penandaHari(iso);
  if (!penanda.length) return null;
  const h = hijriahTabular(iso);
  return {
    tanggal: iso,
    ringkasan: penanda.map((p) => p.nama).join(' · '),
    deskripsi: `${labelMasehi(iso)} · ${h.label}. `
      + penanda.map((p) => p.keterangan).join(' ')
      + ` ${LABEL_HISAB} Ketetapan resmi pemerintah (isbat/libur nasional) dapat beda sehari.`,
  };
}
/** Semua acara berpenanda dalam satu tahun Masehi. */
export function acaraSetahun(tahunMasehi: number): AcaraIcs[] {
  const out: AcaraIcs[] = [];
  const kabisat = (tahunMasehi % 4 === 0 && tahunMasehi % 100 !== 0) || tahunMasehi % 400 === 0;
  for (let i = 0; i < (kabisat ? 366 : 365); i++) {
    const a = acaraDariTanggal(tambahHari(`${tahunMasehi}-01-01`, i));
    if (a) out.push(a);
  }
  return out;
}
