// Pembungkus RNG adil Kategori 17 (ACAK-1, delta D-4/D-5):
// SATU sumber keacakan penentu hasil = math-pipeline/random.ts
// yang sudah live (CSPRNG + rejection sampling tanpa bias
// modulo, Fisher-Yates). Modul ini TIDAK menulis RNG kedua dan
// tidak menyentuh modul keamanan password (#70) yang kontraknya
// berbeda. Math.random dilarang di sini — hanya partikel visual
// konfeti yang boleh (daftar putih delta D-4).
//
// Kontrak panggung: pemenang diputuskan CSPRNG TERLEBIH DULU,
// animasi hanya berhenti pada hasil itu; ketuk-untuk-melewati
// dan prefers-reduced-motion tidak mengubah hasil (hasilDulu).
import {
  randomIntBelow, shuffled, type ByteSource,
} from '../math-pipeline/random.ts';

export type { ByteSource };

/** Pilih satu pemenang seragam dari daftar (segmen sama besar =
 * peluang sama). Indeks dikembalikan agar roda/animasi dapat
 * berhenti tepat pada pemenang yang sudah diputuskan ini. */
export function pilihPemenang<T>(
  items: readonly T[], source?: ByteSource,
): { indeks: number; item: T } {
  if (items.length === 0) throw new Error('pilihPemenang: daftar kosong.');
  const indeks = randomIntBelow(items.length, source);
  return { indeks, item: items[indeks] };
}

/** Kocok Fisher-Yates atas salinan (permutasi utuh). */
export function kocok<T>(items: readonly T[], source?: ByteSource): T[] {
  return shuffled(items, source);
}

/** Sampling tanpa pengulangan: n pemenang unik (Fisher-Yates
 * parsial di atas integer tak-bias). */
export function pilihBanyak<T>(
  items: readonly T[], n: number, source?: ByteSource,
): T[] {
  if (!Number.isInteger(n) || n < 0) {
    throw new Error('pilihBanyak: jumlah harus bilangan bulat ≥ 0.');
  }
  if (n > items.length) {
    throw new Error(
      `pilihBanyak: tidak dapat mengambil ${n} tanpa pengulangan dari ${items.length} entri.`,
    );
  }
  const pool = [...items];
  for (let i = 0; i < n; i++) {
    const j = i + randomIntBelow(pool.length - i, source);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/** Bagi ke k kelompok seimbang: kocok CSPRNG lalu bagi bergilir,
 * sehingga selisih ukuran antar kelompok ≤ 1 selalu (32/5 =
 * 7,7,6,6,6). */
export function bagiKelompok<T>(
  items: readonly T[], jumlahKelompok: number, source?: ByteSource,
): T[][] {
  if (items.length === 0) throw new Error('bagiKelompok: daftar kosong.');
  if (!Number.isInteger(jumlahKelompok) || jumlahKelompok < 1) {
    throw new Error('bagiKelompok: jumlah kelompok harus bilangan bulat ≥ 1.');
  }
  if (jumlahKelompok > items.length) {
    throw new Error(
      `bagiKelompok: ${jumlahKelompok} kelompok untuk ${items.length} nama menyisakan kelompok kosong.`,
    );
  }
  const acak = shuffled(items, source);
  const kelompok: T[][] = Array.from({ length: jumlahKelompok }, () => []);
  acak.forEach((item, i) => kelompok[i % jumlahKelompok].push(item));
  return kelompok;
}

/** Jumlah kelompok dari ukuran kelompok yang diinginkan. */
export function jumlahKelompokDariUkuran(total: number, ukuran: number): number {
  if (!Number.isInteger(total) || total < 1 || !Number.isInteger(ukuran) || ukuran < 1) {
    throw new Error('jumlahKelompokDariUkuran: total dan ukuran harus bilangan bulat ≥ 1.');
  }
  return Math.ceil(total / ukuran);
}

export type ModeAnimasi = 'penuh' | 'lewati' | 'langsung';

/**
 * Hasil-dulu-animasi-sesudah (delta D-4): `putuskan` menarik
 * hasil CSPRNG sebelum `tampilkan` dipanggil; mode lewati /
 * langsung (prefers-reduced-motion) hanya mengubah presentasi,
 * tidak pernah hasil. Mengembalikan hasil yang sama di semua
 * mode — dibuktikan smoke stub byte per tool panggung.
 */
export async function hasilDulu<T>(
  putuskan: () => T,
  tampilkan: (hasil: T, mode: ModeAnimasi) => void | Promise<void>,
  opts: { lewati?: boolean; kurangiGerak?: boolean } = {},
): Promise<T> {
  const hasil = putuskan();
  const mode: ModeAnimasi = opts.kurangiGerak
    ? 'langsung'
    : opts.lewati
      ? 'lewati'
      : 'penuh';
  await tampilkan(hasil, mode);
  return hasil;
}
