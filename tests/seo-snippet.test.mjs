// Tes cuplikan SEO (perintah Aris 2026-12-16): angka tool/kategori di
// meta TIDAK boleh ditanam — cuplikan Google basi "44 alat" lahir dari
// angka tanam di deskripsi beranda. Tes membaca dist hasil build dan
// membandingkan angka di meta dengan registry sungguhan.
// Jalankan sesudah build: node --test tests/seo-snippet.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = join(root, 'src/content/tools');
const registry = readdirSync(toolsDir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(toolsDir, f), 'utf8')));
const total = registry.length;
const byCat = new Map();
for (const t of registry) byCat.set(t.category, (byCat.get(t.category) ?? 0) + 1);

const dist = (rel) => {
  const p = join(root, 'dist', rel);
  assert.ok(existsSync(p), `dist/${rel} tidak ada — jalankan npm run build dulu`);
  return readFileSync(p, 'utf8');
};
const metaDesc = (html) => html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';

test('beranda: meta description + OG + JSON-LD memakai total registry', () => {
  const html = dist('index.html');
  const desc = metaDesc(html);
  assert.ok(desc.startsWith(`${total} alat web gratis`), `meta beranda: ${desc}`);
  assert.ok(!desc.includes('44 alat'), 'angka basi 44 masih di meta beranda');
  assert.ok(html.includes(`property="og:description" content="${desc}"`), 'OG != meta description');
  assert.ok(html.includes(`"description":"${desc}"`), 'JSON-LD tanpa deskripsi dinamis');
  assert.ok(desc.length <= 160 && !desc.endsWith('…'), `meta beranda terpotong: ${desc.length} char`);
});

test('404: angka tool dinamis', () => {
  const desc = metaDesc(dist('404.html'));
  assert.ok(desc.includes(`${total} tool gratis`), `meta 404: ${desc}`);
});

test('kategori: intro terisi jumlah anggota aktual, tanpa placeholder', () => {
  const slug = (name) => name.toLowerCase().replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  // Sampel: kategori ber-intro {n} (digit, ejaan lama, dan Lab misi).
  for (const name of ['Gambar & Grafik', 'Kriptografi, Keamanan & Privasi', 'Lab Keamanan']) {
    const html = dist(join('kategori', slug(name), 'index.html'));
    assert.ok(!html.includes('{n}'), `${name}: placeholder {n} bocor ke dist`);
    assert.ok(html.includes(`${byCat.get(name)} `), `${name}: jumlah ${byCat.get(name)} tidak tampil`);
  }
});

test('pdf-watermark: meta dari description registry, langkah data-nosnippet', () => {
  const html = dist('tools/pdf-watermark/index.html');
  const desc = metaDesc(html);
  assert.ok(desc.startsWith('Pasang watermark teks diagonal'), `meta pdf-watermark: ${desc}`);
  assert.ok(!desc.includes('Pilih file PDF'), 'langkah howTo bocor ke meta');
  const howToAt = html.indexOf('Cara pakai');
  assert.ok(howToAt > 0);
  const sectionOpen = html.lastIndexOf('<section', howToAt);
  assert.ok(html.slice(sectionOpen, howToAt).includes('data-nosnippet'),
    'seksi Cara pakai tanpa data-nosnippet');
  assert.ok(html.includes('data-workspace data-nosnippet'), 'workspace tanpa data-nosnippet');
});

test('sumber: tidak ada total tool tertanam di meta/intro', () => {
  const sources = [
    'src/pages/index.astro', 'src/pages/404.astro', 'src/lib/categories.ts',
  ].map((rel) => readFileSync(join(root, rel), 'utf8')).join('\n');
  assert.ok(!/\b\d{2,3} (alat|tool|misi)\b/.test(sources.replace(/"44 alat"/g, '')),
    'angka total tertanam ditemukan di sumber meta/intro');
  assert.ok(!/'(Enam belas|Tujuh belas|Empat belas|Tiga belas|Dua belas|Sebelas|Sepuluh|Sembilan) tool/.test(sources),
    'jumlah kategori ejaan tertanam ditemukan');
});

test('sitemap + llms.txt: total dan lastmod beranda segar', () => {
  const llms = dist('llms.txt');
  assert.ok(llms.includes(`Kumpulan ${total} alat web gratis`), 'llms.txt total tidak sinkron');
  const sitemap = dist('sitemap.xml');
  const home = sitemap.match(/<loc>https:\/\/arc\.ai\.id\/<\/loc>(?:<xhtml:link[^>]*\/>)*<lastmod>([\d-]+)<\/lastmod>/);
  assert.ok(home, 'beranda tidak ada di sitemap');
  const newest = [...sitemap.matchAll(/<lastmod>([\d-]+)<\/lastmod>/g)].map((m) => m[1]).sort().at(-1);
  assert.equal(home[1], newest, 'lastmod beranda lebih tua dari halaman terbaru');
});

test('audit 2026-12-24: og:image berdimensi, Organization, title kategori ber-intent+jumlah dinamis', () => {
  const home = dist('index.html');
  assert.ok(home.includes('property="og:image:width" content="1200"'), 'og:image:width hilang');
  assert.ok(home.includes('property="og:image:height" content="630"'), 'og:image:height hilang');
  assert.ok(home.includes('"@type":"Organization"'), 'Organization JSON-LD hilang di beranda');
  assert.ok(dist('en/index.html').includes('"@type":"Organization"'), 'Organization hilang di beranda EN');
  const slug = (name) => name.toLowerCase().replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  for (const [name, n] of byCat) {
    const title = dist(join('kategori', slug(name) === 'acak-permainan-kreator-sosial' ? 'acak-permainan-kreator' : slug(name), 'index.html'))
      .match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    assert.ok(title.length >= 40, `title kategori ID terlalu ringkas: ${title}`);
    if (!title.includes('Tanpa Upload |') && !title.includes('Tool Gratis Online |')) {
      assert.ok(title.includes(`${n} Tool Gratis`), `title kategori ID tanpa jumlah dinamis: ${title}`);
    }
  }
  const enTitle = dist('en/categories/documents-pdf/index.html').match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
  assert.ok(enTitle.includes(`${byCat.get('Dokumen & PDF')} Free`), `title kategori EN tanpa jumlah dinamis: ${enTitle}`);
});
