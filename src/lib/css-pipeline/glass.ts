// css-pipeline (#103, DSG-3): state→string untuk glassmorphism &
// neumorphism. Dua aturan kejujuran spek dikunci di sini:
// - Ekspor glass SELALU menyertakan fallback latar solid SEBELUM blok
//   @supports — browser tanpa backdrop-filter tetap dapat permukaan yang
//   terbaca (konsep §2 #103; versi Safari tanpa awalan = U2, tidak
//   diklaim di mana pun).
// - Turunan bayangan Neu dihitung di OKLCH lewat color-pipeline (terang =
//   L naik, gelap = L turun dari warna dasar) — tidak ada matematika
//   kanal RGB tulisan tangan.
import {
  parseColor,
  toRgb,
  toOklch,
  formatString,
  displayColor,
  num,
  type Color,
} from '../color-pipeline/color.ts';

function rgbaString(hex: string, alpha: number): string {
  const c = parseColor(hex);
  if (!c) return hex;
  const rgb = toRgb(c);
  const ch = (v: number | undefined) => Math.round((v ?? 0) * 255);
  return `rgba(${ch(rgb.r)}, ${ch(rgb.g)}, ${ch(rgb.b)}, ${num(alpha, 2)})`;
}

function rgbString(hex: string): string {
  const c = parseColor(hex);
  if (!c) return hex;
  const rgb = toRgb(displayColor(c));
  const ch = (v: number | undefined) => Math.round((v ?? 0) * 255);
  return `rgb(${ch(rgb.r)}, ${ch(rgb.g)}, ${ch(rgb.b)})`;
}

// ---------------------------------------------------------------- glass ---

export interface GlassState {
  /** Warna tint kaca (hex). */
  tint: string;
  /** Alpha latar kaca 0..1. */
  alpha: number;
  blur: number;
  /** Saturasi backdrop dalam %. */
  saturate: number;
  borderAlpha: number;
  borderWidth: number;
  radius: number;
}

export function glassBackground(s: GlassState): string {
  return rgbaString(s.tint, s.alpha);
}

/** Cuplikan CSS elemen kaca lengkap dengan fallback @supports. */
export function glassCss(s: GlassState): string {
  const filter = `blur(${num(s.blur, 0)}px) saturate(${num(s.saturate, 0)}%)`;
  return [
    '.glass-card {',
    `  background: ${rgbString(s.tint)}; /* fallback solid tanpa backdrop-filter */`,
    `  border: ${num(s.borderWidth, 1)}px solid ${rgbaString('#ffffff', s.borderAlpha)};`,
    `  border-radius: ${num(s.radius, 0)}px;`,
    '}',
    '',
    '@supports (backdrop-filter: blur(2px)) or (-webkit-backdrop-filter: blur(2px)) {',
    '  .glass-card {',
    `    background: ${glassBackground(s)};`,
    `    -webkit-backdrop-filter: ${filter};`,
    `    backdrop-filter: ${filter};`,
    '  }',
    '}',
  ].join('\n');
}

// ------------------------------------------------------------------ neu ---

export type NeuShape = 'flat' | 'convex' | 'concave' | 'pressed';

export interface NeuState {
  /** Warna dasar permukaan (hex) — latar panggung DAN elemen. */
  base: string;
  distance: number;
  blur: number;
  /** Intensitas turunan 0..1 (menggerakkan ΔL OKLCH). */
  intensity: number;
  shape: NeuShape;
  radius: number;
}

export interface NeuColors {
  light: string;
  dark: string;
  baseHex: string;
}

/**
 * Pasangan bayangan Neu dari warna dasar: ΔL OKLCH simetris
 * (0,03 + intensitas × 0,22), chroma & hue dipertahankan; hasil dipetakan
 * ke sRGB lewat displayColor agar yang tampil = yang dihitung.
 */
export function neuColors(base: string, intensity: number): NeuColors {
  const parsed = parseColor(base) ?? { mode: 'rgb', r: 0.9, g: 0.9, b: 0.92 } as Color;
  const o = toOklch(parsed);
  const l0 = o.l ?? 0.9;
  const delta = 0.03 + Math.min(1, Math.max(0, intensity)) * 0.22;
  const mk = (l: number): string => formatString(
    displayColor({ mode: 'oklch', l: Math.min(0.99, Math.max(0.02, l)), c: o.c ?? 0, h: o.h ?? 0 }),
    'hex',
  );
  return {
    light: mk(l0 + delta),
    dark: mk(l0 - delta),
    baseHex: formatString(displayColor(parsed), 'hex'),
  };
}

/** Nilai box-shadow Neu untuk state (pressed = inset). */
export function neuBoxShadow(s: NeuState): string {
  const { light, dark } = neuColors(s.base, s.intensity);
  const d = num(s.distance, 0);
  const b = num(s.blur, 0);
  const inset = s.shape === 'pressed' ? 'inset ' : '';
  return `${inset}${d}px ${d}px ${b}px ${dark}, ${inset}-${d}px -${d}px ${b}px ${light}`;
}

/** Latar elemen Neu: flat/pressed = warna dasar; convex/concave = gradien
 *  145deg antar turunan (cembung terang→gelap, cekung sebaliknya). */
export function neuBackground(s: NeuState): string {
  const { light, dark, baseHex } = neuColors(s.base, s.intensity);
  if (s.shape === 'convex') return `linear-gradient(145deg, ${light}, ${dark})`;
  if (s.shape === 'concave') return `linear-gradient(145deg, ${dark}, ${light})`;
  return baseHex;
}

/** Cuplikan CSS elemen Neu lengkap. */
export function neuCss(s: NeuState): string {
  return [
    '.neu-card {',
    `  background: ${neuBackground(s)};`,
    `  border-radius: ${num(s.radius, 0)}px;`,
    `  box-shadow: ${neuBoxShadow(s)};`,
    '}',
  ].join('\n');
}
