// Jalur piksel mode gambar #100 (DSG-2, adendum DSG-2-B di plan 07):
// pemrosesan berjalan di Worker khusus (cvd-image-worker.ts) memakai modul
// ini; UI tidak pernah membeku dan progres dilaporkan per potongan baris.
//
// Kejujuran metode: untuk protan/deutan/tritan, matriks 3×3 di sini
// DIEKSTRAK dari filter Machado culori yang sebenarnya — filter diterapkan
// ke vektor basis RGB dan kolom hasilnya menjadi matriks. Filter culori
// terbukti linear persis di RGB (residu uji linearitas ~1e-16, hitam→
// hitam), jadi penerapan matriks ADALAH filter itu, bukan penulisan ulang
// (kesetaraan dikunci tes Node terhadap simulateCvd per piksel).
// Akromatopsia memakai bobot luminansi WCAG yang sama dengan
// simulateAchromatopsia (vision.ts) pada kanal linear sRGB — fungsi alih
// piecewise sRGB adalah definisi standar ruangnya, bukan rumus warna baru.
import { simulateCvd, simulateAchromatopsia, visionToRgb, type VisionSimType } from './vision.ts';
import type { Color } from './color.ts';

export type { VisionSimType };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Matriks 3×3 (baris-mayor, atas kanal sRGB terkodekan) untuk tipe Machado
 * pada severity tertentu — diekstrak dari filter culori. null untuk
 * 'achroma' (jalurnya bukan matriks di ruang terkodekan).
 */
export function cvdMatrix(type: VisionSimType, severity: number): number[] | null {
  if (type === 'achroma') return null;
  const basis: Color[] = [
    { mode: 'rgb', r: 1, g: 0, b: 0 },
    { mode: 'rgb', r: 0, g: 1, b: 0 },
    { mode: 'rgb', r: 0, g: 0, b: 1 },
  ];
  const cols = basis.map((b) => {
    const out = visionToRgb(simulateCvd(b, type, severity)) as { r?: number; g?: number; b?: number };
    return [out.r ?? 0, out.g ?? 0, out.b ?? 0];
  });
  // Baris-mayor: out.r = m0*r + m1*g + m2*b, dst.
  return [
    cols[0][0], cols[1][0], cols[2][0],
    cols[0][1], cols[1][1], cols[2][1],
    cols[0][2], cols[1][2], cols[2][2],
  ];
}

// Bobot luminansi relatif WCAG (sama dengan wcagLuminance culori:
// luminansi merah murni terbukti 0,2126) untuk jalur akromatopsia.
const LUM_W = [0.2126, 0.7152, 0.0722] as const;

const srgbToLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const linearToSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

/** Abu-abu akromatopsia untuk satu piksel sRGB terkodekan (0..1) → 0..1. */
export function achromaChannel(r: number, g: number, b: number): number {
  const lum = LUM_W[0] * srgbToLinear(r) + LUM_W[1] * srgbToLinear(g) + LUM_W[2] * srgbToLinear(b);
  return clamp01(linearToSrgb(lum));
}

/**
 * Terapkan simulasi ke buffer piksel RGBA (Uint8ClampedArray) pada rentang
 * baris [rowStart, rowEnd). Memutasi buffer di tempat; alpha tidak disentuh.
 * Dipakai worker per potongan dan tes Node per piksel contoh.
 */
export function applyVisionToPixels(
  data: Uint8ClampedArray,
  width: number,
  rowStart: number,
  rowEnd: number,
  type: VisionSimType,
  severity: number,
): void {
  const m = cvdMatrix(type, severity);
  const start = rowStart * width * 4;
  const end = rowEnd * width * 4;
  if (m) {
    for (let i = start; i < end; i += 4) {
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      data[i] = Math.round(clamp01(m[0] * r + m[1] * g + m[2] * b) * 255);
      data[i + 1] = Math.round(clamp01(m[3] * r + m[4] * g + m[5] * b) * 255);
      data[i + 2] = Math.round(clamp01(m[6] * r + m[7] * g + m[8] * b) * 255);
    }
  } else {
    for (let i = start; i < end; i += 4) {
      const gray = achromaChannel(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255);
      const v = Math.round(gray * 255);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
  }
}

/** Referensi lambat per piksel (dipakai tes untuk membuktikan jalur cepat). */
export function simulatePixelReference(r: number, g: number, b: number, type: VisionSimType, severity: number): [number, number, number] {
  const color: Color = { mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 };
  const out = visionToRgb(type === 'achroma' ? simulateAchromatopsia(color) : simulateCvd(color, type, severity)) as { r?: number; g?: number; b?: number };
  return [
    Math.round(clamp01(out.r ?? 0) * 255),
    Math.round(clamp01(out.g ?? 0) * 255),
    Math.round(clamp01(out.b ?? 0) * 255),
  ];
}
