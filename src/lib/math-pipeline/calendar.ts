// Inti kalender #132 (MAT-5) — aritmetika komponen Y/M/D di atas
// hitungan hari absolut days-from-civil (Howard Hinnant). Selisih hari
// TIDAK PERNAH dihitung dari milidetik lokal ÷ 86.400.000 (Jebakan 16:
// hari 23/25 jam melintasi transisi DST membuat hasil meleset). Modul
// ini tidak menyentuh `Date` sama sekali kecuali di todayCivil()
// (komponen lokal pengguna, memang definisi "hari ini" untuk usia).
//
// Konvensi rincian tahun/bulan/hari (DINYATAKAN, gaya umur — metode
// PINJAM spec §2 #132): kurangi komponen; hari negatif meminjam panjang
// nyata bulan sebelumnya; bulan negatif meminjam 12 dari tahun.
// Penambahan bulan (addMonths) MENJEJEPIT hari ke akhir bulan tujuan
// (31 Jan + 1 bulan → 28/29 Feb) — aturan clamping dinyatakan di UI.

export interface CivilDate { y: number; m: number; d: number }

export function isLeapYear(y: number): boolean {
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export function daysInMonth(y: number, m: number): number {
  return m === 2 && isLeapYear(y) ? 29 : MONTH_DAYS[m - 1];
}

function isValidCivil(y: number, m: number, d: number): boolean {
  return Number.isInteger(y) && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Hari absolut sejak 1970-01-01 (epoch sipil; negatif sebelum itu). */
export function daysFromCivil(y: number, m: number, d: number): number {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = (m + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function civilFromDays(z: number): CivilDate {
  const zz = z + 719468;
  const era = Math.floor(zz / 146097);
  const doe = zz - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  return { y: m <= 2 ? y + 1 : y, m, d };
}

export function toISO(c: CivilDate): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(c.y, 4)}-${p(c.m)}-${p(c.d)}`;
}

export function parseISO(s: string): CivilDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const c = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  return isValidCivil(c.y, c.m, c.d) ? c : null;
}

/** 0 = Minggu … 6 = Sabtu. 1970-01-01 adalah Kamis (4). */
export function weekday(c: CivilDate): number {
  return (((daysFromCivil(c.y, c.m, c.d) + 4) % 7) + 7) % 7;
}

export function addDays(c: CivilDate, n: number): CivilDate {
  return civilFromDays(daysFromCivil(c.y, c.m, c.d) + n);
}

/** Tambah bulan dengan clamping akhir bulan (31 Jan + 1 bln → 28/29 Feb). */
export function addMonths(c: CivilDate, n: number): CivilDate {
  const total = (c.y * 12 + (c.m - 1)) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return { y, m, d: Math.min(c.d, daysInMonth(y, m)) };
}

export function addYears(c: CivilDate, n: number): CivilDate {
  return addMonths(c, n * 12);
}

/** Selisih hari bertanda: b − a dalam hari kalender. */
export function diffDays(a: CivilDate, b: CivilDate): number {
  return daysFromCivil(b.y, b.m, b.d) - daysFromCivil(a.y, a.m, a.d);
}

export interface YMD { years: number; months: number; days: number; negative: boolean }

/**
 * Rincian tahun/bulan/hari gaya umur — metode PINJAM (dinyatakan,
 * sesuai spec §2 #132): kurangi komponen; bila hari negatif, pinjam
 * PANJANG NYATA bulan sebelum bulan akhir (berulang bila hari awal
 * melewati panjang bulan itu, mis. 31 Jan → 1 Mar); bila bulan
 * negatif, pinjam 12 dari tahun. Metode ini membuat kelahiran 29 Feb
 * berusia penuh tepat pada 1 Mar tahun non-kabisat — konsisten dengan
 * aturan ulang tahun teramati tool (§7.4). Untuk b < a rincian dihitung
 * pada pasangan tertukar dan negative = true.
 */
export function diffYMD(a: CivilDate, b: CivilDate): YMD {
  let negative = false;
  let start = a; let end = b;
  if (diffDays(a, b) < 0) { start = b; end = a; negative = true; }
  let years = end.y - start.y;
  let months = end.m - start.m;
  let days = end.d - start.d;
  let cursorY = end.y; let cursorM = end.m;
  while (days < 0) {
    months--;
    cursorM--;
    if (cursorM === 0) { cursorM = 12; cursorY--; }
    days += daysInMonth(cursorY, cursorM);
  }
  while (months < 0) { years--; months += 12; }
  return { years, months, days, negative };
}

/**
 * Ulang tahun teramati dalam setahun: kelahiran 29 Feb diamati 1 Mar
 * pada tahun non-kabisat (ATURAN TOOL berlabel, §7.4/delta 09-10 —
 * keputusan produk, bukan klaim hukum).
 */
function observedBirthday(birth: CivilDate, year: number): CivilDate {
  if (birth.m === 2 && birth.d === 29 && !isLeapYear(year)) return { y: year, m: 3, d: 1 };
  return { y: year, m: birth.m, d: birth.d };
}

export interface AgeResult {
  ymd: YMD;
  totalDays: number;
  nextBirthday: CivilDate;
  daysToNextBirthday: number;
  /** Ulang tahun ke-berapa yang akan datang (umur yang dicapai saat itu). */
  turningAge: number;
  /** Aturan 29 Feb terpakai untuk ulang tahun berikutnya ini. */
  feb29RuleApplied: boolean;
}

export function ageOn(birth: CivilDate, on: CivilDate): AgeResult | null {
  if (diffDays(birth, on) < 0) return null;
  const ymd = diffYMD(birth, on);
  let next = observedBirthday(birth, on.y);
  if (diffDays(next, on) > 0) next = observedBirthday(birth, on.y + 1);
  const daysTo = diffDays(on, next);
  return {
    ymd,
    totalDays: diffDays(birth, on),
    nextBirthday: next,
    daysToNextBirthday: daysTo,
    turningAge: next.y - birth.y,
    feb29RuleApplied: birth.m === 2 && birth.d === 29 && !isLeapYear(next.y),
  };
}

export interface WorkingDayOptions {
  /** Hari akhir pekan: 0=Minggu..6=Sabtu. */
  weekend: ReadonlySet<number>;
  /** Libur nasional dataset (ISO) — dianggap hanya bila includeDataset. */
  datasetNational?: ReadonlySet<string>;
  /** Cuti bersama dataset (ISO) — saklar TERPISAH dari libur nasional. */
  datasetCuti?: ReadonlySet<string>;
  includeDataset: boolean;
  includeCutiBersama: boolean;
  /** Libur kustom pengguna (ISO). */
  custom: ReadonlySet<string>;
}

export interface WorkingDayBreakdown {
  totalDays: number;
  weekendDays: number;
  datasetNationalDays: number;
  datasetCutiDays: number;
  customDays: number;
  workingDays: number;
  /** Klasifikasi per hari untuk strip kalender. */
  kinds: Array<'work' | 'weekend' | 'dataset' | 'cuti' | 'custom'>;
}

/**
 * Hitung hari kerja pada rentang INKLUSIF [start, end] (keduanya
 * dihitung). Hari yang cocok beberapa kategori dihitung pada kategori
 * PERTAMA menurut prioritas: akhir pekan → libur dataset → cuti bersama
 * → kustom, agar rincian selalu berjumlah totalDays.
 */
export function countWorkingDays(start: CivilDate, end: CivilDate, opts: WorkingDayOptions): WorkingDayBreakdown {
  let s = start; let e = end;
  if (diffDays(s, e) < 0) { const t = s; s = e; e = t; }
  const total = diffDays(s, e) + 1;
  const kinds: WorkingDayBreakdown['kinds'] = [];
  let weekendDays = 0; let datasetNationalDays = 0; let datasetCutiDays = 0; let customDays = 0;
  for (let i = 0; i < total; i++) {
    const day = addDays(s, i);
    const iso = toISO(day);
    let kind: WorkingDayBreakdown['kinds'][number] = 'work';
    if (opts.weekend.has(weekday(day))) { kind = 'weekend'; weekendDays++; }
    else if (opts.includeDataset && opts.datasetNational?.has(iso)) { kind = 'dataset'; datasetNationalDays++; }
    else if (opts.includeDataset && opts.includeCutiBersama && opts.datasetCuti?.has(iso)) { kind = 'cuti'; datasetCutiDays++; }
    else if (opts.custom.has(iso)) { kind = 'custom'; customDays++; }
    kinds.push(kind);
  }
  return {
    totalDays: total,
    weekendDays,
    datasetNationalDays,
    datasetCutiDays,
    customDays,
    workingDays: total - weekendDays - datasetNationalDays - datasetCutiDays - customDays,
    kinds,
  };
}

/** "Hari ini" menurut kalender lokal pengguna (untuk default usia). */
export function todayCivil(now = new Date()): CivilDate {
  return { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}
