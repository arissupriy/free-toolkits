// batch-image-processor (Wave D): logika murni pipeline gambar massal —
// preset tujuan, dimensi target tanpa upscale, nama keluaran, ringkasan
// penghematan. Pemrosesan piksel di komponen (Canvas), ZIP via fflate.
// Beda dari bulk-image-resizer (resize saja) dan
// image-format-converter (konversi saja): di sini resize+convert+
// compress+rename satu pipeline berpreset.
export type FormatKeluaran = 'webp' | 'jpeg' | 'png' | 'asli';
export interface PresetBatch {
  id: string; label: string; maksSisi: number; format: FormatKeluaran;
  kualitas: number; pola: string; catatan: string;
}
export const PRESET_BATCH: PresetBatch[] = [
  { id: 'web', label: 'Web / Blog', maksSisi: 1600, format: 'webp', kualitas: 82, pola: '{nama}-web', catatan: 'WebP maks 1600px — ringan untuk halaman & SEO gambar.' },
  { id: 'whatsapp', label: 'WhatsApp', maksSisi: 1600, format: 'jpeg', kualitas: 80, pola: '{nama}-wa', catatan: 'JPEG maks 1600px agar tidak dikompres ulang terlalu keras saat dikirim.' },
  { id: 'marketplace', label: 'Marketplace', maksSisi: 1200, format: 'jpeg', kualitas: 88, pola: 'produk-{nomor:3}', catatan: 'Persegi-ish maks 1200px JPEG tajam, nama berurutan untuk katalog.' },
  { id: 'thumbnail', label: 'Thumbnail', maksSisi: 480, format: 'webp', kualitas: 75, pola: '{nama}-thumb', catatan: 'WebP maks 480px untuk daftar/pratinjau.' },
  { id: 'arsip', label: 'Arsip Ringan', maksSisi: 2560, format: 'webp', kualitas: 90, pola: '{nama}', catatan: 'Hampir asli: maks 2560px WebP kualitas tinggi untuk disimpan.' },
];
export function dimensiTarget(w: number, h: number, maksSisi: number): { w: number; h: number; diskala: boolean } {
  const sisi = Math.max(w, h);
  if (!maksSisi || sisi <= maksSisi) return { w, h, diskala: false };
  const r = maksSisi / sisi;
  return { w: Math.max(1, Math.round(w * r)), h: Math.max(1, Math.round(h * r)), diskala: true };
}
export const EKSTENSI: Record<Exclude<FormatKeluaran, 'asli'>, string> = { webp: 'webp', jpeg: 'jpg', png: 'png' };
export const MIME_KELUARAN: Record<Exclude<FormatKeluaran, 'asli'>, string> = { webp: 'image/webp', jpeg: 'image/jpeg', png: 'image/png' };
export function namaKeluaran(namaAsli: string, indeks: number, pola: string, format: FormatKeluaran): string {
  const titik = namaAsli.lastIndexOf('.');
  const dasar = titik > 0 ? namaAsli.slice(0, titik) : namaAsli;
  const extAsli = titik > 0 ? namaAsli.slice(titik + 1).toLowerCase() : 'png';
  const ext = format === 'asli' ? extAsli : EKSTENSI[format];
  let hasil = (pola.trim() || '{nama}')
    .replace(/\{nomor:(\d+)\}/g, (_m, l: string) => String(indeks + 1).padStart(Math.min(10, Number(l)), '0'))
    .replace(/\{nomor\}/g, String(indeks + 1))
    .replace(/\{nama\}/g, dasar);
  hasil = hasil.replace(/[/\\:*?"<>|]/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || `gambar-${indeks + 1}`;
  return `${hasil}.${ext}`;
}
export function selesaikanTabrakanNama(nama: string[]): string[] {
  const terlihat = new Map<string, number>();
  return nama.map((n) => {
    const kunci = n.toLowerCase();
    const kali = (terlihat.get(kunci) ?? 0) + 1;
    terlihat.set(kunci, kali);
    if (kali === 1) return n;
    const titik = n.lastIndexOf('.');
    return titik > 0 ? `${n.slice(0, titik)}-${kali}${n.slice(titik)}` : `${n}-${kali}`;
  });
}
export function ringkasanBatch(asli: number[], hasil: number[]): { totalAsli: number; totalHasil: number; hematPersen: number } {
  const totalAsli = asli.reduce((a, b) => a + b, 0);
  const totalHasil = hasil.reduce((a, b) => a + b, 0);
  return { totalAsli, totalHasil, hematPersen: totalAsli ? Math.round((1 - totalHasil / totalAsli) * 100) : 0 };
}
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(n / 1024 / 1024).toFixed(2).replace('.', ',')} MB`;
}

/** Kotak crop tengah untuk rasio target (lebar/tinggi), Wave F. */
export function kotakCropTengah(
  w: number, h: number, rasio: number,
): { x: number; y: number; w: number; h: number } {
  if (!rasio || rasio <= 0) return { x: 0, y: 0, w, h };
  if (w / h > rasio) {
    const cw = Math.round(h * rasio);
    return { x: Math.round((w - cw) / 2), y: 0, w: cw, h };
  }
  const ch = Math.round(w / rasio);
  return { x: 0, y: Math.round((h - ch) / 2), w, h: ch };
}

/** Dimensi sesudah crop rasio + putar 90/270 (sisi bertukar). */
export function dimensiTransform(
  w: number, h: number, putar: number, rasio: number,
): { w: number; h: number } {
  const crop = kotakCropTengah(w, h, rasio);
  return putar % 180 === 0
    ? { w: crop.w, h: crop.h }
    : { w: crop.h, h: crop.w };
}

export const RASIO_CROP: Array<{ id: string; label: string; rasio: number }> = [
  { id: 'asli', label: 'Rasio asli', rasio: 0 },
  { id: '1-1', label: '1:1', rasio: 1 },
  { id: '4-5', label: '4:5', rasio: 4 / 5 },
  { id: '3-2', label: '3:2', rasio: 3 / 2 },
  { id: '16-9', label: '16:9', rasio: 16 / 9 },
  { id: '9-16', label: '9:16', rasio: 9 / 16 },
];
