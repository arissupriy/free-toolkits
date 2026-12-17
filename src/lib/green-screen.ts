// green-screen (Wave E): chroma-key + ekstraksi tanda tangan murni.

export interface OpsiChroma {
  kunci: [number, number, number];
  /** Jarak warna penuh transparan di bawah ini (0..441). */
  toleransi: number;
  /** Lebar transisi alpha sesudah toleransi. */
  kelembutan: number;
  /** 0..1 kekuatan menekan spill warna kunci di tepi. */
  spill: number;
}
export function chromaKey(data: Uint8ClampedArray, o: OpsiChroma): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  const [kr, kg, kb] = o.kunci;
  const dominan = kg >= kr && kg >= kb ? 1 : kr >= kb ? 0 : 2;
  for (let i = 0; i < out.length; i += 4) {
    const dr = out[i] - kr, dg = out[i + 1] - kg, db = out[i + 2] - kb;
    const jarak = Math.sqrt(dr * dr + dg * dg + db * db);
    let alpha = 1;
    if (jarak <= o.toleransi) alpha = 0;
    else if (jarak < o.toleransi + o.kelembutan) alpha = (jarak - o.toleransi) / Math.max(1, o.kelembutan);
    out[i + 3] = Math.round(out[i + 3] * alpha);
    // Spill suppression: kanal dominan kunci tidak boleh melebihi
    // kanal terbesar lainnya (dikalikan kekuatan spill).
    if (alpha > 0 && o.spill > 0) {
      const lain = [0, 1, 2].filter((c) => c !== dominan);
      const batas = Math.max(out[i + lain[0]], out[i + lain[1]]);
      if (out[i + dominan] > batas) {
        out[i + dominan] = Math.round(out[i + dominan] - (out[i + dominan] - batas) * o.spill);
      }
    }
  }
  return out;
}

export interface OpsiTandaTangan {
  /** Luminansi di bawah ini = tinta penuh (0..255). */
  ambang: number;
  kelembutan: number;
  tinta: [number, number, number];
  /** true bila tinta terang di kertas gelap. */
  balik: boolean;
}
export function ekstrakTandaTangan(data: Uint8ClampedArray, o: OpsiTandaTangan): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    const nilai = o.balik ? 255 - lum : lum;
    let alpha: number;
    if (nilai <= o.ambang) alpha = 1;
    else if (nilai >= o.ambang + o.kelembutan) alpha = 0;
    else alpha = 1 - (nilai - o.ambang) / Math.max(1, o.kelembutan);
    out[i] = o.tinta[0]; out[i + 1] = o.tinta[1]; out[i + 2] = o.tinta[2];
    out[i + 3] = Math.round(255 * alpha * (data[i + 3] / 255));
  }
  return out;
}

/** Kotak pembatas piksel alpha>8; null bila kosong. */
export function kotakIsi(
  data: Uint8ClampedArray, lebar: number, tinggi: number, margin = 12,
): { x: number; y: number; w: number; h: number } | null {
  let x0 = lebar, y0 = tinggi, x1 = -1, y1 = -1;
  for (let y = 0; y < tinggi; y++) {
    for (let x = 0; x < lebar; x++) {
      if (data[(y * lebar + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  x0 = Math.max(0, x0 - margin); y0 = Math.max(0, y0 - margin);
  x1 = Math.min(lebar - 1, x1 + margin); y1 = Math.min(tinggi - 1, y1 + margin);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function persenTransparan(data: Uint8ClampedArray): number {
  let n = 0, total = data.length / 4;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 128) n++;
  return total ? (n / total) * 100 : 0;
}
export function hexKeRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 200, 0];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
