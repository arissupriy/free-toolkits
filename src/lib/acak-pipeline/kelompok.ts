// Rencana + teks hasil acak-nama (ACAK-2, spec §2.2): mode
// Bagi Kelompok menerima jumlah kelompok ATAU ukuran kelompok;
// keduanya bermuara ke ukuran per kelompok yang berbeda paling
// banyak 1 orang (dinyatakan dan dibuktikan di UI, mis. 32/5 =
// 7,7,6,6,6). Pengocokan + pembagian sebenarnya di acak.ts
// bagiKelompok (Fisher–Yates CSPRNG lalu bagi bergilir).
import { jumlahKelompokDariUkuran } from './acak.ts';
import { teksWhatsApp } from './ekspor.ts';

export type ModeBagi = 'jumlah' | 'ukuran';

export interface RencanaBagi {
  jumlahKelompok: number;
  /** Ukuran tiap kelompok, menurun, selisih maks. 1. */
  ukuran: number[];
}

/** Rencana pembagian: berapa kelompok dan ukuran masing-masing
 * sebelum nama dikocok. Melempar berpesan untuk rencana yang
 * menyisakan kelompok kosong / ukuran tak masuk akal. */
export function rencanaBagi(
  total: number, mode: ModeBagi, nilai: number,
): RencanaBagi {
  if (!Number.isInteger(total) || total < 1) {
    throw new Error('rencanaBagi: total nama harus bilangan bulat ≥ 1.');
  }
  if (!Number.isInteger(nilai) || nilai < 1) {
    throw new Error(mode === 'jumlah'
      ? 'rencanaBagi: jumlah kelompok harus bilangan bulat ≥ 1.'
      : 'rencanaBagi: ukuran kelompok harus bilangan bulat ≥ 1.');
  }
  const jumlahKelompok = mode === 'jumlah'
    ? nilai
    : jumlahKelompokDariUkuran(total, nilai);
  if (jumlahKelompok > total) {
    throw new Error(
      `rencanaBagi: ${jumlahKelompok} kelompok untuk ${total} nama menyisakan kelompok kosong.`,
    );
  }
  const dasar = Math.floor(total / jumlahKelompok);
  const sisa = total % jumlahKelompok;
  const ukuran = Array.from(
    { length: jumlahKelompok },
    (_, i) => dasar + (i < sisa ? 1 : 0),
  );
  return { jumlahKelompok, ukuran };
}

/** Label bukti keseimbangan di UI: "7, 7, 6, 6, 6 — selisih
 * paling banyak 1 orang". */
export function labelUkuranKelompok(ukuran: readonly number[]): string {
  return `${ukuran.join(', ')} — selisih paling banyak 1 orang`;
}

/** Teks salin hasil bagi kelompok (format WhatsApp grup kelas). */
export function teksHasilKelompok(
  kelompok: readonly (readonly string[])[],
): string {
  const blok = kelompok.map((anggota, i) => [
    `*Kelompok ${i + 1}* (${anggota.length} orang)`,
    ...anggota.map((nama, j) => `${j + 1}. ${nama}`),
  ].join('\n'));
  return teksWhatsApp('Hasil bagi kelompok acak', [blok.join('\n\n')]);
}

/** Teks salin pemenang mode Pilih Nama (format WhatsApp). */
export function teksHasilPilih(pemenang: readonly string[]): string {
  const baris = pemenang.length === 1
    ? [`🏆 ${pemenang[0]}`]
    : pemenang.map((nama, i) => `${i + 1}. ${nama}`);
  return teksWhatsApp('Pemenang acak nama', baris);
}
