// Render QR bersama (pola diekstrak dari #68, delta 06-15c): matriks
// modul -> SVG (dibangun MURNI via DOM API — tidak ada string SVG
// mentah yang dirakit dari input pengguna; satu-satunya string adalah
// angka koordinat dari matriks) dan -> Canvas PNG. Dipakai #96;
// perilaku #68 tidak berubah (ia mempertahankan jalurnya sendiri).
import type { QrMatrix } from './qr-core.ts';

export interface QrRenderOptions {
  fg: string;
  bg: string;
  /** Quiet zone dalam modul (standar QR: 4). */
  margin: number;
}

interface Run { x: number; y: number; w: number }

/** Run horizontal modul gelap per baris (termasuk offset margin). */
export function darkRuns(matrix: QrMatrix, margin: number): Run[] {
  const runs: Run[] = [];
  for (let r = 0; r < matrix.size; r++) {
    let start = -1;
    for (let c = 0; c <= matrix.size; c++) {
      const dark = c < matrix.size && matrix.modules[r][c];
      if (dark && start < 0) start = c;
      if (!dark && start >= 0) {
        runs.push({ x: start + margin, y: r + margin, w: c - start });
        start = -1;
      }
    }
  }
  return runs;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Bangun elemen <svg> QR via DOM API. Ukuran viewBox = modul + 2*margin
 * sehingga 1 unit = 1 modul; tampilkan dengan CSS width untuk skala.
 */
export function buildQrSvg(doc: Document, matrix: QrMatrix, opts: QrRenderOptions): SVGSVGElement {
  const total = matrix.size + opts.margin * 2;
  const svg = doc.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Kode QR hasil generate');
  const bg = doc.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(total));
  bg.setAttribute('height', String(total));
  bg.setAttribute('fill', opts.bg);
  svg.appendChild(bg);
  const path = doc.createElementNS(SVG_NS, 'path');
  let d = '';
  for (const run of darkRuns(matrix, opts.margin)) {
    d += `M${run.x} ${run.y}h${run.w}v1h-${run.w}z`;
  }
  path.setAttribute('d', d);
  path.setAttribute('fill', opts.fg);
  svg.appendChild(path);
  return svg;
}

/** Gambar QR ke canvas pada ukuran piksel persis (untuk unduh PNG). */
export function drawQrCanvas(canvas: HTMLCanvasElement, matrix: QrMatrix, opts: QrRenderOptions, pixelSize: number): void {
  const total = matrix.size + opts.margin * 2;
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');
  const cell = pixelSize / total;
  ctx.fillStyle = opts.bg;
  ctx.fillRect(0, 0, pixelSize, pixelSize);
  ctx.fillStyle = opts.fg;
  for (const run of darkRuns(matrix, opts.margin)) {
    // Snap ke piksel utuh agar modul tidak blur pada ukuran non-kelipatan.
    const x = Math.round(run.x * cell);
    const y = Math.round(run.y * cell);
    const w = Math.round((run.x + run.w) * cell) - x;
    const h = Math.round((run.y + 1) * cell) - y;
    ctx.fillRect(x, y, w, h);
  }
}
