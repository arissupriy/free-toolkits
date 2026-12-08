// css-pipeline (#111, DSG-4): state→CSS untuk cubic-bezier + matematika
// kurva. Aturan spek yang dikunci di lapisan STATE (Jebakan 10 / F14):
// x1 dan x2 WAJIB ∈ [0,1] — di luar itu browser membuang seluruh deklarasi
// cubic-bezier — sedangkan y1/y2 BEBAS (overshoot/anticipation sah).
// Setiap jalur masuk (drag, nudge, input numerik, preset) melewati
// clampBezier() yang sama, jadi nilai x di luar [0,1] tidak dapat dihasilkan.
import { num } from '../color-pipeline/color.ts';

export interface Bezier {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Batas y yang waras untuk editor (zona tampil grafik −0,5..1,5; state
 *  memberi ruang lebih, tetapi tidak tak-hingga). */
export const BEZIER_Y_MIN = -2;
export const BEZIER_Y_MAX = 2;

const clampX = (v: number): number => Math.min(1, Math.max(0, v));
const clampY = (v: number): number => Math.min(BEZIER_Y_MAX, Math.max(BEZIER_Y_MIN, v));

/** Paksa kurva ke wilayah sah: x di-clamp [0,1], y di-clamp [−2,2].
 *  Nilai non-finite pada satu kanal diganti nilai kanal itu dari `fallback`. */
export function clampBezier(b: Bezier, fallback: Bezier = { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }): Bezier {
  const pick = (v: number, fb: number, clamp: (n: number) => number): number =>
    Number.isFinite(v) ? num(clamp(v), 3) : fb;
  return {
    x1: pick(b.x1, fallback.x1, clampX),
    y1: pick(b.y1, fallback.y1, clampY),
    x2: pick(b.x2, fallback.x2, clampX),
    y2: pick(b.y2, fallback.y2, clampY),
  };
}

/** Tetapkan satu kanal dari input numerik; input kosong/NaN = tidak berubah. */
export function setBezierChannel(b: Bezier, key: keyof Bezier, value: number): Bezier {
  if (!Number.isFinite(value)) return b;
  return clampBezier({ ...b, [key]: value }, b);
}

/** Geser satu titik kontrol sebesar (dx, dy) — jalur nudge pad & keyboard. */
export function nudgeBezier(b: Bezier, point: 1 | 2, dx: number, dy: number): Bezier {
  const next = { ...b };
  if (point === 1) {
    next.x1 += dx;
    next.y1 += dy;
  } else {
    next.x2 += dx;
    next.y2 += dy;
  }
  return clampBezier(next, b);
}

/** Angka cubic-bezier: maks 3 desimal, tanpa nol ekor (0.25, 0.1, 1, −0.3). */
export const fmtBezierNumber = (v: number): string => String(num(v, 3));

/** `cubic-bezier(x1, y1, x2, y2)` — selalu dari state yang sudah di-clamp. */
export function serializeCubicBezier(b: Bezier): string {
  const c = clampBezier(b);
  return `cubic-bezier(${fmtBezierNumber(c.x1)}, ${fmtBezierNumber(c.y1)}, ${fmtBezierNumber(c.x2)}, ${fmtBezierNumber(c.y2)})`;
}

/** Titik pada kurva pada parameter t (P0=(0,0), P3=(1,1)). */
export function bezierPoint(b: Bezier, t: number): { x: number; y: number } {
  const u = 1 - t;
  const a = u * u * u;
  const c1 = 3 * u * u * t;
  const c2 = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: c1 * b.x1 + c2 * b.x2 + d,
    y: a * 0 + c1 * b.y1 + c2 * b.y2 + d,
  };
}

/** Progres easing y untuk fraksi waktu x: selesaikan x(t)=x (Newton dengan
 *  cadangan biseksi — x(t) monoton naik karena x1,x2 ∈ [0,1]), lalu baca y(t).
 *  Inilah pemetaan yang dilakukan browser untuk transition/animation. */
export function solveBezierY(b: Bezier, x: number): number {
  const target = Math.min(1, Math.max(0, x));
  let t = target;
  for (let i = 0; i < 8; i++) {
    const { x: cx } = bezierPoint(b, t);
    const err = cx - target;
    if (Math.abs(err) < 1e-6) return bezierPoint(b, t).y;
    // Turunan x terhadap t.
    const u = 1 - t;
    const dx = 3 * u * u * b.x1 + 6 * u * t * (b.x2 - b.x1) + 3 * t * t * (1 - b.x2);
    if (Math.abs(dx) < 1e-6) break;
    t -= err / dx;
    if (t < 0 || t > 1) break;
  }
  // Biseksi cadangan.
  let lo = 0;
  let hi = 1;
  t = target;
  for (let i = 0; i < 24; i++) {
    const { x: cx } = bezierPoint(b, t);
    if (Math.abs(cx - target) < 1e-6) break;
    if (cx < target) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return bezierPoint(b, t).y;
}

// ---------------------------------------------------------------------------
// Preset. Kata kunci persis CSS Easing Functions Level 1 (F14 konsep);
// kurva terkenal memakai nilai yang dipublikasikan luas untuk nama itu
// (easings.net / Material Design) — bukan karangan.

export const EASING_KEYWORDS: Record<string, Bezier> = {
  ease: { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 },
  'ease-in': { x1: 0.42, y1: 0, x2: 1, y2: 1 },
  'ease-out': { x1: 0, y1: 0, x2: 0.58, y2: 1 },
  'ease-in-out': { x1: 0.42, y1: 0, x2: 0.58, y2: 1 },
  linear: { x1: 0, y1: 0, x2: 1, y2: 1 },
};

export interface EasingPreset {
  id: string;
  label: string;
  bezier: Bezier;
}

export const EASING_PRESETS: EasingPreset[] = [
  { id: 'ease', label: 'ease', bezier: EASING_KEYWORDS['ease'] },
  { id: 'ease-in', label: 'ease-in', bezier: EASING_KEYWORDS['ease-in'] },
  { id: 'ease-out', label: 'ease-out', bezier: EASING_KEYWORDS['ease-out'] },
  { id: 'ease-in-out', label: 'ease-in-out', bezier: EASING_KEYWORDS['ease-in-out'] },
  { id: 'linear', label: 'linear', bezier: EASING_KEYWORDS['linear'] },
  { id: 'easeOutExpo', label: 'easeOutExpo', bezier: { x1: 0.16, y1: 1, x2: 0.3, y2: 1 } },
  { id: 'easeInOutQuart', label: 'easeInOutQuart', bezier: { x1: 0.76, y1: 0, x2: 0.24, y2: 1 } },
  { id: 'easeOutBack', label: 'easeOutBack (overshoot)', bezier: { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 } },
  { id: 'material-emphasized', label: 'Material emphasized', bezier: { x1: 0.2, y1: 0, x2: 0, y2: 1 } },
  { id: 'easeInOutCubic', label: 'easeInOutCubic', bezier: { x1: 0.65, y1: 0, x2: 0.35, y2: 1 } },
];
