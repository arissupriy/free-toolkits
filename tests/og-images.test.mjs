// OG image per tool (perintah Aris 2026-12-24): 1200x630 WebP per tool
// ID+EN dibangkitkan saat build dari registry/overlay. Tes membaca dist:
// jumlah berkas = registry x2, meta halaman tool menunjuk gambarnya
// sendiri + width/height/alt, berkas ada dan wajar ukurannya.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const slugs = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));

test('og per tool: berkas dist lengkap ID+EN, WebP, ukuran wajar', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/og-manifest.json'), 'utf8'));
  assert.equal(Object.keys(manifest.id).length, slugs.length, 'manifest ID != registry');
  assert.equal(Object.keys(manifest.en).length, slugs.length, 'manifest EN != registry');
  let total = 0;
  for (const locale of ['id', 'en']) {
    for (const slug of slugs) {
      const rel = manifest[locale][slug];
      assert.ok(rel?.startsWith('/og/') && rel.endsWith('.webp'), `${locale}/${slug}: path manifest ${rel}`);
      const file = join(root, 'dist', rel);
      assert.ok(existsSync(file), `dist${rel} hilang`);
      const buf = readFileSync(file);
      assert.equal(buf.subarray(0, 4).toString(), 'RIFF', `${rel} bukan WebP`);
      assert.equal(buf.subarray(8, 12).toString(), 'WEBP', `${rel} bukan WebP`);
      assert.ok(buf.length < 200_000, `${rel} terlalu besar: ${buf.length}`);
      total += buf.length;
    }
  }
  assert.ok(total < 40_000_000, `total OG ${(total / 1e6).toFixed(1)}MB melewati anggaran 40MB`);
});

test('og per tool: meta halaman tool menunjuk gambar sendiri + dimensi + alt', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/og-manifest.json'), 'utf8'));
  for (const slug of ['gaji-bersih', 'image-compressor', 'lab-cache-poisoning']) {
    for (const [locale, page] of [['id', `tools/${slug}/index.html`], ['en', `en/tools/${slug}/index.html`]]) {
      const html = readFileSync(join(root, 'dist', page), 'utf8');
      assert.ok(html.includes(`property="og:image" content="https://arc.ai.id${manifest[locale][slug]}"`),
        `${page}: og:image bukan gambar tool sendiri`);
      assert.ok(html.includes('property="og:image:width" content="1200"'), `${page}: width hilang`);
      assert.ok(html.includes('property="og:image:height" content="630"'), `${page}: height hilang`);
      assert.ok(/property="og:image:alt" content="[^"]+"/.test(html), `${page}: alt hilang`);
      assert.ok(html.includes('property="og:image:type" content="image/webp"'), `${page}: type hilang`);
    }
  }
  // Beranda/kategori tetap generik.
  const home = readFileSync(join(root, 'dist/index.html'), 'utf8');
  assert.ok(home.includes('property="og:image" content="https://arc.ai.id/og.png"'), 'beranda harus tetap og.png generik');
});
