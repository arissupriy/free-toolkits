// Mesin nama-bayi-islami (ISL-8, spec §2.8, delta D-9).
// Dataset beku terkurasi src/data/nama-bayi.json: 308 nama
// (150 laki-laki + 150 perempuan + 8 uniseks eksplisit),
// tiap entri bersumber per nama (Wiktionary Appendix:Arabic
// given names / indeks OpenArabic yang mengaitkan Wiktionary
// per nama, dicek 2026-12-13). Glosa diturunkan dari
// Wiktionary CC BY-SA 4.0 — dataset turunan dilabeli
// CC BY-SA 4.0 dengan atribusi di meta + UI (keputusan sadar
// D-9). Arti bahasa Indonesia ditulis ulang; arti adalah
// glosa kamus, bukan jaminan sifat anak.
import data from '../data/nama-bayi.json' with { type: 'json' };

export type GenderNama = 'L' | 'P' | 'unisex';
export interface SumberNama { nama: string; url: string; dicekPada: string }
export interface NamaBayi {
  nama: string; arab: string; gender: GenderNama; arti: string;
  asalBahasa: string; tema: string[]; varianEjaan: string[];
  sumber: SumberNama;
}

export const META_NAMA_BAYI = data.meta;
export const NAMA_BAYI = data.nama as NamaBayi[];
export const TEMA_NAMA = [...new Set(NAMA_BAYI.flatMap((n) => n.tema))].sort();
export const ASAL_NAMA = [...new Set(NAMA_BAYI.map((n) => n.asalBahasa))].sort();
export const HURUF_NAMA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
export const KUNCI_FAVORIT = 'free.nama-bayi-islami.v1';

export function kunciNama(n: NamaBayi): string {
  return `${n.gender}:${n.nama}`;
}
export function namaByKunci(kunci: string): NamaBayi | undefined {
  return NAMA_BAYI.find((n) => kunciNama(n) === kunci);
}
export function labelGender(g: GenderNama): string {
  return g === 'L' ? 'Laki-laki' : g === 'P' ? 'Perempuan' : 'Uniseks';
}
export function labelTema(t: string): string {
  return t.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** Normalisasi cari: huruf kecil, buang diakritik + tanda baca. */
export function normalisasiCari(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface FilterNama {
  gender?: GenderNama | 'semua';
  huruf?: string; // 'A'..'Z' atau '' / 'semua'
  tema?: string;  // slug tema atau '' / 'semua'
  cari?: string;
}

/** Saring + cari hidup atas nama, varian, arti, tema, asal. */
export function saringNama(filter: FilterNama = {}, daftar: NamaBayi[] = NAMA_BAYI): NamaBayi[] {
  const q = normalisasiCari(filter.cari ?? '');
  return daftar.filter((n) => {
    if (filter.gender && filter.gender !== 'semua' && n.gender !== filter.gender) return false;
    if (filter.huruf && filter.huruf !== 'semua'
      && !n.nama.toUpperCase().startsWith(filter.huruf.toUpperCase())) return false;
    if (filter.tema && filter.tema !== 'semua' && !n.tema.includes(filter.tema)) return false;
    if (q) {
      const hay = normalisasiCari([n.nama, ...n.varianEjaan, n.arti,
        n.asalBahasa, ...n.tema.map(labelTema)].join(' '));
      if (!q.split(' ').every((kata) => hay.includes(kata))) return false;
    }
    return true;
  });
}

/**
 * Acak satu nama dari daftar tersaring. rng dapat disuntik
 * agar deterministik di tes; daftar kosong -> undefined
 * (pemanggil menampilkan saran longgarkan filter).
 */
export function acakNama(
  daftar: NamaBayi[], rng: () => number = Math.random,
): NamaBayi | undefined {
  if (!daftar.length) return undefined;
  const i = Math.min(daftar.length - 1, Math.max(0, Math.floor(rng() * daftar.length)));
  return daftar[i];
}

/** Padanan serasi: gender sama, tema beririsan, bukan dirinya. */
export function padananSerasi(n: NamaBayi, maks = 6): NamaBayi[] {
  return NAMA_BAYI
    .filter((x) => x !== n && x.gender === n.gender
      && x.tema.some((t) => n.tema.includes(t)))
    .slice(0, maks);
}

// ---------- Favorit lokal ----------
export function parseFavorit(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    const arr = Array.isArray(v) ? v : v?.favorit;
    if (!Array.isArray(arr)) return [];
    return [...new Set(arr.filter((x): x is string =>
      typeof x === 'string' && !!namaByKunci(x)))];
  } catch { return []; }
}
export function toggleFavorit(favorit: string[], kunci: string): string[] {
  return favorit.includes(kunci)
    ? favorit.filter((k) => k !== kunci)
    : [...favorit, kunci];
}
export function teksFavorit(favorit: string[]): string {
  const baris = favorit.map(namaByKunci).filter(Boolean)
    .map((n) => `${n!.nama} (${n!.arab}) — ${n!.arti} [${labelGender(n!.gender)}, asal ${n!.asalBahasa}]`);
  return ['Favorit nama bayi Islami:', ...baris,
    'Arti adalah glosa kamus, bukan jaminan sifat; cek ejaan ke ahli bahasa.'].join('\n');
}

// ---------- Penyusun rangkaian 2-3 nama ----------
export function tambahRangkaian(rangkaian: string[], kunci: string): string[] {
  if (rangkaian.includes(kunci) || rangkaian.length >= 3) return rangkaian;
  return [...rangkaian, kunci];
}
export function teksRangkaian(rangkaian: string[]): string {
  const nama = rangkaian.map(namaByKunci).filter(Boolean) as NamaBayi[];
  if (nama.length < 2) return '';
  return [
    nama.map((n) => n.nama).join(' '),
    nama.map((n) => n.arab).join(' '),
    ...nama.map((n) => `${n.nama}: ${n.arti}`),
    'Arti ditampilkan per kata apa adanya, bukan klaim makna gabungan.',
  ].join('\n');
}
export function teksNama(n: NamaBayi): string {
  return `${n.nama} (${n.arab}) — ${n.arti} [${labelGender(n.gender)}, asal ${n.asalBahasa}]`;
}
