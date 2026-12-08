// Penilaian kontras WCAG 2.2 untuk #99 (DSG-2). Rasio SELALU dari modul
// wcag culori lewat vision.ts (Jebakan 1) dan putusan SELALU dari nilai
// mentah tanpa pembulatan (Jebakan 2): 4,4999… TIDAK lulus 4,5 — tampilan
// boleh membulatkan, putusan tidak. Panel APCA TIDAK ada di sini: lisensi
// APCA tidak terverifikasi bersih (U9, adendum DSG-2-A di plan 07) sehingga
// panelnya ditunda — tidak ada nilai Lc yang dihitung di modul ini.
import { contrastRatio } from './vision.ts';
import { displayColor, formatString, parseColor, toOklch, toRgb, type Color } from './color.ts';

export const WCAG_THRESHOLDS = {
  aaNormal: 4.5,
  aaLarge: 3,
  aaaNormal: 7,
  aaaLarge: 4.5,
  nonText: 3,
} as const;

export interface WcagVerdicts {
  /** Rasio mentah (1..21), tidak dibulatkan. */
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
  aaaNormal: boolean;
  aaaLarge: boolean;
  nonText: boolean;
}

/** Putusan WCAG 2.2 untuk pasangan fg/bg — semua dari rasio mentah. */
export function wcagVerdicts(fg: Color, bg: Color): WcagVerdicts {
  const ratio = contrastRatio(fg, bg);
  return {
    ratio,
    aaNormal: ratio >= WCAG_THRESHOLDS.aaNormal,
    aaLarge: ratio >= WCAG_THRESHOLDS.aaLarge,
    aaaNormal: ratio >= WCAG_THRESHOLDS.aaaNormal,
    aaaLarge: ratio >= WCAG_THRESHOLDS.aaaLarge,
    nonText: ratio >= WCAG_THRESHOLDS.nonText,
  };
}

export interface FixResult {
  /** Warna hasil (mode oklch, nilai asli — pemanggil memetakan untuk tampil). */
  color: Color;
  /** Rasio mentah warna hasil (setelah pemetaan gamut) terhadap warna tetap. */
  ratio: number;
  /** Lightness OKLCH awal (warna yang digeser, setelah pemetaan gamut). */
  fromL: number;
  /** Lightness OKLCH hasil. */
  toL: number;
  /** true bila ambang benar-benar tercapai; false = ujung rentang pun kurang. */
  reached: boolean;
}

/**
 * "Perbaiki untuk saya": geser lightness OKLCH `moving` (hue & chroma tetap)
 * sejauh minimal sampai rasio terhadap `fixed` mencapai `target`, dinilai
 * dari warna yang benar-benar tampil (gamut-mapped). Pencarian biner pada
 * arah yang menaikkan rasio. Bila bahkan L=0/L=1 tidak cukup, hasil adalah
 * ujung terbaik dengan reached=false — pemanggil wajib menyatakannya.
 */
export function fixLightness(moving: Color, fixed: Color, target: number): FixResult {
  const fixedD = displayColor(fixed);
  const base = toOklch(displayColor(moving));
  const L0 = base.l ?? 0;
  const C = base.c ?? 0;
  const H = base.h ?? 0;
  const mk = (l: number): Color => {
    const c: Color = { mode: 'oklch', l, c: C, h: H };
    if (moving.alpha !== undefined && moving.alpha < 1) c.alpha = moving.alpha;
    return c;
  };
  const ratioAt = (l: number) => contrastRatio(displayColor(mk(l)), fixedD);
  const current = ratioAt(L0);
  if (current >= target) {
    return { color: mk(L0), ratio: current, fromL: L0, toL: L0, reached: true };
  }
  // Tentukan arah: probe kedua sisi, pilih yang rasionya lebih tinggi;
  // seri → arah yang ujung rentangnya lebih tinggi.
  const probe = 0.02;
  const up = ratioAt(Math.min(1, L0 + probe));
  const down = ratioAt(Math.max(0, L0 - probe));
  let dir: 1 | -1;
  if (up !== down) dir = up > down ? 1 : -1;
  else dir = ratioAt(1) >= ratioAt(0) ? 1 : -1;
  const end = dir === 1 ? 1 : 0;
  const endRatio = ratioAt(end);
  if (endRatio < target) {
    return { color: mk(end), ratio: endRatio, fromL: L0, toL: end, reached: false };
  }
  // Biner: lo = titik yang belum lulus (mulai L0), hi = titik lulus (mulai end).
  let lo = L0;
  let hi = end;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (ratioAt(mid) >= target) hi = mid;
    else lo = mid;
  }
  // Verifikasi HEX: warna yang benar-benar diterapkan pengguna adalah hex
  // 8-bit; kuantisasi hex di titik batas eksak bisa menggeser rasio kembali
  // ke bawah ambang (jebakan pembulatan yang sama). Maju selangkah demi
  // selangkah sampai warna HEX-nya sendiri lulus.
  const hexRatioAt = (l: number) => {
    const hex = formatString(displayColor(mk(l)), 'hex');
    const parsed = parseColor(hex);
    return parsed ? contrastRatio(parsed, fixedD) : 0;
  };
  let steps = 0;
  while (hexRatioAt(hi) < target && steps < 500) {
    const next = hi + dir * 0.0004;
    if (next < 0 || next > 1) break;
    hi = next;
    steps++;
  }
  return { color: mk(hi), ratio: ratioAt(hi), fromL: L0, toL: hi, reached: true };
}

export interface GradientWorst {
  worst: number;
  /** Posisi t (0..1) sampel terburuk di sepanjang gradien. */
  worstT: number;
  /** Warna sampel terburuk (mode rgb) — acuan "perbaiki" pada mode gradien. */
  worstColor: Color;
  ratios: number[];
}

/**
 * Latar gradien (praktik audit spek §2 #99): sampel `samples` titik merata
 * di sepanjang gradien sRGB bgA→bgB; nilai TERBURUK menentukan putusan.
 * Interpolasi kanal sRGB dari warna tampil — persis yang dirender CSS
 * untuk gradien default.
 */
export function gradientWorstRatio(fg: Color, bgA: Color, bgB: Color, samples = 9): GradientWorst {
  const a = toRgb(displayColor(bgA));
  const b = toRgb(displayColor(bgB));
  const ar = a.r ?? 0, ag = a.g ?? 0, ab = a.b ?? 0;
  const br = b.r ?? 0, bgc = b.g ?? 0, bb = b.b ?? 0;
  const fgD = displayColor(fg);
  const ratios: number[] = [];
  let worst = Infinity;
  let worstT = 0;
  let worstColor: Color = { mode: 'rgb', r: ar, g: ag, b: ab };
  for (let i = 0; i < samples; i++) {
    const t = samples === 1 ? 0 : i / (samples - 1);
    const mid: Color = { mode: 'rgb', r: ar + (br - ar) * t, g: ag + (bgc - ag) * t, b: ab + (bb - ab) * t };
    const r = contrastRatio(fgD, mid);
    ratios.push(r);
    if (r < worst) { worst = r; worstT = t; worstColor = mid; }
  }
  return { worst, worstT, worstColor, ratios };
}
