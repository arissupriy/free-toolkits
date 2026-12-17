// efek-gambar-suite (Wave D): transformasi piksel murni 10 efek
// artistik dalam satu studio (bukan slug per efek). Beda dari
// image-filters (adjust brightness/contrast/dll): di sini duotone,
// halftone, sketch, edge Sobel, posterize, threshold, emboss,
// solarize, grain, vignette. Semua fungsi menerima RGBA + w/h dan
// mengembalikan RGBA baru; intensitas 0..100 mencampur dengan asli.
export type EfekId = 'duotone' | 'halftone' | 'sketch' | 'edge' | 'posterize' | 'threshold' | 'emboss' | 'solarize' | 'grain' | 'vignette';
export const DAFTAR_EFEK: Array<{ id: EfekId; label: string; catatan: string }> = [
  { id: 'duotone', label: 'Duotone', catatan: 'Petakan terang-gelap ke dua warna pilihanmu.' },
  { id: 'halftone', label: 'Halftone', catatan: 'Titik-titik cetak koran; atur ukuran titik.' },
  { id: 'sketch', label: 'Sketsa', catatan: 'Pensil di kertas dari tepi + inversi blur.' },
  { id: 'edge', label: 'Edge Sobel', catatan: 'Garis tepi menyala di latar gelap.' },
  { id: 'posterize', label: 'Posterize', catatan: 'Kuantisasi warna jadi bidang datar.' },
  { id: 'threshold', label: 'Threshold', catatan: 'Hitam-putih tegas di ambang pilihan.' },
  { id: 'emboss', label: 'Emboss', catatan: 'Relief timbul dari konvolusi arah cahaya.' },
  { id: 'solarize', label: 'Solarize', catatan: 'Balik nada di atas ambang (efek kamar gelap).' },
  { id: 'grain', label: 'Grain Film', catatan: 'Butiran acak ber-seed, bisa diulang persis.' },
  { id: 'vignette', label: 'Vignette', catatan: 'Gelapkan sudut, fokus ke tengah.' },
];
export interface OpsiEfek {
  intensitas: number; // 0..100
  warnaGelap: [number, number, number];
  warnaTerang: [number, number, number];
  ukuranTitik: number; // halftone 4..24
  ambang: number; // threshold/solarize 0..255
  level: number; // posterize 2..12
  seed: number; // grain
}
export const OPSI_BAWAAN: OpsiEfek = {
  intensitas: 100, warnaGelap: [30, 27, 75], warnaTerang: [254, 215, 170],
  ukuranTitik: 10, ambang: 128, level: 5, seed: 42,
};
const luma = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
function campur(asli: Uint8ClampedArray, hasil: Uint8ClampedArray, intensitas: number): Uint8ClampedArray {
  const t = Math.min(100, Math.max(0, intensitas)) / 100;
  if (t >= 1) return hasil;
  const out = new Uint8ClampedArray(asli.length);
  for (let i = 0; i < asli.length; i += 4) {
    for (let k = 0; k < 3; k++) out[i + k] = asli[i + k] + (hasil[i + k] - asli[i + k]) * t;
    out[i + 3] = asli[i + 3];
  }
  return out;
}
function abu(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) g[p] = luma(data, p * 4);
  return g;
}
export function terapkanEfek(efek: EfekId, data: Uint8ClampedArray, w: number, h: number, opsi: OpsiEfek): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  const g = abu(data, w, h);
  const set = (p: number, r: number, gg: number, b: number) => {
    out[p * 4] = r; out[p * 4 + 1] = gg; out[p * 4 + 2] = b; out[p * 4 + 3] = data[p * 4 + 3];
  };
  switch (efek) {
    case 'duotone': {
      const [dr, dg, db] = opsi.warnaGelap, [tr, tg, tb] = opsi.warnaTerang;
      for (let p = 0; p < w * h; p++) { const t = g[p] / 255; set(p, dr + (tr - dr) * t, dg + (tg - dg) * t, db + (tb - db) * t); }
      break;
    }
    case 'posterize': {
      const level = Math.max(2, opsi.level);
      const langkah = 255 / (level - 1);
      for (let i = 0; i < data.length; i += 4) {
        out[i] = Math.round(data[i] / langkah) * langkah;
        out[i + 1] = Math.round(data[i + 1] / langkah) * langkah;
        out[i + 2] = Math.round(data[i + 2] / langkah) * langkah;
        out[i + 3] = data[i + 3];
      }
      break;
    }
    case 'threshold':
      for (let p = 0; p < w * h; p++) { const v = g[p] >= opsi.ambang ? 255 : 0; set(p, v, v, v); }
      break;
    case 'solarize':
      for (let i = 0; i < data.length; i += 4) {
        for (let k = 0; k < 3; k++) out[i + k] = data[i + k] > opsi.ambang ? 255 - data[i + k] : data[i + k];
        out[i + 3] = data[i + 3];
      }
      break;
    case 'edge': case 'sketch': case 'emboss': {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1);
        const ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
        if (efek === 'emboss') {
          const v = 128 + (g[ym * w + xm] + g[ym * w + x] * 2 + g[ym * w + xp]
            - g[yp * w + xm] - g[yp * w + x] * 2 - g[yp * w + xp]) / 4
            + (g[y * w + xm] - g[y * w + xp]);
          set(p, v, v, v);
        } else {
          const gx = -g[ym * w + xm] - 2 * g[y * w + xm] - g[yp * w + xm]
            + g[ym * w + xp] + 2 * g[y * w + xp] + g[yp * w + xp];
          const gy = -g[ym * w + xm] - 2 * g[ym * w + x] - g[ym * w + xp]
            + g[yp * w + xm] + 2 * g[yp * w + x] + g[yp * w + xp];
          const mag = Math.min(255, Math.hypot(gx, gy));
          if (efek === 'edge') set(p, mag, mag * 0.85, mag * 0.6);
          else { const v = 255 - mag * 1.6; set(p, v, v * 0.99, v * 0.96); }
        }
      }
      break;
    }
    case 'halftone': {
      const sel = Math.max(3, opsi.ukuranTitik);
      for (let cy = 0; cy < h; cy += sel) for (let cx = 0; cx < w; cx += sel) {
        let jumlah = 0, n = 0;
        for (let y = cy; y < Math.min(h, cy + sel); y++) for (let x = cx; x < Math.min(w, cx + sel); x++) { jumlah += g[y * w + x]; n++; }
        const gelap = 1 - (jumlah / n) / 255;
        const radius = (sel / 2) * Math.sqrt(gelap);
        const px = cx + sel / 2, py = cy + sel / 2;
        for (let y = cy; y < Math.min(h, cy + sel); y++) for (let x = cx; x < Math.min(w, cx + sel); x++) {
          const dalam = Math.hypot(x + 0.5 - px, y + 0.5 - py) <= radius;
          set(y * w + x, dalam ? 20 : 248, dalam ? 20 : 246, dalam ? 24 : 240);
        }
      }
      break;
    }
    case 'grain': {
      let s = opsi.seed >>> 0 || 1;
      const acak = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
      for (let i = 0; i < data.length; i += 4) {
        const n = (acak() - 0.5) * 110;
        out[i] = data[i] + n; out[i + 1] = data[i + 1] + n; out[i + 2] = data[i + 2] + n; out[i + 3] = data[i + 3];
      }
      break;
    }
    case 'vignette': {
      const cx = w / 2, cy = h / 2, maks = Math.hypot(cx, cy);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const d = Math.hypot(x - cx, y - cy) / maks;
        const faktor = 1 - Math.max(0, d - 0.45) * 1.15;
        set(p, data[p * 4] * faktor, data[p * 4 + 1] * faktor, data[p * 4 + 2] * faktor);
      }
      break;
    }
  }
  return campur(data, out, opsi.intensitas);
}
export function hexKeRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 0, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
