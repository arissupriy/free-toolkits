// Aritmetika registry/dist DINAMIS untuk tes (audit kualitas 2026-12-16
// gelombang 1): total tool/kategori/sitemap/build TIDAK pernah hardcoded
// di tes — selalu diturunkan dari registry src/content/tools + dist.
// Hubungan yang diasersikan tes:
//   sitemap = tool + kategori + beranda + mega-indeks /tools/ + 7 halaman informasi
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

/** Jumlah <loc> sitemap: tool + kategori + beranda + mega-indeks + halaman informasi. */
export const sitemapDiharapkan = () => jumlahTool() + jumlahKategori() + 1 + MEGA_INDEKS + HALAMAN_INFORMASI;

/** Jumlah berkas HTML build yang diharapkan: sitemap + halaman 404. */
export const htmlDiharapkan = () => sitemapDiharapkan() + 1;

/** Regex "<jumlah tool> alat" untuk llms.txt/beranda, dinamis dari registry. */
export const regexJumlahAlat = () => new RegExp(`${jumlahTool()} alat`);

export const distAda = () => existsSync(join(root, 'dist', 'sitemap.xml'));
