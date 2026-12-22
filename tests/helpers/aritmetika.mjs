// Aritmetika registry/dist DINAMIS untuk tes (audit kualitas 2026-12-16
// gelombang 1): total tool/kategori/sitemap/build TIDAK pernah hardcoded
// di tes — selalu diturunkan dari registry src/content/tools + dist.
// Hubungan yang diasersikan tes:
//   sitemap = ID (tool + kategori + beranda + mega-indeks + 7 info)
//             + EN (tool overlay + kategori EN terisi + beranda + mega + info EN)
//   html build = sitemap + 404
//   llms.txt menyebut "<jumlah tool> alat"
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

export const berkasRegistry = () =>
  readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));

export const jumlahTool = () => berkasRegistry().length;

export const kategoriRegistry = () => [
  ...new Set(
    berkasRegistry().map(
      (f) => JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')).category,
    ),
  ),
];

export const jumlahKategori = () => kategoriRegistry().length;

export const jumlahToolKategori = (kategori) =>
  berkasRegistry().filter(
    (f) =>
      JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')).category === kategori,
  ).length;

/** Halaman informasi statis: tentang/kontak/faq/privasi/pusat-privasi/syarat/benchmark (benchmark ditambah chunk 3 Gelombang G 2026-12-19). */
export const HALAMAN_INFORMASI = 7;

/** Mega-indeks /tools/ (chunk 3 Gelombang G): 1 halaman indeks semua tool. */
export const MEGA_INDEKS = 1;

/** Overlay EN (i18n bertahap 2026-12-22): slug tool yang sudah berbahasa Inggris. */
export const slugEn = () =>
  readdirSync(join(root, 'src/content/tools-en')).filter((f) => f.endsWith('.json'))
    .map((f) => f.replace(/\.json$/, ''));

/** Kategori yang punya minimal satu tool EN (halaman /en/categories/ terisi). */
export const jumlahKategoriEn = () => {
  const en = new Set(slugEn());
  return new Set(
    berkasRegistry()
      .filter((f) => en.has(f.replace(/\.json$/, '')))
      .map((f) => JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')).category),
  ).size;
};

/** Halaman informasi EN: diturunkan dari INFO_PAIRS lib/i18n.ts
    (about/contact/faq/privacy/terms + privacy-center/benchmark Part 2). */
export const HALAMAN_INFORMASI_EN = (readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8')
  .match(/INFO_PAIRS[^}]*\{([^}]*)\}/)?.[1].match(/'\/[^']+':/g) ?? []).length;

/** Jumlah <loc> sitemap: ID + EN, dinamis dari registry + overlay. */
export const sitemapDiharapkan = () =>
  jumlahTool() + jumlahKategori() + 1 + MEGA_INDEKS + HALAMAN_INFORMASI
  + slugEn().length + jumlahKategoriEn() + 1 + MEGA_INDEKS + HALAMAN_INFORMASI_EN;

/** Jumlah berkas HTML build yang diharapkan: sitemap + halaman 404. */
export const htmlDiharapkan = () => sitemapDiharapkan() + 1;

/** Regex "<jumlah tool> alat" untuk llms.txt/beranda, dinamis dari registry. */
export const regexJumlahAlat = () => new RegExp(`${jumlahTool()} alat`);

export const distAda = () => existsSync(join(root, 'dist', 'sitemap.xml'));
