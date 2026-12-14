// Mesin tes-reaksi (PER-4, spec §2.7): arena tunggu hijau,
// jeda acak 1–4 detik, skor sesi = rata-rata 5 percobaan.
// Mode klik mouse / ketuk sentuh / tombol spasi adalah mode
// terpisah dengan riwayat terpisah — latensi inputnya berbeda,
// mencampurnya tidak adil. Angka yang diukur adalah waktu
// reaksi kamu + perangkatmu (refresh layar, latensi input,
// kompositor), bukan murni saraf; tidak ada klaim presisi di
// bawah satu frame layar dan tidak ada angka konteks
// "rata-rata manusia" tanpa sumber (U5) — pembandingnya hanya
// terbaik pribadi per mode. Logika murni teruji Node.
import type { EntriRiwayat } from './riwayat.ts';

export type ModeReaksi = 'mouse' | 'sentuh' | 'spasi';

export const MODE_REAKSI: { id: ModeReaksi; label: string }[] = [
  { id: 'mouse', label: 'Klik mouse' },
  { id: 'sentuh', label: 'Ketuk sentuh' },
  { id: 'spasi', label: 'Tombol spasi' },
];

export function labelModeReaksi(m: ModeReaksi): string {
  return MODE_REAKSI.find((x) => x.id === m)?.label ?? m;
}

/** Jumlah percobaan satu sesi skor (rata-rata 5, spec §2.7). */
export const PERCOBAAN_SESI = 5;

/** Jeda acak sebelum hijau: 1–4 detik, tak dapat ditebak. */
export function jedaAcak(rng: () => number = Math.random): number {
  return 1000 + rng() * 3000;
}

export interface StatistikReaksi {
  jumlah: number;
  rataRata: number | null;
  terbaik: number | null; // terkecil
  terburuk: number | null; // terbesar
  median: number | null;
}

/** Statistik percobaan sesi; nilai tak valid (<=0/NaN) dibuang. */
export function statistikReaksi(ms: number[]): StatistikReaksi {
  const valid = ms.filter((v) => Number.isFinite(v) && v > 0);
  if (valid.length === 0) {
    return { jumlah: 0, rataRata: null, terbaik: null, terburuk: null, median: null };
  }
  const urut = [...valid].sort((a, b) => a - b);
  const tengah = Math.floor(urut.length / 2);
  const median = urut.length % 2 === 1
    ? urut[tengah]
    : (urut[tengah - 1] + urut[tengah]) / 2;
  return {
    jumlah: valid.length,
    rataRata: valid.reduce((a, b) => a + b, 0) / valid.length,
    terbaik: urut[0],
    terburuk: urut[urut.length - 1],
    median,
  };
}

export interface HasilReaksi {
  rataRata: number; // ms, rata-rata 5 percobaan
  terbaik: number; // ms percobaan tercepat sesi
  mode: ModeReaksi;
}

export function ringkasanHasilReaksi(h: HasilReaksi): string {
  return `${Math.round(h.rataRata)} ms rata-rata ${PERCOBAAN_SESI}`;
}

export function detailHasilReaksi(h: HasilReaksi): string {
  return `Mode ${labelModeReaksi(h.mode).toLowerCase()} · terbaik ${Math.round(h.terbaik)} ms`;
}

export interface EntriReaksi {
  rataRata: number;
  terbaik: number;
  mode: ModeReaksi;
}

/** Urai entri riwayat; null bila bukan format tes-reaksi. */
export function uraiEntriReaksi(e: EntriRiwayat): EntriReaksi | null {
  const r = /^(\d+) ms rata-rata 5$/.exec(e.ringkasan.trim());
  const d = /^Mode (klik mouse|ketuk sentuh|tombol spasi) · terbaik (\d+) ms$/
    .exec((e.detail ?? '').trim());
  if (!r || !d) return null;
  const mode: ModeReaksi = d[1] === 'klik mouse' ? 'mouse'
    : d[1] === 'ketuk sentuh' ? 'sentuh' : 'spasi';
  return { rataRata: Number(r[1]), terbaik: Number(d[2]), mode };
}

/** Entri sekelas mode yang sama saja (riwayat per mode terpisah). */
export function entriSekelasReaksi(
  list: EntriRiwayat[], mode: ModeReaksi,
): EntriReaksi[] {
  return list
    .map(uraiEntriReaksi)
    .filter((e): e is EntriReaksi => e !== null && e.mode === mode);
}

/** Terbaik pribadi = rata-rata sesi terendah pada mode yang sama. */
export function terbaikPribadiReaksi(
  list: EntriRiwayat[], mode: ModeReaksi,
): EntriReaksi | null {
  const sekelas = entriSekelasReaksi(list, mode);
  if (sekelas.length === 0) return null;
  return sekelas.reduce((a, b) => (b.rataRata < a.rataRata ? b : a));
}
