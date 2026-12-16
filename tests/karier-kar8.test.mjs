// Tes integrasi akhir Fase 1 ekspansi (Sprint KAR-8): Kategori 13
// Karier & Administrasi Indonesia utuh — registry 10 tool
// (keywords = tags, FAQ, gradien/glyph bebas tabrakan dua arah),
// pencarian dua jalur (palet cermin jsSearch + search.wasm) posisi
// 0 untuk kueri representatif 10 tool baru + regresi tool lama,
// dan (bila dist/ ada) aritmetika 252/18/271/272, FAQ tampil =
// schema = registry, sitemap/llms.txt, nol tautan mati, beranda/
// kategori 0 .wasm. Fase ekspansi berikutnya menaikkan total di
// sini bersama sprint pemiliknya (pola tes KAR-3..KAR-7).
// Jalankan: node --test tests/karier-kar8.test.mjs
// (jalur wasm butuh public/wasm hasil build:wasm; asersi dist
// dilewati berlabel bila dist/ belum dibangun)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NEW = [
  'pas-foto', 'kompres-target-kb', 'cv-ats', 'generator-surat-resmi',
  'tanda-tangan', 'gabung-berkas-lamaran', 'checklist-dokumen-seleksi',
  'pembaca-nik', 'format-npwp-kk', 'label-pengiriman',
];
const CAT = 'Karier & Administrasi Indonesia';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry KAR-8: 246 tool / 18 kategori / 10 tool karier persis', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.deepEqual(
    registry.filter((t) => t.category === CAT).map((t) => t.slug).sort(),
    [...NEW].sort(),
  );
});

test('registry KAR-8: keywords = tags identik, FAQ, SEO, JS nol wasm (10/10)', () => {
  for (const slug of NEW) {
    const t = bySlug.get(slug);
    assert.deepEqual(t.keywords, t.tags, `${slug} keywords != tags`);
    assert.ok(t.faq.length >= 5, `${slug} FAQ < 5`);
    for (const f of t.faq) assert.ok(f.q && f.a, `${slug} FAQ kosong`);
    assert.ok(t.seoTitle && t.description && t.howTo.length >= 3, `${slug} SEO/howTo`);
    assert.equal(t.compiler, 'js', slug);
    assert.ok(!t.wasm, `${slug} wasm harus kosong`);
  }
});

function parsePairs(src, name) {
  const start = src.indexOf(name);
  const body = src.slice(start, src.indexOf('\n};', start));
  const out = new Map();
  for (const m of body.matchAll(/'([^']+)':\s*\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)) {
    out.set(m[1], [m[2], m[3]]);
  }
  return out;
}

test('gradien KAR-8: 10 pasangan + kategori nol tabrakan dua arah vs semua pasangan', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  const key = (p) => p.join('>');
  const rev = (p) => [p[1], p[0]].join('>');
  const audit = (label, pair, selfTool, selfCat) => {
    assert.ok(pair, `${label} tanpa gradien`);
    for (const [k, v] of toolGrad) {
      if (k === selfTool) continue;
      assert.notEqual(key(v), key(pair), `${label} tabrakan tool ${k}`);
      assert.notEqual(key(v), rev(pair), `${label} tabrakan terbalik tool ${k}`);
    }
    for (const [k, v] of catGrad) {
      if (k === selfCat) continue;
      assert.notEqual(key(v), key(pair), `${label} tabrakan kategori ${k}`);
      assert.notEqual(key(v), rev(pair), `${label} tabrakan terbalik kategori ${k}`);
    }
  };
  for (const slug of NEW) audit(slug, toolGrad.get(slug), slug, null);
  audit(CAT, catGrad.get(CAT), null, CAT);
});

test('glyph KAR-8: 10/10 ada dan unik', () => {
  const src = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...src.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  for (const slug of NEW) {
    assert.ok(glyphs.has(slug), `${slug} tanpa glyph`);
    const dup = [...glyphs].filter(([k, v]) => k !== slug && v === glyphs.get(slug)).map(([k]) => k);
    assert.deepEqual(dup, [], `${slug} glyph duplikat ${dup}`);
  }
});

// Cermin jsSearch palet (pola tests/ekspansi-platform.test.mjs).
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

const QUERIES = [
  ['pas foto', 'pas-foto'], ['pas foto 3x4', 'pas-foto'],
  ['kompres foto cpns', 'kompres-target-kb'], ['target kb', 'kompres-target-kb'],
  ['cv ats', 'cv-ats'], ['surat lamaran', 'cv-ats'],
  ['surat kuasa', 'generator-surat-resmi'], ['surat resign', 'generator-surat-resmi'],
  ['tanda tangan', 'tanda-tangan'], ['ttd digital', 'tanda-tangan'],
  ['gabung berkas lamaran', 'gabung-berkas-lamaran'], ['berkas lamaran satu pdf', 'gabung-berkas-lamaran'],
  ['checklist dokumen', 'checklist-dokumen-seleksi'], ['syarat cpns', 'checklist-dokumen-seleksi'],
  ['cek nik', 'pembaca-nik'], ['struktur nik', 'pembaca-nik'],
  ['format npwp', 'format-npwp-kk'], ['nomor kk', 'format-npwp-kk'],
  ['label pengiriman', 'label-pengiriman'], ['label thermal', 'label-pengiriman'],
  // Regresi tool lama sesudah 10 tool baru masuk indeks.
  ['rasio aspek', 'aspect-ratio-calculator'], ['hapus metadata', 'exif-stripper'],
  ['kompres gambar', 'image-compressor'],
];
// Kueri regresi khusus wasm: fallback JS palet adalah substring
// kasar (delta P-2 menyamakan data, bukan algoritma) — "json"
// menaruh json-csv di atas json-format dan "sha" menaruh
// css-box-shadow-generator di atas sha256-hash di fallback,
// perilaku lama sebelum Fase 1, bukan regresi KAR-8. Jalur utama
// palet adalah worker search.wasm di bawah ini.
const WASM_ONLY_QUERIES = [['json', 'json-format'], ['sha', 'sha256-hash']];

test('pencarian palet KAR-8: posisi 0 kueri representatif 10 tool + regresi lama', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}"`);
  }
});

test('pencarian wasm KAR-8: posisi 0 kueri representatif 10 tool + regresi lama', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-kar8-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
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
  const search = (q) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  for (const [q, expect] of [...QUERIES, ...WASM_ONLY_QUERIES]) {
    assert.equal(search(q)[0]?.id, expect, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
  // Seri tercatat KAR-5: "gabung pdf" dua teratas berkalimat pembeda.
  const gp = search('gabung pdf');
  assert.deepEqual(gp.slice(0, 2).map((h) => h.id), ['gabung-berkas-lamaran', 'merge-pdf']);
  assert.equal(gp[0].score, gp[1].score);
});

// ---- Asersi dist (dilewati berlabel bila belum build) ----
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'sitemap.xml'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

test('dist KAR-8: aritmetika 271 sitemap / 272 halaman, llms.txt lengkap', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.every((u) => u.startsWith('https://arc.ai.id')));
  for (const slug of NEW) assert.ok(locs.some((u) => u.includes(`/tools/${slug}`)), `sitemap ${slug}`);
  assert.ok(locs.some((u) => u.includes('/kategori/karier-administrasi-indonesia')));
  const htmlFiles = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) htmlFiles.push(p);
    }
  })(DIST);
  assert.equal(htmlFiles.length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  for (const slug of NEW) assert.ok(llms.includes(slug), `llms ${slug}`);
  assert.match(llms, /Karier/);
});

test('dist KAR-8: FAQ tampil = schema = registry, title/H1/meta (10/10)', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  for (const slug of NEW) {
    const t = bySlug.get(slug);
    const html = readFileSync(join(DIST, 'tools', slug, 'index.html'), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, `${slug} FAQPage schema`);
    assert.deepEqual(
      faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      t.faq.map((f) => [f.q, f.a]),
      `${slug} schema != registry`,
    );
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `${slug} FAQ tampil q: ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `${slug} FAQ tampil a: ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), `${slug} title`);
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), `${slug} H1`);
    assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), `${slug} meta`);
  }
});

test('dist KAR-8: nol tautan mati, saudara tertaut, kategori 10 kartu, beranda/kategori 0 wasm', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
  const htmlFiles = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) htmlFiles.push(p);
    }
  })(DIST);
  const dead = [];
  for (const f of htmlFiles) {
    for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#]*)"/g)) {
      const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?$/);
      const cm = m[1].match(/^\/kategori\/([a-z0-9-]+)\/?$/);
      if (tm && !bySlug.has(tm[1])) dead.push(`${f} -> ${m[1]}`);
      if (cm && !catSlugs.has(cm[1])) dead.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead, []);
  for (const slug of NEW) {
    const html = readFileSync(join(DIST, 'tools', slug, 'index.html'), 'utf8');
    const sibs = NEW.filter((x) => x !== slug && html.includes(`/tools/${x}`));
    assert.ok(sibs.length >= 2, `${slug} tautan saudara ${sibs.length}`);
  }
  // Tautan tertunda KAR-3 kini terpasang.
  const cv = readFileSync(join(DIST, 'tools/cv-ats/index.html'), 'utf8');
  for (const x of ['gabung-berkas-lamaran', 'tanda-tangan', 'checklist-dokumen-seleksi', 'pas-foto']) {
    assert.ok(cv.includes(`/tools/${x}`), `cv-ats -> ${x}`);
  }
  const cat = readFileSync(join(DIST, 'kategori/karier-administrasi-indonesia/index.html'), 'utf8');
  for (const slug of NEW) assert.ok(cat.includes(`/tools/${slug}`), `kategori kartu ${slug}`);
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
  const home = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(!home.includes('.wasm') && !home.includes('wasm_exec'), 'beranda 0 .wasm');
  assert.equal(
    readFileSync(join(DIST, '_headers'), 'utf8'),
    readFileSync(join(root, 'public/_headers'), 'utf8'),
    '_headers/CSP utuh',
  );
});
