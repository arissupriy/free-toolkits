// Fondasi Wave 1 layout Editor/Studio (2026-12-24): field registry
// `layout` memilih arketipe, 39 tool Wave 1 + Studio Film bertanda 'editor', halaman
// ID+EN memakai kerangka editor tanpa mengubah kontrak SEO/splash/share.
// Daftar tool dibaca dinamis dari registry — bukan hardcode slug di
// halaman. Tes dist sesudah build + source untuk fondasinya.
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

// Registry = sumber kebenaran daftar arketipe.
const registry = new Map(
  readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.replace(/\.json$/, ''), JSON.parse(read(join('src/content/tools', f)))]),
);
const editorSlugs = [...registry.entries()]
  .filter(([, d]) => d.layout === 'editor')
  .map(([slug]) => slug)
  .sort();

test('registry: tepat 41 tool layout editor (39 Wave 1 + Studio Film + Arena AI), nilai lain sah', () => {
  assert.equal(editorSlugs.length, 41, `layout editor: ${editorSlugs.join(', ')}`);
  const lib = read('src/lib/tool-layout.ts');
  const archetypes = [...lib.matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(archetypes, [
    'editor', 'batch', 'perangkat', 'simulasi', 'lab',
    'pemeriksa', 'dataset', 'generator', 'kalkulator', 'konverter',
  ], 'nama arketipe wave lain siap di enum');
  for (const [slug, d] of registry) {
    if (d.layout !== undefined) {
      assert.ok(archetypes.includes(d.layout), `${slug}: layout ${d.layout} di luar enum`);
    }
  }
  // Wave 1 + Studio Film (tool editor baru fase 1) yang ditandai;
  // arketipe wave lain belum berjalan.
  const marked = [...registry.values()].filter((d) => d.layout !== undefined);
  assert.equal(marked.filter((d) => d.layout === 'editor').length, 41, 'editor tetap 41 sesudah Wave 2');
  assert.ok(editorSlugs.includes('studio-film'), 'Studio Film arketipe editor');
  assert.ok(editorSlugs.includes('arena-ai'), 'Arena AI arketipe editor');
});

test('skema + halaman slug: layout mengalir dari registry, bukan opt-in slug', () => {
  assert.match(read('src/content.config.ts'), /layout: z\.enum\(TOOL_LAYOUTS/);
  for (const page of ['src/pages/tools/[slug].astro', 'src/pages/en/tools/[slug].astro']) {
    const src = read(page);
    assert.match(src, /layout=\{entry\.data\.layout\}/, `${page} meneruskan layout registry`);
    assert.ok(!src.includes('compactEditor'), `${page}: opt-in compactEditor lama hilang`);
  }
  const layout = read('src/layouts/ToolLayout.astro');
  assert.ok(!layout.includes('compactEditor'), 'ToolLayout: compactEditor diganti prop layout');
  assert.match(layout, /data-layout=\{layout\}/);
  assert.match(layout, /const isEditor = layout === 'editor'/);
});

test('fondasi CSS editor non-app + non-EditorChrome di ToolLayout', () => {
  const layout = read('src/layouts/ToolLayout.astro');
  // .ed-root non-app pas 100% (bukan calc+margin negatif padding lama),
  // mengisi viewport pertama, fullscreen/expanded tidak ditimpa.
  assert.match(layout, /\.ed-root:not\(\.ed-root--app\):not\(:fullscreen\):not\(\.ed-expanded\) \{\s*\n\s*width: 100%; margin: 0;/);
  assert.match(layout, /height: min\(calc\(100dvh - 124px\), 980px\)/);
  assert.match(layout, /grid-template-rows: minmax\(0, 1fr\)/);
  assert.match(layout, /@media \(max-width: 900px\) \{[\s\S]*?--ed-site-bottom: 0px/);
  assert.match(layout, /grid-template-rows: auto minmax\(0, 1fr\)/);
  assert.match(layout, /\[data-workspace\]:not\(:has\(\.ed-root\)\)/);
  assert.match(layout, /#bottom-nav \{ display: none; \}/);
});

// Sampel tiap keluarga: app, EditorChrome non-app, tanpa EditorChrome.
const samples = ['studio-3d', 'photo-editor', 'csv-studio', 'markdown-editor', 'css-grid-flexbox-playground'];
for (const slug of samples) {
  assert.ok(editorSlugs.includes(slug), `sampel ${slug} harus anggota Wave 1`);
}
for (const slug of samples) {
  for (const rel of [`tools/${slug}/index.html`, `en/tools/${slug}/index.html`]) {
    test(`${rel}: data-layout editor + SEO/splash/share utuh`, () => {
      const html = dist(rel);
      assert.ok(html.includes('data-layout="editor"'), 'main berarketipe editor');
      assert.equal(count(html, /<h1[\s>]/g), 1, 'tepat satu H1 statis');
      assert.match(html, /<link rel="canonical" href="https:\/\/arc\.ai\.id\/[^"]*"/);
      for (const lang of ['id', 'en', 'x-default']) {
        assert.ok(html.includes(`hreflang="${lang}"`), `hreflang ${lang} hilang`);
      }
      assert.ok(html.includes('application/ld+json'), 'JSON-LD hilang');
      assert.ok(html.includes('data-splash'), 'splash hilang');
      assert.equal(count(html, /data-share-variant=/g), 2, 'share ganda strategis utuh');
      assert.ok(html.includes('data-workspace'), 'workspace utuh');
    });
  }
}

test('semua 40 halaman ID editor; EN editor hanya anggota Wave 1 + Studio Film', () => {
  for (const slug of editorSlugs) {
    const html = dist(`tools/${slug}/index.html`);
    assert.ok(html.includes('data-layout="editor"'), `${slug} ID belum arketipe editor`);
  }
  const enDir = join(root, 'dist/en/tools');
  const enEditor = readdirSync(enDir)
    .filter((slug) => existsSync(join(enDir, slug, 'index.html')))
    .filter((slug) => readFileSync(join(enDir, slug, 'index.html'), 'utf8').includes('data-layout="editor"'))
    .sort();
  for (const slug of enEditor) {
    assert.ok(editorSlugs.includes(slug), `EN ${slug} editor tapi bukan Wave 1/Studio Film`);
  }
  for (const slug of samples) {
    assert.ok(enEditor.includes(slug), `EN ${slug} harus ikut arketipe editor`);
  }
});

test('tool non-wave tidak ikut arketipe editor', () => {
  for (const rel of ['tools/sha256-hash/index.html', 'en/tools/sha256-hash/index.html']) {
    const html = dist(rel);
    assert.ok(!html.includes('data-layout="editor"'), `${rel} ikut editor`);
    assert.ok(!html.includes('#bottom-nav { display: none; }'),
      'aturan matikan bottom nav hanya terbit di halaman editor');
    assert.ok(!html.includes('--ed-site-bottom: 0px'),
      'offset dock arketipe hanya terbit di halaman editor');
  }
  // Lab (Wave 4, belum berjalan) tetap layout standar.
  const lab = [...registry.keys()].find((s) => s.startsWith('lab-'));
  assert.ok(lab && !dist(`tools/${lab}/index.html`).includes('data-layout="editor"'),
    'Lab belum masuk arketipe editor');
});

test('sitemap 834 URL (832 + Arena AI ID/EN)', () => {
  const xml = dist('sitemap.xml');
  assert.equal(count(xml, /<loc>/g), 834);
});
