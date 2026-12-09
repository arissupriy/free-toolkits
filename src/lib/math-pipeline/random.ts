// Utilitas acak tak-bias #134 (MAT-6, konsep §2 #134, delta 09-21).
//
// Sumber acak SATU-SATUNYA: crypto.getRandomValues (CSPRNG WebCrypto).
// Math.random DILARANG di seluruh modul ini dan di tool #134 — bukan
// CSPRNG dan tidak dapat menopang klaim "adil" (Jebakan 6).
//
// Integer tak-bias via REJECTION SAMPLING (Jebakan 5): untuk rentang n,
// ambil k byte (ruang 2^(8k) ≥ n, multi-draw byte untuk n > 2^32),
// hitung limit = 2^(8k) − (2^(8k) mod n); x ≥ limit DITOLAK dan diambil
// ulang — tidak pernah modulo langsung atas ruang yang tidak terbagi
// habis. Aritmetika ruang/limit memakai BigInt agar eksak sampai
// n = 2^53 (batas representasi Number yang aman, dinyatakan sebagai
// kebijakan di bawah).
//
// Keputusan delta 09-21 (dicatat juga sebagai adendum plan 09): pola
// acak #70 (crypto-pipeline/password-client.ts `randomIndex`) TIDAK
// dibagikan ke sini. Kontraknya berbeda secara fundamental: #70
// menarik SATU byte per panggilan dengan max ≤ 256 (alfabet password
// ≤ 90 karakter) — tidak dapat melayani rentang arbitrer #134 (d100,
// rentang angka pengguna, total bobot roda) tanpa ditulis ulang, dan
// menulis ulangnya berarti menyentuh modul keamanan #70 yang teruji.
// Utilitas ini karena itu dibangun lokal di math-pipeline dengan
// kontrak rentang arbitrer; #70 tidak diubah sama sekali.

/** Sumber byte yang dapat disuntikkan untuk pengujian (stub deterministik). */
export type ByteSource = (buf: Uint8Array) => void;

const defaultSource: ByteSource = (buf) => {
  crypto.getRandomValues(buf);
};

/** Kuota WebCrypto per panggilan: 65.536 byte (F13 konsep). */
export const RANDOM_BYTE_QUOTA = 65_536;

/** Batas kebijakan: ukuran rentang maksimum 2^53 (Number aman terakhir). */
const MAX_RANGE_SIZE = 2 ** 53;

/** Isi `length` byte acak; panggilan sumber di-chunk ≤ kuota 65.536. */
export function fillRandomBytes(length: number, source: ByteSource = defaultSource): Uint8Array {
  if (!Number.isInteger(length) || length < 0) {
    throw new Error('fillRandomBytes: panjang harus bilangan bulat ≥ 0.');
  }
  const out = new Uint8Array(length);
  let off = 0;
  while (off < length) {
    const chunk = Math.min(RANDOM_BYTE_QUOTA, length - off);
    source(out.subarray(off, off + chunk));
    off += chunk;
  }
  return out;
}

/** Ruang 2^(8k) terkecil yang ≥ n, dan limit penolakan untuk ruang itu. */
export function rejectionSpace(n: bigint): { space: bigint; limit: bigint; bytes: number } {
  if (n <= 1n) return { space: 1n, limit: 1n, bytes: 0 };
  let space = 256n;
  let bytes = 1;
  while (space < n) {
    space *= 256n;
    bytes++;
  }
  return { space, limit: space - (space % n), bytes };
}

/** Gambar satu nilai seragam di [0, n) sebagai BigInt — inti rejection sampling. */
function drawBelow(n: bigint, source: ByteSource): bigint {
  if (n === 1n) return 0n;
  const { limit, bytes } = rejectionSpace(n);
  const buf = new Uint8Array(bytes);
  for (;;) {
    source(buf);
    let x = 0n;
    for (const b of buf) x = x * 256n + BigInt(b);
    if (x < limit) return x % n;
    // x ≥ limit: ditolak — ambil ulang (inilah yang menghapus bias modulo).
  }
}

/** Integer acak seragam di [0, n). n bilangan bulat 1..2^53. */
export function randomIntBelow(n: number, source: ByteSource = defaultSource): number {
  if (!Number.isInteger(n) || n < 1 || n > MAX_RANGE_SIZE) {
    throw new Error('randomIntBelow: n harus bilangan bulat 1..2^53.');
  }
  return Number(drawBelow(BigInt(n), source));
}

/** Integer acak seragam di [min, max] — INKLUSIF kedua ujung. */
export function randomInt(min: number, max: number, source: ByteSource = defaultSource): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
    throw new Error('randomInt: min dan max harus bilangan bulat aman.');
  }
  if (min > max) throw new Error('randomInt: min tidak boleh lebih besar dari max.');
  const size = BigInt(max) - BigInt(min) + 1n;
  if (size > BigInt(MAX_RANGE_SIZE)) {
    throw new Error('randomInt: ukuran rentang melewati batas kebijakan 2^53.');
  }
  if (size === 1n) return min;
  return min + Number(drawBelow(size, source));
}

/** Float acak seragam di [0, 1) dari konstruksi 53-bit (presisi dinyatakan). */
export function randomFloat01(source: ByteSource = defaultSource): number {
  return Number(drawBelow(1n << 53n, source)) / 2 ** 53;
}

export interface RandomIntsOptions {
  min: number;
  max: number;
  count: number;
  unique?: boolean;
  sorted?: boolean;
}

/** Batch integer acak. Mode unik = sampling TANPA pengulangan
 * (Fisher–Yates parsial di atas integer tak-bias untuk rentang yang
 * muat di memori; penolakan berbasis Set untuk rentang raksasa). */
export function randomInts(opts: RandomIntsOptions, source: ByteSource = defaultSource): number[] {
  const { min, max, count, unique = false, sorted = false } = opts;
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
    throw new Error('randomInts: rentang tidak valid (min ≤ max, bilangan bulat aman).');
  }
  if (!Number.isInteger(count) || count < 1 || count > 100_000) {
    throw new Error('randomInts: jumlah harus bilangan bulat 1..100.000 (kebijakan tool).');
  }
  const sizeBig = BigInt(max) - BigInt(min) + 1n;
  if (sizeBig > BigInt(MAX_RANGE_SIZE)) {
    throw new Error('randomInts: ukuran rentang melewati batas kebijakan 2^53.');
  }
  const size = Number(sizeBig);
  let out: number[];
  if (!unique) {
    out = Array.from({ length: count }, () => randomInt(min, max, source));
  } else {
    if (count > size) {
      throw new Error(
        `Mode unik habis: rentang hanya berisi ${size} angka, tidak dapat mengambil ${count} angka unik.`,
      );
    }
    if (size <= 200_000) {
      // Fisher–Yates parsial: kocok cukup untuk `count` posisi pertama.
      const pool = Array.from({ length: size }, (_, i) => min + i);
      for (let i = 0; i < count; i++) {
        const j = i + randomIntBelow(size - i, source);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      out = pool.slice(0, count);
    } else {
      const seen = new Set<number>();
      while (seen.size < count) seen.add(randomInt(min, max, source));
      out = [...seen];
    }
  }
  if (sorted) out.sort((a, b) => a - b);
  return out;
}

/** Fisher–Yates atas salinan array, digerakkan integer tak-bias. */
export function shuffled<T>(arr: readonly T[], source: ByteSource = defaultSource): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomIntBelow(i + 1, source);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

export interface WeightShare {
  /** Pecahan peluang tereduksi [pembilang, penyebut] — bentuk PERSIS. */
  fraction: [number, number];
  /** Persen (bobot/total × 100) sebagai Number untuk tampilan. */
  percent: number;
}

function validateWeights(weights: readonly number[]): number {
  if (weights.length === 0) throw new Error('weightedIndex: daftar bobot kosong.');
  let total = 0;
  for (const w of weights) {
    if (!Number.isSafeInteger(w) || w < 0) {
      throw new Error('weightedIndex: bobot harus bilangan bulat ≥ 0.');
    }
    total += w;
  }
  if (total < 1 || total > MAX_RANGE_SIZE) {
    throw new Error('weightedIndex: total bobot harus 1..2^53.');
  }
  return total;
}

/** Peluang persis tiap entri = bobot/total (pecahan tereduksi + persen). */
export function weightShares(weights: readonly number[]): WeightShare[] {
  const total = validateWeights(weights);
  return weights.map((w) => {
    if (w === 0) return { fraction: [0, 1] as [number, number], percent: 0 };
    const g = gcd(w, total);
    return { fraction: [w / g, total / g] as [number, number], percent: (w / total) * 100 };
  });
}

/** Indeks pemenang undian berbobot — dipilih dari integer tak-bias.
 * Bobot 0 tidak pernah terpilih. Inilah SATU-SATUNYA penentu hasil
 * roda: animasi hanya presentasi dari indeks yang dikembalikan di
 * sini (Jebakan 18 — RNG-first). */
export function weightedIndex(weights: readonly number[], source: ByteSource = defaultSource): number {
  const total = validateWeights(weights);
  let draw = randomIntBelow(total, source);
  for (let i = 0; i < weights.length; i++) {
    if (draw < weights[i]) return i;
    draw -= weights[i];
  }
  // Tak tercapai: draw < total dan total = jumlah bobot.
  throw new Error('weightedIndex: keadaan tak tercapai.');
}

/** Lempar satu dadu bersisi `sides` (hasil 1..sides). */
export function rollDie(sides: number, source: ByteSource = defaultSource): number {
  if (!Number.isInteger(sides) || sides < 2) {
    throw new Error('rollDie: sisi harus bilangan bulat ≥ 2.');
  }
  return randomIntBelow(sides, source) + 1;
}

/** Lempar koin: true = Kepala, false = Ekor. */
export function flipCoin(source: ByteSource = defaultSource): boolean {
  return randomIntBelow(2, source) === 0;
}
