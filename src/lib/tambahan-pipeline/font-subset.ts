// font-subset (TAM-3, spec §5.4.1): subset + konversi font
// TTF/OTF/WOFF/WOFF2 untuk webfont ringan. Engine lazy hanya di
// halaman tool ini: opentype.js 2.0.2 MIT (baca/subset, hasil
// CFF-OTF) + wawoff2 2.0.1 MIT (kompresi/dekompresi WOFF2,
// dimuat per arah). fontkit 3.0.0 TIDAK dipakai: probe TAM-3
// membuktikan opentype+wawoff2 cukup (subset Caveat OFL
// 51.220 B -> WOFF2 subset 21.080 B, hasil terbaca ulang).
// Lisensi font pengguna adalah tanggung jawab pengguna — tool
// tidak memeriksa hak; fsType restricted ditandai bila terbaca.

export type FormatFont = 'ttf' | 'otf' | 'woff' | 'woff2' | 'ttc' | 'tidak-dikenal';

/** Deteksi format dari magic bytes, bukan ekstensi. */
export function deteksiFormatFont(b: Uint8Array): FormatFont {
  const s = String.fromCharCode(...b.slice(0, 4));
  if (s === 'wOF2') return 'woff2';
  if (s === 'wOFF') return 'woff';
  if (s === 'OTTO') return 'otf';
  if (s === 'ttcf') return 'ttc';
  if (s === 'true' || (b[0] === 0 && b[1] === 1 && b[2] === 0 && b[3] === 0)) return 'ttf';
  return 'tidak-dikenal';
}

const rentang = (a: number, b: number) =>
  Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('');

export const PRESET_SUBSET: { id: string; label: string; karakter: string }[] = [
  {
    id: 'latin-dasar', label: 'Latin dasar',
    karakter: ' ' + rentang(0x21, 0x7e),
  },
  {
    id: 'indonesia', label: 'Indonesia lengkap',
    karakter: ' ' + rentang(0x21, 0x7e) + rentang(0xa0, 0xff)
      + '—–“”‘’…•€',
  },
  {
    id: 'angka', label: 'Angka + tanda baca',
    karakter: ' 0123456789.,:;!?%()[]{}+-=*/<>@#&\'"Rp',
  },
  {
    id: 'judul', label: 'Huruf besar saja',
    karakter: ' ' + rentang(0x41, 0x5a) + rentang(0x30, 0x39) + '.,!?-&\'',
  },
];

/** Karakter unik terurut dari teks/preset (spasi selalu ikut). */
export function karakterUnik(teks: string): string[] {
  return [...new Set([' ', ...teks])].filter((c) => c === ' ' || !/\s/.test(c));
}

/** unicode-range CSS ringkas dari daftar karakter. */
export function unicodeRange(karakter: string[]): string {
  const cps = [...new Set(karakter.map((c) => c.codePointAt(0)!))]
    .sort((a, b) => a - b);
  const bagian: string[] = [];
  let awal = cps[0], akhir = cps[0];
  const hex = (n: number) => 'U+' + n.toString(16).toUpperCase().padStart(4, '0');
  for (let i = 1; i <= cps.length; i++) {
    if (cps[i] === akhir + 1) { akhir = cps[i]; continue; }
    bagian.push(awal === akhir ? hex(awal) : `${hex(awal)}-${hex(akhir).slice(2)}`);
    awal = akhir = cps[i];
  }
  return bagian.join(', ');
}

export function snippetFontFace(nama: string, berkas: string,
  format: string, karakter: string[] | null): string {
  const baris = [
    '@font-face {',
    `  font-family: '${nama.replace(/'/g, '')}';`,
    `  src: url('${berkas}') format('${format}');`,
    '  font-weight: 400;',
    '  font-style: normal;',
    '  font-display: swap;',
  ];
  if (karakter?.length) baris.push(`  unicode-range: ${unicodeRange(karakter)};`);
  baris.push('}');
  return baris.join('\n');
}

export function namaBerkasHasil(namaAsli: string, ekstensi: string,
  subset: boolean): string {
  const dasar = namaAsli.replace(/\.[^.]+$/, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'font';
  return `${dasar}${subset ? '-subset' : ''}.${ekstensi}`;
}

export const CAP_FONT_BYTES = 20 * 1024 * 1024;
