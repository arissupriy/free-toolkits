// design-css (Wave E): generator CSS desain murni.

export interface LangkahSkala { nama: string; px: number; rem: number }
export function skalaTipografi(basisPx: number, rasio: number): LangkahSkala[] {
  const nama: [string, number][] = [
    ['xs', -2], ['sm', -1], ['base', 0], ['lg', 1], ['xl', 2],
    ['2xl', 3], ['3xl', 4], ['4xl', 5], ['5xl', 6],
  ];
  return nama.map(([n, pangkat]) => {
    const px = basisPx * Math.pow(rasio, pangkat);
    return { nama: n, px: Math.round(px * 10) / 10, rem: Math.round((px / 16) * 1000) / 1000 };
  });
}
export function cssSkalaTipografi(basisPx: number, rasio: number): string {
  return `:root {\n${skalaTipografi(basisPx, rasio)
    .map((l) => `  --text-${l.nama}: ${l.rem}rem; /* ${l.px}px */`).join('\n')}\n}`;
}
export const RASIO_SKALA: [string, number][] = [
  ['Minor second 1,067', 1.067], ['Major second 1,125', 1.125],
  ['Minor third 1,200', 1.2], ['Major third 1,250', 1.25],
  ['Perfect fourth 1,333', 1.333], ['Augmented fourth 1,414', 1.414],
  ['Perfect fifth 1,500', 1.5], ['Golden ratio 1,618', 1.618],
];
export interface PasanganFont { nama: string; judul: string; isi: string; suasana: string }
export const PASANGAN_FONT: PasanganFont[] = [
  { nama: 'Editorial Klasik', judul: 'Georgia, "Times New Roman", serif', isi: 'system-ui, -apple-system, sans-serif', suasana: 'majalah, esai, kepercayaan' },
  { nama: 'Modern Bersih', judul: 'system-ui, -apple-system, "Segoe UI", sans-serif', isi: 'system-ui, -apple-system, "Segoe UI", sans-serif', suasana: 'produk digital, SaaS' },
  { nama: 'Humanis Hangat', judul: '"Trebuchet MS", "Segoe UI", sans-serif', isi: 'Verdana, Geneva, sans-serif', suasana: 'komunitas, pendidikan' },
  { nama: 'Teknis Mono', judul: 'ui-monospace, "SF Mono", Consolas, monospace', isi: 'system-ui, sans-serif', suasana: 'developer, data, terminal' },
  { nama: 'Buku Serius', judul: '"Palatino Linotype", Palatino, Georgia, serif', isi: 'Georgia, serif', suasana: 'buku, jurnal, akademik' },
  { nama: 'Poster Berani', judul: 'Impact, "Arial Black", sans-serif', isi: 'Arial, Helvetica, sans-serif', suasana: 'poster, promosi, olahraga' },
];

export interface InfoSvg { lebar: string | null; tinggi: string | null; viewBox: string | null; elemen: Record<string, number>; totalElemen: number; adaScript: boolean }
export function inspeksiSvg(svg: string): InfoSvg {
  const root = /<svg([^>]*)>/i.exec(svg)?.[1] ?? '';
  const attr = (nama: string) => new RegExp(`${nama}="([^"]*)"`).exec(root)?.[1] ?? null;
  const elemen: Record<string, number> = {};
  let total = 0;
  for (const m of svg.matchAll(/<([a-zA-Z][\w:-]*)/g)) {
    const tag = m[1].toLowerCase();
    elemen[tag] = (elemen[tag] ?? 0) + 1;
    total++;
  }
  return {
    lebar: attr('width'), tinggi: attr('height'), viewBox: attr('viewBox'),
    elemen, totalElemen: total, adaScript: /<script/i.test(svg),
  };
}
/** Bersihkan SVG sebelum pratinjau: buang script & handler. */
export function bersihkanSvg(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/javascript:/gi, '');
}

export function cssBorderRadius(tl: number, tr: number, br: number, bl: number, satuan = '%'): string {
  return `border-radius: ${tl}${satuan} ${tr}${satuan} ${br}${satuan} ${bl}${satuan};`;
}
export function cssBlob(acak: () => number = Math.random): { nilai: string; css: string } {
  const r = () => Math.round(30 + acak() * 40);
  const nilai = `${r()}% ${100 - r()}% ${r()}% ${100 - r()}% / ${r()}% ${r()}% ${100 - r()}% ${100 - r()}%`;
  return { nilai, css: `border-radius: ${nilai};` };
}
export function cssTextShadow(x: number, y: number, blur: number, warna: string, lapis = 1): string {
  const bayangan = Array.from({ length: lapis }, (_, i) =>
    `${x * (i + 1)}px ${y * (i + 1)}px ${blur}px ${warna}`).join(', ');
  return `text-shadow: ${bayangan};`;
}
export interface OpsiTombol { latar: string; teks: string; radius: number; paddingY: number; paddingX: number; bayangan: boolean }
export function cssTombol(o: OpsiTombol, locale: 'id' | 'en' = 'id'): string {
  const kelas = locale === 'en' ? 'button' : 'tombol';
  return `.${kelas} {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: ${o.paddingY}px ${o.paddingX}px;
  border: 0;
  border-radius: ${o.radius}px;
  background: ${o.latar};
  color: ${o.teks};
  font: 700 1rem system-ui, sans-serif;
  cursor: pointer;
  ${o.bayangan ? 'box-shadow: 0 8px 20px rgba(0,0,0,.18);' : ''}
  transition: transform .15s ease, filter .15s ease;
}
.${kelas}:hover { filter: brightness(1.07); }
.${kelas}:active { transform: scale(.97); }
.${kelas}:focus-visible { outline: 3px solid ${o.latar}; outline-offset: 2px; }`;
}
export function cssNoise(opacity: number): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/></filter><rect width='160' height='160' filter='url(%23n)' opacity='${opacity}'/></svg>`;
  return `background-image: url("data:image/svg+xml,${svg.replaceAll('#', '%23').replaceAll('"', "'")}");`;
}
export function kolomGrid(lebarKontainer: number, kolom: number, celah: number): { lebarKolom: number; css: string } {
  const lebarKolom = kolom > 0 ? (lebarKontainer - celah * (kolom - 1)) / kolom : 0;
  return {
    lebarKolom: Math.round(lebarKolom * 10) / 10,
    css: `.grid {\n  display: grid;\n  grid-template-columns: repeat(${kolom}, 1fr);\n  gap: ${celah}px;\n  max-width: ${lebarKontainer}px;\n}`,
  };
}
export function rasioEmas(nilai: number): { besar: number; kecil: number } {
  const phi = (1 + Math.sqrt(5)) / 2;
  return { besar: Math.round(nilai * phi * 10) / 10, kecil: Math.round((nilai / phi) * 10) / 10 };
}
export const VIEWPORT_UMUM: [string, number, number][] = [
  ['iPhone SE', 375, 667], ['iPhone 14/15', 390, 844], ['Pixel 8', 412, 915],
  ['Galaxy S24', 360, 780], ['iPad', 820, 1180], ['iPad Mini', 768, 1024],
  ['Laptop 13"', 1280, 800], ['Desktop FHD', 1920, 1080], ['Desktop QHD', 2560, 1440],
];
