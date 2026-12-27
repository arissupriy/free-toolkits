// Wave 3 layout Perangkat live + Simulasi (2026-12-27): tool
// bertanda 'perangkat'/'simulasi' di registry, panggung dominan di
// ToolLayout, kontrak SEO/splash/share utuh ID+EN. Daftar dinamis.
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
const byLayout = (lay) => [...registry.entries()]
  .filter(([, d]) => d.layout === lay).map(([s]) => s).sort();
const perangkat = byLayout('perangkat');
const simulasi = byLayout('simulasi');

test('registry: 15 perangkat + 11 simulasi Wave 3, wakil tiap keluarga termasuk', () => {
  assert.equal(perangkat.length, 15, perangkat.join(', '));
  assert.equal(simulasi.length, 11, simulasi.join(', '));
  for (const s of ['tes-webcam', 'tes-mic', 'tes-keyboard', 'qr-barcode-scanner',
    'screen-webcam-recorder', 'arah-kiblat', 'typing-test', 'tes-reaksi']) {
    assert.ok(perangkat.includes(s), `${s} harus perangkat`);
  }
  for (const s of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu', 'tasbih-digital',
    'simulasi-kpr', 'color-blindness-simulator']) {
    assert.ok(simulasi.includes(s), `${s} harus simulasi`);
  }
  // Wave sebelumnya tidak bergeser.
  assert.equal(byLayout('editor').length, 41);
  assert.equal(byLayout('batch').length, 82);
});

test('shell live di ToolLayout: panggung dominan, izin jujur, satu bar jempol', () => {
  const layout = read('src/layouts/ToolLayout.astro');
  assert.match(layout, /const isLive = layout === 'perangkat' \|\| layout === 'simulasi'/);
  assert.match(layout, /\[class\$="-panggung"\]/);
  assert.match(layout, /\[class\$="-awal"\]/);
  assert.match(layout, /\[class\$="-galat"\]/);
  assert.match(layout, /isLive && \(/);
});

const samples = [
  ['tes-webcam', 'perangkat'], ['tes-mic', 'perangkat'],
  ['tes-keyboard', 'perangkat'], ['arah-kiblat', 'perangkat'],
  ['spin-wheel', 'simulasi'], ['acak-nama', 'simulasi'],
  ['tasbih-digital', 'simulasi'], ['simulasi-kpr', 'simulasi'],
];
for (const [slug, lay] of samples) {
  for (const rel of [`tools/${slug}/index.html`, `en/tools/${slug}/index.html`]) {
    test(`${rel}: data-layout ${lay} + SEO/splash/share utuh`, () => {
      const html = dist(rel);
      assert.ok(html.includes(`data-layout="${lay}"`));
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

test('semua halaman ID+EN Wave 3 berarketipe benar; non-wave tidak ikut', () => {
  for (const [slugs, lay] of [[perangkat, 'perangkat'], [simulasi, 'simulasi']]) {
    for (const slug of slugs) {
      assert.ok(dist(`tools/${slug}/index.html`).includes(`data-layout="${lay}"`), `${slug} ID`);
      assert.ok(dist(`en/tools/${slug}/index.html`).includes(`data-layout="${lay}"`), `${slug} EN`);
    }
  }
  const html = dist('tools/sha256-hash/index.html');
  assert.ok(!html.includes('data-layout="perangkat"'));
  assert.ok(!html.includes('data-layout="simulasi"'));
  assert.ok(!html.includes('.dkk-meja'), 'CSS Wave 3 hanya di halaman Wave 3');
});
