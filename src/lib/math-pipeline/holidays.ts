// Loader dataset libur Indonesia beku #132 (MAT-5, delta 09-10).
// Dataset src/data/id-holidays.json dibekukan oleh
// scripts/freeze-id-holidays.mjs dari transkripsi PDF SKB 3 Menteri
// RESMI (JDIH) yang terverifikasi tanggal-per-tanggal — build tidak
// fetch apa pun. Modul ini hanya membentuk Set + meta provenans.
import data from '../../data/id-holidays.json' with { type: 'json' };

export interface HolidayYear {
  year: number;
  skbNumbers: string;
  decreeDate: string;
  sourceUrl: string;
  national: Array<{ date: string; name: string }>;
  cutiBersama: Array<{ date: string; name: string }>;
}

const HOLIDAY_META = data.meta;
const HOLIDAY_YEARS: HolidayYear[] = data.years as HolidayYear[];
export const HOLIDAY_COVERED_YEARS: number[] = HOLIDAY_YEARS.map((y) => y.year);

export function holidaySet(kind: 'national' | 'cutiBersama'): Set<string> {
  return new Set(HOLIDAY_YEARS.flatMap((y) => y[kind].map((e) => e.date)));
}

export function holidayName(iso: string): string | null {
  for (const y of HOLIDAY_YEARS) {
    for (const e of y.national) if (e.date === iso) return `${e.name} (libur nasional)`;
    for (const e of y.cutiBersama) if (e.date === iso) return `${e.name} (cuti bersama)`;
  }
  return null;
}

/** Label provenans lengkap untuk UI (tahun + nomor SKB + tanggal snapshot). */
export function holidayProvenanceLabel(): string {
  const parts = HOLIDAY_YEARS.map((y) => `${y.year}: SKB ${y.skbNumbers}`);
  return `Libur Indonesia ${HOLIDAY_COVERED_YEARS.join('–')} · ${parts.join(' · ')} · snapshot ${HOLIDAY_META.frozenAt} · dapat berubah oleh SKB perubahan`;
}
