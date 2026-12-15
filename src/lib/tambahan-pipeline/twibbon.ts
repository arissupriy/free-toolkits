// twibbon (TAM-1, spec §5.1.5): geometri komposit foto di dalam
// frame PNG transparan. Tanpa tautan kampanye bersama (butuh
// server) — panitia membagikan berkas frame-nya sendiri; frame
// bawaan di sini generik buatan sendiri, bukan template acara.

export interface RasioTwibbon {
  id: string;
  label: string;
  w: number;
  h: number;
  guna: string;
}

export const RASIO_TWIBBON: RasioTwibbon[] = [
  { id: '1-1', label: '1:1', w: 1080, h: 1080, guna: 'Feed persegi' },
  { id: '4-5', label: '4:5', w: 1080, h: 1350, guna: 'Feed potret' },
  { id: '9-16', label: '9:16', w: 1080, h: 1920, guna: 'Story / reels' },
];

export interface TransformFoto {
  /** Pengali zoom terhadap skala "cover" (1 = menutupi kanvas). */
  zoom: number;
  /** Geser pusat foto, pecahan lebar/tinggi kanvas (-0.5..0.5). */
  dx: number;
  dy: number;
  /** Rotasi derajat. */
  putar: number;
}

export const TRANSFORM_AWAL: TransformFoto = { zoom: 1, dx: 0, dy: 0, putar: 0 };

export function jepitTransform(t: TransformFoto): TransformFoto {
  const jepit = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 0));
  return {
    zoom: jepit(t.zoom, 0.4, 4),
    dx: jepit(t.dx, -0.6, 0.6),
    dy: jepit(t.dy, -0.6, 0.6),
    putar: jepit(t.putar, -45, 45),
  };
}

/** Ukuran gambar foto di kanvas pada skala cover × zoom. */
export function ukuranFotoDiKanvas(fotoW: number, fotoH: number,
  kanvasW: number, kanvasH: number, zoom: number): { w: number; h: number } {
  const skala = Math.max(kanvasW / fotoW, kanvasH / fotoH) * zoom;
  return { w: fotoW * skala, h: fotoH * skala };
}

/** Foto lebih kecil dari kanvas ekspor = hasil akan pecah. */
export function fotoTerlaluKecil(fotoW: number, fotoH: number,
  kanvasW: number, kanvasH: number): boolean {
  return fotoW < kanvasW || fotoH < kanvasH;
}

/**
 * Frame wajib punya area transparan (tempat foto terlihat).
 * alpha: sampel kanal alpha 0..255. Kembalikan pecahan piksel
 * (hampir) transparan; 0 = frame buram penuh, ditolak UI.
 */
export function pecahanTransparan(alpha: ArrayLike<number>): number {
  if (alpha.length === 0) return 0;
  let tembus = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i] < 250) tembus++;
  return tembus / alpha.length;
}

export const FRAME_BAWAAN = [
  { id: 'sudut', nama: 'Sudut Gradien' },
  { id: 'lingkaran', nama: 'Lingkaran' },
  { id: 'pita', nama: 'Pita Bawah' },
] as const;

export type FrameBawaanId = typeof FRAME_BAWAAN[number]['id'];
