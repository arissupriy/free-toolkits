// Placeholder Image Generator (Wave F quick): preset ukuran umum,
// pembangun SVG placeholder, dan saran warna teks kontras dari
// luminansi latar. PNG digambar canvas di komponen dari parameter
// yang sama.

export interface PresetUkuran { nama: string; w: number; h: number; }
export const PRESET_UKURAN: PresetUkuran[] = [
  { nama: 'OG / Sosial 1200×630', w: 1200, h: 630 },
  { nama: 'Full HD 1920×1080', w: 1920, h: 1080 },
  { nama: 'HD 1280×720', w: 1280, h: 720 },
  { nama: 'Persegi 1080×1080', w: 1080, h: 1080 },
  { nama: 'Potret 1080×1350', w: 1080, h: 1350 },
  { nama: 'Story 1080×1920', w: 1080, h: 1920 },
  { nama: 'Banner 728×90', w: 728, h: 90 },
  { nama: 'Thumbnail 400×300', w: 400, h: 300 },
  { nama: 'Avatar 256×256', w: 256, h: 256 },
  { nama: 'Kecil 320×240', w: 320, h: 240 },
];

export type PolaPlaceholder = 'solid' | 'gradien' | 'grid' | 'diagonal';

export interface OpsiPlaceholder {
  w: number; h: number; latar: string; teksWarna: string;
  teks: string; pola: PolaPlaceholder;
}

const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function ukuranFont(w: number, h: number): number {
  return Math.max(12, Math.round(Math.min(w, h) / 6));
}

export function buatSvgPlaceholder(o: OpsiPlaceholder): string {
  const font = ukuranFont(o.w, o.h);
  const label = o.teks.trim() || `${o.w} × ${o.h}`;
  let defs = '';
  let isian = o.latar;
  if (o.pola === 'gradien') {
    defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.latar}"/><stop offset="1" stop-color="${o.teksWarna}" stop-opacity="0.55"/></linearGradient></defs>`;
    isian = 'url(#g)';
  } else if (o.pola === 'grid') {
    defs = `<defs><pattern id="p" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0v40" fill="none" stroke="${o.teksWarna}" stroke-opacity="0.25" stroke-width="1"/></pattern></defs>`;
  } else if (o.pola === 'diagonal') {
    defs = `<defs><pattern id="p" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="28" fill="${o.teksWarna}" fill-opacity="0.18"/></pattern></defs>`;
  }
  const polaRect = (o.pola === 'grid' || o.pola === 'diagonal')
    ? `<rect width="${o.w}" height="${o.h}" fill="url(#p)"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.w}" height="${o.h}" viewBox="0 0 ${o.w} ${o.h}">${defs}<rect width="${o.w}" height="${o.h}" fill="${isian}"/>${polaRect}<text x="50%" y="50%" font-family="system-ui, sans-serif" font-size="${font}" font-weight="700" fill="${o.teksWarna}" text-anchor="middle" dominant-baseline="middle">${escXml(label)}</text></svg>`;
}

/** Hitam/putih mana yang kontrasnya lebih baik di atas warna hex. */
export function warnaTeksKontras(hex: string): '#111827' | '#ffffff' {
  const m = hex.replace('#', '');
  if (m.length !== 6) return '#111827';
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.35 ? '#111827' : '#ffffff';
}
