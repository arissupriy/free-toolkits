// gabung-gambar-pro (Wave D): layout contact sheet ber-caption dan
// deteksi overlap stitch dari tanda tangan baris/kolom. Beda dari
// image-collage (grid artistik): di sini lembar kontak berketerangan
// nama berkas dan sambung screenshot panjang dengan deteksi tumpang
// tindih otomatis.
export interface SelKontak { x: number; y: number; w: number; h: number; captionY: number }
export function layoutKontak(jumlah: number, kolom: number, lebarSel: number, rasioTinggi: number, jarak: number, tinggiCaption: number): { lebar: number; tinggi: number; sel: SelKontak[] } {
  const cols = Math.max(1, Math.min(kolom, Math.max(1, jumlah)));
  const tinggiSel = Math.round(lebarSel * rasioTinggi);
  const baris = Math.ceil(jumlah / cols);
  const sel: SelKontak[] = [];
  for (let i = 0; i < jumlah; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const x = jarak + c * (lebarSel + jarak);
    const y = jarak + r * (tinggiSel + tinggiCaption + jarak);
    sel.push({ x, y, w: lebarSel, h: tinggiSel, captionY: y + tinggiSel });
  }
  return {
    lebar: jarak + cols * (lebarSel + jarak),
    tinggi: jarak + baris * (tinggiSel + tinggiCaption + jarak),
    sel,
  };
}
/** Tanda tangan tiap baris: rerata RGB per baris (sampling kolom). */
export function tandaBaris(data: Uint8ClampedArray, w: number, h: number, langkah = 4): number[][] {
  const hasil: number[][] = [];
  for (let y = 0; y < h; y++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let x = 0; x < w; x += langkah) {
      const i = (y * w + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
    hasil.push([r / n, g / n, b / n]);
  }
  return hasil;
}
export function tandaKolom(data: Uint8ClampedArray, w: number, h: number, langkah = 4): number[][] {
  const hasil: number[][] = [];
  for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = 0; y < h; y += langkah) {
      const i = (y * w + x) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
    hasil.push([r / n, g / n, b / n]);
  }
  return hasil;
}
/**
 * Cari overlap terbaik: akhir tanda A (ekor) cocok dengan awal tanda B
 * (kepala) sepanjang k baris/kolom. Mengembalikan k terbesar dengan
 * rerata selisih di bawah toleransi, atau 0 bila tidak ada.
 */
export function deteksiOverlap(a: number[][], b: number[][], maksOverlap: number, toleransi = 6): { overlap: number; selisih: number } {
  const maks = Math.min(maksOverlap, a.length - 1, b.length - 1);
  // Skor = selisih - bonus overlap: kecocokan persis mengalahkan
  // overlap lebih besar yang hanya "cukup mirip" (mis. gradien),
  // sedangkan seri selisih dimenangkan overlap terbesar (area polos).
  let terbaik: { overlap: number; selisih: number; skor: number } | null = null;
  let selisihTerkecil = Infinity;
  for (let k = 8; k <= maks; k++) {
    let jumlah = 0;
    for (let i = 0; i < k; i++) {
      const ta = a[a.length - k + i], tb = b[i];
      jumlah += Math.abs(ta[0] - tb[0]) + Math.abs(ta[1] - tb[1]) + Math.abs(ta[2] - tb[2]);
    }
    const rerata = jumlah / (k * 3);
    if (rerata < selisihTerkecil) selisihTerkecil = rerata;
    if (rerata > toleransi) continue;
    const skor = rerata - k * 0.01;
    if (!terbaik || skor < terbaik.skor) terbaik = { overlap: k, selisih: rerata, skor };
  }
  if (!terbaik) return { overlap: 0, selisih: selisihTerkecil };
  return { overlap: terbaik.overlap, selisih: terbaik.selisih };
}
export function tinggiStitch(tinggi: number[], overlap: number[]): number {
  return tinggi.reduce((a, b) => a + b, 0) - overlap.reduce((a, b) => a + b, 0);
}
