// Image Viewer & Dimensions (Wave F quick): matematika dimensi —
// megapiksel, rasio aspek tersederhana, ukuran cetak per DPI, skala
// pas-layar, dan deteksi format dari magic bytes.

export function megapiksel(w: number, h: number): number {
  return (w * h) / 1_000_000;
}

function fpb(a: number, b: number): number {
  return b === 0 ? a : fpb(b, a % b);
}

export function rasioAspek(w: number, h: number): string {
  if (!w || !h) return '-';
  const g = fpb(w, h);
  const rw = w / g, rh = h / g;
  if (rw <= 32 && rh <= 32) return `${rw}:${rh}`;
  return `${(w / h).toFixed(2).replace('.', ',')}:1`;
}

export function ukuranCetak(w: number, h: number, dpi: number): { cmW: number; cmH: number } {
  return { cmW: (w / dpi) * 2.54, cmH: (h / dpi) * 2.54 };
}

export function skalaPas(w: number, h: number, maksW: number, maksH: number): number {
  if (!w || !h) return 1;
  return Math.min(maksW / w, maksH / h, 1);
}

export function formatByte(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(n / 1024 ** 2).toFixed(2).replace('.', ',')} MB`;
}

export function deteksiFormatGambar(b: Uint8Array): string {
  const cocok = (tanda: number[], offset = 0) => tanda.every((x, i) => b[offset + i] === x);
  if (cocok([0x89, 0x50, 0x4e, 0x47])) return 'PNG';
  if (cocok([0xff, 0xd8, 0xff])) return 'JPEG';
  if (cocok([0x47, 0x49, 0x46, 0x38])) return 'GIF';
  if (cocok([0x52, 0x49, 0x46, 0x46]) && cocok([0x57, 0x45, 0x42, 0x50], 8)) return 'WebP';
  if (cocok([0x42, 0x4d])) return 'BMP';
  if (cocok([0x49, 0x49, 0x2a, 0x00]) || cocok([0x4d, 0x4d, 0x00, 0x2a])) return 'TIFF';
  const teks = new TextDecoder().decode(b.slice(0, 256)).trimStart().toLowerCase();
  if (teks.startsWith('<svg') || (teks.startsWith('<?xml') && teks.includes('<svg'))) return 'SVG';
  if (cocok([0x00, 0x00, 0x01, 0x00])) return 'ICO';
  if (b.length > 12 && new TextDecoder().decode(b.slice(4, 8)) === 'ftyp') return 'AVIF/HEIC (ftyp)';
  return 'Tidak dikenal';
}
