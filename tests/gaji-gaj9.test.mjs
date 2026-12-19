// Tes integrasi akhir Fase 2 ekspansi (Sprint GAJ-9): Kategori 14
// Kalkulator Gaji, Pajak & UMKM utuh — registry 13 tool
// (keywords = tags, FAQ 5, gradien/glyph bebas tabrakan dua arah),
// dataset beku bermeta lengkap + hash payload cocok, banner basi
// terpasang di tool berdataset, pencarian dua jalur (palet cermin
// jsSearch + search.wasm) posisi 0 kueri representatif 13 tool,
// kanibalisasi tercatat apa adanya (tidak di-hack), dan (bila
// dist/ ada) aritmetika 252/18/271/272, FAQ tampil = schema =
// registry, kategori tepat 13 kartu, nol tautan mati, tautan
// silang dua arah pasangan bernama, chunk dataset lazy hanya
// halaman pemilik, beranda/kategori 0 .wasm + 0 chunk dataset,
// CSP utuh. Fase ekspansi berikutnya menaikkan total di sini
// bersama sprint pemiliknya (pola karier-kar8).
// Jalankan: node --test tests/gaji-gaj9.test.mjs
// (jalur wasm butuh public/wasm hasil build:wasm; asersi dist
// dilewati berlabel bila dist/ belum dibangun)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NEW = [
  'gaji-bersih', 'kalkulator-thr', 'kalkulator-lembur',
  'kalkulator-pesangon', 'slip-gaji', 'kwitansi-umkm',
  'harga-jual-umkm', 'pajak-umkm', 'bphtb-pbb', 'simulasi-kpr',
  'pajak-kendaraan', 'token-listrik', 'patungan',
];
const CAT = 'Kalkulator Gaji, Pajak & UMKM';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry GAJ-9: 246 tool / 18 kategori / 13 tool gaji persis', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  // Wave F quick: kalkulator-ppn bergabung ke kategori pajak (14 tool);
  // 13 tool GAJ tetap diuji persis di tes berikutnya.
  assert.deepEqual(
    registry.filter((t) => t.category === CAT).map((t) => t.slug).sort(),
    [...NEW, 'kalkulator-ppn'].sort(),
  );
});

test('registry GAJ-9: keywords = tags identik, FAQ 5, SEO, JS nol wasm (13/13)', () => {
  for (const slug of NEW) {
    const t = bySlug.get(slug);
    assert.deepEqual(t.keywords, t.tags, `${slug} keywords != tags`);
    assert.equal(t.faq.length, 5, `${slug} FAQ harus 5`);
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

test('gradien GAJ-9: 13 pasangan + kategori nol tabrakan dua arah vs semua pasangan', () => {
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

test('glyph GAJ-9: 13/13 ada dan unik', () => {
  const src = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...src.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  for (const slug of NEW) {
    assert.ok(glyphs.has(slug), `${slug} tanpa glyph`);
    const dup = [...glyphs].filter(([k, v]) => k !== slug && v === glyphs.get(slug)).map(([k]) => k);
    assert.deepEqual(dup, [], `${slug} glyph duplikat ${dup}`);
  }
});

// Dataset regulasi Fase 2 (kwitansi-umkm + patungan tanpa dataset
// tarif; id-holidays dataset SKB lama dipakai berlabel snapshot).
const DATASETS = [
  'id-payroll.json', 'id-thr-lembur.json', 'id-pesangon.json',
  'id-marketplace-fee.json', 'id-pph-umkm.json', 'id-bphtb-pbb.json',
  'id-kpr-ltv.json', 'id-pkb.json', 'id-plat.json', 'id-pln.json',
];

test('dataset GAJ-9: meta lengkap + hash payload cocok (10/10)', () => {
  for (const file of DATASETS) {
    const d = JSON.parse(readFileSync(join(root, 'src/data', file), 'utf8'));
    const { meta, ...payload } = d;
    assert.ok(meta, `${file} tanpa meta`);
    assert.ok(Array.isArray(meta.sumberResmi) && meta.sumberResmi.length >= 1, `${file} sumberResmi`);
    assert.ok(Array.isArray(meta.nomorAturan) && meta.nomorAturan.length >= 1, `${file} nomorAturan`);
    assert.match(meta.tanggalBerlaku, /^\d{4}-\d{2}-\d{2}$/, `${file} tanggalBerlaku`);
    assert.match(meta.validUntil, /^\d{4}-\d{2}-\d{2}$/, `${file} validUntil`);
    assert.match(meta.frozenAt, /^\d{4}-\d{2}-\d{2}$/, `${file} frozenAt`);
    assert.ok(Array.isArray(meta.unverified) && meta.unverified.length >= 1, `${file} register UNVERIFIED`);
    assert.equal(
      createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
      meta.sha256,
      `${file} hash payload != meta.sha256`,
    );
    console.log(`  ${file}: berlaku ${meta.tanggalBerlaku}, validUntil ${meta.validUntil}, frozenAt ${meta.frozenAt}, UNVERIFIED ${meta.unverified.length}`);
  }
});

test('banner basi + label provenans terpasang di 11 tool berdataset', () => {
  const comp = {
    'gaji-bersih': 'GajiBersih', 'kalkulator-thr': 'KalkulatorThr',
    'kalkulator-lembur': 'KalkulatorLembur', 'kalkulator-pesangon': 'KalkulatorPesangon',
    'slip-gaji': 'SlipGaji', 'harga-jual-umkm': 'HargaJualUmkm',
    'pajak-umkm': 'PajakUmkm', 'bphtb-pbb': 'BphtbPbb',
    'simulasi-kpr': 'SimulasiKpr', 'pajak-kendaraan': 'PajakKendaraan',
    'token-listrik': 'TokenListrik',
  };
  for (const [slug, name] of Object.entries(comp)) {
    const src = readFileSync(join(root, `src/components/tools/${name}Tool.astro`), 'utf8');
    assert.match(src, /basi/i, `${slug} tanpa banner/logika basi`);
    assert.ok(src.includes('LabelProvenans'), `${slug} tanpa label provenans`);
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

// Kueri representatif per tool, gabungan sprint pemilik GAJ-2..8
// (3-4 per tool, 13/13 tool terwakili).
const QUERIES = [
  ['gaji bersih', 'gaji-bersih'], ['pph 21 ter', 'gaji-bersih'], ['take home pay', 'gaji-bersih'],
  ['kalkulator thr', 'kalkulator-thr'], ['thr proporsional', 'kalkulator-thr'],
  ['kalkulator lembur', 'kalkulator-lembur'], ['upah lembur 173', 'kalkulator-lembur'],
  ['kalkulator pesangon', 'kalkulator-pesangon'], ['pesangon pensiun', 'kalkulator-pesangon'],
  ['slip gaji', 'slip-gaji'], ['generator slip gaji', 'slip-gaji'],
  ['nota penjualan umkm', 'kwitansi-umkm'], ['struk kasir', 'kwitansi-umkm'],
  ['kalkulator harga jual', 'harga-jual-umkm'], ['fee marketplace', 'harga-jual-umkm'],
  ['pph final umkm', 'pajak-umkm'], ['bebas pajak omzet 500 juta', 'pajak-umkm'],
  ['kalkulator bphtb', 'bphtb-pbb'], ['biaya notaris ppat', 'bphtb-pbb'],
  ['simulasi kpr', 'simulasi-kpr'], ['dsr cicilan gaji', 'simulasi-kpr'], ['dp rumah', 'simulasi-kpr'],
  ['kalkulator pajak kendaraan', 'pajak-kendaraan'], ['swdkllj', 'pajak-kendaraan'],
  ['token listrik dapat berapa kwh', 'token-listrik'], ['tarif listrik pln per kwh', 'token-listrik'],
  ['split bill online', 'patungan'], ['kalkulator patungan', 'patungan'],
];

test('pencarian palet GAJ-9: posisi 0 kueri representatif 13 tool', () => {
  assert.equal(new Set(QUERIES.map(([, s]) => s)).size, 13, 'kueri mewakili 13 tool');
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-9: posisi 0 kueri 13 tool + kanibalisasi tercatat', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj9-${process.pid}.cjs`;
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
  for (const [q, expect] of QUERIES) {
    assert.equal(search(q)[0]?.id, expect, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
  // Kanibalisasi (GAJ-7/GAJ-9, diperbarui TAM-10): bonus
  // frasa judul/keyword matcher search (urutan kata
  // membedakan pasangan arah-berlawanan word/pdf) membuat
  // frasa persis di keywords simulasi-kpr ("cicilan rumah",
  // "kalkulator kpr") dan kwitansi-umkm ("kwitansi online")
  // kini menang sesuai intent atas tool Keuangan lama yang
  // dulu seri/menang tie-break alfabet.
  for (const q of ['cicilan rumah', 'kalkulator kpr']) {
    const hits = search(q);
    assert.equal(hits[0]?.id, 'simulasi-kpr', `kanibalisasi "${q}" teratas`);
    assert.equal(hits[1]?.id, 'loan-amortization-calculator', `kanibalisasi "${q}" kedua`);
    console.log(`  kanibalisasi "${q}": ${hits.slice(0, 2).map((h) => `${h.id}:${h.score}`).join(' ')}`);
  }
  const kw = search('kwitansi online');
  assert.deepEqual(kw.slice(0, 2).map((h) => h.id), ['kwitansi-umkm', 'invoice-receipt-generator']);
  assert.ok(kw[0].score > kw[1].score);
});

// ---- Asersi dist (dilewati berlabel bila belum build) ----
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'sitemap.xml'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function htmlFiles() {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) out.push(p);
    }
  })(DIST);
  return out;
}
const pageHtml = (slug) => readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');

test('dist GAJ-9: aritmetika 271 sitemap / 272 halaman, llms.txt, kategori tepat 13', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.every((u) => u.startsWith('https://arc.ai.id')));
  for (const slug of NEW) assert.ok(locs.some((u) => u.includes(`/tools/${slug}`)), `sitemap ${slug}`);
  assert.ok(locs.some((u) => u.includes('/kategori/kalkulator-gaji-pajak-umkm')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.match(llms, /## Kalkulator Gaji, Pajak & UMKM/);
  for (const slug of NEW) assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  const catTools = [...new Set([...cat.matchAll(/href="\/tools\/([a-z0-9-]+)\/?"/g)].map((m) => m[1]))];
  assert.deepEqual(catTools.sort(), [...NEW, 'kalkulator-ppn'].sort(), 'halaman kategori tepat 14 kartu tool (13 GAJ + PPN Wave F)');
  assert.ok(!cat.includes('.wasm') && !cat.includes('wasm_exec'), 'kategori 0 .wasm');
});

test('dist GAJ-9: FAQ 5 tampil = schema = registry, title/H1/meta (13/13)', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  for (const slug of NEW) {
    const t = bySlug.get(slug);
    const html = pageHtml(slug);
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

test('dist GAJ-9: nol tautan mati, tautan silang dua arah, CSP utuh', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
  const dead = [];
  for (const f of htmlFiles()) {
    for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#]*)"/g)) {
      const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?$/);
      const cm = m[1].match(/^\/kategori\/([a-z0-9-]+)\/?$/);
      if (tm && !bySlug.has(tm[1])) dead.push(`${f} -> ${m[1]}`);
      if (cm && !catSlugs.has(cm[1])) dead.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead, []);
  // Setiap tool menaut >= 8 saudara sekategori (related 8 +
  // CROSS_LINKS); pasangan bernama spec §1.B + klaster dua arah.
  for (const slug of NEW) {
    const sibs = NEW.filter((x) => x !== slug && pageHtml(slug).includes(`/tools/${x}`));
    assert.ok(sibs.length >= 8, `${slug} tautan saudara ${sibs.length} < 8`);
  }
  const pairs = [
    ['gaji-bersih', 'slip-gaji'], ['gaji-bersih', 'kalkulator-thr'],
    ['gaji-bersih', 'kalkulator-lembur'], ['gaji-bersih', 'kalkulator-pesangon'],
    ['gaji-bersih', 'freelance-rate-calculator'], ['gaji-bersih', 'simulasi-kpr'],
    ['slip-gaji', 'kwitansi-umkm'], ['slip-gaji', 'invoice-receipt-generator'],
    ['kwitansi-umkm', 'invoice-receipt-generator'], ['kwitansi-umkm', 'barcode-generator'],
    ['kwitansi-umkm', 'harga-jual-umkm'], ['kwitansi-umkm', 'pajak-umkm'],
    ['kwitansi-umkm', 'patungan'], ['harga-jual-umkm', 'pajak-umkm'],
    ['harga-jual-umkm', 'margin-markup-calculator'],
    ['harga-jual-umkm', 'freelance-rate-calculator'],
    ['harga-jual-umkm', 'token-listrik'],
    ['pajak-umkm', 'invoice-receipt-generator'], ['pajak-umkm', 'bphtb-pbb'],
    ['bphtb-pbb', 'simulasi-kpr'], ['bphtb-pbb', 'loan-amortization-calculator'],
    ['bphtb-pbb', 'pajak-kendaraan'], ['simulasi-kpr', 'loan-amortization-calculator'],
    ['pajak-kendaraan', 'token-listrik'], ['pajak-kendaraan', 'patungan'],
    ['token-listrik', 'patungan'], ['patungan', 'percentage-calculator'],
  ];
  for (const [a, b] of pairs) {
    assert.ok(pageHtml(a).includes(`/tools/${b}`), `${a} -> ${b}`);
    assert.ok(pageHtml(b).includes(`/tools/${a}`), `${b} -> ${a}`);
  }
  assert.equal(
    readFileSync(join(DIST, '_headers'), 'utf8'),
    readFileSync(join(root, 'public/_headers'), 'utf8'),
    '_headers/CSP utuh',
  );
});

// Pemilik dataset per halaman (chunk bersama klaster: umkm.ts
// memuat fee+pph untuk harga/pajak, properti.ts memuat
// bphtb+ltv untuk bphtb/kpr, thr-lembur.ts memuat payroll untuk
// PPh THR sehingga kalkulator-lembur ikut menjangkau id-payroll
// lewat chunk bersama — lazy sekategori, bukan beranda).
const PAGE_DATASETS = {
  'gaji-bersih': ['id-payroll'],
  'kalkulator-thr': ['id-payroll', 'id-thr-lembur'],
  'kalkulator-lembur': ['id-payroll', 'id-thr-lembur'],
  'kalkulator-pesangon': ['id-pesangon'],
  'slip-gaji': ['id-payroll'],
  'kwitansi-umkm': [],
  'harga-jual-umkm': ['id-marketplace-fee', 'id-pph-umkm'],
  'pajak-umkm': ['id-marketplace-fee', 'id-pph-umkm'],
  'bphtb-pbb': ['id-bphtb-pbb', 'id-kpr-ltv'],
  'simulasi-kpr': ['id-bphtb-pbb', 'id-kpr-ltv'],
  'pajak-kendaraan': ['id-pkb', 'id-plat'],
  'token-listrik': ['id-pln'],
  'patungan': [],
};
const MARKERS = [...new Set(Object.values(PAGE_DATASETS).flat())];

test('dist GAJ-9: chunk dataset lazy hanya pemilik, ukuran 13 halaman (D-8)', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunkMarkers = new Map(chunks.map((c) => {
    const s = readFileSync(join(astroDir, c), 'utf8');
    return [c, MARKERS.filter((m) => s.includes(m))];
  }));
  const reachable = (html) => {
    const seen = new Set([...html.matchAll(/_astro\/([A-Za-z0-9._-]+\.js)/g)].map((m) => m[1]));
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of [...seen]) {
        const p = join(astroDir, c);
        if (!existsSync(p)) continue;
        const src = readFileSync(p, 'utf8');
        for (const o of chunks) {
          if (!seen.has(o) && src.includes(o)) { seen.add(o); grew = true; }
        }
      }
    }
    return seen;
  };
  for (const slug of NEW) {
    const html = pageHtml(slug);
    const direct = [...new Set([...html.matchAll(/_astro\/([A-Za-z0-9._-]+\.js)/g)].map((m) => m[1]))]
      .filter((c) => existsSync(join(astroDir, c)));
    const raw = direct.reduce((n, c) => n + statSync(join(astroDir, c)).size, 0);
    const gz = direct.reduce((n, c) => n + gzipSync(readFileSync(join(astroDir, c))).length, 0);
    const found = [...new Set([...reachable(html)].flatMap((c) => chunkMarkers.get(c) ?? []))].sort();
    assert.deepEqual(found, [...PAGE_DATASETS[slug]].sort(), `${slug} dataset terjangkau`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${slug} 0 wasm (JS murni)`);
    console.log(`  ${slug}: JS langsung ${direct.length} chunk raw ${raw} B gzip ${gz} B; dataset ${found.join(',') || '-'}`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    const found = [...new Set([...reachable(html)].flatMap((c) => chunkMarkers.get(c) ?? []))];
    assert.deepEqual(found, [], `${label} 0 chunk dataset kategori`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
