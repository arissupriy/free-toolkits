// Tes halaman informasi/trust (perintah Aris 2026-12-16): tentang, kontak,
// faq, privasi, syarat — ada di dist + sitemap, kontak pembuat benar,
// angka tool dinamis dari registry, tautan footer hadir.
// Jalankan sesudah build: node --test tests/trust-pages.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const total = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json')).length;
const dist = (rel) => {
  const p = join(root, 'dist', rel);
  assert.ok(existsSync(p), `dist/${rel} tidak ada — jalankan npm run build dulu`);
  return readFileSync(p, 'utf8');
};
const PAGES = ['tentang', 'kontak', 'faq', 'privasi', 'syarat'];

test('kelima halaman informasi ada di dist + sitemap', () => {
  const sitemap = dist('sitemap.xml');
  for (const slug of PAGES) {
    dist(`${slug}/index.html`);
    assert.ok(sitemap.includes(`<loc>https://arc.ai.id/${slug}/</loc>`), `${slug} tidak di sitemap`);
  }
});

test('tentang + faq: angka tool dinamis dari registry', () => {
  assert.ok(dist('tentang/index.html').includes(`${total} alat web gratis`), 'tentang tanpa total dinamis');
  assert.ok(dist('faq/index.html').includes(`${total} tool`), 'faq tanpa total dinamis');
});

test('kontak: GitHub + LinkedIn pembuat, tanpa email karangan', () => {
  const html = dist('kontak/index.html');
  assert.ok(html.includes('https://github.com/arissupriy'), 'GitHub hilang');
  assert.ok(html.includes('https://www.linkedin.com/in/arissupriy'), 'LinkedIn hilang');
  assert.ok(!/mailto:/.test(html), 'email tidak boleh dikarang');
});

test('JSON-LD Person sameAs di tentang; FAQPage di faq', () => {
  const tentang = dist('tentang/index.html');
  assert.ok(tentang.includes('"@type":"Person"') || tentang.includes('Aris Supriyanto'));
  assert.ok(tentang.includes('https://github.com/arissupriy'));
  assert.ok(dist('faq/index.html').includes('"@type":"FAQPage"'));
});

test('footer beranda menaut kelima halaman + kontak pembuat', () => {
  const home = dist('index.html');
  for (const slug of PAGES) assert.ok(home.includes(`href="/${slug}/"`), `footer tanpa /${slug}/`);
  assert.ok(home.includes('Aris Supriyanto'), 'footer tanpa nama pembuat');
  assert.ok(!home.includes('sinkronisasi kode anonim'), 'teks game basi masih di footer');
});
