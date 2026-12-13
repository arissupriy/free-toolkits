// Pas foto (Sprint KAR-2, spec §2.1 v1 tanpa AI): ukuran resmi cm,
// dimensi piksel 300 dpi, tata letak lembar cetak, dan flood-fill
// latar polos dari tepi. Fungsi murni agar terfixture di Node;
// komponen hanya mengikat canvas/pointer ke fungsi-fungsi ini.

export interface PasFotoSize { id: string; label: string; wCm: number; hCm: number }
export const PAS_FOTO_SIZES: PasFotoSize[] = [
  { id: '2x3', label: '2×3', wCm: 2, hCm: 3 },
  { id: '3x4', label: '3×4', wCm: 3, hCm: 4 },
  { id: '4x6', label: '4×6', wCm: 4, hCm: 6 },
];

/** Warna latar yang umum dipakai (bukan "standar resmi" — spec §2.1). */
export const PAS_FOTO_BACKGROUNDS = [
  { id: 'merah', label: 'Merah', hex: '#db0f0f' },
  { id: 'biru', label: 'Biru', hex: '#0b4ea2' },
  { id: 'putih', label: 'Putih', hex: '#ffffff' },
] as const;

/** cm -> piksel pada dpi tertentu (300 dpi: 3×4 cm = 354×472 px). */
export function cmToPx(cm: number, dpi = 300): number {
  return Math.round((cm / 2.54) * dpi);
}
export function pasFotoPx(size: PasFotoSize, dpi = 300): { w: number; h: number } {
  return { w: cmToPx(size.wCm, dpi), h: cmToPx(size.hCm, dpi) };
}

export interface SheetPaper { id: string; label: string; wCm: number; hCm: number }
export const SHEET_PAPERS: SheetPaper[] = [
  { id: '4r', label: '4R (10×15 cm)', wCm: 10.16, hCm: 15.24 },
  { id: 'a4', label: 'A4 (21×29,7 cm)', wCm: 21, hCm: 29.7 },
];

export interface SheetLayout {
  cols: number; rows: number; count: number;
  /** Posisi tiap salinan dalam cm dari sudut kiri-atas kertas. */
  cells: { xCm: number; yCm: number }[];
  marginCm: number; gapCm: number;
  /** Dimensi kertas efektif (sesudah orientasi terpilih). */
  paperWCm: number; paperHCm: number;
}

/** Susun salinan pas foto di lembar cetak; orientasi kertas dipilih
 *  yang memuat salinan terbanyak (seri = potret). */
export function sheetLayout(size: PasFotoSize, paper: SheetPaper, marginCm = 0.5, gapCm = 0.3): SheetLayout {
  const fit = (pw: number, ph: number) => ({
    cols: Math.max(0, Math.floor((pw - 2 * marginCm + gapCm) / (size.wCm + gapCm))),
    rows: Math.max(0, Math.floor((ph - 2 * marginCm + gapCm) / (size.hCm + gapCm))),
  });
  const portrait = fit(paper.wCm, paper.hCm);
  const landscape = fit(paper.hCm, paper.wCm);
  const useLandscape = landscape.cols * landscape.rows > portrait.cols * portrait.rows;
  const { cols, rows } = useLandscape ? landscape : portrait;
  const pw = useLandscape ? paper.hCm : paper.wCm;
  const ph = useLandscape ? paper.wCm : paper.hCm;
  const blockW = cols * size.wCm + Math.max(0, cols - 1) * gapCm;
  const blockH = rows * size.hCm + Math.max(0, rows - 1) * gapCm;
  const x0 = (pw - blockW) / 2;
  const y0 = (ph - blockH) / 2;
  const cells: { xCm: number; yCm: number }[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      cells.push({ xCm: x0 + c * (size.wCm + gapCm), yCm: y0 + r * (size.hCm + gapCm) });
  return { cols, rows, count: cells.length, cells, marginCm, gapCm, paperWCm: pw, paperHCm: ph };
}

export interface FloodResult {
  /** 1 = piksel latar yang akan diganti. */
  mask: Uint8Array;
  /** Fraksi piksel termask 0..1. */
  coverage: number;
  /** Warna acuan tepi (rata-rata piksel tepi). */
  ref: [number, number, number];
  /** true bila latar diduga ramai: cakupan sangat kecil/besar. */
  busy: boolean;
}

/**
 * Flood-fill dari seluruh tepi gambar: piksel tetangga masuk mask bila
 * jarak warnanya ke warna acuan tepi <= tolerance (0..255, jarak
 * Euclidean RGB diskalakan). Latar ramai menghasilkan cakupan kecil
 * atau mask menelan subjek (cakupan besar) — keduanya ditandai busy
 * agar UI jujur, bukan diam-diam merusak (spec §2.1, risiko R-4).
 */
export function floodFillBackground(
  rgba: Uint8ClampedArray, w: number, h: number, tolerance: number,
): FloodResult {
  const mask = new Uint8Array(w * h);
  let sr = 0, sg = 0, sb = 0, n = 0;
  const edge = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    sr += rgba[i]; sg += rgba[i + 1]; sb += rgba[i + 2]; n++;
  };
  for (let x = 0; x < w; x++) { edge(x, 0); edge(x, h - 1); }
  for (let y = 0; y < h; y++) { edge(0, y); edge(w - 1, y); }
  const ref: [number, number, number] = [sr / n, sg / n, sb / n];
  const limit = tolerance * tolerance * 3;
  const near = (idx: number) => {
    const i = idx * 4;
    const dr = rgba[i] - ref[0], dg = rgba[i + 1] - ref[1], db = rgba[i + 2] - ref[2];
    return dr * dr + dg * dg + db * db <= limit;
  };
  const stack: number[] = [];
  const push = (idx: number) => { if (!mask[idx] && near(idx)) { mask[idx] = 1; stack.push(idx); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const idx = stack.pop()!;
    const x = idx % w, y = (idx / w) | 0;
    if (x > 0) push(idx - 1);
    if (x < w - 1) push(idx + 1);
    if (y > 0) push(idx - w);
    if (y < h - 1) push(idx + w);
  }
  let covered = 0;
  for (let i = 0; i < mask.length; i++) covered += mask[i];
  const coverage = covered / mask.length;
  return { mask, coverage, ref, busy: coverage < 0.02 || coverage > 0.92 };
}

/** Terapkan mask: piksel termask menjadi warna latar (RGB). */
export function applyBackground(
  rgba: Uint8ClampedArray, mask: Uint8Array, rgb: [number, number, number],
): void {
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    rgba[i * 4] = rgb[0]; rgba[i * 4 + 1] = rgb[1]; rgba[i * 4 + 2] = rgb[2]; rgba[i * 4 + 3] = 255;
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
