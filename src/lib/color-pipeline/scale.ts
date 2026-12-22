// Helper tangga warna untuk #107 Tailwind Shade Generator (DSG-6): 11
// langkah 50..950 dibangun di OKLCH. Warna dasar DIJANGKARKAN pada satu
// langkah (default 500; 400/600 tersedia): langkah jangkar selalu warna
// dasar PERSIS. Lightness langkah lain = lightness dasar + offset dari
// tangga kanonis yang dibentuk kurva (gamma) dan rentang (pengali); chroma
// diskalakan relatif terhadap faktor kanonis langkah jangkar; hue tetap.
//
// Tailwind TIDAK menerbitkan algoritma generasi shade resmi (palet v4
// dikurasi manual dalam OKLCH) — tangga ini APROKSIMASI BERGAYA TAILWIND
// dan UI #107 wajib melabelinya persis begitu (Jebakan 13). Warna langkah
// yang jatuh di luar gamut sRGB DIPETAKAN untuk tampil/HEX dan DITANDAI
// (inGamut=false) — tidak dikliping diam-diam.
import './modes.ts';
import { converter } from 'culori/fn';
import { formatString, type Color } from './color.ts';
import { inSrgbGamut, mapToSrgb } from './gamut.ts';
import { contrastRatio } from './vision.ts';

export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type ShadeStepNum = (typeof SHADE_STEPS)[number];

// Tangga lightness kanonis (acuan bentuk; indeks 5 = jangkar 500 pada
// L 0,66 — kelas lightness langkah 500 palet v4). Yang dipakai adalah
// OFFSET terhadap langkah jangkar terpilih, bukan nilai absolutnya.
const L_CANON = [0.977, 0.95, 0.925, 0.885, 0.83, 0.66, 0.585, 0.49, 0.41, 0.335, 0.27];
// Faktor chroma relatif (jangkar 500 = 1) — menirus di kedua ujung.
const C_FACTORS = [0.32, 0.52, 0.72, 0.88, 0.96, 1, 0.97, 0.9, 0.8, 0.68, 0.55];

const toOklchC = converter('oklch');

export interface ShadeStep {
  step: number;
  color: Color;
}

/** API lama DSG-1 (dipakai tes color-pipeline): jangkar 500, bentuk baku. */
export function shadeScale(base: Color): ShadeStep[] {
  return buildShadeScale(base).map(({ step, color }) => ({ step, color }));
}

export type ShadeAnchor = 400 | 500 | 600;
export type ShadeCurve = 'linear' | 'lembut' | 'kontras';

// Gamma pembentuk offset lightness per preset kurva: offset' =
// sign(offset) x |offset|^gamma x rentang. |offset| < 1, jadi gamma > 1
// MEMAMPATKAN rentang (lembut) dan gamma < 1 MEMPERLEBAR (kontras).
const CURVE_GAMMA: Record<ShadeCurve, number> = { linear: 1, lembut: 1.18, kontras: 0.84 };

export interface ShadeOverride {
  /** Lightness OKLCH 0..1. */
  l?: number;
  /** Chroma OKLCH >= 0. */
  c?: number;
  /** Hue OKLCH 0..360. */
  h?: number;
}

export interface ShadeScaleOptions {
  anchor?: ShadeAnchor;
  /** Pengali rentang offset lightness (slider mobile / preset). Baku 1. */
  range?: number;
  curve?: ShadeCurve;
  /** Penyesuaian per langkah (klik swatch / titik kurva yang diseret). */
  overrides?: Partial<Record<number, ShadeOverride>>;
}

export interface ShadeStepFull {
  step: number;
  /** Warna OKLCH hasil tangga (dapat berada di luar sRGB). */
  color: Color;
  /** True bila warna langkah memang di dalam gamut sRGB. */
  inGamut: boolean;
  /** Warna tampil: warna asli bila in-gamut, hasil pemetaan CSS Color 4 bila tidak. */
  display: Color;
  hex: string;
  oklchCss: string;
  /** Rasio kontras WCAG dari warna TAMPIL terhadap putih / hitam murni. */
  contrastOnWhite: number;
  contrastOnBlack: number;
}

const clampL = (l: number) => Math.min(0.995, Math.max(0.015, l));
const WHITE: Color = { mode: 'rgb', r: 1, g: 1, b: 1 };
const BLACK: Color = { mode: 'rgb', r: 0, g: 0, b: 0 };

export function buildShadeScale(base: Color, opts: ShadeScaleOptions = {}): ShadeStepFull[] {
  const anchor = opts.anchor ?? 500;
  const anchorIdx = SHADE_STEPS.indexOf(anchor as ShadeStepNum);
  const range = opts.range ?? 1;
  const gamma = CURVE_GAMMA[opts.curve ?? 'linear'];
  const o = toOklchC(base) as Color & { l: number; c: number; h?: number };
  const baseL = o.l ?? 0;
  const baseC = o.c ?? 0;
  const baseH = o.h ?? 0;
  const anchorL = L_CANON[anchorIdx];
  const anchorC = C_FACTORS[anchorIdx];

  return SHADE_STEPS.map((step, i) => {
    const ov = opts.overrides?.[step];
    let l: number;
    let c: number;
    let h: number;
    if (i === anchorIdx) {
      // Jangkar: warna dasar persis; override manual mengganti per kanal.
      l = baseL;
      c = baseC;
      h = baseH;
    } else {
      const rawOffset = L_CANON[i] - anchorL;
      const shaped = Math.sign(rawOffset) * Math.pow(Math.abs(rawOffset), gamma) * range;
      l = clampL(baseL + shaped);
      c = Math.max(0, baseC * (C_FACTORS[i] / anchorC));
      h = baseH;
    }
    if (ov) {
      if (ov.l !== undefined) l = clampL(ov.l);
      if (ov.c !== undefined) c = Math.max(0, ov.c);
      if (ov.h !== undefined) h = ((ov.h % 360) + 360) % 360;
    }
    let color: Color;
    if (i === anchorIdx && !ov) {
      color = base;
    } else {
      color = { mode: 'oklch', l, c, h };
      if (base.alpha !== undefined && base.alpha < 1) color.alpha = base.alpha;
    }
    const inGamut = inSrgbGamut(color);
    const display = inGamut ? color : mapToSrgb(color);
    return {
      step,
      color,
      inGamut,
      display,
      hex: formatString(display, 'hex'),
      oklchCss: formatString(color, 'oklch'),
      contrastOnWhite: contrastRatio(display, WHITE),
      contrastOnBlack: contrastRatio(display, BLACK),
    };
  });
}

/** Nama variabel CSS yang aman dari input bebas pengguna. */
export function sanitizeScaleName(name: string): string {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'brand';
}

export function scaleToCssVars(scale: ShadeStepFull[], name: string, format: 'hex' | 'oklch'): string {
  const n = sanitizeScaleName(name);
  const lines = scale.map((s) => `  --${n}-${s.step}: ${format === 'hex' ? s.hex : s.oklchCss};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

/** Blok @theme Tailwind v4 — nilai OKLCH (format asli palet v4). */
export function scaleToTheme(scale: ShadeStepFull[], name: string): string {
  const n = sanitizeScaleName(name);
  const lines = scale.map((s) => `  --color-${n}-${s.step}: ${s.oklchCss};`);
  return `@theme {\n${lines.join('\n')}\n}`;
}

export function scaleToJson(scale: ShadeStepFull[], name: string): string {
  const n = sanitizeScaleName(name);
  const obj: Record<string, { hex: string; oklch: string }> = {};
  for (const s of scale) obj[String(s.step)] = { hex: s.hex, oklch: s.oklchCss };
  return JSON.stringify({ [n]: obj }, null, 2);
}

/**
 * Cuplikan bonus relative color (CSS Color 5, Baseline "newly available"
 * sejak Sep 2024) — DITAWARKAN sebagai bonus, tidak pernah satu-satunya
 * keluaran (konsep §1.D.8).
 */
export function relativeColorSnippet(baseHex: string, name: string, locale: 'id' | 'en' = 'id'): string {
  const n = sanitizeScaleName(name);
  if (locale === 'en') {
    return [
      `/* Bonus: relative color (CSS Color 5) — derived by the browser from the base color. */`,
      `.swatch-light { background: oklch(from ${baseHex} calc(l + 0.18) c h); }`,
      `.swatch-dark  { background: oklch(from ${baseHex} calc(l - 0.18) c h); }`,
      `/* The scale variables stay available statically as --${n}-* in the exports above. */`,
    ].join('\n');
  }
  return [
    `/* Bonus: relative color (CSS Color 5) — diturunkan browser dari warna dasar. */`,
    `.swatch-terang { background: oklch(from ${baseHex} calc(l + 0.18) c h); }`,
    `.swatch-gelap  { background: oklch(from ${baseHex} calc(l - 0.18) c h); }`,
    `/* Variabel tangga tetap tersedia statis sebagai --${n}-* di ekspor di atas. */`,
  ].join('\n');
}
