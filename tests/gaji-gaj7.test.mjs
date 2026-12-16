// Tes Sprint GAJ-7 (Kategori 14): bphtb-pbb + simulasi-kpr.
// Fixture: kerangka UU HKPD + preset Perda DKI 1/2024 & Kota Bogor
// 11/2023 jo. 4/2025 (BPHTB Rp1M, ambang NPOPTKP persis, NJOP>NPOP,
// waris), PBB NJOPTKP + persentase NJOP, KPR jadwal integer rupiah
// menutup persis + tebing fixed->floating, DSR zona, LTV PADG BI
// 30/2025, override manual berlabel. Dataset hash cocok meta +
// banner basi jam dimock (LTV validUntil 2027-01-01). Registry
// keywords=tags FAQ 5, gradien/glyph, pencarian dua jalur, dan
// (bila dist ada) aritmetika 252/18/271/272, FAQ tampil=schema,
// nol tautan mati, dataset lazy, CSP utuh.
// Jalankan: node --test tests/gaji-gaj7.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BPHTB_META, KPR_META, KERANGKA, LTV, PRESET_DAERAH,
  bphtbBasi, dsrPersen, hitungBphtb, hitungKpr, hitungPbb, kprBasi, zonaDsr,
} from '../src/lib/properti.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CAT = 'Kalkulator Gaji, Pajak & UMKM';
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

// ---------- Dataset beku ----------
test('dataset properti: hash payload + sumber cocok meta, provenans resmi', () => {
  for (const [file, metaObj] of [['id-bphtb-pbb.json', BPHTB_META], ['id-kpr-ltv.json', KPR_META]]) {
    const d = JSON.parse(readFileSync(join(root, 'src/data', file), 'utf8'));
    const { meta, ...payload } = d;
    assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256, file);
    const srcBuf = readFileSync(join(root, 'scripts/data/id-properti-source.json'));
    assert.equal(createHash('sha256').update(srcBuf).digest('hex'), meta.sourceSha256, file);
    assert.equal(metaObj.sha256, meta.sha256, file);
    assert.ok(meta.unverified.length >= 3, `${file} UNVERIFIED tercatat`);
  }
  assert.ok(BPHTB_META.sumberResmi.every((u) => u.includes('.go.id')), 'sumber preset domain resmi');
  assert.ok(BPHTB_META.nomorAturan.some((n) => n.includes('UU 1/2022')));
  assert.ok(BPHTB_META.nomorAturan.some((n) => n.includes('Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024')));
  assert.ok(BPHTB_META.nomorAturan.some((n) => n.includes('Perda Kota Bogor Nomor 11 Tahun 2023')));
  assert.ok(BPHTB_META.unverified.some((u) => u.includes('manual')), 'daerah lain manual jujur D-5');
  assert.ok(KPR_META.sumberResmi.every((u) => u.includes('bi.go.id')));
  assert.ok(KPR_META.nomorAturan.some((n) => n.includes('PADG Nomor 30 Tahun 2025')));
  assert.equal(PRESET_DAERAH.length, 2, 'cakupan preset v1 jujur: 2 daerah');
  assert.equal(KERANGKA.bphtbTarifMaksPersen, 5);
  assert.equal(KERANGKA.bphtbNpoptkpMin, 80000000);
  assert.equal(KERANGKA.bphtbNpoptkpWarisMin, 300000000);
  assert.equal(KERANGKA.pbbTarifMaksPersen, 0.5);
  assert.equal(KERANGKA.pbbNjoptkpMin, 10000000);
});

test('banner basi: LTV sesudah 31 Des 2026, BPHTB umur 12 bulan, jam dimock', () => {
  assert.equal(kprBasi(new Date('2026-12-13T00:00:00+07:00')), false);
  assert.equal(kprBasi(new Date('2026-12-31T00:00:00+07:00')), false);
  assert.equal(kprBasi(new Date('2027-01-01T00:00:00+07:00')), true);
  assert.equal(bphtbBasi(new Date('2027-12-12T00:00:00+07:00')), false);
  assert.equal(bphtbBasi(new Date('2027-12-13T00:00:00+07:00')), true);
});

// ---------- BPHTB ----------
test('BPHTB preset DKI vs Bogor harga Rp1M hak pertama', () => {
  const dki = PRESET_DAERAH.find((p) => p.id === 'dki-jakarta');
  const bogor = PRESET_DAERAH.find((p) => p.id === 'kota-bogor');
  const a = hitungBphtb({ npop: 1000000000, njop: 850000000, jenis: 'hak-pertama', npoptkpUmum: dki.npoptkp, npoptkpWaris: dki.npoptkpWaris, tarifPersen: dki.bphtbTarifPersen });
  assert.equal(a.bphtb, 37500000);
  assert.equal(a.kenaPajak, 750000000);
  const b = hitungBphtb({ npop: 1000000000, njop: 850000000, jenis: 'hak-pertama', npoptkpUmum: bogor.npoptkp, npoptkpWaris: bogor.npoptkpWaris, tarifPersen: bogor.bphtbTarifPersen });
  assert.equal(b.bphtb, 46000000);
});

test('BPHTB ambang NPOPTKP: persis, di bawah, waris, bukan pertama, hibah', () => {
  const dasar = { njop: 0, npoptkpUmum: 250000000, npoptkpWaris: 1000000000, tarifPersen: 5 };
  assert.equal(hitungBphtb({ ...dasar, npop: 250000000, jenis: 'hak-pertama' }).bphtb, 0, 'persis ambang = 0');
  assert.equal(hitungBphtb({ ...dasar, npop: 200000000, jenis: 'hak-pertama' }).bphtb, 0, 'di bawah ambang = 0');
  assert.equal(hitungBphtb({ ...dasar, npop: 250000100, jenis: 'hak-pertama' }).bphtb, 5, 'Rp100 di atas ambang kena 5%');
  assert.equal(hitungBphtb({ ...dasar, npop: 1000000000, jenis: 'waris-hibah-wasiat' }).bphtb, 0, 'waris DKI Rp1M = NPOPTKP waris');
  assert.equal(hitungBphtb({ ...dasar, npop: 1000000000, jenis: 'bukan-pertama' }).bphtb, 50000000, 'bukan pertama tanpa NPOPTKP');
  assert.equal(hitungBphtb({ ...dasar, npop: 1000000000, jenis: 'hibah' }).bphtb, 50000000, 'hibah biasa tanpa NPOPTKP khusus');
  const manual = hitungBphtb({ ...dasar, npop: 1000000000, jenis: 'bukan-pertama', npoptkpManual: 80000000 });
  assert.equal(manual.npoptkpDipakai, 80000000, 'override NPOPTKP manual eksplisit');
  assert.equal(manual.bphtb, 46000000);
});

test('BPHTB dasar NJOP bila NPOP lebih rendah (Pasal 46)', () => {
  const h = hitungBphtb({ npop: 450000000, njop: 500000000, jenis: 'hak-pertama', npoptkpUmum: 80000000, npoptkpWaris: 300000000, tarifPersen: 5 });
  assert.equal(h.dasar, 500000000);
  assert.equal(h.dasarDariNjop, true);
  assert.equal(h.bphtb, 21000000);
});

// ---------- PBB ----------
test('PBB NJOPTKP + persentase NJOP + tarif preset', () => {
  const njopBumi = 120 * 5000000;
  const njopBangunan = 90 * 3000000;
  const dki = hitungPbb({ njopBumi, njopBangunan, njoptkp: 60000000, persenNjop: 100, tarifPersen: 0.5 });
  assert.equal(dki.njopTotal, 870000000);
  assert.equal(dki.sesudahNjoptkp, 810000000);
  assert.equal(dki.pbb, 4050000);
  const bogor = hitungPbb({ njopBumi, njopBangunan, njoptkp: 50000000, persenNjop: 100, tarifPersen: 0.25 });
  assert.equal(bogor.pbb, 2050000);
  const setengah = hitungPbb({ njopBumi, njopBangunan, njoptkp: 60000000, persenNjop: 50, tarifPersen: 0.5 });
  assert.equal(setengah.dasarPengenaan, 405000000);
  assert.equal(setengah.pbb, 2025000);
  const diBawah = hitungPbb({ njopBumi: 40000000, njopBangunan: 0, njoptkp: 60000000, persenNjop: 100, tarifPersen: 0.5 });
  assert.equal(diBawah.pbb, 0, 'NJOP di bawah NJOPTKP = 0');
});

// ---------- KPR ----------
test('KPR jadwal integer rupiah menutup persis + tebing fixed->floating', () => {
  const h = hitungKpr({ harga: 800000000, dpPersen: 20, tenorTahun: 20, bungaFixedPersen: 6, lamaFixedTahun: 3, bungaFloatingPersen: 11 });
  assert.equal(h.dp, 160000000);
  assert.equal(h.plafon, 640000000);
  assert.equal(h.cicilanFixed, 4585159);
  assert.equal(h.cicilanFloating, 6355047);
  assert.equal(h.lompatan, 1769888);
  assert.equal(h.jadwal.rows.length, 240);
  assert.equal(h.jadwal.rows.at(-1).balance, 0, 'saldo akhir persis nol');
  assert.equal(h.jadwal.rows.reduce((s, r) => s + r.principal, 0), 640000000, 'Σ pokok = plafon persis');
  assert.equal(h.jadwal.rows.reduce((s, r) => s + r.interest, 0), h.totalBunga);
  assert.equal(h.jadwal.rows[35].payment, h.cicilanFixed, 'bulan 36 masih fixed');
  assert.equal(h.jadwal.rows[36].payment, h.cicilanFloating, 'bulan 37 floating (tebing)');
  assert.equal(h.tahunan.length, 20);
  assert.equal(h.tahunan.at(-1).endBalance, 0);
  assert.equal(h.tahunan.reduce((s, t) => s + t.principal, 0), 640000000);
});

test('KPR tanpa floating + DP 0 + banding delta bunga', () => {
  const penuh = hitungKpr({ harga: 500000000, dpPersen: 0, tenorTahun: 10, bungaFixedPersen: 7, lamaFixedTahun: 10, bungaFloatingPersen: 12 });
  assert.equal(penuh.plafon, 500000000);
  assert.equal(penuh.cicilanFloating, null);
  assert.equal(penuh.jadwal.rows.at(-1).balance, 0);
  const a = hitungKpr({ harga: 800000000, dpPersen: 20, tenorTahun: 20, bungaFixedPersen: 6, lamaFixedTahun: 3, bungaFloatingPersen: 11 });
  const b = hitungKpr({ harga: 800000000, dpPersen: 20, tenorTahun: 20, bungaFixedPersen: 5, lamaFixedTahun: 5, bungaFloatingPersen: 11 });
  assert.equal(b.totalBunga - a.totalBunga, -115348117, 'penawaran B hemat bunga persis fixture');
});

test('DSR zona patokan + LTV PADG 30/2025', () => {
  assert.equal(Math.round(dsrPersen(6355047, 20000000) * 10) / 10, 31.8);
  assert.equal(zonaDsr(30), 'ringan');
  assert.equal(zonaDsr(31.8), 'hati-hati');
  assert.equal(zonaDsr(41), 'berat');
  assert.equal(dsrPersen(1000000, 0), null);
  assert.equal(LTV.memenuhiNplPersen, 100);
  assert.deepEqual(LTV.tidakMemenuhi.map((r) => [r.fasilitas1, r.fasilitas2dst]), [[95, 90], [95, 95], [100, 95], [95, 90]]);
});

// ---------- Registry ----------
test('registry GAJ-7: 246 tool / 18 kategori, harga+pajak keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const harga = bySlug.get('bphtb-pbb');
  const pajak = bySlug.get('simulasi-kpr');
  for (const t of [harga, pajak]) {
    assert.equal(t.category, CAT);
    assert.equal(t.compiler, 'js');
    assert.ok(!t.wasm);
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
  }
  assert.equal(harga.title, 'Kalkulator BPHTB, PBB & Biaya Notaris');
  assert.equal(harga.seoTitle, 'Kalkulator BPHTB & PBB — Plus Biaya Notaris, NPOPTKP per Kota');
  assert.deepEqual(harga.keywords, ['kalkulator bphtb', 'hitung bphtb npoptkp', 'kalkulator pbb njop', 'biaya notaris ppat', 'biaya balik nama rumah']);
  assert.equal(pajak.title, 'Simulasi KPR');
  assert.equal(pajak.seoTitle, 'Simulasi KPR — Cicilan Fixed & Floating, Biaya Awal, Tanpa Lead-Gen');
  assert.deepEqual(pajak.keywords, ['simulasi kpr', 'kalkulator kpr', 'cicilan rumah', 'dp rumah', 'bunga fixed floating kpr', 'dsr cicilan gaji']);
});

function parsePairs(src, name) {
  const start = src.indexOf(name);
  const body = src.slice(start, src.indexOf('\n};', start));
  const out = new Map();
  for (const m of body.matchAll(/'([^']+)':\s*\[['"](#[0-9a-f]{6})['"],\s*['"](#[0-9a-f]{6})['"]\]/g)) {
    out.set(m[1], [m[2], m[3]]);
  }
  return out;
}

test('gradien bphtb+kpr nol tabrakan dua arah + glyph unik', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  for (const slug of ['bphtb-pbb', 'simulasi-kpr']) {
    const pair = toolGrad.get(slug);
    assert.ok(pair, `${slug} tanpa gradien`);
    for (const [k, v] of [...toolGrad, ...catGrad]) {
      if (k === slug) continue;
      assert.notEqual(v.join('>'), pair.join('>'), `tabrakan ${slug} ${k}`);
      assert.notEqual(v.join('>'), [pair[1], pair[0]].join('>'), `tabrakan terbalik ${slug} ${k}`);
    }
  }
  const gsrc = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...gsrc.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  for (const slug of ['bphtb-pbb', 'simulasi-kpr']) {
    assert.ok(glyphs.has(slug), `glyph ${slug}`);
    assert.deepEqual([...glyphs].filter(([k, v]) => k !== slug && v === glyphs.get(slug)), []);
  }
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
  ['kalkulator bphtb', 'bphtb-pbb'], ['hitung bphtb npoptkp', 'bphtb-pbb'],
  ['kalkulator pbb njop', 'bphtb-pbb'], ['biaya notaris ppat', 'bphtb-pbb'],
  ['simulasi kpr', 'simulasi-kpr'], ['dsr cicilan gaji', 'simulasi-kpr'],
  ['bunga fixed floating kpr', 'simulasi-kpr'], ['dp rumah', 'simulasi-kpr'],
];

test('pencarian palet GAJ-7: posisi 0 kueri bphtb+kpr', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-7: posisi 0 kueri bphtb+kpr', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj7-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/bphtb-pbb/index.html'));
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

test('dist GAJ-7: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist bphtb-pbb belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/bphtb-pbb')));
  assert.ok(locs.some((u) => u.includes('/tools/simulasi-kpr')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('bphtb-pbb') && llms.includes('simulasi-kpr'), 'llms bphtb+kpr');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/bphtb-pbb') && cat.includes('/tools/simulasi-kpr'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-7: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist bphtb-pbb belum dibangun' }, () => {
  for (const slug of ['bphtb-pbb', 'simulasi-kpr']) {
    const t = bySlug.get(slug);
    const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, `FAQPage schema ${slug}`);
    assert.deepEqual(
      faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      t.faq.map((f) => [f.q, f.a]),
    );
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${slug} ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${slug} ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), `title ${slug}`);
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), `H1 ${slug}`);
    assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), `meta ${slug}`);
  }
  const pairs = [
    ['bphtb-pbb', 'simulasi-kpr'], ['harga-jual-umkm', 'kwitansi-umkm'],
    ['harga-jual-umkm', 'margin-markup-calculator'], ['harga-jual-umkm', 'freelance-rate-calculator'],
    ['pajak-umkm', 'kwitansi-umkm'], ['pajak-umkm', 'invoice-receipt-generator'],
  ];
  for (const [a, b] of pairs) {
    const ha = readFileSync(join(DIST, `tools/${a}/index.html`), 'utf8');
    const hb = readFileSync(join(DIST, `tools/${b}/index.html`), 'utf8');
    assert.ok(ha.includes(`/tools/${b}`), `${a} -> ${b}`);
    assert.ok(hb.includes(`/tools/${a}`), `${b} -> ${a}`);
  }
});

test('dist GAJ-7: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist bphtb-pbb belum dibangun' }, () => {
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

test('dist GAJ-7: dataset properti lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist bphtb-pbb belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-bphtb-pbb') || s.includes('id-kpr-ltv') || s.includes('PADG Nomor 30');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset properti ada');
  for (const [slug, prefix] of [['bphtb-pbb', 'BphtbPbbTool'], ['simulasi-kpr', 'SimulasiKprTool']]) {
    const chunk = chunks.find((x) => x.startsWith(prefix));
    assert.ok(chunk, `chunk ${prefix} ada`);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${slug} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
    const js = readFileSync(join(astroDir, chunk), 'utf8');
    assert.ok(datasetChunks.some((c) => js.includes(c) || c === chunk), `${prefix} menjangkau chunk dataset`);
  }
  for (const c of datasetChunks) {
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  dataset properti chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['pajak-umkm', join(DIST, 'tools/pajak-umkm/index.html')],
    ['gaji-bersih', join(DIST, 'tools/gaji-bersih/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset properti`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
