// Tes Sprint GAJ-6 (Kategori 14): harga-jual-umkm + pajak-umkm.
// Fixture: contoh resmi komisi dinamis Tokopedia/TikTok (sepatu/
// laptop) + contoh resmi Tuan R penjelasan PP 55/2022 Pasal 60;
// fee math integer rupiah menutup persis, harga aman/BEP, ambang
// Rp500jt batas persis, plafon Rp4,8M, .ics valid + geser libur,
// override fee kustom berlabel. Dataset hash cocok meta + banner
// basi jam dimock (fee umur terpendek 3 bulan, delta D-6).
// Registry keywords=tags FAQ 5, gradien/glyph, pencarian dua
// jalur, dan (bila dist ada) aritmetika 252/18/271/272, FAQ
// tampil=schema, nol tautan mati, dataset lazy, CSP utuh.
// Jalankan: node --test tests/gaji-gaj6.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KATEGORI_DINAMIS, bepUnit, buatIcsSetor, feeBasi, hargaAman,
  hitungHargaJual, hitungPajakUmkm, pajakBasi, tenggatSetor,
  FEE_META, PAJAK_META,
} from '../src/lib/umkm.ts';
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
test('dataset fee+pajak: hash payload + sumber cocok meta, provenans resmi', () => {
  for (const [file, metaObj] of [['id-marketplace-fee.json', FEE_META], ['id-pph-umkm.json', PAJAK_META]]) {
    const d = JSON.parse(readFileSync(join(root, 'src/data', file), 'utf8'));
    const { meta, ...payload } = d;
    assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256, file);
    const srcBuf = readFileSync(join(root, 'scripts/data/id-umkm-source.json'));
    assert.equal(createHash('sha256').update(srcBuf).digest('hex'), meta.sourceSha256, file);
    assert.equal(metaObj.sha256, meta.sha256, file);
    assert.ok(meta.unverified.length >= 3, `${file} UNVERIFIED tercatat`);
  }
  assert.ok(FEE_META.sumberResmi.some((u) => u.includes('seller-id.tokopedia.com')));
  assert.ok(FEE_META.sumberResmi.some((u) => u.includes('seller.shopee.co.id/edu/article/6756')));
  assert.ok(FEE_META.unverified.some((u) => u.includes('Shopee') && u.includes('manual')), 'admin Shopee manual jujur');
  assert.ok(FEE_META.unverified.some((u) => u.includes('ojol')), 'ojol manual jujur');
  assert.ok(PAJAK_META.sumberResmi.some((u) => u.includes('pajak.go.id')));
  assert.ok(PAJAK_META.nomorAturan.some((n) => n.includes('PP 20/2026')));
  assert.ok(PAJAK_META.nomorAturan.some((n) => n.includes('PMK 164/2023')));
  assert.equal(KATEGORI_DINAMIS.length, 30);
});

test('banner basi: fee 3 bulan (terpendek), pajak 12 bulan, jam dimock', () => {
  assert.equal(feeBasi(new Date('2026-12-13T00:00:00+07:00')), false);
  assert.equal(feeBasi(new Date('2027-03-12T00:00:00+07:00')), false);
  assert.equal(feeBasi(new Date('2027-03-13T00:00:00+07:00')), true);
  assert.equal(pajakBasi(new Date('2027-12-12T00:00:00+07:00')), false);
  assert.equal(pajakBasi(new Date('2027-12-13T00:00:00+07:00')), true);
});

// ---------- Harga jual ----------
test('fee math menutup persis integer rupiah + contoh dinamis resmi', () => {
  // Contoh resmi halaman Biaya Komisi Dinamis: sepatu 500rb x 8%.
  const sepatu = hitungHargaJual({ hpp: 0, hargaJual: 500000, diskon: 0, feePlatformPersen: 8, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 0, feeKustom: false });
  assert.equal(sepatu.feePlatform, 40000);
  const h = hitungHargaJual({ hpp: 60000, hargaJual: 100000, diskon: 5000, feePlatformPersen: 11.5, feePembayaranPersen: 1.8, feePembayaranCap: 50000, feeTetap: 1250, feeKustom: false });
  assert.equal(h.dasarFee, 95000);
  assert.equal(h.feePlatform, 10925);
  assert.equal(h.feePembayaran, 1710);
  assert.equal(60000 + 5000 + h.totalFee + h.untung, 100000, 'batang menutup harga persis');
  assert.equal(h.rugi, false);
  const rugi = hitungHargaJual({ hpp: 90000, hargaJual: 100000, diskon: 0, feePlatformPersen: 20, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 1250, feeKustom: true });
  assert.equal(rugi.untung, -11250);
  assert.equal(rugi.rugi, true);
  assert.equal(rugi.feeKustom, true, 'override berlabel fee kustom');
  // Cap pembayaran Mall Rp50.000.
  const cap = hitungHargaJual({ hpp: 0, hargaJual: 10000000, diskon: 0, feePlatformPersen: 0, feePembayaranPersen: 1.8, feePembayaranCap: 50000, feeTetap: 0, feeKustom: false });
  assert.equal(cap.feePembayaran, 50000);
});

test('harga aman margin target + psikologis berselisih; BEP unit', () => {
  const aman = hargaAman({ hpp: 60000, diskon: 0, feePlatformPersen: 11.5, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 1250, feeKustom: false, marginTargetPersen: 20 });
  assert.ok(aman);
  const diMinimum = hitungHargaJual({ hpp: 60000, hargaJual: aman.hargaMinimum, diskon: 0, feePlatformPersen: 11.5, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 1250, feeKustom: false });
  assert.ok(diMinimum.untung * 100 >= 20 * aman.hargaMinimum, 'margin target tercapai di harga minimum');
  const diBawah = hitungHargaJual({ hpp: 60000, hargaJual: aman.hargaMinimum - 1, diskon: 0, feePlatformPersen: 11.5, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 1250, feeKustom: false });
  assert.ok(diBawah.untung * 100 < 20 * (aman.hargaMinimum - 1), 'satu rupiah di bawah jebol');
  assert.ok(aman.hargaPsikologis >= aman.hargaMinimum);
  assert.equal(aman.selisihPsikologis, aman.hargaPsikologis - aman.hargaMinimum);
  assert.ok(aman.hargaPsikologis % 1000 === 900 || aman.hargaPsikologis % 1000 === 0);
  assert.equal(hargaAman({ hpp: 60000, diskon: 0, feePlatformPersen: 85, feePembayaranPersen: 0, feePembayaranCap: null, feeTetap: 0, feeKustom: true, marginTargetPersen: 20 }), null, 'fee+target >=100% mustahil');
  assert.deepEqual(bepUnit(27250, 5000000), { unit: 184, kontribusiPerUnit: 27250 });
  assert.equal(bepUnit(-100, 5000000).unit, null);
  assert.equal(bepUnit(10000, 0).unit, 0);
});

// ---------- Pajak UMKM ----------
test('fixture resmi Tuan R: omzet 1,2M kena 700jt PPh 3,5jt persis', () => {
  const omzet = [70, 130, 80, 120, 100, 120, 80, 80, 60, 140, 100, 120].map((x) => x * 1000000);
  const h = hitungPajakUmkm(omzet, 'orang-pribadi');
  assert.equal(h.totalOmzet, 1200000000);
  assert.equal(h.totalKenaPajak, 700000000);
  assert.equal(h.totalPph, 3500000);
  assert.deepEqual(h.bulan.map((b) => b.pph), [0, 0, 0, 0, 0, 600000, 400000, 400000, 300000, 700000, 500000, 600000]);
  assert.equal(h.bulan.findIndex((b) => b.ambangTerlampaui), 4, 'ambang tercapai Mei (kumulatif persis 500jt)');
});

test('ambang Rp500jt: batas persis, pelampauan tengah bulan, subjek badan', () => {
  const persis = hitungPajakUmkm([500000000], 'orang-pribadi');
  assert.equal(persis.totalPph, 0);
  assert.equal(persis.sisaBebas, 0);
  const lewat = hitungPajakUmkm([400000000, 200000000], 'orang-pribadi');
  assert.equal(lewat.bulan[1].kenaPajak, 100000000, 'hanya kelebihan yang kena');
  assert.equal(lewat.bulan[1].pph, 500000);
  assert.equal(lewat.bulan[1].ambangTerlampaui, true);
  const badan = hitungPajakUmkm([100000000], 'perseroan-perorangan');
  assert.equal(badan.bulan[0].kenaPajak, 100000000, 'tanpa fasilitas 500jt');
  assert.equal(badan.bulan[0].pph, 500000);
  assert.equal(hitungPajakUmkm([100000000], 'badan-lain').bukanSubjek, true);
  const plafon = hitungPajakUmkm(Array(12).fill(500000000), 'orang-pribadi');
  assert.equal(plafon.melewatiPlafon, true);
  assert.equal(plafon.bulan.findIndex((b) => b.plafonTerlampaui), 9, 'Oktober kumulatif 5M melewati 4,8M');
});

test('tenggat setor tanggal 15 + geser akhir pekan/libur; .ics valid', () => {
  // Masa Jan 2026: 15 Feb 2026 Minggu -> Senin 16; libur -> Selasa 17.
  assert.equal(tenggatSetor(2026, 0).tanggal.toISOString().slice(0, 10), '2026-02-16');
  assert.equal(tenggatSetor(2026, 0).digeser, true);
  assert.equal(tenggatSetor(2026, 0, new Set(['2026-02-16'])).tanggal.toISOString().slice(0, 10), '2026-02-17');
  assert.equal(tenggatSetor(2026, 2).tanggal.toISOString().slice(0, 10), '2026-04-15');
  const h = hitungPajakUmkm([100000000], 'orang-pribadi');
  const ics = buatIcsSetor(2026, h, new Set(), new Date('2026-12-13T00:00:00Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 12);
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20260216'));
  assert.ok(ics.includes('411128-420'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
});

// ---------- Registry ----------
test('registry GAJ-6: 246 tool / 18 kategori, harga+pajak keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const harga = bySlug.get('harga-jual-umkm');
  const pajak = bySlug.get('pajak-umkm');
  for (const t of [harga, pajak]) {
    assert.equal(t.category, CAT);
    assert.equal(t.compiler, 'js');
    assert.ok(!t.wasm);
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
  }
  assert.equal(harga.title, 'Kalkulator Harga Jual UMKM & Fee Marketplace');
  assert.equal(harga.seoTitle, 'Kalkulator Harga Jual UMKM — Fee Marketplace, Margin & BEP');
  assert.deepEqual(harga.keywords, ['kalkulator harga jual', 'fee marketplace shopee tokopedia tiktok', 'hitung hpp margin umkm', 'harga aman seller', 'bep titik impas']);
  assert.equal(pajak.title, 'Kalkulator Pajak UMKM (PPh Final 0,5%)');
  assert.equal(pajak.seoTitle, 'Kalkulator Pajak UMKM — PPh Final 0,5% & Bebas Rp500 Juta');
  assert.deepEqual(pajak.keywords, ['pajak umkm 0,5 persen', 'pph final umkm', 'kalkulator pajak umkm', 'bebas pajak omzet 500 juta', 'setor pph final']);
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

test('gradien harga+pajak nol tabrakan dua arah + glyph unik', () => {
  const src = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const toolGrad = parsePairs(src, 'TOOL_GRADIENTS');
  const catGrad = parsePairs(src, 'CATEGORY_GRADIENTS');
  for (const slug of ['harga-jual-umkm', 'pajak-umkm']) {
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
  for (const slug of ['harga-jual-umkm', 'pajak-umkm']) {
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
  ['kalkulator harga jual', 'harga-jual-umkm'], ['fee marketplace', 'harga-jual-umkm'],
  ['harga aman seller', 'harga-jual-umkm'],
  ['pajak umkm 0,5 persen', 'pajak-umkm'], ['pph final umkm', 'pajak-umkm'],
  ['bebas pajak omzet 500 juta', 'pajak-umkm'],
];

test('pencarian palet GAJ-6: posisi 0 kueri harga+pajak', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-6: posisi 0 kueri harga+pajak', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj6-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/harga-jual-umkm/index.html'));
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

test('dist GAJ-6: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist harga-jual-umkm belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/harga-jual-umkm')));
  assert.ok(locs.some((u) => u.includes('/tools/pajak-umkm')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('harga-jual-umkm') && llms.includes('pajak-umkm'), 'llms harga+pajak');
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/harga-jual-umkm') && cat.includes('/tools/pajak-umkm'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-6: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist harga-jual-umkm belum dibangun' }, () => {
  for (const slug of ['harga-jual-umkm', 'pajak-umkm']) {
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
    ['harga-jual-umkm', 'pajak-umkm'], ['harga-jual-umkm', 'kwitansi-umkm'],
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

test('dist GAJ-6: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist harga-jual-umkm belum dibangun' }, () => {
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

test('dist GAJ-6: dataset umkm lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist harga-jual-umkm belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-marketplace-fee') || s.includes('id-pph-umkm') || s.includes('Komisi dinamis');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset umkm ada');
  for (const [slug, prefix] of [['harga-jual-umkm', 'HargaJualUmkmTool'], ['pajak-umkm', 'PajakUmkmTool']]) {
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
    console.log(`  dataset umkm chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['kwitansi', join(DIST, 'tools/kwitansi-umkm/index.html')],
    ['invoice', join(DIST, 'tools/invoice-receipt-generator/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset umkm`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
