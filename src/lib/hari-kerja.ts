// hari-kerja (Wave C2): tambah/kurang N hari kerja, tenggat mundur,
// dan grid kalender bulanan — di atas inti kalender sipil
// math-pipeline/calendar.ts + dataset libur SKB (holidays.ts).
// Konvensi dinyatakan: melangkah N hari kerja berarti mendarat di
// hari kerja ke-N sesudah (atau sebelum) tanggal awal; tanggal awal
// sendiri tidak dihitung. N=0 mengembalikan tanggal awal apa adanya.
import {
  addDays, daysInMonth, toISO, weekday,
  type CivilDate, type WorkingDayOptions,
} from './math-pipeline/calendar.ts';

export type JenisHari = 'work' | 'weekend' | 'dataset' | 'cuti' | 'custom';

/** Klasifikasi satu hari, prioritas sama dengan countWorkingDays. */
export function jenisHari(day: CivilDate, opts: WorkingDayOptions): JenisHari {
  const iso = toISO(day);
  if (opts.weekend.has(weekday(day))) return 'weekend';
  if (opts.includeDataset && opts.datasetNational?.has(iso)) return 'dataset';
  if (opts.includeDataset && opts.includeCutiBersama && opts.datasetCuti?.has(iso)) return 'cuti';
  if (opts.custom.has(iso)) return 'custom';
  return 'work';
}

export function hariKerja(day: CivilDate, opts: WorkingDayOptions): boolean {
  return jenisHari(day, opts) === 'work';
}

/** Geser N hari kerja (N boleh negatif). Mendarat selalu di hari kerja bila N != 0. */
export function geserHariKerja(start: CivilDate, n: number, opts: WorkingDayOptions): CivilDate {
  if (n === 0 || opts.weekend.size >= 7) return start;
  const arah = n > 0 ? 1 : -1;
  let sisa = Math.abs(Math.trunc(n));
  let day = start;
  // Batas pengaman: semua hari libur kustom/dataset tidak mungkin
  // menelan rentang sebesar ini; mencegah loop tak berujung.
  let langkah = 0;
  const maksLangkah = Math.abs(n) * 7 + 3660;
  while (sisa > 0 && langkah < maksLangkah) {
    day = addDays(day, arah);
    langkah++;
    if (hariKerja(day, opts)) sisa--;
  }
  return day;
}

/**
 * Tanggal mulai paling lambat agar pekerjaan `n` hari kerja selesai
 * pada atau sebelum tenggat. Semantik: mulai di hari kerja hasil
 * hitungan ini, hari mulai dihitung sebagai hari kerja ke-1, jadi
 * selesai = geserHariKerja(mulai, n-1) <= tenggat (tenggat yang jatuh
 * di hari libur dimundurkan ke hari kerja sebelumnya).
 */
export function mulaiPalingLambat(tenggat: CivilDate, n: number, opts: WorkingDayOptions): CivilDate {
  if (n <= 0) return tenggat;
  let akhir = tenggat;
  while (!hariKerja(akhir, opts)) akhir = addDays(akhir, -1);
  return geserHariKerja(akhir, -(n - 1), opts);
}

export interface SelKalender {
  tanggal: CivilDate;
  iso: string;
  hari: number; // 0=Minggu..6=Sabtu
  dalamBulan: boolean;
}

/** Grid 6 baris x 7 kolom (Senin dulu) untuk tampilan kalender bulanan. */
export function gridBulan(y: number, m: number): SelKalender[] {
  const pertama: CivilDate = { y, m, d: 1 };
  // Senin = kolom 0: geser mundur (weekday+6)%7 hari dari tanggal 1.
  const mulai = addDays(pertama, -((weekday(pertama) + 6) % 7));
  const sel: SelKalender[] = [];
  for (let i = 0; i < 42; i++) {
    const tanggal = addDays(mulai, i);
    sel.push({
      tanggal,
      iso: toISO(tanggal),
      hari: weekday(tanggal),
      dalamBulan: tanggal.y === y && tanggal.m === m,
    });
  }
  return sel;
}

export { daysInMonth };
