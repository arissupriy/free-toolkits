// Deteksi encoding CSV (Jebakan 11): BOM dulu → heuristik byte NUL
// untuk UTF-16 tanpa BOM → uji UTF-8 fatal pada sampel → fallback
// windows-1252. Override manual SELALU tersedia di UI; hasil deteksi
// dilaporkan apa adanya (termasuk alasan heuristiknya) — tidak ada
// tebakan diam.

export type CsvEncoding = 'UTF-8' | 'UTF-16LE' | 'UTF-16BE' | 'windows-1252';

export interface EncodingDetection {
  encoding: CsvEncoding;
  /** Panjang BOM dalam byte (0 bila tidak ada). */
  bomLength: number;
  /** Penjelasan singkat yang ditampilkan di bilah status. */
  reason: string;
}

export const ENCODING_LABELS: Record<CsvEncoding, string> = {
  'UTF-8': 'UTF-8',
  'UTF-16LE': 'UTF-16LE',
  'UTF-16BE': 'UTF-16BE',
  'windows-1252': 'Windows-1252',
};

/**
 * Deteksi dari byte awal file (sampel ≥ beberapa ratus byte idealnya;
 * fungsi tetap bekerja pada sampel pendek).
 */
export function detectEncoding(head: Uint8Array): EncodingDetection {
  if (head.length >= 3 && head[0] === 0xef && head[1] === 0xbb && head[2] === 0xbf) {
    return { encoding: 'UTF-8', bomLength: 3, reason: 'BOM UTF-8' };
  }
  if (head.length >= 2 && head[0] === 0xff && head[1] === 0xfe) {
    return { encoding: 'UTF-16LE', bomLength: 2, reason: 'BOM UTF-16LE' };
  }
  if (head.length >= 2 && head[0] === 0xfe && head[1] === 0xff) {
    return { encoding: 'UTF-16BE', bomLength: 2, reason: 'BOM UTF-16BE' };
  }

  // Heuristik UTF-16 tanpa BOM: teks ASCII dalam UTF-16LE punya byte
  // NUL di indeks ganjil; UTF-16BE di indeks genap. Ambang konservatif.
  if (head.length >= 64) {
    const n = Math.min(head.length, 512);
    let zeroOdd = 0;
    let zeroEven = 0;
    let pairs = 0;
    for (let i = 0; i + 1 < n; i += 2) {
      pairs++;
      if (head[i + 1] === 0) zeroOdd++;
      if (head[i] === 0) zeroEven++;
    }
    if (pairs > 0 && zeroOdd / pairs > 0.3 && zeroEven / pairs < 0.05) {
      return { encoding: 'UTF-16LE', bomLength: 0, reason: 'pola byte NUL (UTF-16LE tanpa BOM)' };
    }
    if (pairs > 0 && zeroEven / pairs > 0.3 && zeroOdd / pairs < 0.05) {
      return { encoding: 'UTF-16BE', bomLength: 0, reason: 'pola byte NUL (UTF-16BE tanpa BOM)' };
    }
  }

  // Uji UTF-8 fatal pada sampel; potong ≤3 byte ekor agar karakter
  // multibyte yang terpotong di tepi sampel tidak memicu fallback palsu.
  const sample = head.length > 4 ? head.subarray(0, head.length - 3) : head;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(sample);
    return { encoding: 'UTF-8', bomLength: 0, reason: 'UTF-8 valid (tanpa BOM)' };
  } catch {
    return { encoding: 'windows-1252', bomLength: 0, reason: 'bukan UTF-8 valid → Windows-1252' };
  }
}
