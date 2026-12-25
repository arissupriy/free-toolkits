// Studio Film — model proyek deklaratif + kompositor Canvas deterministik.
// Fase 3: track audio (berkas lokal / musik prosedural), proyek
// IndexedDB, dan ekspor (video bertangga + HyperFrames/Remotion) di
// modul terpisah di atas model yang sama.
// Fase 2: komponen (bentuk/stiker/lower-third/hitung mundur/progress/
// waveform/caption/harga/logo + teks animasi), transisi antar klip,
// efek/filter per klip, dan keyframe properti — semuanya data JSON
// deklaratif di klip (transitionIn/Out, effects, keyframes) sehingga
// serialisasi HyperFrames/Remotion fase ekspor tidak berubah bentuk.
//
// Kontrak fondasi (fase 1, mengikat fase ekspor nanti):
// - Proyek adalah JSON murni: tidak ada fungsi, Date, Math.random, atau
//   referensi DOM di dalamnya. Setiap klip membawa startMs/durationMs,
//   track, z, frame ternormalisasi per rasio, props, dan animasi bernama
//   (easing + from/to angka) sehingga model yang sama bisa diserialisasi
//   ke HTML deterministik ala HyperFrames (data-start/data-duration/
//   data-track-index) maupun komposisi React/TS ala Remotion
//   (Sequence from/durationInFrames + interpolate) tanpa mengubah model.
// - Aset gambar pengguna TIDAK tertanam di model: model hanya memuat
//   referensi aset {id, name, mimeType, sizeBytes}; Blob/ImageBitmap
//   hidup di peta runtime terpisah. Ekspor nanti menempelkan berkasnya.
// - renderFrame(ctx, project, timeMs, assets) adalah fungsi murni dari
//   waktu: frame yang sama selalu menghasilkan gambar yang sama,
//   pratinjau dan ekspor (fase berikutnya) memanggil fungsi yang sama.

export type AspectRatio = '9:16' | '16:9' | '1:1';
export type Locale = 'id' | 'en';
export type TemplateId = 'promo-warung' | 'undangan' | 'produk' | 'lirik' | 'presentasi' | 'ucapan';
export type TrackKind = 'scene' | 'image' | 'text' | 'overlay' | 'component' | 'audio';
export type ClipKind =
  | 'scene' | 'image' | 'text' | 'badge' | 'cta'
  | 'shape' | 'sticker' | 'lower-third' | 'countdown' | 'progress'
  | 'waveform' | 'caption' | 'price' | 'logo' | 'audio';
export type FilmFps = 24 | 30 | 60;
export const FILM_FPS: FilmFps[] = [24, 30, 60];
/** Mood musik prosedural deterministik (sintesis di studio-film-audio). */
export type MoodId = 'ceria' | 'tenang' | 'semangat' | 'haru';
export const MOOD_IDS: MoodId[] = ['ceria', 'tenang', 'semangat', 'haru'];
export type EasingName =
  | 'linear' | 'easeOutCubic' | 'easeInCubic' | 'easeInOutCubic'
  | 'easeInOutQuad' | 'easeOutQuart' | 'easeOutBack' | 'easeInBack'
  | 'easeOutElastic' | 'easeOutBounce';
export const EASING_NAMES: EasingName[] = [
  'linear', 'easeOutCubic', 'easeInCubic', 'easeInOutCubic', 'easeInOutQuad',
  'easeOutQuart', 'easeOutBack', 'easeInBack', 'easeOutElastic', 'easeOutBounce',
];
export type TransitionKind =
  | 'none' | 'fade' | 'slide-left' | 'slide-right' | 'slide-up' | 'slide-down'
  | 'zoom' | 'wipe-left' | 'wipe-right' | 'blur' | 'glitch' | 'flip' | 'circle';
export const TRANSITION_KINDS: TransitionKind[] = [
  'none', 'fade', 'slide-left', 'slide-right', 'slide-up', 'slide-down',
  'zoom', 'wipe-left', 'wipe-right', 'blur', 'glitch', 'flip', 'circle',
];
export type TextEffect =
  | 'none' | 'typewriter' | 'word-by-word' | 'karaoke' | 'bounce' | 'wave' | 'pop' | 'slide-lines';
export const TEXT_EFFECTS: TextEffect[] = [
  'none', 'typewriter', 'word-by-word', 'karaoke', 'bounce', 'wave', 'pop', 'slide-lines',
];
export type ShapeKind = 'rect' | 'circle' | 'triangle' | 'star' | 'heart' | 'arrow' | 'ring' | 'line';
export const SHAPE_KINDS: ShapeKind[] = ['rect', 'circle', 'triangle', 'star', 'heart', 'arrow', 'ring', 'line'];
export type StickerIcon =
  | 'star' | 'heart' | 'bolt' | 'check' | 'music' | 'pin' | 'smile' | 'crown' | 'leaf' | 'sun' | 'camera';
export const STICKER_ICONS: StickerIcon[] = [
  'star', 'heart', 'bolt', 'check', 'music', 'pin', 'smile', 'crown', 'leaf', 'sun', 'camera',
];

export interface FrameRect { x: number; y: number; w: number; h: number }

export interface ClipAnimation {
  enterMs: number;
  exitMs: number;
  easing: EasingName;
  from: { opacity: number; scale: number; translateY: number; rotateDeg: number };
}

export interface SceneProps {
  gradient: [string, string];
  accent: string;
  pattern: 'orbs' | 'rings' | 'rays';
}
export interface ImageProps {
  assetId: string | null;
  placeholderEmoji: string;
  placeholderLabel: string;
  gradient: [string, string];
  radius: number;
  fit: 'cover';
}
export interface TextProps {
  text: string;
  role: 'brand' | 'headline' | 'support' | 'custom';
  fontSize: number; // fraksi lebar kanvas
  fontWeight: number;
  color: string;
  align: 'center' | 'left';
  uppercase: boolean;
  lineHeight: number;
  effect?: TextEffect;
  highlight?: string;
}
export interface PillProps {
  text: string;
  role: 'badge' | 'cta';
  background: string;
  color: string;
  fontSize: number;
  fontWeight: number;
}
export interface ShapeProps {
  shape: ShapeKind; fill: string; stroke: string; strokeWidth: number; radius: number;
}
export interface StickerProps {
  icon: StickerIcon; text: string; background: string; color: string;
}
export interface LowerThirdProps {
  text: string; subtitle: string; accent: string; background: string; color: string;
}
export interface CountdownProps {
  text: string; fromSeconds: number; color: string; ringColor: string; background: string;
}
export interface ProgressProps {
  text: string; color: string; trackColor: string; showPercent: boolean;
}
export interface WaveformProps {
  text: string; color: string; dimColor: string; bars: number;
}
export interface CaptionProps {
  text: string; color: string; highlight: string; background: string; fontSize: number;
}
export interface PriceProps {
  text: string; oldText: string; background: string; color: string; shape: 'burst' | 'tag' | 'pill';
}
export interface LogoProps {
  text: string; tagline: string; background: string; color: string; shape: 'circle' | 'rounded';
}
/** Klip audio: berkas lokal pengguna atau musik prosedural berbenih.
 *  peaks = waveform nyata (0..1) dari audio terdekode/sintesis, disimpan
 *  ringkas di model agar timeline, komponen waveform, dan ekspor
 *  memakai data yang sama. Blob/buffer hidup di runtime terpisah. */
export interface AudioProps {
  source: 'procedural' | 'file';
  mood: MoodId;
  assetId: string | null;
  trimStartMs: number;
  volume: number; // 0..1.5
  fadeInMs: number;
  fadeOutMs: number;
  loop: boolean;
  sourceDurationMs: number;
  peaks: number[];
}

export type ClipProps =
  | SceneProps | ImageProps | TextProps | PillProps | ShapeProps | StickerProps
  | LowerThirdProps | CountdownProps | ProgressProps | WaveformProps
  | CaptionProps | PriceProps | LogoProps | AudioProps;

/** Transisi masuk/keluar klip: murni data, progres fungsi waktu. */
export interface ClipTransition { kind: TransitionKind; durationMs: number; easing: EasingName }

/** Efek/filter per klip. Nilai netral = tanpa efek. */
export interface ClipEffects {
  blur: number;        // px pada resolusi kanvas, 0..24
  grayscale: number;   // 0..1
  sepia: number;       // 0..1
  brightness: number;  // 0.4..1.8, netral 1
  contrast: number;    // 0.4..1.8, netral 1
  saturate: number;    // 0..2.4, netral 1
  vignette: number;    // 0..1
  grain: number;       // 0..1
  glow: number;        // 0..1
}
export const NEUTRAL_EFFECTS: ClipEffects = {
  blur: 0, grayscale: 0, sepia: 0, brightness: 1, contrast: 1,
  saturate: 1, vignette: 0, grain: 0, glow: 0,
};
export const EFFECT_FIELDS: { key: keyof ClipEffects; min: number; max: number; step: number }[] = [
  { key: 'blur', min: 0, max: 24, step: 0.5 },
  { key: 'grayscale', min: 0, max: 1, step: 0.05 },
  { key: 'sepia', min: 0, max: 1, step: 0.05 },
  { key: 'brightness', min: 0.4, max: 1.8, step: 0.05 },
  { key: 'contrast', min: 0.4, max: 1.8, step: 0.05 },
  { key: 'saturate', min: 0, max: 2.4, step: 0.05 },
  { key: 'vignette', min: 0, max: 1, step: 0.05 },
  { key: 'grain', min: 0, max: 1, step: 0.05 },
  { key: 'glow', min: 0, max: 1, step: 0.05 },
];

/** Keyframe properti; atMs relatif terhadap awal klip. */
export interface Keyframe {
  atMs: number;
  x: number;        // geser fraksi lebar kanvas
  y: number;        // geser fraksi tinggi kanvas
  scale: number;
  rotateDeg: number;
  opacity: number;
  easing: EasingName; // easing segmen dari keyframe ini ke berikutnya
}

export interface FilmClip {
  id: string;
  kind: ClipKind;
  label: string;
  startMs: number;
  durationMs: number;
  z: number;
  frames: Record<AspectRatio, FrameRect>;
  animation: ClipAnimation;
  props: ClipProps;
  transitionIn?: ClipTransition;
  transitionOut?: ClipTransition;
  effects?: Partial<ClipEffects>;
  keyframes?: Keyframe[];
}

export interface FilmTrack {
  id: string;
  kind: TrackKind;
  label: string;
  clips: FilmClip[];
}

export interface AssetRef {
  id: string;
  kind: 'image' | 'audio';
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export interface FilmProject {
  schemaVersion: 1;
  id: string;
  templateId: TemplateId;
  title: string;
  aspect: AspectRatio;
  fps: FilmFps;
  durationMs: number;
  seed: number;
  tracks: FilmTrack[];
  assets: AssetRef[];
}

export const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '9:16': { width: 720, height: 1280 },
  '16:9': { width: 1280, height: 720 },
  '1:1': { width: 960, height: 960 },
};
export const ASPECTS: AspectRatio[] = ['9:16', '16:9', '1:1'];

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function easingValue(name: EasingName, p: number): number {
  let t = clamp(p, 0, 1);
  switch (name) {
    case 'linear': return t;
    case 'easeInOutCubic': return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'easeInCubic': return t * t * t;
    case 'easeInOutQuad': return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    case 'easeOutQuart': return 1 - Math.pow(1 - t, 4);
    case 'easeInBack': {
      const c = 1.70158;
      return (c + 1) * t * t * t - c * t * t;
    }
    case 'easeOutElastic': {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
    }
    case 'easeOutBounce': {
      const n1 = 7.5625; const d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
    case 'easeOutBack': {
      const c = 1.70158;
      return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    }
    case 'easeOutCubic':
    default: return 1 - Math.pow(1 - t, 3);
  }
}

/** PRNG berbenih deterministik (mulberry32) — bukan Math.random. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const anim = (
  enterMs: number,
  from: Partial<ClipAnimation['from']> = {},
  easing: EasingName = 'easeOutCubic',
  exitMs = 0,
): ClipAnimation => ({
  enterMs,
  exitMs,
  easing,
  from: { opacity: 0, scale: 1, translateY: 0, rotateDeg: 0, ...from },
});

// Frame per rasio: tata letak dirancang per rasio, bukan dipaksa dari
// satu rasio — 16:9 menaruh gambar kiri + teks kanan, 9:16 bertumpuk.
function framesFor(role: string): Record<AspectRatio, FrameRect> {
  const table: Record<string, Record<AspectRatio, FrameRect>> = {
    scene: {
      '9:16': { x: 0, y: 0, w: 1, h: 1 },
      '16:9': { x: 0, y: 0, w: 1, h: 1 },
      '1:1': { x: 0, y: 0, w: 1, h: 1 },
    },
    image: {
      '9:16': { x: 0.09, y: 0.055, w: 0.82, h: 0.34 },
      '16:9': { x: 0.045, y: 0.09, w: 0.42, h: 0.82 },
      '1:1': { x: 0.09, y: 0.045, w: 0.82, h: 0.36 },
    },
    brand: {
      '9:16': { x: 0.08, y: 0.425, w: 0.84, h: 0.045 },
      '16:9': { x: 0.52, y: 0.1, w: 0.43, h: 0.07 },
      '1:1': { x: 0.08, y: 0.435, w: 0.84, h: 0.055 },
    },
    headline: {
      '9:16': { x: 0.07, y: 0.475, w: 0.86, h: 0.19 },
      '16:9': { x: 0.52, y: 0.19, w: 0.43, h: 0.34 },
      '1:1': { x: 0.07, y: 0.5, w: 0.86, h: 0.2 },
    },
    support: {
      '9:16': { x: 0.1, y: 0.675, w: 0.8, h: 0.08 },
      '16:9': { x: 0.52, y: 0.55, w: 0.43, h: 0.13 },
      '1:1': { x: 0.1, y: 0.71, w: 0.8, h: 0.09 },
    },
    badge: {
      '9:16': { x: 0.24, y: 0.775, w: 0.52, h: 0.062 },
      '16:9': { x: 0.52, y: 0.7, w: 0.3, h: 0.11 },
      '1:1': { x: 0.24, y: 0.815, w: 0.52, h: 0.075 },
    },
    cta: {
      '9:16': { x: 0.19, y: 0.875, w: 0.62, h: 0.062 },
      '16:9': { x: 0.52, y: 0.835, w: 0.36, h: 0.11 },
      '1:1': { x: 0.19, y: 0.905, w: 0.62, h: 0.07 },
    },
    custom: {
      '9:16': { x: 0.1, y: 0.6, w: 0.8, h: 0.07 },
      '16:9': { x: 0.52, y: 0.62, w: 0.43, h: 0.1 },
      '1:1': { x: 0.1, y: 0.62, w: 0.8, h: 0.08 },
    },
    shape: {
      '9:16': { x: 0.36, y: 0.3, w: 0.28, h: 0.16 },
      '16:9': { x: 0.42, y: 0.34, w: 0.16, h: 0.28 },
      '1:1': { x: 0.38, y: 0.34, w: 0.24, h: 0.24 },
    },
    sticker: {
      '9:16': { x: 0.68, y: 0.06, w: 0.24, h: 0.14 },
      '16:9': { x: 0.82, y: 0.06, w: 0.14, h: 0.24 },
      '1:1': { x: 0.72, y: 0.05, w: 0.22, h: 0.22 },
    },
    'lower-third': {
      '9:16': { x: 0.06, y: 0.8, w: 0.88, h: 0.1 },
      '16:9': { x: 0.05, y: 0.78, w: 0.62, h: 0.16 },
      '1:1': { x: 0.06, y: 0.82, w: 0.88, h: 0.12 },
    },
    countdown: {
      '9:16': { x: 0.3, y: 0.32, w: 0.4, h: 0.24 },
      '16:9': { x: 0.39, y: 0.26, w: 0.22, h: 0.4 },
      '1:1': { x: 0.32, y: 0.3, w: 0.36, h: 0.36 },
    },
    progress: {
      '9:16': { x: 0.08, y: 0.93, w: 0.84, h: 0.055 },
      '16:9': { x: 0.08, y: 0.915, w: 0.84, h: 0.07 },
      '1:1': { x: 0.08, y: 0.93, w: 0.84, h: 0.06 },
    },
    waveform: {
      '9:16': { x: 0.1, y: 0.68, w: 0.8, h: 0.14 },
      '16:9': { x: 0.14, y: 0.66, w: 0.72, h: 0.2 },
      '1:1': { x: 0.1, y: 0.7, w: 0.8, h: 0.16 },
    },
    caption: {
      '9:16': { x: 0.06, y: 0.845, w: 0.88, h: 0.06 },
      '16:9': { x: 0.045, y: 0.83, w: 0.42, h: 0.09 },
      '1:1': { x: 0.06, y: 0.845, w: 0.88, h: 0.065 },
    },
    price: {
      '9:16': { x: 0.58, y: 0.08, w: 0.36, h: 0.2 },
      '16:9': { x: 0.76, y: 0.07, w: 0.2, h: 0.34 },
      '1:1': { x: 0.62, y: 0.06, w: 0.32, h: 0.3 },
    },
    audio: {
      '9:16': { x: 0, y: 0, w: 1, h: 1 },
      '16:9': { x: 0, y: 0, w: 1, h: 1 },
      '1:1': { x: 0, y: 0, w: 1, h: 1 },
    },
    logo: {
      '9:16': { x: 0.06, y: 0.045, w: 0.52, h: 0.085 },
      '16:9': { x: 0.04, y: 0.05, w: 0.34, h: 0.13 },
      '1:1': { x: 0.06, y: 0.045, w: 0.5, h: 0.1 },
    },
  };
  return structuredClone(table[role] ?? table.custom);
}

interface TemplateCopy {
  title: string;
  brand: string;
  headline: string;
  support: string;
  badge: string;
  cta: string;
  imageLabel: string;
}

const TEMPLATES: Record<TemplateId, {
  emoji: string;
  gradient: [string, string];
  imageGradient: [string, string];
  accent: string;
  badgeBg: string;
  pattern: SceneProps['pattern'];
  seed: number;
  copy: Record<Locale, TemplateCopy>;
}> = {
  'promo-warung': {
    emoji: '🍜',
    gradient: ['#7a1d00', '#140b06'],
    imageGradient: ['#ff7a18', '#b33c00'],
    accent: '#ffb020',
    badgeBg: '#ffb020',
    pattern: 'orbs',
    seed: 20261225,
    copy: {
      id: {
        title: 'Promo Warung', brand: 'Warung Bu Sari', headline: 'Mie Ayam Spesial',
        support: 'Kuah kaldu dimasak 6 jam, sambal dibuat setiap pagi',
        badge: 'Rp15.000', cta: 'Pesan sekarang', imageLabel: 'Foto menu andalanmu',
      },
      en: {
        title: 'Food Stall Promo', brand: 'Warung Bu Sari', headline: 'Special Chicken Noodles',
        support: 'Broth simmered for 6 hours, sambal made fresh every morning',
        badge: 'Rp15,000', cta: 'Order now', imageLabel: 'Your signature dish photo',
      },
    },
  },
  undangan: {
    emoji: '💌',
    gradient: ['#26351f', '#0d120b'],
    imageGradient: ['#c9a24b', '#7d5f1e'],
    accent: '#e7c873',
    badgeBg: '#e7c873',
    pattern: 'rings',
    seed: 14022027,
    copy: {
      id: {
        title: 'Undangan Digital', brand: 'Rani & Dimas', headline: 'Kami Menikah',
        support: 'Sabtu, 14 Februari 2027 · Yogyakarta',
        badge: 'Save the Date', cta: 'Lihat undangan', imageLabel: 'Foto pasangan',
      },
      en: {
        title: 'Digital Invitation', brand: 'Rani & Dimas', headline: 'We Are Getting Married',
        support: 'Saturday, 14 February 2027 · Yogyakarta',
        badge: 'Save the Date', cta: 'View invitation', imageLabel: 'Couple photo',
      },
    },
  },
  produk: {
    emoji: '🛍️',
    gradient: ['#07332e', '#06120f'],
    imageGradient: ['#22c3aa', '#0b6e5d'],
    accent: '#2dd4bf',
    badgeBg: '#2dd4bf',
    pattern: 'rays',
    seed: 987654,
    copy: {
      id: {
        title: 'Katalog Produk', brand: 'Kopi Senja', headline: 'Sangrai Segar',
        support: 'Biji pilihan petani Temanggung, sangrai minggu ini',
        badge: 'Diskon 25%', cta: 'Beli sekarang', imageLabel: 'Foto produkmu',
      },
      en: {
        title: 'Product Showcase', brand: 'Kopi Senja', headline: 'Freshly Roasted',
        support: 'Beans from Temanggung farmers, roasted this week',
        badge: '25% Off', cta: 'Shop now', imageLabel: 'Your product photo',
      },
    },
  },
  lirik: {
    emoji: '🎵',
    gradient: ['#2b1055', '#0b0618'],
    imageGradient: ['#7c3aed', '#312e81'],
    accent: '#c4b5fd',
    badgeBg: '#c4b5fd',
    pattern: 'orbs',
    seed: 777001,
    copy: {
      id: {
        title: 'Video Lirik', brand: 'Senja di Jogja', headline: 'Kita pulang saat lampu kota menyala',
        support: 'Lirik berjalan mengikuti irama', badge: 'Lirik', cta: 'Dengarkan', imageLabel: 'Sampul lagu',
      },
      en: {
        title: 'Lyric Video', brand: 'Senja di Jogja', headline: 'We head home as the city lights come on',
        support: 'Lyrics that move with the rhythm', badge: 'Lyrics', cta: 'Listen', imageLabel: 'Song cover',
      },
    },
  },
  presentasi: {
    emoji: '📊',
    gradient: ['#0f2a4a', '#060d18'],
    imageGradient: ['#38bdf8', '#0369a1'],
    accent: '#38bdf8',
    badgeBg: '#38bdf8',
    pattern: 'rays',
    seed: 424242,
    copy: {
      id: {
        title: 'Presentasi', brand: 'Laporan Kuartal', headline: 'Penjualan Naik 32%',
        support: 'Tiga hal yang mendorong pertumbuhan tahun ini',
        badge: 'Q3 2026', cta: 'Mulai presentasi', imageLabel: 'Grafik utama',
      },
      en: {
        title: 'Presentation', brand: 'Quarterly Report', headline: 'Sales Up 32%',
        support: 'Three things driving this year’s growth',
        badge: 'Q3 2026', cta: 'Start presentation', imageLabel: 'Main chart',
      },
    },
  },
  ucapan: {
    emoji: '🌙',
    gradient: ['#123524', '#07130c'],
    imageGradient: ['#fbbf24', '#b45309'],
    accent: '#fbbf24',
    badgeBg: '#fbbf24',
    pattern: 'rings',
    seed: 1447001,
    copy: {
      id: {
        title: 'Ucapan Hari Raya', brand: 'Keluarga Besar Wijaya', headline: 'Selamat Hari Raya',
        support: 'Mohon maaf lahir dan batin', badge: '1448 H', cta: 'Kirim ucapan', imageLabel: 'Foto keluarga',
      },
      en: {
        title: 'Holiday Greeting', brand: 'The Wijaya Family', headline: 'Happy Holidays',
        support: 'Wishing you peace and forgiveness', badge: '1448 H', cta: 'Send greeting', imageLabel: 'Family photo',
      },
    },
  },
};

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as TemplateId[];

export function createTemplateProject(templateId: TemplateId, locale: Locale = 'id'): FilmProject {
  const t = TEMPLATES[templateId];
  const c = t.copy[locale];
  const durationMs = templateId === 'lirik' || templateId === 'presentasi' ? 8000 : 6000;
  const text = (
    id: string, label: string, role: TextProps['role'], value: string,
    startMs: number, fontSize: number, fontWeight: number, color = '#ffffff',
    uppercase = false, a: ClipAnimation = anim(700, { translateY: 0.035 }),
  ): FilmClip => ({
    id, kind: 'text', label, startMs, durationMs: durationMs - startMs, z: 30,
    frames: framesFor(role), animation: a,
    props: { text: value, role, fontSize, fontWeight, color, align: 'center', uppercase, lineHeight: 1.12 },
  });
  const pill = (
    id: string, label: string, role: PillProps['role'], value: string,
    startMs: number, background: string, color: string,
  ): FilmClip => ({
    id, kind: role, label, startMs, durationMs: durationMs - startMs, z: 40,
    frames: framesFor(role),
    animation: anim(600, { scale: role === 'badge' ? 0.4 : 1, translateY: role === 'cta' ? 0.07 : 0, rotateDeg: role === 'badge' ? -4 : 0 }, role === 'badge' ? 'easeOutBack' : 'easeOutCubic'),
    props: { text: value, role, background, color, fontSize: 0.052, fontWeight: 800 },
  });
  const project: FilmProject = {
    schemaVersion: 1,
    id: `proyek-${templateId}`,
    templateId,
    title: c.title,
    aspect: '9:16',
    fps: 30,
    durationMs,
    seed: t.seed,
    assets: [],
    tracks: [
      {
        id: 'track-scene', kind: 'scene', label: locale === 'en' ? 'Scene' : 'Latar',
        clips: [{
          id: 'clip-scene', kind: 'scene', label: locale === 'en' ? 'Background' : 'Latar',
          startMs: 0, durationMs, z: 0, frames: framesFor('scene'),
          animation: anim(0, { opacity: 1 }),
          props: { gradient: t.gradient, accent: t.accent, pattern: t.pattern },
        }],
      },
      {
        id: 'track-image', kind: 'image', label: locale === 'en' ? 'Image' : 'Gambar',
        clips: [{
          id: 'clip-image', kind: 'image', label: c.imageLabel,
          startMs: 150, durationMs: durationMs - 150, z: 10, frames: framesFor('image'),
          animation: anim(800, { scale: 0.94, translateY: 0.03 }),
          props: {
            assetId: null, placeholderEmoji: t.emoji, placeholderLabel: c.imageLabel,
            gradient: t.imageGradient, radius: 0.045, fit: 'cover',
          },
        }],
      },
      {
        id: 'track-text', kind: 'text', label: locale === 'en' ? 'Text' : 'Teks',
        clips: [
          text('clip-brand', locale === 'en' ? 'Brand / names' : 'Nama / merek', 'brand', c.brand, 450, 0.042, 650, '#f3ead8', true),
          text('clip-headline', locale === 'en' ? 'Headline' : 'Judul besar', 'headline', c.headline, 750, 0.108, 850, '#ffffff', false,
            anim(800, { scale: 0.78 })),
          text('clip-support', locale === 'en' ? 'Supporting line' : 'Baris pendukung', 'support', c.support, 1500, 0.045, 500, '#e8e2d4'),
        ],
      },
      {
        id: 'track-overlay', kind: 'overlay', label: locale === 'en' ? 'Badge' : 'Lencana',
        clips: [
          pill('clip-badge', locale === 'en' ? 'Badge' : 'Lencana', 'badge', c.badge, 2300, t.badgeBg, '#1a1200'),
          pill('clip-cta', locale === 'en' ? 'End button' : 'Tombol akhir', 'cta', c.cta, 3400, '#ffffff', '#141414'),
        ],
      },
    ],
  };
  enrichTemplate(project, templateId, locale, t.accent, t.badgeBg);
  return project;
}

/** Fase 2: contoh transisi/efek/keyframe + track komponen per template,
 *  supaya pengguna langsung melihat (dan bisa mengubah) kemampuannya. */
function enrichTemplate(
  project: FilmProject, templateId: TemplateId, locale: Locale,
  accent: string, badgeBg: string,
): void {
  const en = locale === 'en';
  const get = (id: string) => findClip(project, id)?.clip;
  const image = get('clip-image');
  if (image) {
    image.transitionIn = { kind: templateId === 'undangan' ? 'circle' : 'wipe-left', durationMs: 900, easing: 'easeInOutCubic' };
    image.effects = { saturate: 1.18, contrast: 1.06, vignette: 0.22, glow: 0.25 };
  }
  const headline = get('clip-headline');
  if (headline) {
    headline.transitionIn = { kind: 'zoom', durationMs: 700, easing: 'easeOutBack' };
    (headline.props as TextProps).effect =
      templateId === 'lirik' ? 'karaoke' : templateId === 'presentasi' ? 'slide-lines' : 'pop';
    (headline.props as TextProps).highlight = accent;
  }
  const support = get('clip-support');
  if (support) {
    support.transitionIn = { kind: 'slide-up', durationMs: 650, easing: 'easeOutCubic' };
    if (templateId === 'lirik') (support.props as TextProps).effect = 'word-by-word';
    if (templateId === 'ucapan') (support.props as TextProps).effect = 'typewriter';
  }
  const badge = get('clip-badge');
  if (badge) {
    badge.keyframes = [
      { atMs: 0, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'easeInOutQuad' },
      { atMs: 700, x: 0, y: -0.008, scale: 1.07, rotateDeg: -2, opacity: 1, easing: 'easeInOutQuad' },
      { atMs: 1400, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'linear' },
    ];
  }
  const cta = get('clip-cta');
  if (cta) {
    cta.transitionIn = { kind: 'slide-up', durationMs: 600, easing: 'easeOutBack' };
    cta.keyframes = [
      { atMs: 600, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'easeInOutQuad' },
      { atMs: 1300, x: 0, y: -0.006, scale: 1.03, rotateDeg: 0, opacity: 1, easing: 'easeInOutQuad' },
      { atMs: 2000, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'linear' },
    ];
  }
  const comp = (
    id: string, kind: ClipKind, label: string, startMs: number, durMs: number,
    role: string, props: ClipProps, transition: TransitionKind = 'fade',
  ): FilmClip => ({
    id, kind, label, startMs, durationMs: Math.min(durMs, project.durationMs - startMs),
    z: 45, frames: framesFor(role), animation: anim(500, { opacity: 0 }),
    transitionIn: { kind: transition, durationMs: 600, easing: 'easeOutCubic' }, props,
  });
  const clips: FilmClip[] = [];
  if (templateId === 'promo-warung') {
    clips.push(comp('clip-price', 'price', en ? 'Price burst' : 'Harga coret', 1900, 4100, 'price',
      { text: 'Rp15rb', oldText: 'Rp22rb', background: '#dc2626', color: '#ffffff', shape: 'burst' }, 'zoom'));
    clips.push(comp('clip-lower', 'lower-third', en ? 'Address bar' : 'Bar alamat', 2600, 3400, 'lower-third',
      { text: en ? 'Jl. Malioboro No. 12, Yogyakarta' : 'Jl. Malioboro No. 12, Yogyakarta',
        subtitle: en ? 'Open daily 09.00–21.00' : 'Buka tiap hari 09.00–21.00',
        accent, background: 'rgba(10,8,6,0.82)', color: '#ffffff' }, 'slide-left'));
  } else if (templateId === 'undangan') {
    clips.push(comp('clip-sticker', 'sticker', en ? 'Heart sticker' : 'Stiker hati', 1200, 4800, 'sticker',
      { icon: 'heart', text: 'R ♥ D', background: badgeBg, color: '#3a2a00' }, 'zoom'));
    clips.push(comp('clip-caption', 'caption', en ? 'Caption' : 'Caption', 3000, 3000, 'caption',
      { text: en ? 'We would be honoured by your presence' : 'Merupakan kehormatan bagi kami atas kehadiran Anda',
        color: '#ffffff', highlight: accent, background: 'rgba(8,10,6,0.78)', fontSize: 0.04 }, 'fade'));
  } else if (templateId === 'produk') {
    clips.push(comp('clip-price', 'price', en ? 'Discount burst' : 'Burst diskon', 1700, 4300, 'price',
      { text: '-25%', oldText: 'Rp98rb', background: '#dc2626', color: '#ffffff', shape: 'burst' }, 'glitch'));
    clips.push(comp('clip-progress', 'progress', en ? 'Stock bar' : 'Bar stok', 2800, 3200, 'progress',
      { text: en ? 'Stock left' : 'Sisa stok', color: accent, trackColor: 'rgba(255,255,255,0.25)', showPercent: true }, 'wipe-right'));
  } else if (templateId === 'lirik') {
    clips.push(comp('clip-waveform', 'waveform', en ? 'Waveform' : 'Waveform', 400, 7600, 'waveform',
      { text: en ? 'Now playing' : 'Sedang diputar', color: accent, dimColor: 'rgba(255,255,255,0.28)', bars: 36 }, 'fade'));
    clips.push(comp('clip-caption-1', 'caption', en ? 'Lyric line 1' : 'Baris lirik 1', 600, 3400, 'caption',
      { text: en ? 'We head home as the city lights come on' : 'Kita pulang saat lampu kota menyala',
        color: '#ffffff', highlight: accent, background: 'rgba(10,6,24,0.78)', fontSize: 0.045 }, 'slide-up'));
    clips.push(comp('clip-caption-2', 'caption', en ? 'Lyric line 2' : 'Baris lirik 2', 4200, 3600, 'caption',
      { text: en ? 'Your name still echoes in every street' : 'Namamu masih bergema di setiap jalan',
        color: '#ffffff', highlight: accent, background: 'rgba(10,6,24,0.78)', fontSize: 0.045 }, 'slide-up'));
    clips.push(comp('clip-sticker', 'sticker', en ? 'Music sticker' : 'Stiker musik', 900, 7100, 'sticker',
      { icon: 'music', text: en ? 'Single' : 'Singel', background: badgeBg, color: '#241243' }, 'flip'));
  } else if (templateId === 'presentasi') {
    clips.push(comp('clip-logo', 'logo', en ? 'Logo placeholder' : 'Placeholder logo', 300, 7700, 'logo',
      { text: en ? 'Nusantara Data' : 'Data Nusantara', tagline: en ? 'Quarterly review' : 'Tinjauan kuartal',
        background: accent, color: '#06263d', shape: 'rounded' }, 'slide-left'));
    clips.push(comp('clip-lower', 'lower-third', en ? 'Speaker bar' : 'Bar pembicara', 1600, 6400, 'lower-third',
      { text: en ? 'Sari Wijaya — Head of Growth' : 'Sari Wijaya — Kepala Pertumbuhan',
        subtitle: en ? 'Online sales & partnerships' : 'Penjualan online & kemitraan',
        accent, background: 'rgba(6,16,28,0.85)', color: '#ffffff' }, 'slide-left'));
    clips.push(comp('clip-progress', 'progress', en ? 'Slide progress' : 'Progres slide', 800, 7200, 'progress',
      { text: en ? 'Slide progress' : 'Progres presentasi', color: accent, trackColor: 'rgba(255,255,255,0.25)', showPercent: true }, 'fade'));
    clips.push(comp('clip-shape', 'shape', en ? 'Growth arrow' : 'Panah naik', 2200, 5800, 'shape',
      { shape: 'arrow', fill: accent, stroke: '#ffffff', strokeWidth: 3, radius: 0.02 }, 'zoom'));
  } else {
    clips.push(comp('clip-countdown', 'countdown', en ? 'Countdown' : 'Hitung mundur', 200, 3000, 'countdown',
      { text: en ? 'The day is coming' : 'Hari raya tiba', fromSeconds: 3,
        color: '#ffffff', ringColor: accent, background: 'rgba(8,20,12,0.72)' }, 'zoom'));
    clips.push(comp('clip-sticker', 'sticker', en ? 'Star sticker' : 'Stiker bintang', 1400, 4600, 'sticker',
      { icon: 'star', text: en ? 'Blessings' : 'Berkah', background: badgeBg, color: '#3a2a00' }, 'flip'));
    clips.push(comp('clip-caption', 'caption', en ? 'Caption' : 'Caption', 3400, 2600, 'caption',
      { text: en ? 'May peace be upon you and your family' : 'Semoga damai menyertai Anda dan keluarga',
        color: '#ffffff', highlight: accent, background: 'rgba(7,19,12,0.78)', fontSize: 0.04 }, 'fade'));
  }
  project.tracks.push({
    id: 'track-component', kind: 'component',
    label: en ? 'Components' : 'Komponen', clips,
  });
  const mood: MoodId = templateId === 'undangan' || templateId === 'ucapan' ? 'tenang'
    : templateId === 'lirik' ? 'haru'
    : templateId === 'presentasi' ? 'semangat' : 'ceria';
  project.tracks.push({
    id: 'track-audio', kind: 'audio', label: 'Audio',
    clips: [{
      id: 'clip-audio', kind: 'audio',
      label: en ? 'Procedural music' : 'Musik prosedural',
      startMs: 0, durationMs: project.durationMs, z: 1,
      frames: framesFor('audio'), animation: anim(0, { opacity: 1 }),
      props: {
        source: 'procedural', mood, assetId: null, trimStartMs: 0,
        volume: 0.85, fadeInMs: 400, fadeOutMs: 900, loop: true,
        sourceDurationMs: project.durationMs, peaks: [],
      } satisfies AudioProps,
    }],
  });
  // Tata letak per template (dari review screenshot): komponen tidak
  // boleh menutup badge/CTA/teks bawaan template.
  const setFrames = (id: string, frames: Partial<Record<AspectRatio, FrameRect>>) => {
    const clip = get(id) ?? clips.find((c) => c.id === id);
    if (clip) Object.assign(clip.frames, frames);
  };
  if (templateId === 'promo-warung') {
    // Bar alamat menempel di tepi bawah foto, bukan menutup badge harga.
    setFrames('clip-lower', {
      '9:16': { x: 0.06, y: 0.32, w: 0.88, h: 0.075 },
      '16:9': { x: 0.045, y: 0.79, w: 0.42, h: 0.12 },
      '1:1': { x: 0.06, y: 0.3, w: 0.88, h: 0.085 },
    });
  }
  if (templateId === 'undangan' || templateId === 'ucapan') {
    // Caption di antara badge dan CTA: CTA turun ke tepi bawah.
    setFrames('clip-cta', {
      '9:16': { x: 0.19, y: 0.915, w: 0.62, h: 0.062 },
      '1:1': { x: 0.19, y: 0.92, w: 0.62, h: 0.062 },
    });
  }
  if (templateId === 'ucapan') {
    // Hitung mundur di atas foto, bukan menutup nama/judul.
    setFrames('clip-countdown', {
      '9:16': { x: 0.32, y: 0.085, w: 0.36, h: 0.24 },
      '16:9': { x: 0.12, y: 0.16, w: 0.18, h: 0.42 },
      '1:1': { x: 0.32, y: 0.06, w: 0.36, h: 0.28 },
    });
  }
  if (templateId === 'lirik' || templateId === 'presentasi') {
    // Contoh keyframe pindah ke komponen khas template ini.
    const hero = clips.find((c) => c.id === (templateId === 'lirik' ? 'clip-sticker' : 'clip-shape'));
    if (hero) {
      hero.keyframes = [
        { atMs: 0, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'easeInOutQuad' },
        { atMs: 1200, x: templateId === 'presentasi' ? 0.03 : 0, y: -0.012, scale: 1.08, rotateDeg: templateId === 'lirik' ? 6 : 0, opacity: 1, easing: 'easeInOutQuad' },
        { atMs: 2400, x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1, easing: 'linear' },
      ];
    }
    // Komponen menggantikan badge/CTA bawaan agar tumpukan bawah bersih.
    const overlay = project.tracks.find((t) => t.kind === 'overlay');
    if (overlay) overlay.clips = [];
  }
  if (templateId === 'lirik') {
    setFrames('clip-waveform', {
      '9:16': { x: 0.1, y: 0.725, w: 0.8, h: 0.095 },
      '1:1': { x: 0.1, y: 0.74, w: 0.8, h: 0.09 },
    });
    const supportClip = get('clip-support');
    if (supportClip) {
      supportClip.frames['9:16'] = { x: 0.1, y: 0.655, w: 0.8, h: 0.055 };
      supportClip.frames['1:1'] = { x: 0.1, y: 0.685, w: 0.8, h: 0.05 };
    }
  }
  if (templateId === 'presentasi') {
    setFrames('clip-shape', {
      '9:16': { x: 0.72, y: 0.64, w: 0.22, h: 0.1 },
      '16:9': { x: 0.84, y: 0.7, w: 0.12, h: 0.14 },
      '1:1': { x: 0.74, y: 0.66, w: 0.2, h: 0.12 },
    });
    setFrames('clip-lower', {
      '16:9': { x: 0.05, y: 0.74, w: 0.62, h: 0.14 },
    });
  }
}

export function allClips(project: FilmProject): { track: FilmTrack; clip: FilmClip }[] {
  return project.tracks.flatMap((track) => track.clips.map((clip) => ({ track, clip })));
}

export function findClip(project: FilmProject, clipId: string): { track: FilmTrack; clip: FilmClip } | null {
  return allClips(project).find(({ clip }) => clip.id === clipId) ?? null;
}

/** Progres tampil klip pada waktu t: 0 di luar rentang, easing masuk/keluar. */
export function clipProgress(clip: FilmClip, timeMs: number): number {
  const local = timeMs - clip.startMs;
  if (local < 0 || local > clip.durationMs) return 0;
  const enter = clip.animation.enterMs > 0
    ? easingValue(clip.animation.easing, local / clip.animation.enterMs)
    : 1;
  const remaining = clip.durationMs - local;
  const exit = clip.animation.exitMs > 0 && remaining < clip.animation.exitMs
    ? clamp(remaining / clip.animation.exitMs, 0, 1)
    : 1;
  return clamp(Math.min(enter, exit), 0, 1);
}

export function isClipActive(clip: FilmClip, timeMs: number): boolean {
  return timeMs >= clip.startMs && timeMs <= clip.startMs + clip.durationMs;
}

/** Geser/ubah durasi klip dengan jepit ke batas proyek (snap 100ms). */
export function moveClip(project: FilmProject, clipId: string, startMs: number): boolean {
  const found = findClip(project, clipId);
  if (!found) return false;
  const snap = Math.round(startMs / 100) * 100;
  found.clip.startMs = clamp(snap, 0, Math.max(0, project.durationMs - found.clip.durationMs));
  return true;
}

export function resizeClip(project: FilmProject, clipId: string, durationMs: number): boolean {
  const found = findClip(project, clipId);
  if (!found) return false;
  const snap = Math.round(durationMs / 100) * 100;
  found.clip.durationMs = clamp(snap, 500, project.durationMs - found.clip.startMs);
  return true;
}

let clipCounter = 0;
export function addTextClip(project: FilmProject, locale: Locale = 'id'): FilmClip {
  clipCounter += 1;
  const clip: FilmClip = {
    id: `clip-text-${project.seed}-${clipCounter}`,
    kind: 'text',
    label: locale === 'en' ? 'New text' : 'Teks baru',
    startMs: 1000, durationMs: 3000, z: 35,
    frames: framesFor('custom'),
    animation: anim(600, { translateY: 0.03 }),
    props: {
      text: locale === 'en' ? 'Write something' : 'Tulis sesuatu', role: 'custom',
      fontSize: 0.055, fontWeight: 700, color: '#ffffff', align: 'center',
      uppercase: false, lineHeight: 1.15,
    },
  };
  const track = project.tracks.find((t) => t.kind === 'text') ?? project.tracks[project.tracks.length - 1];
  track.clips.push(clip);
  return clip;
}

export function addImageClip(project: FilmProject, asset: AssetRef, locale: Locale = 'id'): FilmClip {
  clipCounter += 1;
  if (!project.assets.some((a) => a.id === asset.id)) project.assets.push(asset);
  const clip: FilmClip = {
    id: `clip-image-${project.seed}-${clipCounter}`,
    kind: 'image',
    label: asset.name,
    startMs: 500, durationMs: 4000, z: 15,
    frames: framesFor('image'),
    animation: anim(700, { scale: 0.95 }),
    props: {
      assetId: asset.id, placeholderEmoji: '🖼️',
      placeholderLabel: locale === 'en' ? 'Image' : 'Gambar',
      gradient: ['#334155', '#0f172a'], radius: 0.045, fit: 'cover',
    },
  };
  const track = project.tracks.find((t) => t.kind === 'image') ?? project.tracks[0];
  track.clips.push(clip);
  return clip;
}

export function removeClip(project: FilmProject, clipId: string): boolean {
  for (const track of project.tracks) {
    const i = track.clips.findIndex((c) => c.id === clipId);
    if (i >= 0) {
      if (track.clips[i].kind === 'scene') return false;
      track.clips.splice(i, 1);
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------
// Audio fase 3: operasi model. Sintesis/mixing di studio-film-audio.
// ---------------------------------------------------------------------
export function audioClips(project: FilmProject): FilmClip[] {
  return allClips(project).map(({ clip }) => clip).filter((c) => c.kind === 'audio');
}

export function defaultAudioProps(partial: Partial<AudioProps> = {}): AudioProps {
  return {
    source: 'procedural', mood: 'ceria', assetId: null, trimStartMs: 0,
    volume: 0.85, fadeInMs: 400, fadeOutMs: 900, loop: true,
    sourceDurationMs: 0, peaks: [], ...partial,
  };
}

export function addAudioClip(
  project: FilmProject, props: AudioProps, label: string, atMs = 0,
): FilmClip {
  clipCounter += 1;
  const startMs = clamp(Math.round(atMs / 100) * 100, 0, Math.max(0, project.durationMs - 500));
  const clip: FilmClip = {
    id: `clip-audio-${project.seed}-${clipCounter}`,
    kind: 'audio', label, startMs,
    durationMs: project.durationMs - startMs, z: 1,
    frames: framesFor('audio'), animation: anim(0, { opacity: 1 }), props,
  };
  let track = project.tracks.find((t) => t.kind === 'audio');
  if (!track) {
    track = { id: 'track-audio', kind: 'audio', label: 'Audio', clips: [] };
    project.tracks.push(track);
  }
  track.clips.push(clip);
  return clip;
}

/** Ubah properti audio dengan jepit jujur ke rentang yang masuk akal. */
export function setAudioProps(
  project: FilmProject, clipId: string, patch: Partial<AudioProps>,
): boolean {
  const found = findClip(project, clipId);
  if (!found || found.clip.kind !== 'audio') return false;
  const props = found.clip.props as AudioProps;
  Object.assign(props, patch);
  props.volume = clamp(props.volume, 0, 1.5);
  props.trimStartMs = clamp(Math.round(props.trimStartMs), 0,
    Math.max(0, props.sourceDurationMs - 100));
  props.fadeInMs = clamp(Math.round(props.fadeInMs), 0, found.clip.durationMs);
  props.fadeOutMs = clamp(Math.round(props.fadeOutMs), 0, found.clip.durationMs);
  return true;
}

// ---------------------------------------------------------------------
// Komponen fase 2: katalog + pabrik klip. Setiap komponen adalah klip
// deklaratif biasa (props JSON), bukan widget DOM.
// ---------------------------------------------------------------------
export type ComponentKind = Exclude<ClipKind, 'scene' | 'image' | 'badge' | 'cta' | 'audio'>;
export const COMPONENT_CATALOG: { kind: ComponentKind; icon: string; labelId: string; labelEn: string }[] = [
  { kind: 'text', icon: 'T', labelId: 'Teks animasi', labelEn: 'Animated text' },
  { kind: 'shape', icon: '◆', labelId: 'Bentuk', labelEn: 'Shape' },
  { kind: 'sticker', icon: '★', labelId: 'Stiker / ikon', labelEn: 'Sticker / icon' },
  { kind: 'lower-third', icon: '▬', labelId: 'Lower-third', labelEn: 'Lower-third' },
  { kind: 'countdown', icon: '◷', labelId: 'Hitung mundur', labelEn: 'Countdown' },
  { kind: 'progress', icon: '▰', labelId: 'Progress bar', labelEn: 'Progress bar' },
  { kind: 'waveform', icon: '𝄜', labelId: 'Waveform', labelEn: 'Waveform' },
  { kind: 'caption', icon: 'CC', labelId: 'Caption / subtitle', labelEn: 'Caption / subtitle' },
  { kind: 'price', icon: '%', labelId: 'Badge harga', labelEn: 'Price badge' },
  { kind: 'logo', icon: '◎', labelId: 'Logo', labelEn: 'Logo' },
];

function componentDefaults(kind: ComponentKind, en: boolean): { label: string; role: string; props: ClipProps } {
  switch (kind) {
    case 'shape': return { label: en ? 'Shape' : 'Bentuk', role: 'shape',
      props: { shape: 'star', fill: '#ffb020', stroke: '#ffffff', strokeWidth: 3, radius: 0.03 } };
    case 'sticker': return { label: en ? 'Sticker' : 'Stiker', role: 'sticker',
      props: { icon: 'star', text: en ? 'New' : 'Baru', background: '#ffb020', color: '#1a1200' } };
    case 'lower-third': return { label: 'Lower-third', role: 'lower-third',
      props: { text: en ? 'Your name — your role' : 'Namamu — jabatanmu',
        subtitle: en ? 'Extra line of context' : 'Baris konteks tambahan',
        accent: '#ffb020', background: 'rgba(10,10,14,0.85)', color: '#ffffff' } };
    case 'countdown': return { label: en ? 'Countdown' : 'Hitung mundur', role: 'countdown',
      props: { text: en ? 'Starting soon' : 'Segera dimulai', fromSeconds: 5,
        color: '#ffffff', ringColor: '#ffb020', background: 'rgba(10,10,14,0.72)' } };
    case 'progress': return { label: 'Progress', role: 'progress',
      props: { text: en ? 'Progress' : 'Progres', color: '#ffb020',
        trackColor: 'rgba(255,255,255,0.25)', showPercent: true } };
    case 'waveform': return { label: 'Waveform', role: 'waveform',
      props: { text: en ? 'Audio' : 'Audio', color: '#ffb020',
        dimColor: 'rgba(255,255,255,0.28)', bars: 32 } };
    case 'caption': return { label: 'Caption', role: 'caption',
      props: { text: en ? 'Write the spoken line here' : 'Tulis kalimat yang diucapkan di sini',
        color: '#ffffff', highlight: '#ffb020', background: 'rgba(0,0,0,0.78)', fontSize: 0.045 } };
    case 'price': return { label: en ? 'Price badge' : 'Badge harga', role: 'price',
      props: { text: 'Rp99rb', oldText: 'Rp149rb', background: '#dc2626', color: '#ffffff', shape: 'burst' } };
    case 'logo': return { label: 'Logo', role: 'logo',
      props: { text: en ? 'Your Brand' : 'Merekmu', tagline: en ? 'Tagline here' : 'Slogan di sini',
        background: '#ffb020', color: '#1a1200', shape: 'circle' } };
    case 'text':
    default: return { label: en ? 'Animated text' : 'Teks animasi', role: 'custom',
      props: { text: en ? 'Animated headline' : 'Judul beranimasi', role: 'custom',
        fontSize: 0.07, fontWeight: 800, color: '#ffffff', align: 'center',
        uppercase: false, lineHeight: 1.15, effect: 'karaoke', highlight: '#ffb020' } };
  }
}

export function addComponentClip(
  project: FilmProject, kind: ComponentKind, locale: Locale = 'id', atMs?: number,
): FilmClip {
  clipCounter += 1;
  const en = locale === 'en';
  const d = componentDefaults(kind, en);
  const startMs = clamp(Math.round((atMs ?? 1000) / 100) * 100, 0, Math.max(0, project.durationMs - 1000));
  const clip: FilmClip = {
    id: `clip-${kind}-${project.seed}-${clipCounter}`,
    kind, label: d.label, startMs,
    durationMs: Math.min(kind === 'countdown' ? 5000 : 3500, project.durationMs - startMs),
    z: 46, frames: framesFor(d.role),
    animation: anim(500, { opacity: 0 }),
    transitionIn: { kind: 'fade', durationMs: 500, easing: 'easeOutCubic' },
    props: d.props,
  };
  let track = project.tracks.find((t) => t.kind === 'component');
  if (!track) {
    track = { id: 'track-component', kind: 'component', label: en ? 'Components' : 'Komponen', clips: [] };
    project.tracks.push(track);
  }
  track.clips.push(clip);
  return clip;
}

// ---------------------------------------------------------------------
// Transisi, efek, keyframe: operasi model + sampling murni dari waktu.
// ---------------------------------------------------------------------
export function setTransition(
  project: FilmProject, clipId: string, edge: 'in' | 'out',
  kind: TransitionKind, durationMs = 600, easing: EasingName = 'easeOutCubic',
): boolean {
  const found = findClip(project, clipId);
  if (!found) return false;
  const value: ClipTransition | undefined =
    kind === 'none' ? undefined : { kind, durationMs: clamp(durationMs, 100, 3000), easing };
  if (edge === 'in') found.clip.transitionIn = value;
  else found.clip.transitionOut = value;
  return true;
}

export function setEffect(
  project: FilmProject, clipId: string, key: keyof ClipEffects, value: number,
): boolean {
  const found = findClip(project, clipId);
  if (!found) return false;
  const field = EFFECT_FIELDS.find((f) => f.key === key);
  if (!field) return false;
  found.clip.effects = { ...(found.clip.effects ?? {}), [key]: clamp(value, field.min, field.max) };
  return true;
}

export function resolvedEffects(clip: FilmClip): ClipEffects {
  return { ...NEUTRAL_EFFECTS, ...(clip.effects ?? {}) };
}

/** Progres transisi yang sudah dieasing: 1 = klip menetap penuh. */
export function transitionProgress(clip: FilmClip, timeMs: number): { inP: number; outP: number } {
  const local = timeMs - clip.startMs;
  const tin = clip.transitionIn;
  const tout = clip.transitionOut;
  const inP = !tin || tin.durationMs <= 0 ? 1
    : easingValue(tin.easing, clamp(local / tin.durationMs, 0, 1));
  const remaining = clip.durationMs - local;
  const outP = !tout || tout.durationMs <= 0 ? 1
    : easingValue(tout.easing, clamp(remaining / tout.durationMs, 0, 1));
  return { inP, outP };
}

export interface KeyframeSample { x: number; y: number; scale: number; rotateDeg: number; opacity: number }
export const NEUTRAL_KEYFRAME: KeyframeSample = { x: 0, y: 0, scale: 1, rotateDeg: 0, opacity: 1 };

/** Sampel keyframe pada waktu absolut: interpolasi antar keyframe
 *  dengan easing segmen; di luar rentang menahan nilai ujung. */
export function sampleKeyframes(clip: FilmClip, timeMs: number): KeyframeSample {
  const kfs = [...(clip.keyframes ?? [])].sort((a, b) => a.atMs - b.atMs);
  if (!kfs.length) return { ...NEUTRAL_KEYFRAME };
  const local = timeMs - clip.startMs;
  const pick = (k: Keyframe): KeyframeSample =>
    ({ x: k.x, y: k.y, scale: k.scale, rotateDeg: k.rotateDeg, opacity: k.opacity });
  if (local <= kfs[0].atMs) return pick(kfs[0]);
  if (local >= kfs[kfs.length - 1].atMs) return pick(kfs[kfs.length - 1]);
  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i]; const b = kfs[i + 1];
    if (local >= a.atMs && local <= b.atMs) {
      const span = Math.max(1, b.atMs - a.atMs);
      const p = easingValue(a.easing, (local - a.atMs) / span);
      const lerp = (u: number, v: number) => u + (v - u) * p;
      return {
        x: lerp(a.x, b.x), y: lerp(a.y, b.y), scale: lerp(a.scale, b.scale),
        rotateDeg: lerp(a.rotateDeg, b.rotateDeg), opacity: lerp(a.opacity, b.opacity),
      };
    }
  }
  return pick(kfs[kfs.length - 1]);
}

/** Tambah/ganti keyframe pada posisi waktu absolut (snap 50ms).
 *  Nilai awal = sampel saat ini, jadi menambah tidak melompatkan klip. */
export function addKeyframeAt(project: FilmProject, clipId: string, timeMs: number): Keyframe | null {
  const found = findClip(project, clipId);
  if (!found) return null;
  const clip = found.clip;
  const atMs = clamp(Math.round((timeMs - clip.startMs) / 50) * 50, 0, clip.durationMs);
  const sample = sampleKeyframes(clip, clip.startMs + atMs);
  const kf: Keyframe = { atMs, ...sample, easing: 'easeInOutCubic' };
  clip.keyframes = [...(clip.keyframes ?? []).filter((k) => k.atMs !== atMs), kf]
    .sort((a, b) => a.atMs - b.atMs);
  return kf;
}

export function updateKeyframe(
  project: FilmProject, clipId: string, atMs: number, patch: Partial<Keyframe>,
): boolean {
  const found = findClip(project, clipId);
  const kf = found?.clip.keyframes?.find((k) => k.atMs === atMs);
  if (!found || !kf) return false;
  Object.assign(kf, patch);
  kf.atMs = clamp(Math.round(kf.atMs / 50) * 50, 0, found.clip.durationMs);
  kf.x = clamp(kf.x, -0.6, 0.6); kf.y = clamp(kf.y, -0.6, 0.6);
  kf.scale = clamp(kf.scale, 0.2, 3); kf.rotateDeg = clamp(kf.rotateDeg, -180, 180);
  kf.opacity = clamp(kf.opacity, 0, 1);
  found.clip.keyframes!.sort((a, b) => a.atMs - b.atMs);
  return true;
}

export function removeKeyframe(project: FilmProject, clipId: string, atMs: number): boolean {
  const found = findClip(project, clipId);
  if (!found?.clip.keyframes) return false;
  const before = found.clip.keyframes.length;
  found.clip.keyframes = found.clip.keyframes.filter((k) => k.atMs !== atMs);
  return found.clip.keyframes.length !== before;
}

/** Serialisasi proyek: bukti model deklaratif (round-trip JSON). */
export function serializeProject(project: FilmProject): string {
  return JSON.stringify(project);
}
export function parseProject(json: string): FilmProject {
  const parsed = JSON.parse(json) as FilmProject;
  if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.tracks)) {
    throw new Error('schema proyek tidak dikenal');
  }
  return parsed;
}

// ---------------------------------------------------------------------
// Kompositor. Antarmuka ctx minimal agar bisa diuji dengan ctx perekam
// di Node tanpa DOM; CanvasRenderingContext2D asli memenuhinya.
// ---------------------------------------------------------------------
export interface CompositorContext {
  canvas: { width: number; height: number };
  fillStyle: string | CanvasGradient;
  strokeStyle: string | CanvasGradient;
  lineWidth: number;
  lineCap: string;
  globalAlpha: number;
  filter: string;
  shadowColor: string;
  shadowBlur: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(angle: number): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  arc(x: number, y: number, r: number, start: number, end: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { width: number };
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient;
  roundRect(x: number, y: number, w: number, h: number, r: number): void;
  clip(): void;
  drawImage(image: unknown, dx: number, dy: number, dw: number, dh: number): void;
}

export interface DrawableImage { width: number; height: number }

function wrapLines(ctx: CompositorContext, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(trial).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function drawScene(
  ctx: CompositorContext, project: FilmProject, props: SceneProps,
  rect: FrameRect, timeMs: number,
) {
  const { width: W, height: H } = ctx.canvas;
  const g = ctx.createLinearGradient(rect.x * W, rect.y * H, (rect.x + rect.w) * W, (rect.y + rect.h) * H);
  g.addColorStop(0, props.gradient[0]);
  g.addColorStop(1, props.gradient[1]);
  ctx.fillStyle = g;
  ctx.fillRect(rect.x * W, rect.y * H, rect.w * W, rect.h * H);
  // Dekorasi deterministik: posisi dasar dari seed, gerak fungsi waktu.
  const rand = seededRandom(project.seed);
  ctx.fillStyle = props.accent;
  for (let i = 0; i < 7; i++) {
    const bx = rand();
    const by = rand();
    const r = (0.05 + rand() * 0.11) * Math.min(W, H) * 1.6;
    const drift = Math.sin(timeMs / 1400 + i * 1.7) * 0.012;
    const rise = ((by + timeMs / 60000) % 1.15) - 0.07;
    ctx.globalAlpha = 0.1 + (i % 3) * 0.035;
    ctx.beginPath();
    if (props.pattern === 'rings') {
      ctx.arc((bx + drift) * W, rise * H, r, 0, Math.PI * 2);
      ctx.arc((bx + drift) * W, rise * H, r * 0.72, 0, Math.PI * 2);
    } else {
      ctx.arc((bx + drift) * W, rise * H, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawImageClip(
  ctx: CompositorContext, props: ImageProps, rect: FrameRect,
  assets: ReadonlyMap<string, DrawableImage>,
) {
  const { width: W, height: H } = ctx.canvas;
  const x = rect.x * W; const y = rect.y * H; const w = rect.w * W; const h = rect.h * H;
  const radius = props.radius * W;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  const img = props.assetId ? assets.get(props.assetId) : undefined;
  if (img && img.width > 0 && img.height > 0) {
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale; const dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, props.gradient[0]);
    g.addColorStop(1, props.gradient[1]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.min(w, h) * 0.34}px system-ui, sans-serif`;
    ctx.fillText(props.placeholderEmoji, x + w / 2, y + h / 2 - h * 0.09);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `600 ${Math.max(15, W * 0.032)}px system-ui, sans-serif`;
    ctx.fillText(props.placeholderLabel, x + w / 2, y + h / 2 + h * 0.24);
  }
  ctx.restore();
}


function drawTextClip(
  ctx: CompositorContext, props: TextProps, rect: FrameRect,
  localMs: number, durationMs: number,
) {
  const { width: W, height: H } = ctx.canvas;
  const x = rect.x * W; const y = rect.y * H; const w = rect.w * W; const h = rect.h * H;
  const effect = props.effect ?? 'none';
  const progress = clamp(localMs / Math.max(1, durationMs), 0, 1);
  let value = props.uppercase ? props.text.toUpperCase() : props.text;
  if (effect === 'typewriter') {
    const n = Math.floor(clamp(localMs / Math.max(1, durationMs * 0.55), 0, 1) * value.length);
    value = value.slice(0, n) + (n < props.text.length && Math.floor(localMs / 400) % 2 === 0 ? '▌' : '');
  } else if (effect === 'word-by-word') {
    const words = value.split(/\s+/).filter(Boolean);
    const n = Math.ceil(clamp(localMs / Math.max(1, durationMs * 0.6), 0, 1) * words.length);
    value = words.slice(0, Math.max(1, n)).join(' ');
  }
  let size = props.fontSize * W;
  if (effect === 'pop') size *= 1 + 0.05 * Math.sin(localMs / 260);
  for (let step = 0; step < 8; step++) {
    ctx.font = `${props.fontWeight} ${size}px system-ui, sans-serif`;
    const lines = wrapLines(ctx, value, w);
    if (lines.length * size * props.lineHeight <= h || size <= 12) break;
    size *= 0.88;
  }
  ctx.font = `${props.fontWeight} ${size}px system-ui, sans-serif`;
  const lines = wrapLines(ctx, value, w);
  ctx.textBaseline = 'middle';
  const totalH = lines.length * size * props.lineHeight;
  const highlight = props.highlight ?? '#ffb020';
  if (effect === 'karaoke' || effect === 'bounce' || effect === 'wave') {
    // Gambar per kata (karaoke) / per huruf (bounce, wave) agar tiap
    // unit bisa berwarna/bergerak sendiri — tetap fungsi murni waktu.
    const wordsAll = value.split(/\s+/).filter(Boolean);
    const activeWord = Math.floor(progress * wordsAll.length);
    let wordIndex = 0;
    lines.forEach((line, li) => {
      const lineY = y + h / 2 - totalH / 2 + (li + 0.5) * size * props.lineHeight;
      const lineW = ctx.measureText(line).width;
      let cursor = props.align === 'center' ? x + (w - lineW) / 2 : x;
      ctx.textAlign = 'left';
      const words = line.split(' ');
      words.forEach((word, wi) => {
        if (effect === 'karaoke') {
          ctx.fillStyle = wordIndex <= activeWord ? highlight : props.color;
          ctx.fillText(word, cursor, lineY);
          cursor += ctx.measureText(word).width;
        } else {
          ctx.fillStyle = props.color;
          [...word].forEach((ch, ci) => {
            const phase = localMs / 190 + (wordIndex * 3 + ci) * 0.55;
            const dy = effect === 'bounce'
              ? -Math.abs(Math.sin(phase)) * size * 0.16
              : Math.sin(phase) * size * 0.1;
            ctx.fillText(ch, cursor, lineY + dy);
            cursor += ctx.measureText(ch).width;
          });
        }
        wordIndex += 1;
        if (wi < words.length - 1) cursor += ctx.measureText(' ').width;
      });
    });
    return;
  }
  ctx.fillStyle = props.color;
  ctx.textAlign = props.align;
  lines.forEach((line, i) => {
    const lx = props.align === 'center' ? x + w / 2 : x;
    const slide = effect === 'slide-lines'
      ? (i % 2 === 0 ? -1 : 1) * (1 - clamp(localMs / 700, 0, 1)) * w * 0.18
      : 0;
    ctx.fillText(line, lx + slide, y + h / 2 - totalH / 2 + (i + 0.5) * size * props.lineHeight);
  });
}

function drawPill(ctx: CompositorContext, props: PillProps, rect: FrameRect) {
  const { width: W, height: H } = ctx.canvas;
  const x = rect.x * W; const y = rect.y * H; const w = rect.w * W; const h = rect.h * H;
  ctx.fillStyle = props.background;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  let size = Math.min(props.fontSize * W, h * 0.52);
  ctx.font = `${props.fontWeight} ${size}px system-ui, sans-serif`;
  while (ctx.measureText(props.text).width > w * 0.86 && size > 11) {
    size *= 0.9;
    ctx.font = `${props.fontWeight} ${size}px system-ui, sans-serif`;
  }
  ctx.fillStyle = props.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(props.text, x + w / 2, y + h / 2 + 1);
}

// ---------------------------------------------------------------------
// Gambar komponen fase 2. Semua prosedural (vektor Canvas), tanpa aset
// eksternal; gerak hanya fungsi localMs/durationMs/seed.
// ---------------------------------------------------------------------
function rectPx(ctx: CompositorContext, rect: FrameRect) {
  const { width: W, height: H } = ctx.canvas;
  return { x: rect.x * W, y: rect.y * H, w: rect.w * W, h: rect.h * H, W, H };
}

function starPath(ctx: CompositorContext, cx: number, cy: number, r: number, points = 5, inner = 0.48) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * inner;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function heartPath(ctx: CompositorContext, cx: number, cy: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.1, cx - r * 0.72, cy - r * 0.95, cx, cy - r * 0.32);
  ctx.bezierCurveTo(cx + r * 0.72, cy - r * 0.95, cx + r * 1.25, cy + r * 0.1, cx, cy + r * 0.85);
  ctx.closePath();
}

function drawShape(ctx: CompositorContext, props: ShapeProps, rect: FrameRect) {
  const { x, y, w, h, W } = rectPx(ctx, rect);
  const cx = x + w / 2; const cy = y + h / 2;
  const r = Math.min(w, h) / 2;
  ctx.fillStyle = props.fill;
  ctx.strokeStyle = props.stroke;
  ctx.lineWidth = props.strokeWidth;
  switch (props.shape) {
    case 'circle':
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break;
    case 'ring':
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.fill(); break;
    case 'triangle':
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h);
      ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'star':
      starPath(ctx, cx, cy, r); ctx.fill(); ctx.stroke(); break;
    case 'heart':
      heartPath(ctx, cx, cy, r); ctx.fill(); ctx.stroke(); break;
    case 'arrow':
      ctx.beginPath();
      ctx.moveTo(x, cy - h * 0.16); ctx.lineTo(x + w * 0.58, cy - h * 0.16);
      ctx.lineTo(x + w * 0.58, y + h * 0.12); ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w * 0.58, y + h * 0.88); ctx.lineTo(x + w * 0.58, cy + h * 0.16);
      ctx.lineTo(x, cy + h * 0.16); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
    case 'line':
      ctx.strokeStyle = props.fill;
      ctx.lineWidth = Math.max(3, h * 0.14);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + w, cy); ctx.stroke(); break;
    case 'rect':
    default:
      ctx.beginPath(); ctx.roundRect(x, y, w, h, props.radius * W); ctx.fill(); ctx.stroke(); break;
  }
}

function drawIcon(ctx: CompositorContext, icon: StickerIcon, cx: number, cy: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (icon) {
    case 'heart': heartPath(ctx, cx, cy, r); ctx.fill(); break;
    case 'bolt':
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.25, cy - r); ctx.lineTo(cx - r * 0.55, cy + r * 0.15);
      ctx.lineTo(cx - r * 0.02, cy + r * 0.15); ctx.lineTo(cx - r * 0.25, cy + r);
      ctx.lineTo(cx + r * 0.55, cy - r * 0.15); ctx.lineTo(cx + r * 0.02, cy - r * 0.15);
      ctx.closePath(); ctx.fill(); break;
    case 'check':
      ctx.lineWidth = r * 0.34; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.75, cy + r * 0.05); ctx.lineTo(cx - r * 0.2, cy + r * 0.62);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.6); ctx.stroke(); break;
    case 'music':
      ctx.beginPath(); ctx.arc(cx - r * 0.42, cy + r * 0.55, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.5, cy + r * 0.38, r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(cx - r * 0.14, cy - r * 0.85, r * 0.16, r * 1.42);
      ctx.fillRect(cx + r * 0.78, cy - r, r * 0.16, r * 1.42);
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.14, cy - r * 0.85); ctx.lineTo(cx + r * 0.94, cy - r);
      ctx.lineTo(cx + r * 0.94, cy - r * 0.62); ctx.lineTo(cx - r * 0.14, cy - r * 0.47);
      ctx.closePath(); ctx.fill(); break;
    case 'pin':
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.25, r * 0.68, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.48, cy + r * 0.18); ctx.lineTo(cx + r * 0.48, cy + r * 0.18);
      ctx.lineTo(cx, cy + r); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.25, r * 0.3, 0, Math.PI * 2); ctx.fill(); break;
    case 'smile':
      ctx.lineWidth = r * 0.16;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.22, r * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + r * 0.34, cy - r * 0.22, r * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy + r * 0.08, r * 0.48, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(cx - r, cy + r * 0.7); ctx.lineTo(cx - r, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.38, cy + r * 0.05); ctx.lineTo(cx, cy - r * 0.85);
      ctx.lineTo(cx + r * 0.38, cy + r * 0.05); ctx.lineTo(cx + r, cy - r * 0.45);
      ctx.lineTo(cx + r, cy + r * 0.7); ctx.closePath(); ctx.fill(); break;
    case 'leaf':
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy + r * 0.8);
      ctx.quadraticCurveTo(cx - r * 0.85, cy - r * 0.7, cx + r * 0.85, cy - r * 0.85);
      ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.75, cx - r * 0.8, cy + r * 0.8);
      ctx.fill(); break;
    case 'sun':
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68);
        ctx.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98);
        ctx.stroke();
      } break;
    case 'camera':
      ctx.beginPath(); ctx.roundRect(cx - r, cy - r * 0.68, r * 2, r * 1.36, r * 0.22); ctx.fill();
      ctx.fillRect(cx - r * 0.34, cy - r * 0.95, r * 0.68, r * 0.3);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.4, 0, Math.PI * 2); ctx.fill(); break;
    case 'star':
    default:
      starPath(ctx, cx, cy, r); ctx.fill(); break;
  }
}

function fitFont(ctx: CompositorContext, text: string, weight: number, size: number, maxW: number): number {
  let s = size;
  ctx.font = `${weight} ${s}px system-ui, sans-serif`;
  while (ctx.measureText(text).width > maxW && s > 10) {
    s *= 0.92;
    ctx.font = `${weight} ${s}px system-ui, sans-serif`;
  }
  return s;
}

function drawSticker(ctx: CompositorContext, props: StickerProps, rect: FrameRect, localMs: number) {
  const { x, y, w, h } = rectPx(ctx, rect);
  const cx = x + w / 2;
  const bob = Math.sin(localMs / 420) * h * 0.02;
  const r = Math.min(w, h * 0.78) / 2;
  const cy = y + r + bob;
  ctx.fillStyle = props.background;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, r * 0.07);
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); ctx.stroke();
  drawIcon(ctx, props.icon, cx, cy, r * 0.52, props.color);
  if (props.text) {
    ctx.fillStyle = props.background;
    const size = fitFont(ctx, props.text, 800, h * 0.17, w * 0.96);
    const tw = ctx.measureText(props.text).width;
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2 - size * 0.5, y + h - size * 1.5, tw + size, size * 1.5, size * 0.75);
    ctx.fill();
    ctx.fillStyle = props.color;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(props.text, cx, y + h - size * 0.74);
  }
}

function drawLowerThird(ctx: CompositorContext, props: LowerThirdProps, rect: FrameRect) {
  const { x, y, w, h, W } = rectPx(ctx, rect);
  ctx.fillStyle = props.background;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h * 0.16); ctx.fill();
  ctx.fillStyle = props.accent;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(6, W * 0.014), h, h * 0.16); ctx.fill();
  const tx = x + W * 0.04;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = props.color;
  fitFont(ctx, props.text, 800, h * 0.34, w - W * 0.07);
  ctx.fillText(props.text, tx, y + h * (props.subtitle ? 0.34 : 0.5));
  if (props.subtitle) {
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    fitFont(ctx, props.subtitle, 550, h * 0.24, w - W * 0.07);
    ctx.fillText(props.subtitle, tx, y + h * 0.7);
  }
}

function drawCountdown(
  ctx: CompositorContext, props: CountdownProps, rect: FrameRect,
  localMs: number, durationMs: number,
) {
  const { x, y, w, h } = rectPx(ctx, rect);
  const cx = x + w / 2; const cy = y + h * 0.44;
  const r = Math.min(w, h) * 0.36;
  const total = Math.max(1, props.fromSeconds);
  const remain = clamp(total - localMs / 1000, 0, total);
  const frac = remain / total;
  ctx.fillStyle = props.background;
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = r * 0.13;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = props.ringColor;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  const pulse = 1 + 0.06 * (remain % 1);
  ctx.fillStyle = props.color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `850 ${r * 0.95 * pulse}px system-ui, sans-serif`;
  ctx.fillText(String(Math.ceil(remain)), cx, cy + r * 0.04);
  if (props.text) {
    fitFont(ctx, props.text, 700, h * 0.13, w);
    ctx.fillText(props.text, cx, y + h * 0.93);
  }
  void durationMs;
}

function drawProgress(
  ctx: CompositorContext, props: ProgressProps, rect: FrameRect,
  localMs: number, durationMs: number,
) {
  const { x, y, w, h } = rectPx(ctx, rect);
  const frac = easingValue('easeInOutCubic', clamp(localMs / Math.max(1, durationMs), 0, 1));
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  fitFont(ctx, props.text, 700, h * 0.34, w * 0.72);
  ctx.fillText(props.text, x, y + h * 0.24);
  if (props.showPercent) {
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(frac * 100)}%`, x + w, y + h * 0.24);
  }
  const barY = y + h * 0.58; const barH = h * 0.34;
  ctx.fillStyle = props.trackColor;
  ctx.beginPath(); ctx.roundRect(x, barY, w, barH, barH / 2); ctx.fill();
  ctx.fillStyle = props.color;
  ctx.beginPath(); ctx.roundRect(x, barY, Math.max(barH, w * frac), barH, barH / 2); ctx.fill();
}

function drawWaveform(
  ctx: CompositorContext, project: FilmProject, props: WaveformProps, rect: FrameRect,
  localMs: number, durationMs: number, timeMs = localMs,
) {
  const { x, y, w, h } = rectPx(ctx, rect);
  const bars = clamp(Math.round(props.bars), 8, 64);
  const frac = clamp(localMs / Math.max(1, durationMs), 0, 1);
  // Waveform nyata: bila klip audio aktif membawa peaks hasil dekode/
  // sintesis, tinggi bar dan progres mengikuti audio itu persis.
  const audio = audioClips(project).find((c) =>
    isClipActive(c, timeMs) && (c.props as AudioProps).peaks.length >= 8);
  const peaks = audio ? (audio.props as AudioProps).peaks : null;
  const audioFrac = audio
    ? clamp((timeMs - audio.startMs) / Math.max(1, audio.durationMs), 0, 1) : frac;
  const rand = seededRandom(project.seed + 991);
  const seeds = Array.from({ length: bars }, (_, i) => peaks
    ? clamp(peaks[Math.floor((i / bars) * peaks.length)] ?? 0.1, 0.04, 1)
    : 0.35 + rand() * 0.65);
  const labelH = props.text ? h * 0.26 : 0;
  if (props.text) {
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    fitFont(ctx, props.text, 700, h * 0.2, w);
    ctx.fillText(props.text, x, y + labelH / 2);
  }
  const gap = w / bars;
  const bw = Math.max(2, gap * 0.55);
  const midY = y + labelH + (h - labelH) / 2;
  const maxH = (h - labelH) * 0.92;
  for (let i = 0; i < bars; i++) {
    const wave = peaks ? 1 : 0.3 + 0.7 * Math.abs(Math.sin(localMs / 230 + i * 0.85));
    const bh = Math.max(4, maxH * seeds[i] * wave);
    ctx.fillStyle = i / bars <= (peaks ? audioFrac : frac) ? props.color : props.dimColor;
    ctx.beginPath();
    ctx.roundRect(x + i * gap + (gap - bw) / 2, midY - bh / 2, bw, bh, bw / 2);
    ctx.fill();
  }
}

function drawCaption(
  ctx: CompositorContext, props: CaptionProps, rect: FrameRect,
  localMs: number, durationMs: number,
) {
  const { x, y, w, h, W } = rectPx(ctx, rect);
  ctx.fillStyle = props.background;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h * 0.22); ctx.fill();
  const words = props.text.split(/\s+/).filter(Boolean);
  const active = Math.floor(clamp(localMs / Math.max(1, durationMs), 0, 0.999) * words.length);
  let size = props.fontSize * W;
  ctx.font = `750 ${size}px system-ui, sans-serif`;
  let lines = wrapLines(ctx, props.text, w * 0.9);
  while (lines.length * size * 1.18 > h * 0.86 && size > 11) {
    size *= 0.9;
    ctx.font = `750 ${size}px system-ui, sans-serif`;
    lines = wrapLines(ctx, props.text, w * 0.9);
  }
  ctx.textBaseline = 'middle';
  let wordIndex = 0;
  const totalH = lines.length * size * 1.18;
  lines.forEach((line, li) => {
    const lineY = y + h / 2 - totalH / 2 + (li + 0.5) * size * 1.18;
    let cursor = x + (w - ctx.measureText(line).width) / 2;
    ctx.textAlign = 'left';
    line.split(' ').forEach((word, wi, arr) => {
      ctx.fillStyle = wordIndex === active ? props.highlight : props.color;
      ctx.fillText(word, cursor, lineY);
      cursor += ctx.measureText(word).width;
      if (wi < arr.length - 1) cursor += ctx.measureText(' ').width;
      wordIndex += 1;
    });
  });
}

function drawPrice(ctx: CompositorContext, props: PriceProps, rect: FrameRect, localMs: number) {
  const { x, y, w, h } = rectPx(ctx, rect);
  const cx = x + w / 2; const cy = y + h / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(localMs / 600) * 0.05 - 0.08);
  ctx.translate(-cx, -cy);
  ctx.fillStyle = props.background;
  if (props.shape === 'burst') {
    starPath(ctx, cx, cy, Math.min(w, h) / 2, 14, 0.78);
    ctx.fill();
  } else if (props.shape === 'tag') {
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + w * 0.18, y + h); ctx.lineTo(x, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(x + w * 0.16, cy, Math.min(w, h) * 0.055, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.beginPath(); ctx.roundRect(x, y + h * 0.18, w, h * 0.64, h * 0.32); ctx.fill();
  }
  ctx.fillStyle = props.color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (props.oldText) {
    const os = fitFont(ctx, props.oldText, 650, h * 0.17, w * 0.72);
    ctx.fillText(props.oldText, cx, cy - h * 0.2);
    const tw = ctx.measureText(props.oldText).width;
    ctx.strokeStyle = props.color;
    ctx.lineWidth = Math.max(2, os * 0.09);
    ctx.beginPath();
    ctx.moveTo(cx - tw / 2, cy - h * 0.2); ctx.lineTo(cx + tw / 2, cy - h * 0.2);
    ctx.stroke();
  }
  fitFont(ctx, props.text, 850, h * 0.3, w * 0.78);
  ctx.fillText(props.text, cx, cy + (props.oldText ? h * 0.13 : 0));
  ctx.restore();
}

function drawLogo(ctx: CompositorContext, props: LogoProps, rect: FrameRect) {
  const { x, y, w, h } = rectPx(ctx, rect);
  ctx.fillStyle = 'rgba(8,10,14,0.55)';
  ctx.beginPath(); ctx.roundRect(x - h * 0.08, y, w + h * 0.16, h, h * 0.22); ctx.fill();
  const mark = Math.min(h, w * 0.3);
  const cx = x + mark / 2; const cy = y + h / 2;
  ctx.fillStyle = props.background;
  ctx.beginPath();
  if (props.shape === 'circle') ctx.arc(cx, cy, mark / 2, 0, Math.PI * 2);
  else ctx.roundRect(x, cy - mark / 2, mark, mark, mark * 0.24);
  ctx.fill();
  const initials = props.text.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '').join('') || 'L';
  ctx.fillStyle = props.color;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `850 ${mark * (initials.length > 1 ? 0.38 : 0.5)}px system-ui, sans-serif`;
  ctx.fillText(initials, cx, cy + 1);
  const tx = x + mark + w * 0.045;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  fitFont(ctx, props.text, 800, h * 0.36, w - mark - w * 0.06);
  ctx.fillText(props.text, tx, y + h * (props.tagline ? 0.34 : 0.5));
  if (props.tagline) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    fitFont(ctx, props.tagline, 550, h * 0.24, w - mark - w * 0.06);
    ctx.fillText(props.tagline, tx, y + h * 0.72);
  }
}

/** String filter Canvas dari efek klip + blur transisi (deterministik). */
export function effectsFilter(effects: ClipEffects, extraBlurPx = 0): string {
  const parts: string[] = [];
  const blur = effects.blur + extraBlurPx;
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(2)}px)`);
  if (effects.grayscale > 0.01) parts.push(`grayscale(${effects.grayscale.toFixed(3)})`);
  if (effects.sepia > 0.01) parts.push(`sepia(${effects.sepia.toFixed(3)})`);
  if (Math.abs(effects.brightness - 1) > 0.01) parts.push(`brightness(${effects.brightness.toFixed(3)})`);
  if (Math.abs(effects.contrast - 1) > 0.01) parts.push(`contrast(${effects.contrast.toFixed(3)})`);
  if (Math.abs(effects.saturate - 1) > 0.01) parts.push(`saturate(${effects.saturate.toFixed(3)})`);
  return parts.length ? parts.join(' ') : 'none';
}

interface TransitionVisual {
  dx: number; dy: number; scaleMul: number; scaleXMul: number;
  opacityMul: number; blurPx: number;
  clip: { type: 'wipe'; frac: number; fromRight: boolean } | { type: 'circle'; frac: number } | null;
  glitch: number;
}

function applyTransition(
  visual: TransitionVisual, kind: TransitionKind, p: number, sign: 1 | -1,
  W: number, H: number,
): void {
  const q = 1 - clamp(p, 0, 1); // 1 = baru mulai transisi, 0 = menetap
  if (q <= 0 || kind === 'none') return;
  switch (kind) {
    case 'fade': visual.opacityMul *= clamp(p, 0, 1); break;
    case 'slide-left': visual.dx += sign * q * W * 0.55; visual.opacityMul *= 1 - q * 0.35; break;
    case 'slide-right': visual.dx -= sign * q * W * 0.55; visual.opacityMul *= 1 - q * 0.35; break;
    case 'slide-up': visual.dy += sign * q * H * 0.4; visual.opacityMul *= 1 - q * 0.35; break;
    case 'slide-down': visual.dy -= sign * q * H * 0.4; visual.opacityMul *= 1 - q * 0.35; break;
    case 'zoom': visual.scaleMul *= 0.55 + 0.45 * clamp(p, 0, 1); visual.opacityMul *= clamp(p, 0, 1); break;
    case 'wipe-left': visual.clip = { type: 'wipe', frac: clamp(p, 0, 1), fromRight: sign < 0 }; break;
    case 'wipe-right': visual.clip = { type: 'wipe', frac: clamp(p, 0, 1), fromRight: sign > 0 }; break;
    case 'blur': visual.blurPx += q * 22; visual.opacityMul *= 1 - q * 0.45; break;
    case 'glitch': visual.glitch = Math.max(visual.glitch, q); break;
    case 'flip': visual.scaleXMul *= Math.cos(q * Math.PI); break;
    case 'circle': visual.clip = { type: 'circle', frac: clamp(p, 0, 1) }; break;
    default: break;
  }
}

/**
 * Gambar satu frame. Fungsi murni dari (project, timeMs, assets):
 * tanpa wall clock, tanpa random tak berbenih. Kanvas diasumsikan
 * sudah berukuran ASPECT_DIMENSIONS[project.aspect] oleh pemanggil.
 * Transisi, efek, dan keyframe semuanya disampel dari waktu yang sama,
 * jadi scrub bolak-balik dan ekspor nanti menghasilkan frame identik.
 */
export function renderFrame(
  ctx: CompositorContext,
  project: FilmProject,
  timeMs: number,
  assets: ReadonlyMap<string, DrawableImage> = new Map(),
): void {
  const t = clamp(timeMs, 0, project.durationMs);
  const { width: W, height: H } = ctx.canvas;
  ctx.globalAlpha = 1;
  ctx.filter = 'none';
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  const clips = allClips(project)
    .map(({ clip }) => clip)
    .filter((clip) => clip.kind !== 'audio' && isClipActive(clip, t))
    .sort((a, b) => a.z - b.z || a.startMs - b.startMs);
  for (const clip of clips) {
    const p = clipProgress(clip, t);
    if (p <= 0 && clip.kind !== 'scene') continue;
    const rect = clip.frames[project.aspect];
    const localMs = t - clip.startMs;
    const from = clip.animation.from;
    const kf = sampleKeyframes(clip, t);
    const effects = resolvedEffects(clip);
    const { inP, outP } = transitionProgress(clip, t);
    const visual: TransitionVisual = {
      dx: 0, dy: 0, scaleMul: 1, scaleXMul: 1, opacityMul: 1,
      blurPx: 0, clip: null, glitch: 0,
    };
    if (clip.transitionIn) applyTransition(visual, clip.transitionIn.kind, inP, 1, W, H);
    if (clip.transitionOut) applyTransition(visual, clip.transitionOut.kind, outP, -1, W, H);
    if (visual.glitch > 0) {
      // Glitch deterministik: bucket frame 50ms + seed proyek + id klip.
      const bucket = Math.floor(t / 50);
      const rand = seededRandom(project.seed + bucket * 131 + clip.id.length * 17);
      visual.dx += (rand() - 0.5) * W * 0.05 * visual.glitch;
      visual.dy += (rand() - 0.5) * H * 0.012 * visual.glitch;
    }
    const opacity = (from.opacity + (1 - from.opacity) * clamp(p, 0, 1))
      * kf.opacity * visual.opacityMul;
    const scale = (from.scale + (1 - from.scale) * p) * kf.scale * visual.scaleMul;
    const ty = from.translateY * (1 - clamp(p, 0, 1)) * H + kf.y * H + visual.dy;
    const tx = kf.x * W + visual.dx;
    const rot = ((from.rotateDeg * (1 - clamp(p, 0, 1)) + kf.rotateDeg) * Math.PI) / 180;
    const cx = (rect.x + rect.w / 2) * W;
    const cy = (rect.y + rect.h / 2) * H;
    ctx.save();
    ctx.globalAlpha = clamp(opacity, 0, 1);
    ctx.filter = effectsFilter(effects, visual.blurPx);
    if (effects.glow > 0.01) {
      ctx.shadowColor = 'rgba(255,214,120,0.9)';
      ctx.shadowBlur = effects.glow * 42;
    }
    if (visual.clip?.type === 'wipe') {
      ctx.beginPath();
      const cw = rect.w * W * visual.clip.frac;
      const clipX = visual.clip.fromRight ? (rect.x + rect.w) * W - cw : rect.x * W;
      ctx.roundRect(clipX, rect.y * H, cw, rect.h * H, 0);
      ctx.clip();
    } else if (visual.clip?.type === 'circle') {
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, visual.clip.frac * Math.hypot(rect.w * W, rect.h * H) / 2), 0, Math.PI * 2);
      ctx.clip();
    }
    ctx.translate(cx + tx, cy + ty);
    if (rot) ctx.rotate(rot);
    const sx = scale * visual.scaleXMul;
    if (sx !== 1 || scale !== 1) ctx.scale(sx === 0 ? 0.001 : sx, scale);
    ctx.translate(-cx, -cy);
    switch (clip.kind) {
      case 'scene': drawScene(ctx, project, clip.props as SceneProps, rect, t); break;
      case 'image': drawImageClip(ctx, clip.props as ImageProps, rect, assets); break;
      case 'text': drawTextClip(ctx, clip.props as TextProps, rect, localMs, clip.durationMs); break;
      case 'badge':
      case 'cta': drawPill(ctx, clip.props as PillProps, rect); break;
      case 'shape': drawShape(ctx, clip.props as ShapeProps, rect); break;
      case 'sticker': drawSticker(ctx, clip.props as StickerProps, rect, localMs); break;
      case 'lower-third': drawLowerThird(ctx, clip.props as LowerThirdProps, rect); break;
      case 'countdown': drawCountdown(ctx, clip.props as CountdownProps, rect, localMs, clip.durationMs); break;
      case 'progress': drawProgress(ctx, clip.props as ProgressProps, rect, localMs, clip.durationMs); break;
      case 'waveform': drawWaveform(ctx, project, clip.props as WaveformProps, rect, localMs, clip.durationMs, t); break;
      case 'caption': drawCaption(ctx, clip.props as CaptionProps, rect, localMs, clip.durationMs); break;
      case 'price': drawPrice(ctx, clip.props as PriceProps, rect, localMs); break;
      case 'logo': drawLogo(ctx, clip.props as LogoProps, rect); break;
    }
    ctx.restore();
    // Overlay efek per klip: vignette + grain, di atas gambar klip.
    if (effects.vignette > 0.01 || effects.grain > 0.01) {
      const { x, y, w, h } = rectPx(ctx, rect);
      ctx.save();
      ctx.globalAlpha = clamp(opacity, 0, 1);
      if (effects.vignette > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.32, cx, cy, Math.max(w, h) * 0.72);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, `rgba(0,0,0,${(effects.vignette * 0.72).toFixed(3)})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
      }
      if (effects.grain > 0.01) {
        const rand = seededRandom(project.seed + Math.floor(t / 40) * 733 + clip.id.length);
        const dots = Math.round(150 * effects.grain);
        for (let i = 0; i < dots; i++) {
          const gx = x + rand() * w;
          const gy = y + rand() * h;
          ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
          ctx.fillRect(gx, gy, 2, 2);
        }
      }
      ctx.restore();
    }
    if (visual.glitch > 0.05) {
      // Irisan RGB glitch deterministik di atas frame klip.
      const rand = seededRandom(project.seed + Math.floor(t / 50) * 397 + 7);
      ctx.save();
      ctx.globalAlpha = 0.32 * visual.glitch;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#22d3ee' : '#f43f5e';
        const gy = rect.y * H + rand() * rect.h * H;
        ctx.fillRect(rect.x * W + (rand() - 0.5) * W * 0.04, gy, rect.w * W, 3 + rand() * 7);
      }
      ctx.restore();
    }
  }
  // Fade keluar 450ms terakhir, fungsi waktu murni.
  const fadeStart = project.durationMs - 450;
  if (t > fadeStart) {
    ctx.globalAlpha = clamp((t - fadeStart) / 450, 0, 1) * 0.85;
    ctx.filter = 'none';
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}
