// Fondasi bersama Kategori 13 (Sprint KAR-1): kompresi gambar ke
// jendela ukuran min-maks byte (portal seperti SSCASN mensyaratkan
// misalnya 80-200 KB — di bawah minimum pun ditolak).
//
// Fungsi murni: encoder terinjeksi pemanggil (canvas.toBlob di
// browser, fixture di tes). Strategi: binary-search kualitas
// JPEG/WebP pada skala 1; bila kualitas terendah pun masih di atas
// maks, dimensi diturunkan bertahap dan pencarian diulang. Hasil
// mustahil-masuk-jendela dilaporkan apa adanya (below-min /
// above-max beserta hasil terbaik), tidak pernah diam-diam.

export interface Encoded<T> {
  /** Ukuran hasil encode dalam byte. */
  size: number;
  /** Muatan hasil encode (Blob/Uint8Array/dll) milik pemanggil. */
  payload: T;
}

/** Encode pada kualitas 0..1 dan skala dimensi 0..1. */
export type EncodeFn<T> = (quality: number, scale: number) => Promise<Encoded<T>>;

export interface TargetWindow {
  minBytes: number;
  maxBytes: number;
  /** Kualitas terendah yang dicoba. Default 0.05. */
  qualityMin?: number;
  /** Kualitas tertinggi yang dicoba. Default 1. */
  qualityMax?: number;
  /** Skala dimensi terkecil sebelum menyerah. Default 0.25. */
  minScale?: number;
}

export type TargetStatus = 'in-window' | 'below-min' | 'above-max';

export interface TargetResult<T> {
  status: TargetStatus;
  quality: number;
  scale: number;
  size: number;
  payload: T;
  /** Jumlah panggilan encoder (untuk meter/animasi pemanggil). */
  attempts: number;
  /** true bila kualitas akhir di bawah ambang keterbacaan. */
  lowQuality: boolean;
}

/**
 * Di bawah kualitas ini teks dokumen hasil foto mulai sulit dibaca;
 * pemanggil wajib memperingatkan pengguna (spec kompres-target-kb).
 */
export const READABILITY_QUALITY = 0.5;

const SCALE_STEPS = [1, 0.85, 0.7, 0.55, 0.42, 0.32, 0.25];
const SEARCH_STEPS = 8;

export async function encodeToWindow<T>(
  encode: EncodeFn<T>,
  window: TargetWindow,
): Promise<TargetResult<T>> {
  const { minBytes, maxBytes } = window;
  if (!(minBytes > 0) || !(maxBytes >= minBytes)) {
    throw new RangeError(`Jendela ukuran tidak valid: min=${minBytes}, maks=${maxBytes}.`);
  }
  const qMin = window.qualityMin ?? 0.05;
  const qMax = window.qualityMax ?? 1;
  const minScale = window.minScale ?? 0.25;
  let attempts = 0;
  const run = async (quality: number, scale: number) => {
    attempts++;
    return encode(quality, scale);
  };
  const result = (
    status: TargetStatus,
    quality: number,
    scale: number,
    enc: Encoded<T>,
  ): TargetResult<T> => ({
    status,
    quality,
    scale,
    size: enc.size,
    payload: enc.payload,
    attempts,
    lowQuality: quality < READABILITY_QUALITY,
  });

  let smallest: { quality: number; scale: number; enc: Encoded<T> } | null = null;

  for (const scale of SCALE_STEPS.filter((s) => s >= minScale - 1e-9)) {
    // Batas atas kualitas: bila hasil terbesar pun di bawah min pada
    // skala penuh, menurunkan dimensi hanya memperkecil — mustahil.
    const top = await run(qMax, scale);
    if (top.size < minBytes) {
      if (scale === 1) return result('below-min', qMax, scale, top);
      // Skala sebelumnya terlalu besar, skala ini terlalu kecil:
      // hasil terbaik adalah yang terkecil di atas maks (smallest).
      break;
    }
    if (top.size <= maxBytes) return result('in-window', qMax, scale, top);

    // Binary-search kualitas terbesar yang masih <= maks.
    let lo = qMin;
    let hi = qMax;
    let best: { quality: number; enc: Encoded<T> } | null = null;
    for (let i = 0; i < SEARCH_STEPS; i++) {
      const q = (lo + hi) / 2;
      const enc = await run(q, scale);
      if (enc.size <= maxBytes) {
        best = { quality: q, enc };
        lo = q;
      } else {
        hi = q;
      }
    }
    if (!best) {
      // Kualitas terendah pun di atas maks: catat hasil terkecil
      // skala ini (encode eksplisit di qMin), lalu turun dimensi.
      const enc = await run(qMin, scale);
      if (!smallest || enc.size < smallest.enc.size) smallest = { quality: qMin, scale, enc };
      continue;
    }
    if (best.enc.size >= minBytes) return result('in-window', best.quality, scale, best.enc);
    // Masuk di bawah maks tapi di bawah min: kualitas lebih tinggi
    // melampaui maks, jadi jendela terlewati di skala ini. Turun
    // dimensi membuat kurva ukuran lebih landai — coba skala berikut;
    // simpan kandidat terkecil-di-atas-maks sebagai cadangan.
    const over = await run(Math.min(qMax, best.quality + (hi - best.quality) / 2), scale);
    if (over.size > maxBytes && (!smallest || over.size < smallest.enc.size)) {
      smallest = { quality: Math.min(qMax, best.quality + (hi - best.quality) / 2), scale, enc: over };
    }
  }

  // Tidak ada skala yang masuk jendela: laporkan hasil terkecil
  // yang masih di atas maks (paling dekat ke jendela).
  if (smallest) return result('above-max', smallest.quality, smallest.scale, smallest.enc);
  throw new Error('Encoder tidak menghasilkan kandidat apa pun.');
}
