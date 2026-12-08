// Inti color-pipeline: SEMUA matematika warna lewat culori 4.0.2 (impor
// per-fungsi dari 'culori/fn', mode didaftarkan di modes.ts). Tidak ada
// konversi tangan di file ini — satu-satunya pengecualian proyek adalah
// formula CMYK naif di cmyk.ts. Lab/LCH selalu white point D50 (mode 'lab'
// culori), sesuai CSS Color 4; konverter lab65 tersedia hanya sebagai
// pembanding agar perbedaan D50≠D65 bisa dibuktikan, bukan untuk tampil.
import './modes.ts';
import { parse, converter, formatHex, formatHex8 } from 'culori/fn';
import { rgbToCmyk, cmykToRgb } from './cmyk.ts';
import { inSrgbGamut, mapToSrgb } from './gamut.ts';

export interface Color {
  mode: string;
  alpha?: number;
  [key: string]: unknown;
}

type AnyColor = Color & Record<string, number | undefined>;

const conv = {
  rgb: converter('rgb'),
  hsl: converter('hsl'),
  hsv: converter('hsv'),
  hwb: converter('hwb'),
  oklch: converter('oklch'),
  oklab: converter('oklab'),
  lab: converter('lab'),
  lch: converter('lch'),
  lab65: converter('lab65'),
  xyz50: converter('xyz50'),
  p3: converter('p3'),
} as const;

export const toRgb = (c: Color): AnyColor => conv.rgb(c) as AnyColor;
export const toHsl = (c: Color): AnyColor => conv.hsl(c) as AnyColor;
export const toHsv = (c: Color): AnyColor => conv.hsv(c) as AnyColor;
export const toHwb = (c: Color): AnyColor => conv.hwb(c) as AnyColor;
export const toOklch = (c: Color): AnyColor => conv.oklch(c) as AnyColor;
export const toOklab = (c: Color): AnyColor => conv.oklab(c) as AnyColor;
export const toLab = (c: Color): AnyColor => conv.lab(c) as AnyColor;
export const toLch = (c: Color): AnyColor => conv.lch(c) as AnyColor;
export const toLab65 = (c: Color): AnyColor => conv.lab65(c) as AnyColor;
export const toXyz50 = (c: Color): AnyColor => conv.xyz50(c) as AnyColor;
export const toP3 = (c: Color): AnyColor => conv.p3(c) as AnyColor;

/** Warna sebagaimana bisa ditampilkan sRGB: warna luar-gamut DIPETAKAN
 *  (gamut mapping CSS Color 4), tidak dikliping. Untuk format turunan sRGB. */
export function displayColor(c: Color): Color {
  return inSrgbGamut(c) ? c : mapToSrgb(c);
}

const inRange = (v: number | undefined, min: number, max: number) =>
  v === undefined || (Number.isFinite(v) && v >= min - 1e-9 && v <= max + 1e-9);

/**
 * Urai string warna CSS (HEX, rgb(), hsl(), hwb(), oklch(), oklab(), lab(),
 * lch(), color(display-p3 …), nama warna) lewat parser culori.
 * Mengembalikan undefined untuk input tidak valid — tidak pernah NaN diam:
 * parser culori melewatkan kanal rgb/hwb/hsv numerik di luar rentang apa
 * adanya (mis. rgb(999,0,0)), jadi rentang itu divalidasi di sini; kanal
 * yang oleh spesifikasi CSS memang di-clamp parser (hsl, alpha) diterima
 * apa adanya. HEX tanpa '#' (3/4/6/8 digit) juga diterima.
 */
export function parseColor(input: unknown): Color | undefined {
  if (typeof input !== 'string') return undefined;
  let s = input.trim();
  if (!s) return undefined;
  if (/^[0-9a-fA-F]{3,8}$/.test(s) && [3, 4, 6, 8].includes(s.length)) s = `#${s}`;
  const c = parse(s) as AnyColor | undefined;
  if (!c) return undefined;
  for (const v of Object.values(c)) {
    if (typeof v === 'number' && Number.isNaN(v)) return undefined;
  }
  if (c.alpha !== undefined && !inRange(c.alpha, 0, 1)) return undefined;
  switch (c.mode) {
    case 'rgb':
      if (!inRange(c.r, 0, 1) || !inRange(c.g, 0, 1) || !inRange(c.b, 0, 1)) return undefined;
      break;
    case 'hsv':
      if (!inRange(c.s, 0, 1) || !inRange(c.v, 0, 1)) return undefined;
      break;
    case 'hwb':
      if (!inRange(c.w, 0, 1) || !inRange(c.b, 0, 1)) return undefined;
      break;
  }
  return c as Color;
}

/** Bulatkan ke d desimal, buang -0 dan nol ekor (untuk string tampil/salin). */
export function num(v: number, d: number): number {
  const r = Number((v ?? 0).toFixed(d));
  return Object.is(r, -0) ? 0 : r;
}
const ns = (v: number, d: number): string => String(num(v, d));
const hue = (h: number | undefined): number => ((h ?? 0) % 360 + 360) % 360;

/** String kanonis per format — yang ditampilkan di kartu dan disalin. */
export function formatString(c: Color, id: FormatId): string {
  const alpha = c.alpha ?? 1;
  const aStr = ns(alpha, 2);
  switch (id) {
    case 'hex': {
      const d = displayColor(c);
      return alpha < 1 ? formatHex8(d) : formatHex(d);
    }
    case 'rgb': {
      const d = toRgb(displayColor(c));
      const parts = `${Math.round((d.r ?? 0) * 255)}, ${Math.round((d.g ?? 0) * 255)}, ${Math.round((d.b ?? 0) * 255)}`;
      return alpha < 1 ? `rgba(${parts}, ${aStr})` : `rgb(${parts})`;
    }
    case 'hsl': {
      const d = toHsl(displayColor(c));
      const parts = `${ns(hue(d.h), 0)}, ${ns((d.s ?? 0) * 100, 0)}%, ${ns((d.l ?? 0) * 100, 0)}%`;
      return alpha < 1 ? `hsla(${parts}, ${aStr})` : `hsl(${parts})`;
    }
    case 'hsv': {
      const d = toHsv(displayColor(c));
      return `hsv(${ns(hue(d.h), 0)}, ${ns((d.s ?? 0) * 100, 0)}%, ${ns((d.v ?? 0) * 100, 0)}%)`;
    }
    case 'hwb': {
      const d = toHwb(displayColor(c));
      const base = `hwb(${ns(hue(d.h), 0)} ${ns((d.w ?? 0) * 100, 0)}% ${ns((d.b ?? 0) * 100, 0)}%`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'oklch': {
      const o = toOklch(c);
      const base = `oklch(${ns((o.l ?? 0) * 100, 1)}% ${ns(o.c ?? 0, 3)} ${ns(hue(o.h), 1)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'oklab': {
      const o = toOklab(c);
      const base = `oklab(${ns((o.l ?? 0) * 100, 1)}% ${ns(o.a ?? 0, 3)} ${ns(o.b ?? 0, 3)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'lab': {
      const l = toLab(c);
      const base = `lab(${ns(l.l ?? 0, 1)}% ${ns(l.a ?? 0, 1)} ${ns(l.b ?? 0, 1)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'lch': {
      const l = toLch(c);
      const base = `lch(${ns(l.l ?? 0, 1)}% ${ns(l.c ?? 0, 1)} ${ns(hue(l.h), 1)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'xyz': {
      const x = toXyz50(c);
      const base = `color(xyz-d50 ${ns(x.x ?? 0, 3)} ${ns(x.y ?? 0, 3)} ${ns(x.z ?? 0, 3)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'p3': {
      const p = toP3(c);
      const base = `color(display-p3 ${ns(p.r ?? 0, 3)} ${ns(p.g ?? 0, 3)} ${ns(p.b ?? 0, 3)}`;
      return alpha < 1 ? `${base} / ${aStr})` : `${base})`;
    }
    case 'cmyk': {
      const d = toRgb(displayColor(c));
      const k = rgbToCmyk(d.r ?? 0, d.g ?? 0, d.b ?? 0);
      return `cmyk(${ns(k.c * 100, 0)}%, ${ns(k.m * 100, 0)}%, ${ns(k.y * 100, 0)}%, ${ns(k.k * 100, 0)}%)`;
    }
  }
}

// --- Kanal UI: definisi format untuk kartu yang bisa diedit di tempat ---

export const FORMAT_IDS = [
  'hex', 'rgb', 'hsl', 'hsv', 'hwb', 'oklch', 'oklab', 'lab', 'lch', 'xyz', 'p3', 'cmyk',
] as const;
export type FormatId = (typeof FORMAT_IDS)[number];

export interface ChannelDef {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  /** true bila kanal ini layak slider (ruang utama); sisanya input angka. */
  slider?: boolean;
}

export interface FormatDef {
  id: FormatId;
  label: string;
  note?: string;
  channels: ChannelDef[];
}

const ch = (
  key: string, label: string, unit: string, min: number, max: number,
  step: number, decimals: number, slider = false,
): ChannelDef => ({ key, label, unit, min, max, step, decimals, slider });

export const FORMATS: FormatDef[] = [
  { id: 'hex', label: 'HEX', channels: [] },
  {
    id: 'rgb', label: 'RGB',
    channels: [ch('r', 'R', '', 0, 255, 1, 0, true), ch('g', 'G', '', 0, 255, 1, 0, true), ch('b', 'B', '', 0, 255, 1, 0, true)],
  },
  {
    id: 'hsl', label: 'HSL',
    channels: [ch('h', 'H', '°', 0, 360, 1, 0, true), ch('s', 'S', '%', 0, 100, 1, 0, true), ch('l', 'L', '%', 0, 100, 1, 0, true)],
  },
  {
    id: 'hsv', label: 'HSV',
    channels: [ch('h', 'H', '°', 0, 360, 1, 0, true), ch('s', 'S', '%', 0, 100, 1, 0, true), ch('v', 'V', '%', 0, 100, 1, 0, true)],
  },
  {
    id: 'hwb', label: 'HWB',
    channels: [ch('h', 'H', '°', 0, 360, 1, 0), ch('w', 'W', '%', 0, 100, 1, 0), ch('b', 'B', '%', 0, 100, 1, 0)],
  },
  {
    id: 'oklch', label: 'OKLCH',
    channels: [ch('l', 'L', '%', 0, 100, 0.1, 1, true), ch('c', 'C', '', 0, 0.4, 0.001, 3, true), ch('h', 'H', '°', 0, 360, 0.1, 1, true)],
  },
  {
    id: 'oklab', label: 'OKLab',
    channels: [ch('l', 'L', '%', 0, 100, 0.1, 1), ch('a', 'a', '', -0.4, 0.4, 0.001, 3), ch('b', 'b', '', -0.4, 0.4, 0.001, 3)],
  },
  {
    id: 'lab', label: 'Lab', note: 'white point D50',
    channels: [ch('l', 'L', '', 0, 100, 0.1, 1), ch('a', 'a', '', -128, 127, 0.1, 1), ch('b', 'b', '', -128, 127, 0.1, 1)],
  },
  {
    id: 'lch', label: 'LCH', note: 'white point D50',
    channels: [ch('l', 'L', '', 0, 100, 0.1, 1), ch('c', 'C', '', 0, 150, 0.1, 1), ch('h', 'H', '°', 0, 360, 0.1, 1)],
  },
  {
    id: 'xyz', label: 'XYZ', note: 'D50, skala 0–100',
    channels: [ch('x', 'X', '', 0, 100, 0.1, 1), ch('y', 'Y', '', 0, 100, 0.1, 1), ch('z', 'Z', '', 0, 100, 0.1, 1)],
  },
  {
    id: 'p3', label: 'Display-P3',
    channels: [ch('r', 'R', '', -1, 2, 0.005, 3), ch('g', 'G', '', -1, 2, 0.005, 3), ch('b', 'B', '', -1, 2, 0.005, 3)],
  },
  {
    id: 'cmyk', label: 'CMYK',
    channels: [ch('c', 'C', '%', 0, 100, 1, 0), ch('m', 'M', '%', 0, 100, 1, 0), ch('y', 'Y', '%', 0, 100, 1, 0), ch('k', 'K', '%', 0, 100, 1, 0)],
  },
];

/** Nilai kanal dalam satuan UI (presisi penuh; UI membulatkan saat tampil).
 *  Format turunan sRGB membaca warna TERPETA (displayColor), bukan mentah. */
export function getChannels(c: Color, id: FormatId): number[] {
  switch (id) {
    case 'hex':
      return [];
    case 'rgb': {
      const d = toRgb(displayColor(c));
      return [(d.r ?? 0) * 255, (d.g ?? 0) * 255, (d.b ?? 0) * 255];
    }
    case 'hsl': {
      const d = toHsl(displayColor(c));
      return [hue(d.h), (d.s ?? 0) * 100, (d.l ?? 0) * 100];
    }
    case 'hsv': {
      const d = toHsv(displayColor(c));
      return [hue(d.h), (d.s ?? 0) * 100, (d.v ?? 0) * 100];
    }
    case 'hwb': {
      const d = toHwb(displayColor(c));
      return [hue(d.h), (d.w ?? 0) * 100, (d.b ?? 0) * 100];
    }
    case 'oklch': {
      const o = toOklch(c);
      return [(o.l ?? 0) * 100, o.c ?? 0, hue(o.h)];
    }
    case 'oklab': {
      const o = toOklab(c);
      return [(o.l ?? 0) * 100, o.a ?? 0, o.b ?? 0];
    }
    case 'lab': {
      const l = toLab(c);
      return [l.l ?? 0, l.a ?? 0, l.b ?? 0];
    }
    case 'lch': {
      const l = toLch(c);
      return [l.l ?? 0, l.c ?? 0, hue(l.h)];
    }
    case 'xyz': {
      const x = toXyz50(c);
      return [(x.x ?? 0) * 100, (x.y ?? 0) * 100, (x.z ?? 0) * 100];
    }
    case 'p3': {
      const p = toP3(c);
      return [p.r ?? 0, p.g ?? 0, p.b ?? 0];
    }
    case 'cmyk': {
      const d = toRgb(displayColor(c));
      const k = rgbToCmyk(d.r ?? 0, d.g ?? 0, d.b ?? 0);
      return [k.c * 100, k.m * 100, k.y * 100, k.k * 100];
    }
  }
}

/** Bangun warna dari kanal UI. Alpha diteruskan apa adanya. */
export function colorFromChannels(id: FormatId, v: number[], alpha = 1): Color {
  const withAlpha = (c: Color): Color => {
    if (alpha < 1) c.alpha = alpha;
    return c;
  };
  const H = (x: number) => hue(x);
  switch (id) {
    case 'hex':
      throw new Error('hex dibangun lewat parseColor, bukan kanal');
    case 'rgb':
      return withAlpha({ mode: 'rgb', r: v[0] / 255, g: v[1] / 255, b: v[2] / 255 });
    case 'hsl':
      return withAlpha({ mode: 'hsl', h: H(v[0]), s: v[1] / 100, l: v[2] / 100 });
    case 'hsv':
      return withAlpha({ mode: 'hsv', h: H(v[0]), s: v[1] / 100, v: v[2] / 100 });
    case 'hwb':
      return withAlpha({ mode: 'hwb', h: H(v[0]), w: v[1] / 100, b: v[2] / 100 });
    case 'oklch':
      return withAlpha({ mode: 'oklch', l: v[0] / 100, c: v[1], h: H(v[2]) });
    case 'oklab':
      return withAlpha({ mode: 'oklab', l: v[0] / 100, a: v[1], b: v[2] });
    case 'lab':
      return withAlpha({ mode: 'lab', l: v[0], a: v[1], b: v[2] });
    case 'lch':
      return withAlpha({ mode: 'lch', l: v[0], c: v[1], h: H(v[2]) });
    case 'xyz':
      return withAlpha({ mode: 'xyz50', x: v[0] / 100, y: v[1] / 100, z: v[2] / 100 });
    case 'p3':
      return withAlpha({ mode: 'p3', r: v[0], g: v[1], b: v[2] });
    case 'cmyk': {
      const rgb = cmykToRgb(v[0] / 100, v[1] / 100, v[2] / 100, v[3] / 100);
      return withAlpha({ mode: 'rgb', ...rgb });
    }
  }
}
