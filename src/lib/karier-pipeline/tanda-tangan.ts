// Logika murni tanda-tangan (Sprint KAR-4, spec §2.5): goresan
// berketebalan mengikuti kecepatan (lambat = tebal, cepat = tipis,
// seperti pulpen), potong bounding box, threshold foto kertas
// menghapus latar. Ditulis sendiri (ponytail) — signature_pad tidak
// diambil karena kebutuhan ini ±80 baris dan nol dependensi baru.
//
// Privasi: tanda tangan adalah biometrik perilaku. Modul ini murni
// fungsi atas piksel di memori; tidak ada penyimpanan apa pun di
// sini maupun komponennya — hasil hanya keluar lewat unduhan/
// clipboard atas klik pengguna. Ini BUKAN Tanda Tangan Elektronik
// tersertifikasi PSrE.

export interface StrokePoint { x: number; y: number; t: number }

/**
 * Ketebalan goresan per titik (px) dari kecepatan gerak.
 * Lambat → mendekati 1,6× ketebalan dasar; cepat → mendekati
 * 0,45×. Dihaluskan terhadap titik sebelumnya agar tidak bergerigi.
 */
export function strokeWidths(points: StrokePoint[], base: number): number[] {
  const widths: number[] = [];
  let prev = base * 1.2;
  for (let i = 0; i < points.length; i++) {
    let target = base * 1.2;
    if (i > 0) {
      const dt = Math.max(1, points[i].t - points[i - 1].t);
      const dist = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      const velocity = dist / dt; // px per ms
      const factor = 1.6 - 1.15 * Math.min(1, velocity / 1.4);
      target = base * factor;
    }
    const width = prev + (target - prev) * 0.55;
    widths.push(width);
    prev = width;
  }
  return widths;
}

export interface BBox { x: number; y: number; width: number; height: number }

/** Bounding box piksel ber-alpha di atas ambang, + padding (dijepit tepi). */
export function alphaBBox(
  alpha: Uint8ClampedArray, width: number, height: number,
  threshold = 8, pad = 0,
): BBox | null {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (alpha[row + x] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const x0 = Math.max(0, minX - pad);
  const y0 = Math.max(0, minY - pad);
  const x1 = Math.min(width - 1, maxX + pad);
  const y1 = Math.min(height - 1, maxY + pad);
  return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

export interface ThresholdResult {
  /** Alpha tinta 0..255 per piksel (0 = latar kertas terhapus). */
  alpha: Uint8ClampedArray;
  /** Fraksi piksel yang dianggap tinta (alpha > 128). */
  inkRatio: number;
  /** Kontras luminans p99−p1 (0..255). */
  contrast: number;
  /** Foto terlalu gelap/kontras rendah — hasil tidak bisa dipercaya diam-diam. */
  lowContrast: boolean;
  /** Hampir seluruh foto jadi tinta (terlalu gelap / slider terlalu tinggi). */
  tooDark: boolean;
}

/**
 * Hapus latar kertas dari foto tanda tangan: piksel lebih gelap
 * dari ambang adaptif (rata-rata luminans digeser kepekaan) jadi
 * tinta dengan tepi lembut. Kepekaan 0..100, 50 = bawaan.
 */
export function thresholdPhoto(
  rgba: Uint8ClampedArray, width: number, height: number, sensitivity = 50,
): ThresholdResult {
  const n = width * height;
  const luma = new Float32Array(n);
  let sum = 0;
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const l = 0.2126 * rgba[i * 4] + 0.7152 * rgba[i * 4 + 1] + 0.0722 * rgba[i * 4 + 2];
    luma[i] = l;
    sum += l;
    hist[Math.min(255, Math.round(l))]++;
  }
  const mean = n ? sum / n : 255;
  const percentile = (p: number) => {
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= n * p) return i;
    }
    return 255;
  };
  // p99−p1: tinta tanda tangan hanya beberapa persen piksel, jadi
  // p95−p5 buta terhadapnya (kontras terbaca 0 pada foto bersih).
  const contrast = percentile(0.99) - percentile(0.01);
  // Ambang: kepekaan tinggi = ambang naik = lebih banyak jadi tinta.
  const offset = (sensitivity - 50) * 1.1;
  const threshold = Math.min(250, Math.max(20, mean - 28 + offset));
  const softness = 36;
  const alpha = new Uint8ClampedArray(n);
  let ink = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, Math.min(255, ((threshold - luma[i]) / softness + 0.5) * 255));
    alpha[i] = a;
    if (a > 128) ink++;
  }
  const inkRatio = n ? ink / n : 0;
  return {
    alpha,
    inkRatio,
    contrast,
    lowContrast: contrast < 42,
    tooDark: inkRatio > 0.55,
  };
}

/** Warnai alpha tinta menjadi RGBA berwarna tinta (hitam/biru). */
export function colorizeAlpha(
  alpha: Uint8ClampedArray, rgb: readonly [number, number, number],
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(alpha.length * 4);
  for (let i = 0; i < alpha.length; i++) {
    out[i * 4] = rgb[0];
    out[i * 4 + 1] = rgb[1];
    out[i * 4 + 2] = rgb[2];
    out[i * 4 + 3] = alpha[i];
  }
  return out;
}

export const INK_COLORS = [
  { id: 'hitam', label: 'Hitam', rgb: [23, 23, 28] as const, css: '#17171c' },
  { id: 'biru', label: 'Biru', rgb: [29, 63, 160] as const, css: '#1d3fa0' },
] as const;

/** Gaya tulisan tangan mode Ketik — font OFL 1.1 self-host (U-3). */
export const HANDWRITING_STYLES = [
  { id: 'caveat', label: 'Kasual', family: 'Caveat', file: '/fonts/caveat-600-latin.woff2', weight: 600 },
  { id: 'dancing', label: 'Elegan', family: 'Dancing Script', file: '/fonts/dancing-script-600-latin.woff2', weight: 600 },
  { id: 'greatvibes', label: 'Kaligrafi', family: 'Great Vibes', file: '/fonts/great-vibes-latin.woff2', weight: 400 },
] as const;
