// Wave 2 layout Batch/Berkas (2026-12-27): 82 tool antrean berkas
// bertanda 'batch' di registry, kerangka antrean di ToolLayout,
// kontrak SEO/splash/share utuh ID+EN. Daftar dibaca dinamis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const dist = (rel) => {
  const p = join(root, 'dist', rel);
  assert.ok(existsSync(p), `dist/${rel} tidak ada — jalankan npm run build dulu`);
  return readFileSync(p, 'utf8');
};
const count = (html, re) => [...html.matchAll(re)].length;
const registry = new Map(
  readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.replace(/\.json$/, ''), JSON.parse(read(join('src/content/tools', f)))]),
);
const batchSlugs = [...registry.entries()]
  .filter(([, d]) => d.layout === 'batch').map(([s]) => s).sort();

test('registry: 82 tool batch Wave 2, keluarga gambar+PDF termasuk', () => {
  assert.equal(batchSlugs.length, 82, batchSlugs.join(', '));
  for (const s of ['image-compressor', 'merge-pdf', 'zip-creator-extractor',
    'kompres-video', 'ocr-pdf', 'csv-viewer', 'epub-reader', 'edit-pdf']) {
    assert.ok(batchSlugs.includes(s), `${s} harus Wave 2`);
  }
});

test('shell batch di ToolLayout: antrean dominan, satu bar jempol', () => {
  const layout = read('src/layouts/ToolLayout.astro');
  assert.match(layout, /const isBatch = layout === 'batch'/);
  assert.match(layout, /\[data-workspace\] \[data-dropzone\]/);
  assert.match(layout, /\.fq-list/);
  assert.match(layout, /a\[download\]/);
  assert.match(layout, /isBatch && \(/);
});

const samples = ['image-compressor', 'merge-pdf', 'zip-creator-extractor',
  'kompres-video', 'ocr-pdf', 'csv-viewer'];
for (const slug of samples) {
  for (const rel of [`tools/${slug}/index.html`, `en/tools/${slug}/index.html`]) {
    test(`${rel}: data-layout batch + SEO/splash/share utuh`, () => {
      const html = dist(rel);
      assert.ok(html.includes('data-layout="batch"'));
      assert.equal(count(html, /<h1[\s>]/g), 1);
      assert.match(html, /<link rel="canonical" href="https:\/\/arc\.ai\.id\/[^"]*"/);
      for (const lang of ['id', 'en', 'x-default']) assert.ok(html.includes(`hreflang="${lang}"`));
      assert.ok(html.includes('application/ld+json'));
      assert.ok(html.includes('data-splash'));
      assert.equal(count(html, /data-share-variant=/g), 2);
      assert.ok(html.includes('data-workspace'));
      assert.ok(html.includes('#bottom-nav { display: none; }'), 'satu bar bawah mobile');
    });
  }
}

test('semua halaman ID+EN batch berarketipe batch; non-wave tidak ikut', () => {
  for (const slug of batchSlugs) {
    assert.ok(dist(`tools/${slug}/index.html`).includes('data-layout="batch"'), `${slug} ID`);
    assert.ok(dist(`en/tools/${slug}/index.html`).includes('data-layout="batch"'), `${slug} EN`);
  }
  const html = dist('tools/sha256-hash/index.html');
  assert.ok(!html.includes('data-layout="batch"'));
  assert.ok(!html.includes('.fq-list'), 'CSS batch hanya di halaman batch');
});
