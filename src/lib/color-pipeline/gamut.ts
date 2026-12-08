// Gamut sRGB & Display-P3 lewat culori: inGamut(mode) mengembalikan predikat,
// toGamut('rgb','oklch') adalah algoritma gamut mapping CSS Color 4 yang
// sesungguhnya (pencarian biner chroma OKLCH dengan ambang ΔEOK) — BUKAN
// kliping kanal. Warna di luar gamut tidak pernah dikliping diam-diam oleh
// pipeline ini: pemanggil memutuskan memetakan secara eksplisit di sini.
import './modes.ts';
import { inGamut, toGamut } from 'culori/fn';
import type { Color } from './color.ts';

const inRgb = inGamut('rgb');
const inP3 = inGamut('p3');
const mapRgb = toGamut('rgb', 'oklch');

export function inSrgbGamut(color: Color): boolean {
  return inRgb(color);
}

export function inP3Gamut(color: Color): boolean {
  return inP3(color);
}

/** Petakan ke gamut sRGB (CSS Color 4 gamut mapping). Hasil mode 'rgb'. */
export function mapToSrgb(color: Color): Color {
  return mapRgb(color) as Color;
}
