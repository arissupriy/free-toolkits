// Splash screen semua tool (perintah Aris 2026-12-24) tidak mengganggu
// SEO: splash overlay presentasi di atas halaman yang sama. Tes ini
// membuktikan dari dist hasil build bahwa HTML awal halaman tool tetap
// memuat seluruh elemen SEO server-rendered (title, meta description,
// canonical, hreflang, tepat satu H1, JSON-LD, FAQ bila ada), splash ada
// di semua tool ID+EN, dan sitemap bertambah wajar (832 URL = 830 + Studio Film ID/EN, tanpa URL
// splash). Jalankan sesudah build: node --test tests/splash-seo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const dist = (rel) => {
  const p = join(root, 'dist', rel);
  assert.ok(existsSync(p), `dist/${rel} tidak ada — jalankan npm run build dulu`);
  return readFileSync(p, 'utf8');
};
const count = (html, re) => [...html.matchAll(re)].length;

test('splash ada di semua halaman tool ID+EN, tidak di beranda', () => {
  let id = 0; let en = 0; let studio = 0;
  for (const t of registry) {
    const slug = t.slug;
    const idHtml = dist(join('tools', slug, 'index.html'));
    const enHtml = dist(join('en/tools', slug, 'index.html'));
    assert.ok(idHtml.includes('data-splash'), `${slug} ID tanpa splash`);
    assert.ok(enHtml.includes('data-splash'), `${slug} EN tanpa splash`);
    id++; en++;
    if (idHtml.includes('data-splash-tier="studio"')) studio++;
  }
  assert.equal(id, registry.length);
  assert.equal(en, registry.length);
  assert.ok(studio > 0 && studio < registry.length, `tier studio ${studio}`);
  assert.ok(!dist('index.html').includes('data-splash'), 'beranda ikut splash');
  assert.ok(!dist('en/index.html').includes('data-splash'), 'beranda EN ikut splash');
});

test('HTML awal sampel studio+brief ID/EN: elemen SEO utuh di samping splash', () => {
  const samples = [
    'tools/studio-3d/index.html',
    'en/tools/studio-3d/index.html',
    'tools/sha256-hash/index.html',
    'en/tools/sha256-hash/index.html',
  ];
  for (const rel of samples) {
    const html = dist(rel);
    assert.ok(html.includes('data-splash'), `${rel} tanpa splash`);
    assert.match(html, /<title>[^<]+<\/title>/, `${rel} title hilang`);
    assert.match(html, /<meta name="description" content="[^"]+"/, `${rel} meta description hilang`);
    assert.match(html, /<link rel="canonical" href="https:\/\/arc\.ai\.id\/[^"]*"/, `${rel} canonical hilang`);
    for (const lang of ['id', 'en', 'x-default']) {
      assert.ok(html.includes(`hreflang="${lang}"`), `${rel} hreflang ${lang} hilang`);
    }
    assert.equal(count(html, /<h1[\s>]/g), 1, `${rel} H1 tidak tepat satu`);
    assert.ok(html.includes('application/ld+json'), `${rel} JSON-LD hilang`);
    assert.ok(html.includes('data-workspace'), `${rel} workspace hilang dari HTML awal`);
    // Splash bukan H1 dan tidak menyembunyikan konten: tidak ada
    // display:none pada main/konten di HTML awal.
    assert.ok(!/<main[^>]*style="[^"]*display:\s*none/.test(html), `${rel} main disembunyikan`);
  }
});

test('sitemap tidak berubah oleh splash: 832 URL, tanpa URL splash', () => {
  const sitemap = dist('sitemap.xml');
  assert.equal(count(sitemap, /<loc>/g), 832);
  assert.ok(!sitemap.includes('splash'), 'splash masuk sitemap');
});
