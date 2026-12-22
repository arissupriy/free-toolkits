// palette-background-generator (Wave C2): logika murni harmoni warna
// HSL, kontras WCAG, ekspor CSS/Tailwind/JSON, dan latar mesh
// gradient / pola / noise sebagai CSS. Deterministik dengan RNG
// ber-seed agar bisa diuji; UI memakai Math.random untuk kejutan.

export interface Hsl { h: number; s: number; l: number }

export function hslKeHex({ h, s, l }: Hsl): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.min(100, Math.max(0, s)) / 100;
  const ll = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0]
    : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c]
    : hh < 300 ? [x, 0, c] : [c, 0, x];
  const ke = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${ke(r)}${ke(g)}${ke(b)}`.toUpperCase();
}

export function hexKeRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function hexKeHsl(hex: string): Hsl | null {
  const rgb = hexKeRgb(hex);
  if (!rgb) return null;
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const maks = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (maks + min) / 2;
  if (maks === min) return { h: 0, s: 0, l: l * 100 };
  const d = maks - min;
  const s = l > 0.5 ? d / (2 - maks - min) : d / (maks + min);
  let h = maks === r ? ((g - b) / d + (g < b ? 6 : 0))
    : maks === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return { h, s: s * 100, l: l * 100 };
}

/** Luminansi relatif WCAG 2.x. */
export function luminansi(hex: string): number {
  const rgb = hexKeRgb(hex);
  if (!rgb) return 0;
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
}

export function rasioKontras(a: string, b: string): number {
  const la = luminansi(a), lb = luminansi(b);
  const [terang, gelap] = la >= lb ? [la, lb] : [lb, la];
  return (terang + 0.05) / (gelap + 0.05);
}

/** Warna teks terbaca di atas latar: hitam atau putih, yang kontrasnya menang. */
export function teksDiAtas(hex: string): '#000000' | '#FFFFFF' {
  return rasioKontras(hex, '#000000') >= rasioKontras(hex, '#FFFFFF')
    ? '#000000' : '#FFFFFF';
}

export type ModeHarmoni =
  | 'analogous' | 'complementary' | 'triadic'
  | 'split' | 'tetradic' | 'monochromatic';

export const LABEL_HARMONI: Record<ModeHarmoni, string> = {
  analogous: 'Analogous (bertetangga)',
  complementary: 'Complementary (berlawanan)',
  triadic: 'Triadic (segitiga 120°)',
  split: 'Split-complementary',
  tetradic: 'Tetradic (persegi)',
  monochromatic: 'Monochromatic (satu rona)',
};

const OFFSET_RONA: Record<ModeHarmoni, number[]> = {
  analogous: [-40, -20, 0, 20, 40],
  complementary: [0, 0, 180, 180, 0],
  triadic: [0, 120, 240, 0, 120],
  split: [0, 150, 210, 0, 150],
  tetradic: [0, 90, 180, 270, 0],
  monochromatic: [0, 0, 0, 0, 0],
};
// Pola terang/gelap agar palet punya rentang, bukan lima warna datar.
const POLA_TERANG = [32, 48, 58, 72, 86];
const POLA_JENUH = [72, 82, 76, 68, 55];

/** RNG ber-seed (mulberry32) untuk hasil yang bisa diulang/diuji. */
export function rngBerSeed(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bangkitkan palet 5 warna dari rona dasar. Warna terkunci
 * (locked[i] berisi hex) dipertahankan persis.
 */
export function bangkitkanPalet(
  mode: ModeHarmoni,
  ronaDasar: number,
  locked: Array<string | null> = [],
  acak: () => number = Math.random,
): string[] {
  return OFFSET_RONA[mode].map((offset, i) => {
    if (locked[i]) return locked[i]!;
    const goyangRona = (acak() - 0.5) * 14;
    const goyangTerang = (acak() - 0.5) * 8;
    return hslKeHex({
      h: ronaDasar + offset + goyangRona,
      s: POLA_JENUH[i],
      l: POLA_TERANG[i] + goyangTerang,
    });
  });
}

export interface PasanganKontras {
  teks: string; latar: string; rasio: number; aa: boolean; aaBesar: boolean;
}

/** Semua pasangan teks/latar dari palet, terurut kontras tertinggi. */
export function pasanganKontras(palet: string[]): PasanganKontras[] {
  const hasil: PasanganKontras[] = [];
  for (const latar of palet) {
    for (const teks of palet) {
      if (teks === latar) continue;
      const rasio = rasioKontras(teks, latar);
      hasil.push({ teks, latar, rasio, aa: rasio >= 4.5, aaBesar: rasio >= 3 });
    }
  }
  return hasil.sort((a, b) => b.rasio - a.rasio);
}

export function eksporCss(palet: string[], locale: 'id' | 'en' = 'id'): string {
  const nama = locale === 'en' ? 'color' : 'warna';
  const baris = palet.map((hex, i) => `  --${nama}-${i + 1}: ${hex};`).join('\n');
  return `:root {\n${baris}\n}`;
}

export function eksporTailwind(palet: string[], locale: 'id' | 'en' = 'id'): string {
  const nama = locale === 'en' ? 'color' : 'warna';
  const baris = palet.map((hex, i) => `        ${nama}${i + 1}: '${hex}',`).join('\n');
  return `// tailwind.config — theme.extend.colors\ncolors: {\n${baris}\n}`;
}

export function eksporJson(palet: string[], locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  return JSON.stringify(palet.map((hex, i) => ({
    [en ? 'name' : 'nama']: `${en ? 'color' : 'warna'}-${i + 1}`,
    hex,
    hsl: (() => { const h = hexKeHsl(hex); return h
      ? { h: Math.round(h.h), s: Math.round(h.s), l: Math.round(h.l) } : null; })(),
    [en ? 'textOn' : 'teksDiAtas']: teksDiAtas(hex),
  })), null, 2);
}

// ---------- latar ----------

export interface BlobMesh { x: number; y: number; r: number; warna: string }

export function blobMesh(palet: string[], acak: () => number = Math.random): BlobMesh[] {
  return palet.map((warna) => ({
    x: Math.round(acak() * 100),
    y: Math.round(acak() * 100),
    r: 45 + Math.round(acak() * 45),
    warna,
  }));
}

/** CSS mesh gradient: tumpukan radial-gradient di atas warna dasar. */
export function cssMesh(palet: string[], blobs: BlobMesh[]): string {
  const lapisan = blobs.map((b) =>
    `radial-gradient(circle at ${b.x}% ${b.y}%, ${b.warna} 0%, transparent ${b.r}%)`);
  return `background-color: ${palet[0]};\nbackground-image:\n  ${lapisan.join(',\n  ')};`;
}

export type JenisPola = 'titik' | 'grid' | 'diagonal' | 'cincin';

export function cssPola(jenis: JenisPola, depan: string, belakang: string, ukuran = 28): string {
  switch (jenis) {
    case 'titik':
      return `background-color: ${belakang};\nbackground-image: radial-gradient(${depan} 2.2px, transparent 2.3px);\nbackground-size: ${ukuran}px ${ukuran}px;`;
    case 'grid':
      return `background-color: ${belakang};\nbackground-image: linear-gradient(${depan} 1.5px, transparent 1.5px), linear-gradient(90deg, ${depan} 1.5px, transparent 1.5px);\nbackground-size: ${ukuran}px ${ukuran}px;`;
    case 'diagonal':
      return `background-color: ${belakang};\nbackground-image: repeating-linear-gradient(45deg, ${depan} 0 3px, transparent 3px ${ukuran}px);`;
    case 'cincin':
      return `background-color: ${belakang};\nbackground-image: radial-gradient(circle, transparent 0 ${ukuran / 2 - 2}px, ${depan} ${ukuran / 2 - 1}px ${ukuran / 2}px, transparent ${ukuran / 2 + 1}px);\nbackground-size: ${ukuran}px ${ukuran}px;`;
  }
}

/** CSS noise: SVG feTurbulence sebagai data URI (tanpa berkas gambar). */
export function cssNoise(depan: string, belakang: string, opasitas = 0.55, locale: 'id' | 'en' = 'id'): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>`
    + `<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter>`
    + `<rect width='240' height='240' filter='url(%23n)' opacity='${opasitas}'/></svg>`;
  const komentar = locale === 'en'
    ? `/* noise color follows the SVG channel; tint with a ${depan} overlay if needed */`
    : `/* warna noise mengikuti kanal SVG; tint dengan overlay ${depan} bila perlu */`;
  return `background-color: ${belakang};\nbackground-image: url("data:image/svg+xml,${svg.replace(/#/g, '%23')}");\n${komentar}`;
}
