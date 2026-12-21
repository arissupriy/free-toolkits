// Tes Node prasyarat platform ekspansi Fase 1 (Sprint 0):
// Delta P-1 FAQPage JSON-LD + Delta P-2 skema tags / konsistensi
// dua jalur pencarian (palet SiteNav vs search.wasm).
// Jalankan: node --test tests/ekspansi-platform.test.mjs
// (jalur wasm butuh public/wasm hasil build:wasm, pola
// tests/search-engine.test.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { faqJsonLd } from '../src/lib/seo.ts';
import { searchTerms } from '../src/lib/search-terms.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolsDir = join(root, 'src/content/tools');
const registry = readdirSync(toolsDir)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(toolsDir, f), 'utf8')) }));

// ===== Delta P-1: FAQPage JSON-LD =====

test('faqJsonLd: kosong -> null (tool tanpa FAQ nol schema FAQ)', () => {
  assert.equal(faqJsonLd([]), null);
  assert.equal(faqJsonLd(undefined), null);
});

test('faqJsonLd: bentuk FAQPage, teks persis deklarasi registry', () => {
  const faq = [
    { q: 'Apakah foto saya diunggah?', a: 'Tidak. Semua proses di browser.' },
    { q: 'Ukuran 3×4 berapa piksel?', a: '354×472 piksel pada 300 dpi.' },
  ];
  const ld = faqJsonLd(faq);
  assert.equal(ld['@context'], 'https://schema.org');
  assert.equal(ld['@type'], 'FAQPage');
  assert.equal(ld.mainEntity.length, 2);
  assert.deepEqual(ld.mainEntity[0], {
    '@type': 'Question',
    name: 'Apakah foto saya diunggah?',
    acceptedAnswer: { '@type': 'Answer', text: 'Tidak. Semua proses di browser.' },
  });
  assert.equal(ld.mainEntity[1].name, faq[1].q);
  assert.equal(ld.mainEntity[1].acceptedAnswer.text, faq[1].a);
});

test('wiring FAQ: skema faq + ToolLayout kondisional + diteruskan [slug]', () => {
  const config = readFileSync(join(root, 'src/content.config.ts'), 'utf8');
  assert.match(config, /faq:\s*z\.array\(z\.object\(\{\s*q:\s*z\.string\(\),\s*a:\s*z\.string\(\)\s*\}\)\)\.default\(\[\]\)/);
  const layout = readFileSync(join(root, 'src/layouts/ToolLayout.astro'), 'utf8');
  assert.match(layout, /faqJsonLd\(faq\)/);
  assert.match(layout, /faq\.length > 0/);
  assert.match(layout, /<details/);
  assert.match(layout, /c\.faqHeading/);
  const i18n = readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8');
  assert.match(i18n, /Pertanyaan yang sering diajukan/);
  assert.match(i18n, /Frequently asked questions/);
  const page = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.match(page, /faq=\{entry\.data\.faq\}/);
});

// ===== Delta P-2: tags + union keywords/tags =====

test('searchTerms: union keywords+tags ter-dedupe, urutan stabil', () => {
  assert.deepEqual(searchTerms(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
  assert.deepEqual(searchTerms(undefined, ['x']), ['x']);
  assert.deepEqual(searchTerms(['y'], undefined), ['y']);
  assert.deepEqual(searchTerms(undefined, undefined), []);
  // Tool baru: keywords = tags identik -> tidak ada kata ganda.
  assert.deepEqual(searchTerms(['pas foto', 'cpns'], ['pas foto', 'cpns']), ['pas foto', 'cpns']);
});

test('registry: union tidak pernah kehilangan keywords maupun tags', () => {
  for (const t of registry) {
    const union = searchTerms(t.keywords, t.tags);
    assert.ok(union.length > 0, `${t.slug} tanpa kata pencarian`);
    for (const w of [...(t.keywords ?? []), ...(t.tags ?? [])]) {
      assert.ok(union.includes(w), `${t.slug} kehilangan "${w}"`);
    }
  }
});

test('wiring tags: skema + katalog eksternal + indeks wasm satu definisi', () => {
  const config = readFileSync(join(root, 'src/content.config.ts'), 'utf8');
  assert.match(config, /tags:\s*z\.array\(z\.string\(\)\)\.default\(\[\]\)/);
  // Gelombang 2: katalog eksternal dibangun di src/lib/catalog.ts.
  const nav = readFileSync(join(root, 'src/lib/catalog.ts'), 'utf8');
  assert.match(nav, /searchTerms\(t\.data\.keywords, t\.data\.tags\)/);
  const idx = readFileSync(join(root, 'scripts/build-search-index.mjs'), 'utf8');
  assert.match(idx, /searchTerms\(d\.keywords, d\.tags\)/);
  assert.doesNotMatch(idx, /keywords \?\? d\.tags/);
});

// Cermin jsSearch di src/lib/search-client.ts (fallback palet).
function paletteSearch(query, limit = 8) {
  const q = query.toLowerCase().trim();
  return registry
    .map((t) => {
      const title = t.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}

test('palet: kueri tag-only "rasio aspek" ketemu (sebelum fix 0 hasil)', () => {
  // aspect-ratio-calculator dulu 1 dari 62 entri tag-only yang tags-nya
  // terbuang skema; gelombang 3 melengkapi keywords-nya, tetapi kueri
  // dari tags tetap harus menemukan tool yang sama di posisi 0.
  const t = registry.find((x) => x.slug === 'aspect-ratio-calculator');
  assert.ok(t.tags?.includes('rasio aspek'));
  const hits = paletteSearch('rasio aspek');
  assert.equal(hits[0]?.slug, 'aspect-ratio-calculator');
});

test('palet: kueri representatif ketemu tool yang benar', () => {
  assert.equal(paletteSearch('hapus metadata')[0]?.slug, 'exif-stripper');
  assert.ok(paletteSearch('json').some((h) => h.slug === 'json-format'));
});

// ===== Jalur wasm: kueri yang sama, posisi 0 =====

const require = createRequire(import.meta.url);
async function loadSearch() {
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-ekspansi-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(join(process.env.HOME, '.local/toolchains/tinygo/targets/wasm_exec.js'), 'utf8'));
  delete require.cache[tmp];
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest['search']));
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(typeof globalThis.wasmRun, 'function');
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  return (q, limit = 8) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
}

test('wasm: "rasio aspek" posisi 0 aspect-ratio-calculator', async () => {
  const search = await loadSearch();
  assert.equal(search('rasio aspek')[0]?.id, 'aspect-ratio-calculator');
  assert.equal(search('hapus metadata')[0]?.id, 'exif-stripper');
  assert.equal(search('json')[0]?.id, 'json-format');
});
