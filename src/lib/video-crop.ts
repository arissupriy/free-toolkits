// video-crop-mute-rotate (Wave C2): geometri murni crop/putar/skala.
// Crop dinyatakan sebagai fraksi 0..1 dari bingkai SETELAH rotasi
// (mediabunny menerapkan rotate lalu crop), sehingga overlay di
// pratinjau terputar memetakan langsung ke piksel keluaran.

export interface FraksiCrop { x: number; y: number; w: number; h: number }
export type Rotasi = 0 | 90 | 180 | 270;

export const CROP_PENUH: FraksiCrop = { x: 0, y: 0, w: 1, h: 1 };

/** Dimensi bingkai sesudah rotasi. */
export function dimensiTerputar(lebar: number, tinggi: number, rotasi: Rotasi):
  { lebar: number; tinggi: number } {
  return rotasi === 90 || rotasi === 270
    ? { lebar: tinggi, tinggi: lebar }
    : { lebar, tinggi };
}

const jepit = (v: number, min: number, maks: number) => Math.min(maks, Math.max(min, v));

/** Jepit fraksi crop ke dalam bingkai, ukuran minimum 5% tiap sisi. */
export function jepitCrop(c: FraksiCrop): FraksiCrop {
  const w = jepit(c.w, 0.05, 1);
  const h = jepit(c.h, 0.05, 1);
  return {
    x: jepit(c.x, 0, 1 - w),
    y: jepit(c.y, 0, 1 - h),
    w, h,
  };
}

/**
 * Crop tengah terbesar dengan rasio aspek target (mis. 9:16 untuk
 * story) di dalam bingkai terputar berasio `rasioBingkai` (lebar/tinggi).
 */
export function cropRasio(rasioBingkai: number, rasioTarget: number): FraksiCrop {
  if (!(rasioBingkai > 0) || !(rasioTarget > 0)) return { ...CROP_PENUH };
  if (rasioTarget >= rasioBingkai) {
    const h = rasioBingkai / rasioTarget;
    return jepitCrop({ x: 0, y: (1 - h) / 2, w: 1, h });
  }
  const w = rasioTarget / rasioBingkai;
  return jepitCrop({ x: (1 - w) / 2, y: 0, w, h: 1 });
}

/** Persegi crop dalam piksel bingkai terputar (untuk mediabunny). */
export function cropPiksel(c: FraksiCrop, lebar: number, tinggi: number):
  { left: number; top: number; width: number; height: number } {
  const j = jepitCrop(c);
  const left = Math.round(j.x * lebar);
  const top = Math.round(j.y * tinggi);
  const width = Math.max(2, Math.min(lebar - left, Math.round(j.w * lebar)));
  const height = Math.max(2, Math.min(tinggi - top, Math.round(j.h * tinggi)));
  return { left, top, width, height };
}

/**
 * Dimensi keluaran: crop diskalakan `skala` (0,25–1), dibulatkan ke
 * bilangan genap (syarat umum encoder H.264/VP9), minimum 16px.
 */
export function dimensiKeluaran(
  cropLebar: number, cropTinggi: number, skala: number,
): { lebar: number; tinggi: number } {
  const genap = (v: number) => Math.max(16, Math.round(v / 2) * 2);
  const s = jepit(skala, 0.1, 1);
  return { lebar: genap(cropLebar * s), tinggi: genap(cropTinggi * s) };
}
