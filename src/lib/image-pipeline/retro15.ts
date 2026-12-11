// RETRO-15: model murni sisa gambar B-2. Overlay/readout memakai geometri
// yang sama dengan worker (tile floor, sisa tepi dibuang) agar peta potong
// tidak pernah berbohong terhadap keluaran mesin.

export interface SplitGeometry {
  rows: number; cols: number;
  tileW: number; tileH: number;
  remX: number; remY: number;
  coveredW: number; coveredH: number;
}

/** Baris/kolom splitter dibatasi 1..12 (rentang stepper + overlay bernomor). */
export function clampGridCount(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(12, Math.max(1, Math.round(value)));
}

/** Geometri split persis worker: tile = floor(sisi/jumlah), sisa piksel di
 *  tepi kanan/bawah tidak masuk tile mana pun. */
export function splitGeometry(w: number, h: number, rows: number, cols: number): SplitGeometry {
  const r = clampGridCount(rows);
  const c = clampGridCount(cols);
  const tileW = Math.floor(w / c);
  const tileH = Math.floor(h / r);
  return {
    rows: r, cols: c, tileW, tileH,
    remX: w - tileW * c, remY: h - tileH * r,
    coveredW: tileW * c, coveredH: tileH * r,
  };
}

export interface SliceGeometry {
  cols: number; rows: number; count: number;
  remX: number; remY: number;
  coveredW: number; coveredH: number;
}

/** Ukuran sel slicer minimal 1px; sel lebih besar dari gambar = 0 sprite. */
export function clampCell(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.round(value));
}

export function sliceGeometry(w: number, h: number, cellW: number, cellH: number): SliceGeometry {
  const cw = clampCell(cellW);
  const ch = clampCell(cellH);
  const cols = Math.floor(w / cw);
  const rows = Math.floor(h / ch);
  return {
    cols, rows, count: cols * rows,
    remX: w - cols * cw, remY: h - rows * ch,
    coveredW: cols * cw, coveredH: rows * ch,
  };
}

/** Arah BMP yang masuk akal untuk berkas ini; null = tidak dikenal. */
export function bmpDirectionFor(type: string, name: string): 'bmp' | 'png' | null {
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (type === 'image/bmp' || type === 'image/x-ms-bmp' || ext === 'bmp') return 'png';
  if (type === 'image/png' || type === 'image/jpeg' || ext === 'png' || ext === 'jpg' || ext === 'jpeg') return 'bmp';
  return null;
}

/** Label format badge dari tipe berkas (fallback ekstensi). */
export function formatLabel(type: string, name: string): string {
  const byType: Record<string, string> = {
    'image/png': 'PNG', 'image/jpeg': 'JPG', 'image/bmp': 'BMP',
    'image/x-ms-bmp': 'BMP', 'image/x-icon': 'ICO', 'image/vnd.microsoft.icon': 'ICO',
    'image/webp': 'WebP', 'image/avif': 'AVIF', 'image/gif': 'GIF',
  };
  if (byType[type]) return byType[type];
  const ext = name.includes('.') ? name.split('.').pop()!.toUpperCase() : '';
  return ext || 'Gambar';
}
