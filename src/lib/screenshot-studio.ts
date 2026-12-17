// Inti murni Screenshot Studio: model anotasi, geometri bingkai, preset
// latar, riwayat undo/redo. Tanpa DOM/canvas supaya bisa dites di Node
// (tes mengimpor .ts langsung; hanya tipe yang bisa dihapus/type-stripping).
//
// Beda dari screenshot-mockup (MockupTool: bingkai + gradien saja): di sini
// anotasi adalah warga kelas satu. Semua koordinat anotasi RELATIF terhadap
// rect screenshot (0..1), jadi mengubah padding/bingkai/radius tidak
// menggeser anotasi dari titik yang ditunjuknya.

export type FrameKind = 'none' | 'browser' | 'phone' | 'laptop';
export type BgKind = 'gradient' | 'mesh' | 'solid' | 'transparent';
export type AnnotationKind = 'arrow' | 'rect' | 'ellipse' | 'text' | 'redact' | 'badge';

export interface Annotation {
  id: number;
  kind: AnnotationKind;
  /** Titik awal, relatif terhadap rect screenshot (0..1). */
  x: number;
  y: number;
  /** Titik akhir (sudut lawan / ujung panah); sama dengan x,y untuk text/badge. */
  x2: number;
  y2: number;
  color: string;
  /** Lebar garis dalam px pada lebar konten acuan CONTENT_W. */
  stroke: number;
  text?: string;
  /** Nomor lencana langkah (kind 'badge'). */
  n?: number;
}

export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  canvasW: number;
  canvasH: number;
  /** Rect screenshot di dalam canvas (px acuan, sebelum skala ekspor). */
  shot: Rect;
  /** Rect bingkai luar (termasuk chrome/bezel); sama dengan shot bila 'none'. */
  frame: Rect;
  /** Tinggi chrome browser / bezel atas; 0 untuk 'none'. */
  chromeTop: number;
  /** Bezel sisi (phone/laptop); 0 selain itu. */
  bezel: number;
  /** Tinggi alas laptop di bawah bingkai; 0 selain laptop. */
  baseH: number;
  /** Radius sudut efektif setelah aturan minimum per bingkai. */
  radius: number;
}

/** Lebar konten acuan: screenshot dinormalkan ke lebar ini (dibatasi tinggi). */
export const CONTENT_W = 1200;
export const CONTENT_MAX_H = 1600;
export const BROWSER_CHROME = 44;
export const PHONE_BEZEL = 14;
export const LAPTOP_BEZEL = 16;
export const LAPTOP_BASE_H = 24;
export const LAPTOP_BASE_OVERHANG = 48;

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, v));

/** Ukuran konten ternormalkan: lebar CONTENT_W, tinggi dibatasi CONTENT_MAX_H. */
export function fitContent(shotW: number, shotH: number): { w: number; h: number } {
  const w0 = Math.max(1, shotW);
  const h0 = Math.max(1, shotH);
  const scale = Math.min(CONTENT_W / w0, CONTENT_MAX_H / h0);
  return { w: Math.round(w0 * scale), h: Math.round(h0 * scale) };
}

/**
 * Tata letak canvas untuk satu kombinasi bingkai + padding + radius.
 * Padding diukur dari tepi terluar (termasuk alas laptop yang lebih lebar).
 */
export function frameLayout(
  frame: FrameKind,
  shotW: number,
  shotH: number,
  padding: number,
  radius: number,
): Layout {
  const pad = clamp(Math.round(padding), 0, 400);
  const content = fitContent(shotW, shotH);
  const chromeTop = frame === 'browser' ? BROWSER_CHROME
    : frame === 'phone' ? PHONE_BEZEL
    : frame === 'laptop' ? LAPTOP_BEZEL : 0;
  const bezel = frame === 'phone' ? PHONE_BEZEL
    : frame === 'laptop' ? LAPTOP_BEZEL : 0;
  const baseH = frame === 'laptop' ? LAPTOP_BASE_H : 0;

  const frameW = content.w + bezel * 2;
  const frameH = content.h + chromeTop + bezel; // bezel bawah; browser 0
  const outerW = frame === 'laptop' ? frameW + LAPTOP_BASE_OVERHANG * 2 : frameW;
  const canvasW = outerW + pad * 2;
  const canvasH = frameH + baseH + pad * 2;
  const frameX = pad + (outerW - frameW) / 2;
  const frameY = pad;

  // HP selalu membulat; radius tidak boleh melebihi setengah sisi terpendek.
  const wanted = frame === 'phone' ? Math.max(radius, 36) : radius;
  const radiusEff = clamp(Math.round(wanted), 0, Math.floor(Math.min(frameW, frameH) / 2));

  return {
    canvasW,
    canvasH,
    shot: { x: frameX + bezel, y: frameY + chromeTop, w: content.w, h: content.h },
    frame: { x: frameX, y: frameY, w: frameW, h: frameH },
    chromeTop,
    bezel,
    baseH,
    radius: radiusEff,
  };
}

export function exportSize(layout: Layout, scale: number): { w: number; h: number } {
  const s = clamp(scale, 0.25, 4);
  return { w: Math.round(layout.canvasW * s), h: Math.round(layout.canvasH * s) };
}

/** Titik px canvas -> koordinat relatif rect screenshot (dijepit 0..1). */
export function toRelative(px: number, py: number, shot: Rect): { x: number; y: number } {
  return {
    x: clamp01((px - shot.x) / Math.max(1, shot.w)),
    y: clamp01((py - shot.y) / Math.max(1, shot.h)),
  };
}

export function toAbsolute(relX: number, relY: number, shot: Rect): { x: number; y: number } {
  return { x: shot.x + relX * shot.w, y: shot.y + relY * shot.h };
}

/** Rect ternormalkan dari dua sudut relatif (seret ke arah mana pun). */
export function normalizeRect(x: number, y: number, x2: number, y2: number): Rect {
  const ax = clamp01(x), ay = clamp01(y), bx = clamp01(x2), by = clamp01(y2);
  return {
    x: Math.min(ax, bx),
    y: Math.min(ay, by),
    w: Math.abs(bx - ax),
    h: Math.abs(by - ay),
  };
}

/** Anotasi terlalu kecil untuk bermakna (klik tanpa seret pada alat area). */
export function isDegenerate(a: Pick<Annotation, 'kind' | 'x' | 'y' | 'x2' | 'y2' | 'text'>): boolean {
  if (a.kind === 'badge') return false;
  if (a.kind === 'text') return !(a.text ?? '').trim();
  if (a.kind === 'arrow') {
    return Math.hypot(a.x2 - a.x, a.y2 - a.y) < 0.012;
  }
  const r = normalizeRect(a.x, a.y, a.x2, a.y2);
  return r.w < 0.008 || r.h < 0.008;
}

let nextId = 1;

/** Buat anotasi tervalidasi; null bila degenerate (tidak masuk riwayat). */
export function createAnnotation(
  kind: AnnotationKind,
  start: { x: number; y: number },
  end: { x: number; y: number },
  opts: { color: string; stroke: number; text?: string; n?: number },
): Annotation | null {
  const point = kind === 'text' || kind === 'badge';
  const a: Annotation = {
    id: nextId++,
    kind,
    x: clamp01(start.x),
    y: clamp01(start.y),
    x2: point ? clamp01(start.x) : clamp01(end.x),
    y2: point ? clamp01(start.y) : clamp01(end.y),
    color: opts.color,
    stroke: clamp(Math.round(opts.stroke), 1, 40),
    text: kind === 'text' ? (opts.text ?? '').trim().slice(0, 80) : undefined,
    n: kind === 'badge' ? Math.max(1, Math.round(opts.n ?? 1)) : undefined,
  };
  return isDegenerate(a) ? null : a;
}

/** Nomor lencana berikutnya: maksimum yang ada + 1 (aman setelah hapus/undo). */
export function nextBadgeNumber(annotations: readonly Annotation[]): number {
  let max = 0;
  for (const a of annotations) if (a.kind === 'badge') max = Math.max(max, a.n ?? 0);
  return max + 1;
}

/** Dua titik sayap kepala panah untuk panah from->to (px canvas). */
export function arrowHead(
  from: { x: number; y: number },
  to: { x: number; y: number },
  headLen: number,
): [{ x: number; y: number }, { x: number; y: number }] {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const spread = Math.PI / 7; // ~25,7 derajat tiap sayap
  return [
    { x: to.x - headLen * Math.cos(angle - spread), y: to.y - headLen * Math.sin(angle - spread) },
    { x: to.x - headLen * Math.cos(angle + spread), y: to.y - headLen * Math.sin(angle + spread) },
  ];
}

/** Grid pixelate untuk kotak redact: sel kira-kira `block` px, menutup penuh. */
export function pixelateGrid(
  w: number,
  h: number,
  block: number,
): { cols: number; rows: number; cellW: number; cellH: number } {
  const b = Math.max(2, block);
  const cols = Math.max(1, Math.ceil(Math.max(1, w) / b));
  const rows = Math.max(1, Math.ceil(Math.max(1, h) / b));
  return { cols, rows, cellW: w / cols, cellH: h / rows };
}

// --- Riwayat undo/redo (murni, tak mengubah state lama) --------------------

export interface History {
  past: Annotation[][];
  present: Annotation[];
  future: Annotation[];
}

export const HISTORY_CAP = 50;

export function createHistory(initial: Annotation[] = []): History {
  return { past: [], present: [...initial], future: [] };
}

export function pushHistory(h: History, next: Annotation[]): History {
  const past = [...h.past, h.present].slice(-HISTORY_CAP);
  return { past, present: [...next], future: [] };
}

export function undoHistory(h: History): History {
  if (!h.past.length) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
  };
}

export function redoHistory(h: History): History {
  if (!h.future.length) return h;
  return {
    past: [...h.past, h.present],
    present: h.future[0],
    future: h.future.slice(1),
  };
}

// --- Warna & preset --------------------------------------------------------

/** Warna teks yang terbaca di atas warna chip (luminansi relatif sRGB). */
export function contrastTextOn(hex: string): '#ffffff' | '#0f172a' {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#ffffff';
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.35 ? '#0f172a' : '#ffffff';
}

export interface GradientPreset { id: string; label: string; stops: string[] }
export const GRADIENT_PRESETS: GradientPreset[] = [
  { id: 'indigo', label: 'Indigo ungu', stops: ['#6366f1', '#a855f7', '#ec4899'] },
  { id: 'langit', label: 'Langit cyan', stops: ['#0ea5e9', '#22d3ee', '#a5f3fc'] },
  { id: 'senja', label: 'Senja', stops: ['#f59e0b', '#f97316', '#ef4444'] },
  { id: 'hutan', label: 'Hutan', stops: ['#065f46', '#10b981', '#84cc16'] },
  { id: 'permen', label: 'Permen kapas', stops: ['#f9a8d4', '#c4b5fd', '#93c5fd'] },
  { id: 'grafit', label: 'Grafit', stops: ['#0f172a', '#1e293b', '#475569'] },
];

export interface MeshBlob { x: number; y: number; r: number; color: string }
export interface MeshPreset { id: string; label: string; base: string; blobs: MeshBlob[] }
export const MESH_PRESETS: MeshPreset[] = [
  {
    id: 'aurora', label: 'Aurora', base: '#0b1026',
    blobs: [
      { x: 0.15, y: 0.1, r: 0.75, color: '#22d3ee' },
      { x: 0.85, y: 0.2, r: 0.7, color: '#a855f7' },
      { x: 0.6, y: 0.95, r: 0.8, color: '#2563eb' },
    ],
  },
  {
    id: 'persik', label: 'Persik lembut', base: '#fff7ed',
    blobs: [
      { x: 0.1, y: 0.15, r: 0.7, color: '#fdba74' },
      { x: 0.9, y: 0.3, r: 0.65, color: '#f9a8d4' },
      { x: 0.5, y: 1, r: 0.75, color: '#fde68a' },
    ],
  },
  {
    id: 'mint', label: 'Mint segar', base: '#ecfdf5',
    blobs: [
      { x: 0.85, y: 0.05, r: 0.7, color: '#6ee7b7' },
      { x: 0.05, y: 0.7, r: 0.75, color: '#67e8f9' },
      { x: 0.75, y: 0.95, r: 0.6, color: '#a7f3d0' },
    ],
  },
  {
    id: 'lava', label: 'Lava', base: '#1c0a00',
    blobs: [
      { x: 0.2, y: 0.9, r: 0.8, color: '#ea580c' },
      { x: 0.85, y: 0.15, r: 0.65, color: '#dc2626' },
      { x: 0.55, y: 0.45, r: 0.55, color: '#f59e0b' },
    ],
  },
];

export const SOLID_PRESETS: { id: string; label: string; color: string }[] = [
  { id: 'putih', label: 'Putih', color: '#ffffff' },
  { id: 'kertas', label: 'Kertas', color: '#f4f1ea' },
  { id: 'abu', label: 'Abu muda', color: '#e2e8f0' },
  { id: 'biru', label: 'Biru', color: '#2563eb' },
  { id: 'hitam', label: 'Hitam', color: '#0f172a' },
];

export const ANNOTATION_COLORS: { label: string; color: string }[] = [
  { label: 'Merah', color: '#ef4444' },
  { label: 'Oranye', color: '#f97316' },
  { label: 'Kuning', color: '#eab308' },
  { label: 'Hijau', color: '#22c55e' },
  { label: 'Biru', color: '#2563eb' },
  { label: 'Ungu', color: '#a855f7' },
  { label: 'Hitam', color: '#0f172a' },
  { label: 'Putih', color: '#ffffff' },
];

/** Teks URL bilah browser: dirapikan, dibatasi, ada cadangan. */
export function sanitizeUrlText(raw: string): string {
  const t = raw.replace(/\s+/g, ' ').trim().slice(0, 90);
  return t || 'https://contoh.id';
}
