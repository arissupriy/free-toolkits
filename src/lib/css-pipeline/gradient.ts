// css-pipeline (kerangka DSG-1): serialisasi state → CSS untuk gradient.
// Helper lain (box-shadow, clamp(), easing, ratio/GCD, breakpoint) ditambah
// per sprint oleh tool yang pertama memakainya (DSG-3 dst.), bukan di muka.
import { toOklch, formatString, parseColor, num } from '../color-pipeline/color.ts';
import type { Color } from '../color-pipeline/color.ts';

export interface GradientStop {
  color: string;
  /** Posisi 0..100 (%); kosong = distribusi merata ala CSS. */
  pos?: number;
}

/** Serialisasi linear-gradient CSS dari daftar stop. */
export function serializeLinearGradient(angleDeg: number, stops: GradientStop[]): string {
  const parts = stops.map((s) => (s.pos === undefined ? s.color : `${s.color} ${s.pos}%`));
  return `linear-gradient(${angleDeg}deg, ${parts.join(', ')})`;
}

/** Stop sapuan hue OKLCH (L dan C tetap) untuk trek slider hue: 13 titik
 *  setiap 30°, warna diserialkan sebagai oklch() agar tidak terkliping sRGB
 *  di tengah jalan. */
export function hueStops(l: number, c: number): GradientStop[] {
  const stops: GradientStop[] = [];
  for (let h = 0; h <= 360; h += 30) {
    const color: Color = { mode: 'oklch', l, c, h };
    stops.push({ color: formatString(color, 'oklch'), pos: (h / 360) * 100 });
  }
  return stops;
}

/** Sapuan hue sebagai string background CSS siap pakai. */
export function hueGradientCss(l: number, c: number): string {
  return serializeLinearGradient(90, hueStops(l, c));
}

export { toOklch };

// ---------------------------------------------------------------------------
// DSG-3 (#101): serialisasi gradien penuh — linear/radial/conic dengan
// ruang interpolasi CSS Color 4 + metode hue. String output SELALU memuat
// ruang yang dipilih (termasuk `in srgb`) agar pilihan pengguna nyata di
// kode, bukan janji UI (Jebakan 5). Metode hue hanya sah untuk ruang
// polar; untuk ruang lain ia tidak ditulis (grammar CSS menolaknya).

export type GradientKind = 'linear' | 'radial' | 'conic';
export type InterpSpace =
  | 'srgb' | 'srgb-linear' | 'hsl' | 'hwb' | 'lab' | 'lch' | 'oklab' | 'oklch';
export type HueMethod = 'shorter' | 'longer' | 'increasing' | 'decreasing';

export const POLAR_SPACES: readonly InterpSpace[] = ['hsl', 'hwb', 'lch', 'oklch'];
export const isPolarSpace = (space: InterpSpace): boolean => POLAR_SPACES.includes(space);

export interface GradientState {
  kind: GradientKind;
  /** Sudut linear (deg, 0 = ke atas, searah jarum jam ala CSS). */
  angle: number;
  /** Sudut awal conic (deg). */
  fromAngle: number;
  shape: 'circle' | 'ellipse';
  /** Kata kunci ukuran radial: closest-side | closest-corner | farthest-side | farthest-corner. */
  size: string;
  /** Pusat radial/conic dalam %. */
  cx: number;
  cy: number;
  space: InterpSpace;
  hue: HueMethod;
  stops: GradientStop[];
}

const pct = (v: number): string => String(num(v, 1));

/** Petunjuk interpolasi: ` in oklch longer hue` / ` in srgb` / '' tak pernah. */
export function interpHint(space: InterpSpace, hue: HueMethod): string {
  return isPolarSpace(space) ? ` in ${space} ${hue} hue` : ` in ${space}`;
}

function stopList(stops: GradientStop[]): string {
  return stops
    .map((s) => (s.pos === undefined ? s.color : `${s.color} ${pct(s.pos)}%`))
    .join(', ');
}

/** Serialisasi satu state gradien menjadi nilai `background` CSS lengkap. */
export function serializeGradient(state: GradientState): string {
  const hint = interpHint(state.space, state.hue);
  const stops = stopList(state.stops);
  switch (state.kind) {
    case 'linear':
      return `linear-gradient(${pct(state.angle)}deg${hint}, ${stops})`;
    case 'radial':
      return `radial-gradient(${state.shape} ${state.size} at ${pct(state.cx)}% ${pct(state.cy)}%${hint}, ${stops})`;
    case 'conic':
      return `conic-gradient(from ${pct(state.fromAngle)}deg at ${pct(state.cx)}% ${pct(state.cy)}%${hint}, ${stops})`;
  }
}

/** Salin + urutkan stop menurut posisi (editor menyimpan stop terurut). */
export function sortStops(stops: GradientStop[]): GradientStop[] {
  return [...stops].sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
}

/** Sisipkan stop baru pada posisi 0..100; hasil tetap terurut. */
export function addStop(stops: GradientStop[], pos: number, color: string): GradientStop[] {
  const p = Math.min(100, Math.max(0, pos));
  return sortStops([...stops, { color, pos: p }]);
}

/** Hapus stop pada indeks; gradien CSS butuh ≥2 stop — di bawah itu ditolak. */
export function removeStop(stops: GradientStop[], index: number): GradientStop[] {
  if (stops.length <= 2) return stops;
  return stops.filter((_, i) => i !== index);
}

/**
 * Warna sisipan untuk stop baru pada posisi tertentu: interpolasi OKLCH
 * (ruang perseptual bersama) antar dua stop tetangga — kanal diambil dari
 * converter culori, hue menempuh busur terpendek. Hasil = string HEX.
 */
export function interpolateColorAt(stops: GradientStop[], pos: number): string {
  const sorted = sortStops(stops);
  if (sorted.length === 0) return '#000000';
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (pos <= (first.pos ?? 0)) return first.color;
  if (pos >= (last.pos ?? 100)) return last.color;
  let i = 0;
  while (i < sorted.length - 2 && (sorted[i + 1].pos ?? 0) < pos) i++;
  const a = sorted[i];
  const b = sorted[i + 1];
  const pa = a.pos ?? 0;
  const pb = b.pos ?? 100;
  const t = pb > pa ? (pos - pa) / (pb - pa) : 0;
  const ca = toOklch(parseColor(a.color) ?? { mode: 'rgb', r: 0, g: 0, b: 0 });
  const cb = toOklch(parseColor(b.color) ?? { mode: 'rgb', r: 0, g: 0, b: 0 });
  let dh = (cb.h ?? 0) - (ca.h ?? 0);
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const mixed: Color = {
    mode: 'oklch',
    l: (ca.l ?? 0) + ((cb.l ?? 0) - (ca.l ?? 0)) * t,
    c: (ca.c ?? 0) + ((cb.c ?? 0) - (ca.c ?? 0)) * t,
    h: (ca.h ?? 0) + dh * t,
  };
  return formatString(mixed, 'hex');
}
