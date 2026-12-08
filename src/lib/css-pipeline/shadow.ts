// css-pipeline (#102, DSG-3): state→string untuk box-shadow berlapis.
// Urutan state = urutan output (lapis pertama ditulis pertama, sesuai
// semantik box-shadow CSS: lapis pertama paling atas). Preset material
// memakai nilai kunci umbra/penumbra/ambient dari tabel elevasi Material
// Design yang terpublikasi luas; preset lain adalah teknik desain umum.
import { parseColor, toRgb, num } from '../color-pipeline/color.ts';

export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  /** Warna CSS siap pakai (hex atau rgba()) — lihat shadowColor(). */
  color: string;
  inset: boolean;
  enabled: boolean;
}

/** Gabung HEX + alpha menjadi warna CSS: alpha ≥ 1 → hex apa adanya,
 *  selain itu rgba() dari kanal culori (bukan tebakan parsing string). */
export function shadowColor(hex: string, alpha: number): string {
  const a = Math.min(1, Math.max(0, alpha));
  if (a >= 1) return hex;
  const c = parseColor(hex);
  if (!c) return hex;
  const rgb = toRgb(c);
  const ch = (v: number | undefined) => Math.round((v ?? 0) * 255);
  return `rgba(${ch(rgb.r)}, ${ch(rgb.g)}, ${ch(rgb.b)}, ${num(a, 2)})`;
}

const px = (v: number): string => `${num(v, 1)}px`;

export function serializeShadowLayer(l: ShadowLayer): string {
  return `${l.inset ? 'inset ' : ''}${px(l.x)} ${px(l.y)} ${px(l.blur)} ${px(l.spread)} ${l.color}`;
}

/** Nilai `box-shadow` lengkap; lapis nonaktif dikeluarkan; kosong → 'none'. */
export function serializeBoxShadow(layers: ShadowLayer[]): string {
  const on = layers.filter((l) => l.enabled);
  if (on.length === 0) return 'none';
  return on.map(serializeShadowLayer).join(', ');
}

/** Tukar lapis pada indeks i dengan tetangganya (dir = -1 naik, +1 turun). */
export function moveLayer(layers: ShadowLayer[], i: number, dir: -1 | 1): ShadowLayer[] {
  const j = i + dir;
  if (i < 0 || j < 0 || i >= layers.length || j >= layers.length) return layers;
  const out = [...layers];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Sisipkan salinan lapis tepat sesudah indeksnya. */
export function duplicateLayer(layers: ShadowLayer[], i: number): ShadowLayer[] {
  if (i < 0 || i >= layers.length) return layers;
  const out = [...layers];
  out.splice(i + 1, 0, { ...layers[i] });
  return out;
}

const L = (
  x: number, y: number, blur: number, spread: number, color: string, inset = false,
): ShadowLayer => ({ x, y, blur, spread, color, inset, enabled: true });

export interface ShadowPreset {
  label: string;
  layers: ShadowLayer[];
}

/** Preset gaya. Material = triple umbra (α .20) → penumbra (.14) →
 *  ambient (.12) per tabel elevasi Material Design (dp2/dp6/dp12). */
export const SHADOW_PRESETS: Record<string, ShadowPreset> = {
  'material-rendah': {
    label: 'Material rendah',
    layers: [
      L(0, 3, 1, -2, 'rgba(0, 0, 0, 0.2)'),
      L(0, 2, 2, 0, 'rgba(0, 0, 0, 0.14)'),
      L(0, 1, 5, 0, 'rgba(0, 0, 0, 0.12)'),
    ],
  },
  'material-sedang': {
    label: 'Material sedang',
    layers: [
      L(0, 3, 5, -1, 'rgba(0, 0, 0, 0.2)'),
      L(0, 6, 10, 0, 'rgba(0, 0, 0, 0.14)'),
      L(0, 1, 18, 0, 'rgba(0, 0, 0, 0.12)'),
    ],
  },
  'material-tinggi': {
    label: 'Material tinggi',
    layers: [
      L(0, 7, 8, -4, 'rgba(0, 0, 0, 0.2)'),
      L(0, 12, 17, 2, 'rgba(0, 0, 0, 0.14)'),
      L(0, 5, 22, 4, 'rgba(0, 0, 0, 0.12)'),
    ],
  },
  retro: {
    label: 'Retro keras',
    layers: [L(8, 8, 0, 0, '#111827')],
  },
  glow: {
    label: 'Glow neon',
    layers: [
      L(0, 0, 24, 0, 'rgba(168, 85, 247, 0.55)'),
      L(0, 0, 64, 0, 'rgba(168, 85, 247, 0.35)'),
    ],
  },
  lembut: {
    label: 'Lembut melayang',
    layers: [L(0, 20, 40, -12, 'rgba(15, 23, 42, 0.25)')],
  },
  inset: {
    label: 'Inset tertekan',
    layers: [L(0, 2, 6, 0, 'rgba(0, 0, 0, 0.25)', true)],
  },
};
