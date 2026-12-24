// Pilot layout Wave 1 Editor/Studio di Studio 3D (2026-12-24):
// header satu baris, bottom nav situs mati di mobile editor, kanvas
// dominan — tanpa mengubah kontrak SEO/splash/share. Tes dist sesudah
// build + source untuk fondasi yang digeneralisasi ke Wave 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

test('fondasi arketipe editor: ToolLayout + token offset EditorChrome', () => {
  const layout = read('src/layouts/ToolLayout.astro');
  assert.match(layout, /data-layout=\{layout\}/);
  assert.match(layout, /const isEditor = layout === 'editor'/);
  assert.match(layout, /#bottom-nav \{ display: none; \}/);
  assert.match(layout, /--ed-site-bottom: 0px/);
  assert.match(layout, /--ed-chrome: 116px/);
  const chrome = read('src/components/ui/EditorChrome.astro');
  assert.match(chrome, /--ed-site-bottom: 68px/);
  assert.equal(count(chrome, /bottom: var\(--ed-site-bottom\)/g), 2,
    'dock + sheet inspector memakai token offset yang sama');
  // Fondasi Wave 1: arketipe dari field registry layout, bukan opt-in slug.
  assert.equal(JSON.parse(read('src/content/tools/studio-3d.json')).layout, 'editor');
  assert.match(read('src/pages/en/tools/[slug].astro'),
    /layout=\{entry\.data\.layout\}/, 'EN ikut arketipe editor dari registry');
});

for (const [rel, h1, fs] of [
  ['tools/studio-3d/index.html', 'Studio 3D Online — Buat, Edit &amp; Render Model Tanpa Upload', 'Layar penuh'],
  ['en/tools/studio-3d/index.html', '3D Studio — Create, Edit &amp; Render Models with No Upload', 'Full screen'],
]) {
  test(`${rel}: arketipe editor + SEO/splash/share utuh`, () => {
    const html = dist(rel);
    assert.ok(html.includes('data-layout="editor"'), 'main berarketipe editor');
    assert.equal(count(html, /<h1[\s>]/g), 1, 'tepat satu H1');
    assert.ok(html.includes(h1), 'H1 tetap judul SEO penuh');
    assert.match(html, /<link rel="canonical" href="https:\/\/arc\.ai\.id\/[^"]*"/);
    for (const lang of ['id', 'en', 'x-default']) {
      assert.ok(html.includes(`hreflang="${lang}"`), `hreflang ${lang} hilang`);
    }
    assert.ok(html.includes('application/ld+json'), 'JSON-LD hilang');
    assert.ok(html.includes('data-splash'), 'splash hilang');
    assert.equal(count(html, /data-share-variant=/g), 2, 'share ganda strategis utuh');
    assert.ok(html.includes(fs), 'label layar penuh utuh');
    assert.ok(html.includes('data-editor-root'), 'editor root utuh');
    assert.ok(html.includes('data-workspace'), 'workspace utuh');
  });
}

test('tool biasa tidak ikut arketipe editor pilot', () => {
  const html = dist('tools/sha256-hash/index.html');
  assert.ok(!html.includes('data-layout="editor"'));
  assert.ok(!html.includes('#bottom-nav{display:none}') && !html.includes('#bottom-nav { display: none; }'),
    'aturan matikan bottom nav hanya terbit di halaman editor');
});
