// css-pipeline (#105, DSG-4): state→CSS untuk clip-path (polygon/circle/
// ellipse/inset) dan border-radius organik 8 nilai. Titik polygon disimpan
// dalam % terhadap kotak pratinjau; ekspor px mengalikan dengan ukuran
// kotak pratinjau SAAT INI (dinyatakan di UI — px bersifat absolut terhadap
// kotak itu). Radius disimpan sebagai % per sudut: daftar horizontal dan
// vertikal terpisah karena % horizontal mengacu lebar, % vertikal mengacu
// tinggi (Jebakan 11).
import { num } from '../color-pipeline/color.ts';

export interface ClipPoint {
  /** 0..100 (% dari lebar kotak). */
  x: number;
  /** 0..100 (% dari tinggi kotak). */
  y: number;
}

export type ClipUnit = '%' | 'px';

export type ClipShape =
  | { type: 'polygon'; points: ClipPoint[] }
  | { type: 'circle'; r: number; cx: number; cy: number }
  | { type: 'ellipse'; rx: number; ry: number; cx: number; cy: number }
  | { type: 'inset'; top: number; right: number; bottom: number; left: number; radius: number };

export interface BoxSize {
  w: number;
  h: number;
}

const pct = (v: number): string => `${num(v, 1)}%`;
const coord = (v: number, unit: ClipUnit, size: number): string =>
  unit === '%' ? pct(v) : `${Math.round((v / 100) * size)}px`;

/** Runtuhkan daftar 4 nilai ala margin/border-radius: [a,b,c,d] →
 *  'a' | 'a b' | 'a b c' | 'a b c d'. Urutan daftar = TL, TR, BR, BL untuk
 *  radius; atas, kanan, bawah, kiri untuk inset — pola runtuhnya sama. */
export function collapse4(values: string[]): string {
  const [a, b, c, d] = values;
  if (a === b && b === c && c === d) return a;
  if (a === c && b === d) return `${a} ${b}`;
  if (b === d) return `${a} ${b} ${c}`;
  return `${a} ${b} ${c} ${d}`;
}

/** Serialisasi clip-path pada satuan terpilih. Untuk 'px', `box` wajib ada. */
export function serializeClipPath(shape: ClipShape, unit: ClipUnit, box: BoxSize = { w: 0, h: 0 }): string {
  switch (shape.type) {
    case 'polygon': {
      const pts = shape.points
        .map((p) => `${coord(p.x, unit, box.w)} ${coord(p.y, unit, box.h)}`)
        .join(', ');
      return `polygon(${pts})`;
    }
    case 'circle':
      return `circle(${coord(shape.r, unit, box.w)} at ${coord(shape.cx, unit, box.w)} ${coord(shape.cy, unit, box.h)})`;
    case 'ellipse':
      return `ellipse(${coord(shape.rx, unit, box.w)} ${coord(shape.ry, unit, box.h)} at ${coord(shape.cx, unit, box.w)} ${coord(shape.cy, unit, box.h)})`;
    case 'inset': {
      const vals = collapse4([
        coord(shape.top, unit, box.h),
        coord(shape.right, unit, box.w),
        coord(shape.bottom, unit, box.h),
        coord(shape.left, unit, box.w),
      ]);
      return shape.radius > 0 ? `inset(${vals} round ${num(shape.radius, 0)}px)` : `inset(${vals})`;
    }
  }
}

/** Titik tengah dua titik (untuk sisip titik di tepi). */
export const midpoint = (a: ClipPoint, b: ClipPoint): ClipPoint => ({
  x: num((a.x + b.x) / 2, 1),
  y: num((a.y + b.y) / 2, 1),
});

/** Sisipkan titik SETELAH indeks segmen seg (tepi seg → seg+1 melingkar). */
export function addPointOnEdge(points: ClipPoint[], seg: number, p: ClipPoint): ClipPoint[] {
  const out = [...points];
  out.splice(seg + 1, 0, { x: num(Math.min(100, Math.max(0, p.x)), 1), y: num(Math.min(100, Math.max(0, p.y)), 1) });
  return out;
}

/** Hapus titik; polygon tidak boleh kurang dari 3 titik (dikembalikan apa adanya). */
export function removePoint(points: ClipPoint[], i: number): ClipPoint[] {
  if (points.length <= 3 || i < 0 || i >= points.length) return points;
  return points.filter((_, j) => j !== i);
}

/** Geser titik sebesar (dx, dy) % dengan clamp 0..100. */
export function nudgePoint(points: ClipPoint[], i: number, dx: number, dy: number): ClipPoint[] {
  if (i < 0 || i >= points.length) return points;
  const out = points.map((p) => ({ ...p }));
  out[i].x = num(Math.min(100, Math.max(0, out[i].x + dx)), 1);
  out[i].y = num(Math.min(100, Math.max(0, out[i].y + dy)), 1);
  return out;
}

/** Jarak titik ke segmen garis (satuan % yang sama) — untuk deteksi klik tepi. */
export function pointSegmentDistance(p: ClipPoint, a: ClipPoint, b: ClipPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return Math.hypot(p.x - px, p.y - py);
}

// ---------------------------------------------------------------------------
// Preset polygon (koordinat % — bentuk umum yang dikenal luas).

const P = (pairs: [number, number][]): ClipPoint[] => pairs.map(([x, y]) => ({ x, y }));

/** Gelombang: tepi bawah bergelombang sinus di bawah dua sudut atas. */
function wavePoints(): ClipPoint[] {
  const pts: ClipPoint[] = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 72 }];
  for (let x = 87.5; x > 0; x -= 12.5) {
    pts.push({ x, y: num(72 + 12 * Math.sin((x / 100) * Math.PI * 2), 1) });
  }
  pts.push({ x: 0, y: 72 });
  return pts;
}

/** Bintang 5 sudut: 10 titik bergantian jari-jari luar/dalam. */
function starPoints(): ClipPoint[] {
  const pts: ClipPoint[] = [];
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 48 : 20;
    pts.push({ x: num(50 + r * Math.cos(ang), 1), y: num(50 + r * Math.sin(ang), 1) });
  }
  return pts;
}

export const POLYGON_PRESETS: Record<string, { label: string; points: ClipPoint[] }> = {
  segitiga: { label: 'Segitiga', points: P([[50, 2], [98, 98], [2, 98]]) },
  trapesium: { label: 'Trapesium', points: P([[22, 2], [78, 2], [98, 98], [2, 98]]) },
  heksagon: { label: 'Heksagon', points: P([[25, 2], [75, 2], [98, 50], [75, 98], [25, 98], [2, 50]]) },
  panah: { label: 'Panah', points: P([[2, 18], [55, 18], [55, 2], [98, 50], [55, 98], [55, 82], [2, 82]]) },
  bintang: { label: 'Bintang', points: starPoints() },
  gelombang: { label: 'Gelombang', points: wavePoints() },
};

// ---------------------------------------------------------------------------
// Border-radius organik: 8 nilai (4 sudut × horizontal/vertikal), urutan
// sudut TL, TR, BR, BL — urutan yang sama dengan shorthand CSS.

export interface RadiusState {
  h: [number, number, number, number];
  v: [number, number, number, number];
}

/** Serialisasi border-radius: daftar `/` hanya ditulis bila daftar
 *  horizontal dan vertikal berbeda setelah diruntuhkan. */
export function serializeBorderRadius(s: RadiusState): string {
  const h = collapse4(s.h.map(pct));
  const v = collapse4(s.v.map(pct));
  return h === v ? h : `${h} / ${v}`;
}

/** Geser satu nilai radius (sudut corner, sumbu axis) dengan clamp 0..100. */
export function setRadiusValue(s: RadiusState, corner: number, axis: 'h' | 'v', value: number): RadiusState {
  if (corner < 0 || corner > 3 || !Number.isFinite(value)) return s;
  const out: RadiusState = { h: [...s.h] as RadiusState['h'], v: [...s.v] as RadiusState['v'] };
  out[axis][corner] = num(Math.min(100, Math.max(0, value)), 1);
  return out;
}

export const RADIUS_PRESETS: Record<string, { label: string; state: RadiusState }> = {
  blob1: {
    label: 'Blob 1',
    state: { h: [62, 38, 46, 54], v: [60, 55, 45, 40] },
  },
  blob2: {
    label: 'Blob 2',
    state: { h: [30, 70, 70, 30], v: [30, 30, 70, 70] },
  },
  telur: {
    label: 'Telur',
    state: { h: [50, 50, 50, 50], v: [62, 62, 38, 38] },
  },
  daun: {
    label: 'Daun',
    state: { h: [100, 0, 100, 0], v: [100, 0, 100, 0] },
  },
  bulat: {
    label: 'Bulat penuh',
    state: { h: [50, 50, 50, 50], v: [50, 50, 50, 50] },
  },
};
