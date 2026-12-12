// RETRO-18 — model murni pengecualian mobile kelas A (5 tool).
// Logika seleksi hex, jepit crop/persegi, dan keadaan kapasitas QR
// dipisah dari DOM agar teruji Node; komponen hanya menggambar.

export interface ByteRange { start: number; end: number } // end eksklusif

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Navigasi keyboard grid hex: panah ±1/±16, Page ±256, Home/End baris.
 *  Shift memperluas ujung rentang dari jangkar (start). null = tombol lain. */
export function hexKeyMove(
  key: string, sel: ByteRange | null, size: number, shift: boolean,
): ByteRange | null {
  if (size <= 0) return null;
  const cur = sel && sel.start >= 0 ? sel.start : 0;
  const focus = sel && sel.end > sel.start ? sel.end - 1 : cur;
  let next: number;
  switch (key) {
    case 'ArrowRight': next = focus + 1; break;
    case 'ArrowLeft': next = focus - 1; break;
    case 'ArrowDown': next = focus + 16; break;
    case 'ArrowUp': next = focus - 16; break;
    case 'PageDown': next = focus + 256; break;
    case 'PageUp': next = focus - 256; break;
    case 'Home': next = Math.floor(focus / 16) * 16; break;
    case 'End': next = Math.floor(focus / 16) * 16 + 15; break;
    default: return null;
  }
  next = clamp(next, 0, size - 1);
  if (shift && sel && sel.start >= 0) {
    return { start: Math.min(cur, next), end: Math.max(cur, next) + 1 };
  }
  return { start: next, end: next + 1 };
}

/** Mode ketuk-awal/akhir: ketuk pertama memasang jangkar, ketuk kedua
 *  menutup rentang (urutan bebas) dan melepas jangkar. */
export function tapRange(
  anchor: number | null, off: number,
): { anchor: number | null; range: ByteRange } {
  if (anchor === null) return { anchor: off, range: { start: off, end: off + 1 } };
  return {
    anchor: null,
    range: { start: Math.min(anchor, off), end: Math.max(anchor, off) + 1 },
  };
}

export interface PxRect { x: number; y: number; w: number; h: number }

/** Jepit persegi piksel ke dalam gambar; w/h minimal 1. Bila ratio > 0
 *  (w/h hasil), h diturunkan dari w lalu w disesuaikan ulang bila perlu. */
export function clampPxRect(r: PxRect, natW: number, natH: number, ratio = 0): PxRect {
  let w = clamp(Math.round(r.w) || 1, 1, natW);
  let h = clamp(Math.round(r.h) || 1, 1, natH);
  if (ratio > 0) {
    h = clamp(Math.round(w / ratio), 1, natH);
    w = clamp(Math.round(h * ratio), 1, natW);
    h = clamp(Math.round(w / ratio), 1, natH);
  }
  const x = clamp(Math.round(r.x) || 0, 0, natW - w);
  const y = clamp(Math.round(r.y) || 0, 0, natH - h);
  return { x, y, w, h };
}

/** Persegi dari dua sudut seretan (urutan bebas), dijepit ke gambar. */
export function rectFromDrag(
  x0: number, y0: number, x1: number, y1: number, natW: number, natH: number,
): PxRect {
  const ax = clamp(Math.min(x0, x1), 0, natW);
  const bx = clamp(Math.max(x0, x1), 0, natW);
  const ay = clamp(Math.min(y0, y1), 0, natH);
  const by = clamp(Math.max(y0, y1), 0, natH);
  return {
    x: Math.round(ax), y: Math.round(ay),
    w: Math.max(0, Math.round(bx - ax)), h: Math.max(0, Math.round(by - ay)),
  };
}

/** Keadaan meter kapasitas QR — ambang sama dengan meter utama (0,85). */
export function capacityState(bytes: number, capacity: number): { pct: number; state: 'ok' | 'warn' | 'over' } {
  const frac = capacity > 0 ? bytes / capacity : 1;
  return {
    pct: Math.min(100, frac * 100),
    state: frac > 1 ? 'over' : frac > 0.85 ? 'warn' : 'ok',
  };
}
