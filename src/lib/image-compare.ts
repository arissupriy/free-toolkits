// image-compare (Wave D): statistik perbedaan per piksel murni —
// persen piksel berubah (ambang), rerata selisih absolut, MSE/PSNR,
// dan peta diff RGBA. Komponen menyamakan dimensi ke kanvas bersama.
export interface StatistikDiff {
  totalPiksel: number; berubah: number; persenBerubah: number;
  rerataSelisih: number; mse: number; psnr: number; // psnr Infinity bila identik
  maksSelisih: number;
}
export function statistikDiff(a: Uint8ClampedArray, b: Uint8ClampedArray, ambang = 16): StatistikDiff {
  const total = Math.min(a.length, b.length) / 4;
  let berubah = 0, jumlahSelisih = 0, jumlahKuadrat = 0, maks = 0;
  for (let i = 0; i < total * 4; i += 4) {
    let dMaks = 0;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(a[i + k] - b[i + k]);
      jumlahSelisih += d; jumlahKuadrat += d * d;
      if (d > dMaks) dMaks = d;
    }
    if (dMaks > maks) maks = dMaks;
    if (dMaks > ambang) berubah++;
  }
  const mse = total ? jumlahKuadrat / (total * 3) : 0;
  return {
    totalPiksel: total, berubah,
    persenBerubah: total ? (berubah / total) * 100 : 0,
    rerataSelisih: total ? jumlahSelisih / (total * 3) : 0,
    mse, psnr: mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse),
    maksSelisih: maks,
  };
}
/** Peta diff: merah = berubah besar, kuning = kecil, gelap = sama. */
export function petaDiff(a: Uint8ClampedArray, b: Uint8ClampedArray, penguat = 3): Uint8ClampedArray {
  const out = new Uint8ClampedArray(Math.min(a.length, b.length));
  for (let i = 0; i < out.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
    const v = Math.min(255, d * penguat);
    if (d <= 4) { const g = Math.round((a[i] + a[i + 1] + a[i + 2]) / 3 * 0.25); out[i] = g; out[i + 1] = g; out[i + 2] = g; }
    else if (d <= 48) { out[i] = v; out[i + 1] = Math.round(v * 0.75); out[i + 2] = 0; }
    else { out[i] = 255; out[i + 1] = Math.max(0, 160 - d); out[i + 2] = 40; }
    out[i + 3] = 255;
  }
  return out;
}
export function labelKemiripan(persenBerubah: number): string {
  if (persenBerubah === 0) return 'Identik per piksel';
  if (persenBerubah < 0.5) return 'Nyaris identik';
  if (persenBerubah < 5) return 'Sedikit berbeda';
  if (persenBerubah < 25) return 'Berbeda nyata';
  return 'Sangat berbeda';
}
export function formatPersen(n: number): string {
  return `${n.toFixed(n < 1 ? 3 : 2).replace('.', ',')}%`;
}
