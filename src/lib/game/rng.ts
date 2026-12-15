// RNG ber-seed deterministik untuk simulasi game (fondasi §3.2,
// bar kualitas: sim deterministik teruji). Bukan untuk keadilan
// undian/hadiah — itu wilayah CSPRNG acak-pipeline. Di sini seed
// yang sama WAJIB memberi urutan yang sama di semua perangkat agar
// tes, replay, dan papan harian ber-seed bisa diverifikasi.
// Algoritma: sfc32 (state 128-bit, periode panjang, lolos
// PractRand pada kelasnya) di-seed lewat splitmix32 dari seed
// angka/string. Semua aritmetika integer 32-bit -> identik lintas
// engine JS.

export interface Rng {
  /** Float [0,1). */
  next(): number;
  /** Integer inklusif [min, maks]. */
  int(min: number, maks: number): number;
  /** Float [min, maks). */
  rentang(min: number, maks: number): number;
  pilih<T>(daftar: readonly T[]): T;
  /** Fisher-Yates di tempat memakai rng ini; mengembalikan daftar. */
  kocok<T>(daftar: T[]): T[];
  peluang(p: number): boolean;
  /** RNG anak deterministik dari state saat ini (stream terpisah). */
  fork(label: string): Rng;
  /** Snapshot state untuk save/replay. */
  state(): [number, number, number, number];
}

function splitmix32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let z = a;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
}

/** Hash string stabil (FNV-1a 32) untuk seed teks/tanggal. */
export function hashSeed(teks: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function buatRng(seed: number | string): Rng {
  const sm = splitmix32(typeof seed === 'string' ? hashSeed(seed) : seed >>> 0);
  return rngDariState([sm(), sm(), sm(), sm()], true);
}

/**
 * Pulihkan RNG persis dari snapshot state() (resume save GAM-2:
 * spawn berikutnya identik dengan run yang tidak pernah ditutup).
 */
export function buatRngDariState(state: readonly [number, number, number, number]): Rng {
  return rngDariState([state[0] >>> 0, state[1] >>> 0, state[2] >>> 0, state[3] >>> 0], false);
}

function rngDariState(awal: [number, number, number, number], buangAwal: boolean): Rng {
  let [a, b, c, d] = awal;
  const next32 = (): number => {
    const t = (a + b + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = ((c << 21) | (c >>> 11)) >>> 0;
    c = (c + t) >>> 0;
    return t;
  };
  // Buang keluaran awal agar seed berdekatan tidak berkorelasi kasat.
  if (buangAwal) for (let i = 0; i < 12; i++) next32();
  const rng: Rng = {
    next: () => next32() / 4294967296,
    int(min, maks) {
      if (maks < min) [min, maks] = [maks, min];
      return min + Math.floor(rng.next() * (maks - min + 1));
    },
    rentang: (min, maks) => min + rng.next() * (maks - min),
    pilih(daftar) {
      if (!daftar.length) throw new Error('pilih dari daftar kosong');
      return daftar[Math.floor(rng.next() * daftar.length)];
    },
    kocok(daftar) {
      for (let i = daftar.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        [daftar[i], daftar[j]] = [daftar[j], daftar[i]];
      }
      return daftar;
    },
    peluang: (p) => rng.next() < p,
    fork: (label) => buatRng((next32() ^ hashSeed(label)) >>> 0),
    state: () => [a, b, c, d],
  };
  return rng;
}

/** Interpolasi linear untuk render antar-tick simulasi. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function clamp(v: number, min: number, maks: number): number {
  return v < min ? min : v > maks ? maks : v;
}
