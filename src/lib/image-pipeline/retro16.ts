// RETRO-16: model murni image-collage. Geometri slot di sini adalah cermin
// persis worker JS image-collage (src/workers/image-worker.ts) agar overlay
// bernomor + readout dimensi ekspor tidak pernah berbohong terhadap hasil
// resolusi penuh — chip lama menampilkan dimensi pratinjau diperkecil
// berlabel "Hasil". Worker menerima opsi yang sudah dijepit readOptions.

export type CollageLayout = 'horizontal' | 'vertical' | 'grid';

export interface CollageSlot { x: number; y: number; w: number; h: number }
export interface CollageGeometry {
  layout: CollageLayout;
  width: number; height: number;
  cols: number; rows: number;
  slots: CollageSlot[];
}

/** Jarak antar gambar 0..128 px (chip preset 0/8/16/32 di dalam rentang). */
export function clampCollageGap(value: number): number {
  if (!Number.isFinite(value)) return 8;
  return Math.min(128, Math.max(0, Math.round(value)));
}

/** Sisi target (tinggi/lebar/sel) 16..2048 px; ekspor bisa lebih lebar dari
 *  jumlah slot, tetapi satu sisi target raksasa tidak boleh meng-OOM canvas. */
export function clampCollageTarget(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 600;
  return Math.min(2048, Math.max(16, Math.round(value)));
}

export function collageLayoutOf(value: unknown): CollageLayout {
  return value === 'vertical' || value === 'grid' ? value : 'horizontal';
}

/** Geometri kolase persis worker: horizontal menyamakan tinggi (rasio utuh),
 *  vertikal menyamakan lebar, grid sel persegi cover-crop tengah. */
export function collageGeometry(
  sizes: Array<{ w: number; h: number }>,
  layout: CollageLayout,
  gap: number,
  width: number,
  height: number,
): CollageGeometry {
  const g = clampCollageGap(gap);
  const targetW = clampCollageTarget(width);
  const targetH = clampCollageTarget(height);
  const n = sizes.length;
  if (!n) return { layout, width: 0, height: 0, cols: 0, rows: 0, slots: [] };
  if (layout === 'horizontal') {
    let x = 0;
    const slots = sizes.map((s) => {
      const w = Math.round((s.w * targetH) / s.h);
      const slot = { x, y: 0, w, h: targetH };
      x += w + g;
      return slot;
    });
    return { layout, width: x - g, height: targetH, cols: n, rows: 1, slots };
  }
  if (layout === 'vertical') {
    let y = 0;
    const slots = sizes.map((s) => {
      const h = Math.round((s.h * targetW) / s.w);
      const slot = { x: 0, y, w: targetW, h };
      y += h + g;
      return slot;
    });
    return { layout, width: targetW, height: y - g, cols: 1, rows: n, slots };
  }
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const cell = targetW;
  const slots = sizes.map((_, i) => ({
    x: (i % cols) * (cell + g),
    y: Math.floor(i / cols) * (cell + g),
    w: cell, h: cell,
  }));
  return {
    layout,
    width: cols * cell + g * (cols - 1),
    height: rows * cell + g * (rows - 1),
    cols, rows, slots,
  };
}
