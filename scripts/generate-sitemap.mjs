// Generator sitemap.xml + robots.txt — dijalankan saat build, SEBELUM astro build
// (agar public/sitemap.xml ikut tersalin ke dist).
// URL berasal dari SATU sumber kebenaran: SITE di src/lib/site.ts.
// Daftar halaman diturunkan dari registry tool (src/content/tools/*.json):
// beranda + 1 halaman per kategori + 1 halaman per tool. 404 dikecualikan.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const siteTs = readFileSync(join(root, 'src/lib/site.ts'), 'utf8');
const site = siteTs.match(/export const SITE = '([^']+)'/)?.[1];
if (!site) throw new Error('SITE tidak ditemukan di src/lib/site.ts');

function categorySlug(name) {
  return name
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const toolsDir = join(root, 'src/content/tools');
const slugs = readdirSync(toolsDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
const cats = new Set();
for (const slug of slugs) {
  const data = JSON.parse(readFileSync(join(toolsDir, `${slug}.json`), 'utf8'));
  cats.add(categorySlug(data.category));
}

const date = new Date().toISOString().slice(0, 10);
const esc = (s) => s.replace(/&/g, '&amp;');
const url = (loc, priority, changefreq = 'weekly') =>
  `  <url><loc>${esc(site + loc)}</loc><lastmod>${date}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;

const lines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  url('/', '1.0', 'daily'),
  ...[...cats].sort().map((c) => url(`/kategori/${c}/`, '0.8')),
  ...slugs.map((s) => url(`/tools/${s}/`, '0.7')),
  '</urlset>',
  '',
];
writeFileSync(join(root, 'public/sitemap.xml'), lines.join('\n'));

writeFileSync(
  join(root, 'public/robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
);

console.log(`sitemap.xml: 1 beranda + ${cats.size} kategori + ${slugs.length} tool (${date})`);
