// RETRO-14: model murni sisa gambar B-1. Presentasi + worker rotator
// memakai rumus yang sama agar readout tidak pernah berbohong terhadap
// keluaran mesin (kontrak opsi engine tidak berubah).

export interface Dims { w: number; h: number }

/** Dimensi target resize per berkas: 0 = otomatis menjaga rasio berkas itu
 *  sendiri (batch dengan rasio berbeda menghasilkan tinggi berbeda). */
export function targetDimsFor(dims: Dims | null, width: number, height: number): Dims | null {
  if (!dims) return null;
  if (width > 0 && height > 0) return { w: width, h: height };
  if (width > 0) return { w: width, h: Math.max(1, Math.round((dims.h * width) / dims.w)) };
  if (height > 0) return { w: Math.max(1, Math.round((dims.w * height) / dims.h)), h: height };
  return { ...dims };
}

/** Sudut dinormalkan ke (-180, 180] agar slider bebas dan ketuk-putar
 *  relatif selalu mendarat di rentang yang sama. */
export function wrapAngle(angle: number): number {
  let a = ((angle % 360) + 360) % 360;
  if (a > 180) a -= 360;
  return a;
}

/** Kotak pembatas hasil rotasi: sudut siku menukar sisi persis, sudut bebas
 *  memperluas kanvas agar sudut gambar tidak terpotong. */
export function rotatedDims(w: number, h: number, angleDeg: number): Dims {
  const a = Math.abs(wrapAngle(angleDeg));
  if (a === 0 || a === 180) return { w, h };
  if (a === 90) return { w: h, h: w };
  const rad = (a * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    w: Math.max(1, Math.round(w * cos + h * sin)),
    h: Math.max(1, Math.round(w * sin + h * cos)),
  };
}
