// css-pipeline (#106/#108/#112, DSG-5): matematika + serialisasi untuk
// konversi satuan CSS, tipografi fluid clamp(), rasio aspek, dan breakpoint.
// SEMUA rumus tinggal di sini — halaman hanya membaca state dan memanggil
// fungsi ini (pola yang sama dengan gradient/shadow/glass/layout/clip).
//
// Fakta yang dikunci (register terverifikasi konsep §6.A):
// - F17: 1in = 96px dan 1pt = 1/72in → 1pt = 4/3 px PERSIS; 1pc = 12pt.
// - F9: breakpoint Tailwind v4 dari theme.css sumber: sm 40rem, md 48rem,
//   lg 64rem, xl 80rem, 2xl 96rem (pada root 16px: 640/768/1024/1280/1536).
// - Jebakan 12: rem = font root dan em/% = font induk adalah KONTEKS YANG
//   DINYATAKAN pemanggil lewat UnitContext — bukan konstanta 16px yang
//   disembunyikan di dalam rumus.
import { num } from '../color-pipeline/color.ts';

// ---------------------------------------------------------------------------
// #106 — Konversi satuan

/** 1pt dalam px: 96/72 = 4/3 (F17). Ditulis sebagai 96/72 agar faktor
 *  antar-satuan absolut tetap eksak pada kelipatan yang umum. */
export const PT_TO_PX = 96 / 72;
/** 1pc = 12pt = 16px persis. */
export const PC_TO_PX = 16;

export type CssUnit = 'px' | 'rem' | 'em' | 'percent' | 'vw' | 'vh' | 'pt' | 'pc';

export interface UnitDef {
  id: CssUnit;
  symbol: string;
  label: string;
  /** Asumsi konteks satuan ini — ditampilkan apa adanya di UI. */
  context: string;
}

export const UNIT_DEFS: UnitDef[] = [
  { id: 'px', symbol: 'px', label: 'Pixel', context: 'satuan acuan layar CSS' },
  { id: 'rem', symbol: 'rem', label: 'Root em', context: 'relatif ke ukuran font root (html)' },
  { id: 'em', symbol: 'em', label: 'Em', context: 'relatif ke ukuran font elemen induk' },
  { id: 'percent', symbol: '%', label: 'Persen', context: 'persen dari ukuran font elemen induk' },
  { id: 'vw', symbol: 'vw', label: 'Viewport width', context: '1% dari lebar viewport' },
  { id: 'vh', symbol: 'vh', label: 'Viewport height', context: '1% dari tinggi viewport' },
  { id: 'pt', symbol: 'pt', label: 'Point', context: 'unit absolut: 1pt = 1/72 inci = 4/3 px' },
  { id: 'pc', symbol: 'pc', label: 'Pica', context: 'unit absolut: 1pc = 12pt = 16px' },
];

/** Konteks konversi — semua nilai dinyatakan pengguna lewat panel konteks. */
export interface UnitContext {
  /** Ukuran font root dalam px (untuk rem). */
  rootPx: number;
  /** Ukuran font elemen induk dalam px (untuk em dan %). */
  parentPx: number;
  /** Lebar viewport acuan dalam px (untuk vw). */
  viewportW: number;
  /** Tinggi viewport acuan dalam px (untuk vh). */
  viewportH: number;
}

export function unitToPx(value: number, unit: CssUnit, ctx: UnitContext): number {
  switch (unit) {
    case 'px': return value;
    case 'rem': return value * ctx.rootPx;
    case 'em': return value * ctx.parentPx;
    case 'percent': return (value * ctx.parentPx) / 100;
    case 'vw': return (value * ctx.viewportW) / 100;
    case 'vh': return (value * ctx.viewportH) / 100;
    case 'pt': return (value * 96) / 72;
    case 'pc': return value * PC_TO_PX;
  }
}

export function pxToUnit(px: number, unit: CssUnit, ctx: UnitContext): number {
  switch (unit) {
    case 'px': return px;
    case 'rem': return px / ctx.rootPx;
    case 'em': return px / ctx.parentPx;
    case 'percent': return (px * 100) / ctx.parentPx;
    case 'vw': return (px * 100) / ctx.viewportW;
    case 'vh': return (px * 100) / ctx.viewportH;
    case 'pt': return (px * 72) / 96;
    case 'pc': return px / PC_TO_PX;
  }
}

/** Konversi antar dua satuan lewat jangkar px. */
export function convertUnit(value: number, from: CssUnit, to: CssUnit, ctx: UnitContext): number {
  return pxToUnit(unitToPx(value, from, ctx), to, ctx);
}

/** Format nilai satuan: maks 4 desimal, nol ekor dibuang, -0 → 0. */
export function formatUnitValue(v: number): string {
  return String(num(v, 4));
}

// Slider logaritmik px #106: posisi 0..1000 ↔ 1..512px (skala geometris,
// karena rentang ukuran font lebih terasa adil secara rasio daripada linear).
export const LOG_PX_MIN = 1;
export const LOG_PX_MAX = 512;

export function logSliderToPx(pos: number): number {
  const t = Math.min(1000, Math.max(0, pos)) / 1000;
  return num(Math.exp(Math.log(LOG_PX_MIN) + (Math.log(LOG_PX_MAX) - Math.log(LOG_PX_MIN)) * t), 2);
}

export function pxToLogSlider(px: number): number {
  const clamped = Math.min(LOG_PX_MAX, Math.max(LOG_PX_MIN, px));
  return ((Math.log(clamped) - Math.log(LOG_PX_MIN)) / (Math.log(LOG_PX_MAX) - Math.log(LOG_PX_MIN))) * 1000;
}

// ---------------------------------------------------------------------------
// #108 — Tipografi fluid clamp()

export interface FluidSpec {
  minSizePx: number;
  maxSizePx: number;
  minVwPx: number;
  maxVwPx: number;
}

export interface FluidResult {
  valid: boolean;
  /** Pesan error jujur (Bahasa Indonesia) — ditampilkan apa adanya di UI. */
  errors: string[];
  /** Kemiringan garis: px ukuran per px viewport. */
  slope: number;
  /** Nilai garis pada viewport 0, dalam px. */
  interceptPx: number;
}

/** Hitung slope/intercept + validasi. Keadaan tidak sah TIDAK diperbaiki
 *  diam-diam (min > maks tidak ditukar) — pemanggil menampilkan error dan
 *  menahan output clamp. */
export function fluidCalc(spec: FluidSpec): FluidResult {
  const errors: string[] = [];
  const { minSizePx, maxSizePx, minVwPx, maxVwPx } = spec;
  if (![minSizePx, maxSizePx, minVwPx, maxVwPx].every(Number.isFinite)) {
    errors.push('Semua angka wajib terisi dengan nilai yang sah.');
  }
  if (minVwPx <= 0 || maxVwPx <= 0) errors.push('Lebar viewport harus lebih dari 0px.');
  if (maxVwPx <= minVwPx) errors.push('Viewport maksimum harus lebih besar dari viewport minimum — garis fluid butuh rentang lebar.');
  if (minSizePx <= 0 || maxSizePx <= 0) errors.push('Ukuran font harus lebih dari 0px.');
  if (maxSizePx < minSizePx) errors.push('Ukuran maksimum lebih kecil dari ukuran minimum. Tukar kedua nilai itu bila memang maksudmu menurun — tool ini tidak menukarnya diam-diam.');
  const span = maxVwPx - minVwPx;
  const slope = span !== 0 ? (maxSizePx - minSizePx) / span : 0;
  const interceptPx = minSizePx - slope * minVwPx;
  return { valid: errors.length === 0, errors, slope, interceptPx };
}

/** Ukuran pada lebar viewport tertentu, mengikuti perilaku clamp():
 *  linear di dalam rentang, datar (min/maks) di luarnya. */
export function fluidSizeAt(spec: FluidSpec, vwPx: number): number {
  if (vwPx <= spec.minVwPx) return spec.minSizePx;
  if (vwPx >= spec.maxVwPx) return spec.maxSizePx;
  const { slope } = fluidCalc(spec);
  return spec.minSizePx + slope * (vwPx - spec.minVwPx);
}

export interface ClampOptions {
  /** Satuan untuk nilai min/maks pada output. */
  unit: 'rem' | 'px';
  /** 'vw+rem': intercept dalam rem (menghormati zoom font root — disarankan).
   *  'vw': intercept dalam px — nilai preferred tidak diskalakan oleh
   *  pengaturan font root (dinyatakan di UI sebagai panduan aksesibilitas). */
  mode: 'vw+rem' | 'vw';
  /** Ukuran font root untuk konversi rem. */
  rootPx: number;
}

/** Serialisasi `clamp(min, preferred, max)`. Mengembalikan '' bila state
 *  tidak sah (pemanggil menahan output), dan nilai tunggal bila slope = 0
 *  (ukuran tetap — clamp tidak diperlukan). */
export function serializeClamp(spec: FluidSpec, opts: ClampOptions): string {
  const r = fluidCalc(spec);
  if (!r.valid) return '';
  const inUnit = (px: number): string =>
    opts.unit === 'rem' ? `${formatUnitValue(px / opts.rootPx)}rem` : `${formatUnitValue(px)}px`;
  if (r.slope === 0) return inUnit(spec.minSizePx);
  const coef = formatUnitValue(r.slope * 100);
  const intercept = opts.mode === 'vw+rem'
    ? { text: formatUnitValue(r.interceptPx / opts.rootPx), suffix: 'rem' }
    : { text: formatUnitValue(r.interceptPx), suffix: 'px' };
  let preferred: string;
  if (num(r.interceptPx, 4) === 0) {
    preferred = `${coef}vw`;
  } else if (r.interceptPx > 0) {
    preferred = `${intercept.text}${intercept.suffix} + ${coef}vw`;
  } else {
    preferred = `${coef}vw - ${formatUnitValue(Math.abs(opts.mode === 'vw+rem' ? r.interceptPx / opts.rootPx : r.interceptPx))}${intercept.suffix}`;
  }
  return `clamp(${inUnit(spec.minSizePx)}, ${preferred}, ${inUnit(spec.maxSizePx)})`;
}

// ---------------------------------------------------------------------------
// #112 — Rasio aspek

/** Faktor persekutuan terbesar (Euclid) untuk bilangan bulat tak-negatif. */
export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export interface SimplifiedRatio {
  w: number;
  h: number;
  /** w/h dibulatkan 3 desimal untuk tampil. */
  decimal: number;
}

/** Sederhanakan dimensi ke rasio bulat terkecil. Dimensi desimal diskalakan
 *  ×1000 dulu agar FPB tetap bekerja (1366×768 → 683:384). */
export function simplifyRatio(w: number, h: number): SimplifiedRatio {
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
    return { w: 0, h: 0, decimal: 0 };
  }
  const scale = 1000;
  const g = gcd(w * scale, h * scale) || 1;
  return {
    w: Math.round(w * scale) / g,
    h: Math.round(h * scale) / g,
    decimal: num(w / h, 3),
  };
}

/** Sisi yang hilang dari rasio + satu sisi yang diketahui. */
export function solveOtherSide(ratioW: number, ratioH: number, knownSide: 'w' | 'h', knownValue: number): number {
  if (ratioW <= 0 || ratioH <= 0) return 0;
  return knownSide === 'w'
    ? num((knownValue * ratioH) / ratioW, 4)
    : num((knownValue * ratioW) / ratioH, 4);
}

export function serializeAspectRatio(ratioW: number, ratioH: number): string {
  return `aspect-ratio: ${formatUnitValue(ratioW)} / ${formatUnitValue(ratioH)};`;
}

/** Fallback pra-aspect-ratio: padding-top % = h/w × 100. */
export function paddingTopPercent(ratioW: number, ratioH: number): number {
  if (ratioW <= 0) return 0;
  return num((ratioH / ratioW) * 100, 4);
}

// ---------------------------------------------------------------------------
// #112 — Breakpoint Tailwind v4 (F9: theme.css sumber, root 16px)

export interface BreakpointDef {
  name: string;
  rem: number;
  px: number;
}

export const TAILWIND_BREAKPOINTS: BreakpointDef[] = [
  { name: 'sm', rem: 40, px: 640 },
  { name: 'md', rem: 48, px: 768 },
  { name: 'lg', rem: 64, px: 1024 },
  { name: 'xl', rem: 80, px: 1280 },
  { name: '2xl', rem: 96, px: 1536 },
];

export interface BreakpointAt {
  /** Breakpoint aktif: yang terbesar dengan px ≤ lebar (null = zona base < sm). */
  active: BreakpointDef | null;
  /** Breakpoint berikutnya di atas lebar ini (null = sudah di zona teratas). */
  next: BreakpointDef | null;
}

export function breakpointAtWidth(widthPx: number): BreakpointAt {
  let active: BreakpointDef | null = null;
  let next: BreakpointDef | null = null;
  for (const bp of TAILWIND_BREAKPOINTS) {
    if (widthPx >= bp.px) active = bp;
    else if (!next) next = bp;
  }
  return { active, next };
}

/** Media query satu breakpoint. 'max' memakai batas breakpoint BERIKUTNYA
 *  dikurangi epsilon (konvensi max-* Tailwind: 0,02rem / 1px di bawahnya);
 *  untuk breakpoint teratas tidak ada zona max → ''. */
export function serializeMediaQuery(bp: BreakpointDef, kind: 'min' | 'max', unit: 'rem' | 'px' = 'rem'): string {
  if (kind === 'min') {
    return unit === 'rem' ? `@media (min-width: ${bp.rem}rem)` : `@media (min-width: ${bp.px}px)`;
  }
  const idx = TAILWIND_BREAKPOINTS.indexOf(bp);
  const next = TAILWIND_BREAKPOINTS[idx + 1];
  if (!next) return '';
  return unit === 'rem'
    ? `@media (max-width: ${formatUnitValue(next.rem - 0.02)}rem)`
    : `@media (max-width: ${next.px - 1}px)`;
}
