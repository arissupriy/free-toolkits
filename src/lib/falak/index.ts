// falak — mesin hisab bersama Kategori 15 (ISL-1, delta D-4).
// Satu-satunya tempat import `adhan` di repo. Parameter dibekukan
// di src/data/falak-params.json dengan status bukti per parameter;
// label metode turun jujur (delta D-3.5) karena capture tabel
// resmi SIHAT tidak dapat dilakukan dari lingkungan ISL-1 —
// fixture pembanding dua sumber di tests/fixtures/.
// Jadwal selalu dihitung dalam zona kota terpilih (WIB/WITA/WIT),
// bukan zona perangkat. Koordinat geolocation tidak pernah
// disimpan/dikirim oleh modul ini (murni hitungan lokal).
import {
  CalculationParameters, Coordinates, Madhab, PrayerTimes, Qibla, Rounding,
} from 'adhan';
import paramsData from '../../data/falak-params.json' with { type: 'json' };
import kotaData from '../../data/kota-preset.json' with { type: 'json' };
import kabahData from '../../data/kabah.json' with { type: 'json' };
import {
  hijriahTabular, panjangBulanHijriah, tanggalDariHijriah,
  type Hijriah,
} from '../kalender/index.ts';
// Tabular Hijriah dipindah utuh ke src/lib/kalender/ (ISL-4,
// delta D-4); re-export agar pemakai lama tidak berubah hasil.
export { hijriahTabular, panjangBulanHijriah, tanggalDariHijriah, type Hijriah };

export type Zona = 'WIB' | 'WITA' | 'WIT';
export type Metode = 'umum' | 'muhammadiyah';
export const ZONA_OFFSET: Record<Zona, number> = { WIB: 7, WITA: 8, WIT: 9 };
export const ZONA_IANA: Record<Zona, string> = {
  WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura',
};

export interface KotaPreset {
  nama: string; slug: string; provinsi: string; zona: Zona;
  lat: number; lng: number; titikAcuan: string; ibuKotaProvinsi: boolean;
  sumber: string; dicekPada: string;
}
export const KOTA_PRESET = kotaData.kota as KotaPreset[];
export const KOTA_META = kotaData.meta;
export const FALAK_META = paramsData.meta;
export const LABEL_METODE = paramsData.meta.labelMetode;
export const kotaBySlug = (slug: string) => KOTA_PRESET.find((k) => k.slug === slug);

const P = paramsData.parameter;
export const KRITERIA: Record<string, string> = {
  imsak: `10 menit sebelum Subuh — batas kehati-hatian memulai puasa (bukan awal Subuh).`,
  subuh: `Matahari −20° di bawah ufuk (kriteria Kemenag), ihtiyat +2 menit.`,
  terbit: `Matahari terbit (akhir waktu Subuh), dikurangi ihtiyat 3 menit.`,
  dhuha: `27 menit sesudah Terbit tampil — awal waktu Dhuha.`,
  dzuhur: `Matahari tergelincir dari titik kulminasi, ihtiyat +2 menit.`,
  ashar: `Bayangan benda sama panjang bendanya (Syafi'i), ihtiyat +2 menit.`,
  maghrib: `Matahari terbenam, ihtiyat +2 menit.`,
  isya: `Matahari −18° di bawah ufuk, ihtiyat +2 menit.`,
};

export interface WaktuSholat {
  id: string; nama: string;
  /** Menit sejak tengah malam zona kota (tampil). */
  menit: number;
  /** Epoch ms instans waktu ini (untuk hitung mundur). */
  epochMs: number;
  label: string; kriteria: string;
}
export interface JadwalHari {
  tanggal: string; zona: Zona; metode: Metode;
  waktu: WaktuSholat[];
  hijriah: Hijriah;
}

export const formatMenit = (menit: number) => {
  const m = ((Math.round(menit) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

function parameterHisab(metode: Metode): CalculationParameters {
  const sudutSubuh = metode === 'muhammadiyah'
    ? P.sudutSubuhMuhammadiyah.nilai : P.sudutSubuh.nilai;
  const p = new CalculationParameters(null, sudutSubuh, P.sudutIsya.nilai);
  p.madhab = Madhab.Shafi;
  const iht = P.ihtiyatMenit.nilai;
  p.adjustments = {
    fajr: iht.subuh, sunrise: iht.terbit, dhuhr: iht.dzuhur,
    asr: iht.ashar, maghrib: iht.maghrib, isha: iht.isya,
  };
  p.rounding = Rounding.Up;
  return p;
}

/** Jadwal satu hari untuk titik + zona kota. tanggal: 'YYYY-MM-DD'. */
export function jadwalHari(
  lat: number, lng: number, zona: Zona, tanggal: string, metode: Metode = 'umum',
): JadwalHari {
  const [y, m, d] = tanggal.split('-').map(Number);
  const off = ZONA_OFFSET[zona];
  // Tengah hari zona kota sebagai jangkar tanggal adhan.
  const anchor = new Date(Date.UTC(y, m - 1, d, 12 - off));
  const pt = new PrayerTimes(new Coordinates(lat, lng), anchor, parameterHisab(metode));
  const mentah: [string, string, Date][] = [
    ['subuh', 'Subuh', pt.fajr],
    ['terbit', 'Terbit', pt.sunrise],
    ['dzuhur', 'Dzuhur', pt.dhuhr],
    ['ashar', 'Ashar', pt.asr],
    ['maghrib', 'Maghrib', pt.maghrib],
    ['isya', 'Isya', pt.isha],
  ];
  const keMenit = (dt: Date) => {
    const lokal = new Date(dt.getTime() + off * 3600000);
    return lokal.getUTCHours() * 60 + lokal.getUTCMinutes();
  };
  const subuh = pt.fajr;
  const imsak = new Date(subuh.getTime() - P.imsakMenitSebelumSubuh.nilai * 60000);
  const dhuha = new Date(pt.sunrise.getTime() + P.dhuhaMenitSesudahTerbit.nilai * 60000);
  const semua: [string, string, Date][] = [
    ['imsak', 'Imsak', imsak],
    mentah[0], mentah[1],
    ['dhuha', 'Dhuha', dhuha],
    mentah[2], mentah[3], mentah[4], mentah[5],
  ];
  return {
    tanggal, zona, metode,
    waktu: semua.map(([id, nama, dt]) => ({
      id, nama, menit: keMenit(dt), epochMs: dt.getTime(),
      label: formatMenit(keMenit(dt)),
      kriteria: id === 'subuh' && metode === 'muhammadiyah'
        ? 'Matahari −18° di bawah ufuk (Keputusan PP Muhammadiyah 734/KEP/I.0/B/2021), ihtiyat +2 menit.'
        : KRITERIA[id],
    })),
    hijriah: hijriahTabular(tanggal),
  };
}

/** Jadwal sebulan penuh (untuk cetak/strip). */
export function jadwalBulan(
  lat: number, lng: number, zona: Zona, tahun: number, bulan: number, metode: Metode = 'umum',
): JadwalHari[] {
  const hari = new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
  return Array.from({ length: hari }, (_, i) =>
    jadwalHari(lat, lng, zona, `${tahun}-${String(bulan).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, metode));
}

/** Bearing kiblat derajat dari utara sejati searah jarum jam. */
export function bearingKiblat(lat: number, lng: number): number {
  return Qibla(new Coordinates(lat, lng));
}

// Koordinat Ka'bah dibekukan ISL-2 (src/data/kabah.json):
// 21,4225 / 39,82617 dari artikel Kaaba yang dibuka langsung,
// disilang titik internal adhan (beda ±3 m). Titik acuan =
// pusat bangunan; bukan klaim presisi survei.
export const KABAH = kabahData.titik;
export const KABAH_META = kabahData.meta;

/** Jarak lingkaran besar (haversine) ke Ka'bah, km. */
export function jarakKiblatKm(lat: number, lng: number): number {
  const R = 6371.0088; // jari-jari rata-rata Bumi, km
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(KABAH.lat - lat);
  const dLng = rad(KABAH.lng - lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(lat)) * Math.cos(rad(KABAH.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

// --- Helper kompas murni (diuji Node; sensor nyata UNVERIFIED
// headless). Heading = derajat dari utara searah jarum jam.
export const normalisasiDerajat = (d: number) => ((d % 360) + 360) % 360;
/** Selisih bertanda terkecil a-b dalam (-180, 180]. */
export function selisihDerajat(a: number, b: number): number {
  const s = normalisasiDerajat(a - b);
  return s > 180 ? s - 360 : s;
}
/** Low-pass sirkular: haluskan heading tanpa lompat di 0/360. */
export function lowPassHeading(sebelum: number | null, baru: number, alpha = 0.18): number {
  if (sebelum === null || !Number.isFinite(sebelum)) return normalisasiDerajat(baru);
  return normalisasiDerajat(sebelum + selisihDerajat(baru, sebelum) * alpha);
}
/** Selaras kiblat bila heading dalam ±2° dari bearing. */
export const selarasKiblat = (heading: number, bearing: number) =>
  Math.abs(selisihDerajat(bearing, heading)) <= 2;

/**
 * Jadwal Ramadan satu tahun Hijriah (hisab tabular).
 * Tabular civil selalu memberi Ramadan 30 hari (bulan ganjil);
 * isbat pemerintah dapat menjadikannya 29 — karena itu `hari`
 * dapat dipilih 29/30 oleh takmir, dinyatakan di UI.
 */
export function jadwalRamadan(
  lat: number, lng: number, zona: Zona, tahunHijriah: number,
  metode: Metode = 'umum', hari: 29 | 30 = 30,
): JadwalHari[] {
  const awal = tanggalDariHijriah(tahunHijriah, 9, 1);
  return Array.from({ length: hari }, (_, i) =>
    jadwalHari(lat, lng, zona, geserTanggal(awal, i), metode));
}

/** Tanggal hari ini (YYYY-MM-DD) menurut zona kota. */
export function tanggalZona(zona: Zona, sekarang = new Date()): string {
  const lokal = new Date(sekarang.getTime() + ZONA_OFFSET[zona] * 3600000);
  return lokal.toISOString().slice(0, 10);
}
export function geserTanggal(tanggal: string, hari: number): string {
  const [y, m, d] = tanggal.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + hari)).toISOString().slice(0, 10);
}
