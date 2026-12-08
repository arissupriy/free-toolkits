// CMYK — culori TIDAK menyediakan ruang CMYK, jadi ini formula naif milik
// sendiri sesuai spek Kategori 7 §2 #98: K = 1 − maks(R,G,B), lalu
// C/M/Y = (1 − kanal − K) / (1 − K). Ini konversi layar sederhana TANPA
// profil ICC — label di bawah wajib tampil persis di UI di samping nilai
// CMYK mana pun (Jebakan 6: jangan pernah mengklaimnya sebagai warna cetak).

export const CMYK_LABEL = 'aproksimasi layar (naif), bukan proof cetak';

export interface Cmyk {
  c: number;
  m: number;
  y: number;
  k: number;
}

/** r,g,b dalam 0..1 → cmyk dalam 0..1 (formula naif di atas). */
export function rgbToCmyk(r: number, g: number, b: number): Cmyk {
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return { c: 0, m: 0, y: 0, k: 1 };
  const d = 1 - k;
  return { c: (1 - r - k) / d, m: (1 - g - k) / d, y: (1 - b - k) / d, k };
}

/** Kebalikannya: kanal = (1 − tinta) × (1 − K). */
export function cmykToRgb(c: number, m: number, y: number, k: number): { r: number; g: number; b: number } {
  return { r: (1 - c) * (1 - k), g: (1 - m) * (1 - k), b: (1 - y) * (1 - k) };
}
