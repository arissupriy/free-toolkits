// Penglihatan: luminansi/kontras WCAG diambil dari modul wcag culori
// (wcagLuminance/wcagContrast) — TIDAK diturunkan ulang dengan tangan
// (Jebakan 1). Simulasi kekurangan penglihatan warna (CVD) memakai matriks
// Machado, Oliveira & Fernandes (2009) bawaan culori, severity 0..1 untuk
// protan/deutan/tritan. culori tidak menyediakan akromatopsia — simulasi
// itu (bila nanti dibuat, DSG-2) adalah aproksimasi luminansi dan wajib
// dilabeli sebagai aproksimasi.
import './modes.ts';
import {
  wcagLuminance,
  wcagContrast,
  filterDeficiencyProt,
  filterDeficiencyDeuter,
  filterDeficiencyTrit,
  converter,
} from 'culori/fn';
import type { Color } from './color.ts';

const toRgbC = converter('rgb');
const toOklabC = converter('oklab');

export function relativeLuminance(color: Color): number {
  return wcagLuminance(color);
}

export function contrastRatio(a: Color, b: Color): number {
  return wcagContrast(a, b);
}

export type CvdType = 'protan' | 'deutan' | 'tritan';

const CVD_FILTERS = {
  protan: filterDeficiencyProt,
  deutan: filterDeficiencyDeuter,
  tritan: filterDeficiencyTrit,
} as const;

/** Simulasikan warna sebagaimana terlihat oleh pengamat CVD (Machado 2009). */
export function simulateCvd(color: Color, type: CvdType, severity = 1): Color {
  const sev = Math.min(1, Math.max(0, severity));
  return CVD_FILTERS[type](sev)(color) as Color;
}

/** Tipe simulasi #100: tiga tipe Machado + akromatopsia (pendekatan). */
export type VisionSimType = CvdType | 'achroma';

/**
 * Simulasi akromatopsia sebagai PENDEKATAN luminansi (DSG-2): culori tidak
 * menyediakan model akromatopsia (lihat catatan di kepala file), jadi warna
 * diganti abu-abu yang luminansi relatif WCAG-nya sama persis — kanal linear
 * diset ke luminansi lalu dikodekan kembali ke sRGB. WAJIB dilabeli
 * "pendekatan" di UI, bukan model terpublikasi.
 */
export function simulateAchromatopsia(color: Color): Color {
  const lum = wcagLuminance(color);
  const gray = toRgbC({ mode: 'lrgb', r: lum, g: lum, b: lum }) as Color;
  if (color.alpha !== undefined && color.alpha < 1) gray.alpha = color.alpha;
  return gray;
}

/** Simulasi satu warna untuk tipe mana pun di #100. */
export function simulateVision(color: Color, type: VisionSimType, severity = 1): Color {
  return type === 'achroma' ? simulateAchromatopsia(color) : simulateCvd(color, type, severity);
}

/**
 * Ambang jarak OKLab (ΔEOK) untuk peringatan "pasangan kolaps" di #100.
 * Ini HEURISTIK desain (urutan besar ambang beda-yang-baru-terasa di
 * OKLab), BUKAN standar — UI wajib melabelinya heuristik.
 */
export const COLLAPSE_THRESHOLD = 0.05;

export interface CollapsePair {
  i: number;
  j: number;
  /** Jarak OKLab antara kedua warna SETELAH simulasi. */
  distance: number;
}

/**
 * Pasangan warna yang (hampir) tak terbedakan setelah simulasi: jarak
 * Euclidean OKLab dari kedua hasil simulasi di bawah ambang heuristik.
 */
export function collapsePairs(
  colors: Color[],
  type: VisionSimType,
  severity = 1,
  threshold = COLLAPSE_THRESHOLD,
): CollapsePair[] {
  const sims = colors.map((c) => toOklabC(simulateVision(c, type, severity)) as { l?: number; a?: number; b?: number });
  const out: CollapsePair[] = [];
  for (let i = 0; i < sims.length; i++) {
    for (let j = i + 1; j < sims.length; j++) {
      const dl = (sims[i].l ?? 0) - (sims[j].l ?? 0);
      const da = (sims[i].a ?? 0) - (sims[j].a ?? 0);
      const db = (sims[i].b ?? 0) - (sims[j].b ?? 0);
      const distance = Math.sqrt(dl * dl + da * da + db * db);
      if (distance < threshold) out.push({ i, j, distance });
    }
  }
  return out;
}

export { toRgbC as visionToRgb };
