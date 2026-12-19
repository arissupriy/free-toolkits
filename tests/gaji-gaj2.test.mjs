// Tes Sprint GAJ-2 (Kategori 14): komponen rincian bersama + shell
// kategori + gaji-bersih. Fixture hitung dari mesin id-payroll
// (contoh Rp10jt TK/0, K/3, di bawah ambang TER, tunjangan,
// tarif kustom, rekalkulasi Desember), registry keywords=tags +
// FAQ 5, gradien/glyph bebas tabrakan dua arah, pencarian palet +
// search.wasm posisi 0, dan (bila dist/ ada) aritmetika
// 252/18/271/272, FAQ tampil=schema=registry, nol tautan mati,
// dataset payroll lazy hanya di halaman gaji-bersih (delta D-8),
// beranda/kategori 0 .wasm + 0 chunk dataset, CSP utuh.
// Jalankan: node --test tests/gaji-gaj2.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hitungGajiBersih } from '../src/lib/id-payroll/gaji-bersih.ts';
import { ambangTerNol, bpjsDefaults } from '../src/lib/id-payroll/index.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAT = 'Kalkulator Gaji, Pajak & UMKM';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

// ---------- Fixture hitung ----------
test('contoh Rp10.000.000 TK/0: TER A 2%, BPJS pekerja, bersih, segmen menutup bruto', () => {
  const h = hitungGajiBersih({ gajiPokok: 10000000, status: 'TK/0' });
  assert.deepEqual([h.kategoriTer, h.tarifTerPersen, h.pph21], ['A', 2, 200000]);
  assert.deepEqual(
    [h.bpjs.kesehatan.pekerja, h.bpjs.jht.pekerja, h.bpjs.jp.pekerja, h.bpjs.totalPekerja],
    [100000, 200000, 100000, 400000],
  );
  assert.equal(h.bersih, 9400000);
  assert.equal(
    h.bersih + h.pph21 + h.bpjs.kesehatan.pekerja + h.bpjs.jht.pekerja + h.bpjs.jp.pekerja,
    h.bruto, 'jumlah segmen batang = bruto persis',
  );
  assert.equal(h.bpjs.totalPemberiKerja, 1024000);
  assert.equal(h.biayaPerusahaan, 11024000);
  assert.equal(h.tarifKustom, false);
});

test('chip PTKP memindahkan kategori TER: K/3 -> C tarif lebih rendah', () => {
  const h = hitungGajiBersih({ gajiPokok: 10000000, status: 'K/3' });
  assert.deepEqual([h.kategoriTer, h.tarifTerPersen, h.pph21, h.bersih], ['C', 1.5, 150000, 9450000]);
  assert.equal(ambangTerNol('A'), 5400000);
  assert.equal(ambangTerNol('B'), 6200000);
  assert.equal(ambangTerNol('C'), 6600000);
});

test('di bawah ambang TER: PPh 0 berpenjelasan, bukan error', () => {
  const h = hitungGajiBersih({ gajiPokok: 5000000, status: 'TK/0' });
  assert.deepEqual([h.tarifTerPersen, h.pph21, h.bersih], [0, 0, 4800000]);
});

test('tunjangan tetap masuk dasar BPJS, tidak tetap hanya bruto; iuran pensiun memotong', () => {
  const h = hitungGajiBersih({
    gajiPokok: 8000000, tunjanganTetap: 2000000,
    tunjanganTidakTetap: 1000000, iuranPensiunPekerja: 100000, status: 'TK/0',
  });
  assert.equal(h.bruto, 11000000);
  assert.equal(h.upahDasarBpjs, 10000000);
  assert.equal(h.bersih + h.pph21 + h.bpjs.totalPekerja + h.iuranPensiun, h.bruto);
});

test('rekalkulasi Desember contoh: Pasal 17 - kredit TER Jan-Nov', () => {
  const h = hitungGajiBersih({ gajiPokok: 10000000, status: 'TK/0' });
  const d = h.desember;
  assert.equal(d.brutoSetahun, 120000000);
  assert.equal(d.biayaJabatan, 6000000);
  assert.equal(d.pengurangLainSetahun, 3600000); // (JHT 200rb + JP 100rb) x 12
  assert.equal(d.neto, 110400000);
  assert.equal(d.pkp, 56400000);
  assert.equal(d.pphSetahun, 2820000);
  assert.equal(d.sudahDipotong, 2200000);
  assert.equal(d.pphMasaTerakhir, 620000);
});

test('tarif kustom mengubah hasil + terlabel; preset dari dataset', () => {
  const preset = bpjsDefaults('sangatRendah');
  assert.deepEqual(
    [preset.kesehatanPekerjaPersen, preset.jhtPekerjaPersen, preset.jpPekerjaPersen, preset.plafonJp],
    [1, 2, 1, 11086300],
  );
  const h = hitungGajiBersih({
    gajiPokok: 10000000, status: 'TK/0', kustom: { kesehatanPekerjaPersen: 2 },
  });
  assert.equal(h.tarifKustom, true);
  assert.equal(h.bpjs.kesehatan.pekerja, 200000);
  assert.equal(h.bersih, 9300000);
});

// ---------- Registry / gradien / glyph ----------
test('registry GAJ-2: 246 tool / 18 kategori, gaji-bersih keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.deepEqual(registry.filter((t) => t.category === CAT).map((t) => t.slug), ['bphtb-pbb', 'gaji-bersih', 'harga-jual-umkm', 'kalkulator-lembur', 'kalkulator-pesangon', 'kalkulator-ppn', 'kalkulator-thr', 'kwitansi-umkm', 'pajak-kendaraan', 'pajak-umkm', 'patungan', 'simulasi-kpr', 'slip-gaji', 'token-listrik']);
  const t = bySlug.get('gaji-bersih');
  assert.deepEqual(t.keywords, t.tags);
  assert.deepEqual(t.keywords, [
    'kalkulator gaji bersih', 'pph 21 ter', 'take home pay', 'potongan bpjs',
    'gaji kotor ke bersih', 'tarif efektif rata-rata', 'ptkp',
  ]);
  assert.equal(t.faq.length, 5);
  assert.equal(t.title, 'Kalkulator Gaji Bersih (PPh 21 TER + BPJS)');
  assert.equal(t.seoTitle, 'Kalkulator Gaji Bersih — PPh 21 TER + BPJS, Tanpa Upload');
  assert.equal(t.compiler, 'js');
  assert.ok(!t.wasm);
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

test('gradien GAJ-2: kategori #15803d->#a16207 + tool nol tabrakan dua arah', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  assert.deepEqual(catGrad.get(CAT), ['#15803d', '#a16207']);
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
  audit('gaji-bersih', toolGrad.get('gaji-bersih'), 'gaji-bersih', null);
  audit(CAT, catGrad.get(CAT), null, CAT);
  assert.match(src, /CATEGORY_INTROS[\s\S]*Kalkulator Gaji, Pajak & UMKM/);
});

test('glyph gaji-bersih ada dan unik', () => {
  const src = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...src.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  assert.ok(glyphs.has('gaji-bersih'));
  const dup = [...glyphs].filter(([k, v]) => k !== 'gaji-bersih' && v === glyphs.get('gaji-bersih'));
  assert.deepEqual(dup, []);
});

// ---------- Pencarian dua jalur ----------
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
  ['gaji bersih', 'gaji-bersih'], ['kalkulator gaji bersih', 'gaji-bersih'],
  ['pph 21 ter', 'gaji-bersih'], ['take home pay', 'gaji-bersih'],
  ['potongan bpjs', 'gaji-bersih'], ['tarif efektif rata-rata', 'gaji-bersih'],
];

test('pencarian palet GAJ-2: posisi 0 kueri gaji-bersih', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-2: posisi 0 kueri gaji-bersih', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj2-${process.pid}.cjs`;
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
});

// ---------- Dist ----------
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

test('dist GAJ-2: aritmetika 271 sitemap / 272 halaman, llms.txt, kategori SEO', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/gaji-bersih')));
  assert.ok(locs.some((u) => u.includes('/kategori/kalkulator-gaji-pajak-umkm')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('gaji-bersih') && llms.includes(CAT), 'llms gaji-bersih + seksi kategori');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(norm(cat.match(/<title>([^<]*)<\/title>/)[1])
    .includes('Kalkulator Gaji, Pajak & UMKM Indonesia — Gratis, Tanpa Upload'), 'title kategori spec');
  assert.equal(norm(cat.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), CAT);
  assert.ok(cat.includes('/tools/gaji-bersih'), 'kartu gaji-bersih di kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-2: FAQ tampil = schema = registry, title/H1/meta gaji-bersih', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  const t = bySlug.get('gaji-bersih');
  const html = readFileSync(join(DIST, 'tools/gaji-bersih/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema');
  assert.deepEqual(
    faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
    t.faq.map((f) => [f.q, f.a]),
  );
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), 'meta');
  // Tautan internal yang sudah lahir, dua arah.
  assert.ok(html.includes('/tools/freelance-rate-calculator'), 'gaji-bersih -> freelance');
  const fl = readFileSync(join(DIST, 'tools/freelance-rate-calculator/index.html'), 'utf8');
  assert.ok(fl.includes('/tools/gaji-bersih'), 'freelance -> gaji-bersih');
});

test('dist GAJ-2: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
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
  assert.equal(
    readFileSync(join(DIST, '_headers'), 'utf8'),
    readFileSync(join(root, 'public/_headers'), 'utf8'),
    '_headers/CSP utuh',
  );
});

test('dist GAJ-2: dataset payroll lazy hanya halaman pemilik gaji-bersih+slip-gaji (D-8, diperbarui GAJ-3)', { skip: !hasDist && 'dist/ belum dibangun' }, () => {
  // Chunk JS yang memuat dataset (penanda meta dataset + kunci risiko JKK).
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-payroll') && s.includes('sangatRendah');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset payroll ada');
  const gaji = readFileSync(join(DIST, 'tools/gaji-bersih/index.html'), 'utf8');
  const gajiChunk = chunks.find((x) => x.startsWith('GajiBersihTool'));
  const gajiJs = gajiChunk ? readFileSync(join(astroDir, gajiChunk), 'utf8') : '';
  for (const c of datasetChunks) {
    assert.ok(gaji.includes(c) || gajiJs.includes(c), `halaman gaji-bersih menjangkau ${c}`);
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  dataset chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['freelance', join(DIST, 'tools/freelance-rate-calculator/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
