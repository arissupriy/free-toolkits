// Tes Sprint GAJ-8 (Kategori 14): pajak-kendaraan + token-listrik
// + patungan. Fixture: kerangka PKB/opsen UU HKPD + preset Perda
// DKI 1/2024 & Jawa Barat 9/2023 (progresif/opsen/denda batas),
// SWDKLLJ PMK 16/2017 tangga denda, uraian plat Perpol 7/2021,
// token Permen ESDM 7/2024 menutup persis + PPJ DKI 2,4%,
// patungan sisa Rp1 deterministik + arisan/.ics. Dataset hash
// cocok meta + banner basi jam dimock (PLN validUntil 2027-01-01).
// Registry keywords=tags FAQ 5, gradien/glyph, pencarian dua
// jalur, dan (bila dist ada) aritmetika 252/18/271/272, FAQ
// tampil=schema, nol tautan mati, dataset lazy, CSP utuh.
// Jalankan: node --test tests/gaji-gaj8.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KERANGKA_PKB, KODE_PLAT, PKB_META, PLAT_META, PRESET_PKB,
  dendaSwdkllj, hitungPkb, pkbBasi, swdklljJenis, tarifPreset, uraiPlat,
} from '../src/lib/kendaraan.ts';
import {
  GOLONGAN_PLN, PLN_META, PPJ, hitungAlat, hitungToken, plnBasi, rupiahUntukKwh,
} from '../src/lib/listrik.ts';
import { bagiInteger, hitungPatungan, icsArisan, jadwalArisan } from '../src/lib/patungan.ts';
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
test('dataset kendaraan/listrik: hash payload + sumber cocok meta, provenans resmi', () => {
  for (const [file, metaObj] of [['id-pkb.json', PKB_META], ['id-plat.json', PLAT_META], ['id-pln.json', PLN_META]]) {
    const d = JSON.parse(readFileSync(join(root, 'src/data', file), 'utf8'));
    const { meta, ...payload } = d;
    assert.equal(createHash('sha256').update(JSON.stringify(payload)).digest('hex'), meta.sha256, file);
    const srcBuf = readFileSync(join(root, 'scripts/data/id-kendaraan-listrik-source.json'));
    assert.equal(createHash('sha256').update(srcBuf).digest('hex'), meta.sourceSha256, file);
    assert.equal(metaObj.sha256, meta.sha256, file);
    assert.ok(meta.unverified.length >= 3, `${file} UNVERIFIED tercatat`);
  }
  assert.ok(PKB_META.sumberResmi.every((u) => u.includes('.go.id')), 'sumber PKB domain resmi');
  assert.ok(PKB_META.nomorAturan.some((n) => n.includes('UU 1/2022')));
  assert.ok(PKB_META.nomorAturan.some((n) => n.includes('Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024')));
  assert.ok(PKB_META.nomorAturan.some((n) => n.includes('Perda Provinsi Jawa Barat Nomor 9 Tahun 2023')));
  assert.ok(PKB_META.nomorAturan.some((n) => n.includes('PMK Nomor 16/PMK.010/2017')));
  assert.ok(PKB_META.unverified.some((u) => u.includes('manual')), 'provinsi lain manual jujur D-5');
  assert.equal(PRESET_PKB.length, 2, 'cakupan preset PKB v1 jujur: 2 provinsi');
  assert.equal(KERANGKA_PKB.opsenPersen, 66);
  assert.equal(KODE_PLAT.length, 61);
  assert.ok(PLAT_META.nomorAturan.some((n) => n.includes('Nomor 7 Tahun 2021')));
  assert.ok(PLN_META.nomorAturan.some((n) => n.includes('Permen ESDM Nomor 7 Tahun 2024')));
  assert.equal(PLN_META.validUntil, '2027-01-01');
  assert.equal(PPJ.preset.length, 1, 'preset PPJ hanya DKI');
  assert.equal(PPJ.preset[0].persen, 2.4);
});

test('banner basi: PLN sesudah Triwulan IV 2026, PKB umur 12 bulan, jam dimock', () => {
  assert.equal(plnBasi(new Date('2026-12-13T00:00:00+07:00')), false);
  assert.equal(plnBasi(new Date('2026-12-31T00:00:00+07:00')), false);
  assert.equal(plnBasi(new Date('2027-01-01T00:00:00+07:00')), true);
  assert.equal(pkbBasi(new Date('2027-12-12T00:00:00+07:00')), false);
  assert.equal(pkbBasi(new Date('2027-12-13T00:00:00+07:00')), true);
});

// ---------- PKB / plat ----------
test('PKB preset Jabar vs DKI NJKB Rp20jt kepemilikan pertama', () => {
  const jabar = hitungPkb({ njkb: 20000000, bobot: 1, tarifPersen: tarifPreset('jawa-barat', 1), opsenPersen: 66, swdkllj: swdklljJenis('motor'), iuranSwdkllj: 32000, hariTelat: 0 });
  assert.equal(jabar.pkb, 224000);
  assert.equal(jabar.opsen, 147840);
  assert.equal(jabar.swdkllj, 35000);
  assert.equal(jabar.total, 406840);
  const dki = hitungPkb({ njkb: 20000000, bobot: 1, tarifPersen: tarifPreset('dki-jakarta', 1), opsenPersen: 0, swdkllj: swdklljJenis('mobil'), iuranSwdkllj: 140000, hariTelat: 0 });
  assert.equal(dki.pkb, 400000);
  assert.equal(dki.opsen, 0);
  assert.equal(dki.total, 543000);
});

test('PKB progresif tangga preset + batas kepemilikan 5+', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 9].map((n) => tarifPreset('jawa-barat', n)), [1.12, 1.62, 2.12, 2.62, 3.12, 3.12, 3.12]);
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => tarifPreset('dki-jakarta', n)), [2, 3, 4, 5, 6]);
  assert.equal(tarifPreset('banten', 1), null, 'provinsi tanpa preset tidak mengarang tarif');
  const ke2 = hitungPkb({ njkb: 20000000, bobot: 1.05, tarifPersen: tarifPreset('jawa-barat', 2), opsenPersen: 66, swdkllj: 35000, iuranSwdkllj: 32000, hariTelat: 0 });
  assert.equal(ke2.dasar, 21000000);
  assert.equal(ke2.pkb, 340200);
  assert.equal(ke2.opsen, 224532);
});

test('denda PKB: bunga 1%/bulan batas 24 + tangga SWDKLLJ + pemutihan', () => {
  const dasar = { njkb: 20000000, bobot: 1, tarifPersen: 1.12, opsenPersen: 66, swdkllj: 35000, iuranSwdkllj: 32000 };
  const telat1 = hitungPkb({ ...dasar, hariTelat: 1 });
  assert.equal(telat1.bulanBunga, 1, 'bagian bulan penuh 1 bulan');
  assert.equal(telat1.bunga, 3718); // 1% x (224.000+147.840) = 3.718,4
  assert.equal(telat1.dendaSwdkllj, 8000); // 25% x 32.000
  const telatBatas = hitungPkb({ ...dasar, hariTelat: 24 * 30 + 400 });
  assert.equal(telatBatas.bulanBunga, 24, 'bunga berhenti di 24 bulan');
  assert.equal(telatBatas.bunga, 89242); // 24% x 371.840 = 89.241,6
  assert.equal(dendaSwdkllj(140000, 90), 35000);
  assert.equal(dendaSwdkllj(140000, 91), 70000);
  assert.equal(dendaSwdkllj(140000, 270), 100000, '75% x 140rb dibatasi maks 100rb');
  assert.equal(dendaSwdkllj(140000, 271), 100000);
  const putih = hitungPkb({ ...dasar, hariTelat: 200, pemutihan: true });
  assert.equal(putih.bunga, 0);
  assert.equal(putih.dendaSwdkllj, 0);
  assert.equal(putih.total, putih.pkb + putih.opsen + putih.swdkllj);
});

test('uraian plat: kode wilayah, preset, lintas provinsi, tidak dikenal', () => {
  const d = uraiPlat('D 1234 ABC');
  assert.equal(d.kode, 'D');
  assert.equal(d.wilayah, 'Jawa Barat');
  assert.equal(d.presetPkb, 'jawa-barat');
  assert.equal(uraiPlat('f9999zz').wilayah, 'Jawa Barat');
  const b = uraiPlat('B1234XYZ');
  assert.equal(b.presetPkb, 'lintas', 'plat B tidak auto-preset');
  assert.ok(b.lingkup.includes('Depok'));
  assert.equal(uraiPlat('DK 1 A').wilayah, 'Bali');
  assert.equal(uraiPlat('PY 12 B').wilayah, 'Papua Barat Daya');
  assert.equal(uraiPlat('XX 1 A').wilayah, null);
  assert.equal(uraiPlat('').kode, '');
});

// ---------- Token listrik ----------
test('token fixture: Rp100rb 1.300 VA PPJ DKI 2,4% menutup persis', () => {
  const h = hitungToken({ nominal: 100000, tarifPerKwh: 1444.7, ppjPersen: 2.4 });
  assert.equal(h.ppj, 2400);
  assert.equal(h.nilaiEnergi, 97600);
  assert.equal(Math.round(h.kwh * 100) / 100, 67.56);
  assert.equal(h.admin + h.materai + h.ppj + h.nilaiEnergi, h.nominal);
  const dgnAdmin = hitungToken({ nominal: 50000, tarifPerKwh: 1352, ppjPersen: 3, admin: 2500, materai: 0 });
  assert.equal(dgnAdmin.ppj, 1425); // 3% x (50.000-2.500)
  assert.equal(dgnAdmin.admin + dgnAdmin.materai + dgnAdmin.ppj + dgnAdmin.nilaiEnergi, 50000);
  const golongan = Object.fromEntries(GOLONGAN_PLN.map((g) => [g.id, g.tarifPerKwh]));
  assert.deepEqual(golongan, {
    'r1-450-subsidi': 415, 'r1-900-subsidi': 605, 'r1-900-rtm': 1352,
    'r1-1300': 1444.7, 'r1-2200': 1444.7, 'r2-3500': 1699.53, 'r3-6600': 1699.53,
  });
});

test('token invers target kWh + biaya alat terurut menutup persis', () => {
  const rupiah = rupiahUntukKwh({ kwh: 67.56, tarifPerKwh: 1444.7, ppjPersen: 2.4 });
  assert.ok(rupiah >= 99990 && rupiah <= 100010, `invers ~Rp100rb: ${rupiah}`);
  const alat = hitungAlat([
    { nama: 'Lampu LED', watt: 10, jamPerHari: 12 },
    { nama: 'AC 1 PK', watt: 840, jamPerHari: 8 },
    { nama: 'Kulkas', watt: 100, jamPerHari: 24 },
  ], 1444.7, 2.4);
  assert.equal(alat.baris[0].nama, 'AC 1 PK', 'alat termahal terurut pertama');
  assert.equal(alat.rupiahPerBulan, alat.baris.reduce((s, b) => s + b.rupiahPerBulan, 0));
  assert.ok(Math.abs(alat.kwhPerHari - (6.72 + 2.4 + 0.12)) < 1e-9);
});

// ---------- Patungan / arisan ----------
test('patungan per item + pajak/servis proporsional menutup persis', () => {
  const h = hitungPatungan({
    orang: ['Andi', 'Budi', 'Citra'],
    item: [
      { nama: 'Nasi + ayam', harga: 135000, peserta: [0, 1, 2] },
      { nama: 'Kopi', harga: 50000, peserta: [0, 2] },
      { nama: 'Es teh', harga: 10000, peserta: [1] },
    ],
    pajakPersen: 10, servisPersen: 5,
  });
  assert.equal(h.subtotal, 195000);
  assert.equal(h.pajak, 19500);
  assert.equal(h.servis, 9750);
  assert.equal(h.totalTagihan, 224250);
  assert.equal(h.perOrang.reduce((s, p) => s + p.total, 0), h.totalTagihan);
  assert.deepEqual(h.perOrang.map((p) => p.item), [70000, 55000, 70000]);
  assert.deepEqual(h.perOrang.map((p) => p.total), [80500, 63250, 80500]);
});

test('patungan sisa Rp1 deterministik terlabel + bagi rata', () => {
  const { bagian, penerimaSisa } = bagiInteger(100000, [1, 1, 1]);
  assert.deepEqual(bagian, [33334, 33333, 33333]);
  assert.deepEqual(penerimaSisa, [0]);
  const h = hitungPatungan({
    orang: ['A', 'B', 'C'],
    item: [{ nama: 'Pizza', harga: 100000, peserta: [0, 1, 2] }],
    pajakPersen: 0, servisPersen: 0,
  });
  assert.equal(h.perOrang.reduce((s, p) => s + p.total, 0), 100000);
  assert.equal(h.perOrang[0].menanggungSisa, true);
  assert.equal(h.perOrang[1].menanggungSisa, false);
  const rata = hitungPatungan({
    orang: ['A', 'B'],
    item: [{ nama: 'X', harga: 90001, peserta: [0] }],
    pajakPersen: 10, servisPersen: 0, bagiRata: true,
  });
  assert.equal(rata.totalTagihan, 99001);
  assert.equal(rata.perOrang.reduce((s, p) => s + p.total, 0), 99001);
});

test('arisan jadwal + ics lokal', () => {
  const jadwal = jadwalArisan(['Andi', 'Budi', 'Citra', 'Dewi'], 100000);
  assert.equal(jadwal.length, 4);
  assert.ok(jadwal.every((j) => j.terkumpul === 400000));
  assert.deepEqual(jadwal.map((j) => j.penerima), ['Andi', 'Budi', 'Citra', 'Dewi']);
  const ics = icsArisan(['Andi', 'Budi'], 50000, new Date(2027, 0, 15));
  assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('Arisan putaran 2'));
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
});

// ---------- Registry / gradien / glyph ----------
const SEO = {
  'pajak-kendaraan': {
    title: 'Kalkulator Pajak Kendaraan & Pembaca Plat Nomor',
    seoTitle: 'Kalkulator Pajak Kendaraan — PKB, Opsen, SWDKLLJ, Denda + Baca Plat',
    keywords: ['kalkulator pajak kendaraan', 'pkb njkb opsen', 'swdkllj', 'denda pajak kendaraan', 'kode plat nomor daerah'],
  },
  'token-listrik': {
    title: 'Kalkulator Token & Tagihan Listrik PLN',
    seoTitle: 'Kalkulator Token Listrik PLN — Rupiah ke kWh per Golongan Tarif',
    keywords: ['token listrik dapat berapa kwh', 'tarif listrik pln per kwh', 'kalkulator listrik', 'biaya alat elektronik', 'ppj token listrik'],
  },
  patungan: {
    title: 'Patungan (Split Bill) & Arisan',
    seoTitle: 'Patungan & Split Bill — Bagi per Item + Pajak, Siap WhatsApp',
    keywords: ['split bill online', 'kalkulator patungan', 'bagi tagihan', 'patungan makan', 'kalkulator arisan jadwal'],
  },
};

test('registry GAJ-8: 246 tool / 18 kategori, keywords=tags FAQ 5 SEO spec', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  for (const [slug, seo] of Object.entries(SEO)) {
    const t = bySlug.get(slug);
    assert.ok(t, slug);
    assert.equal(t.category, CAT);
    assert.equal(t.title, seo.title);
    assert.equal(t.seoTitle, seo.seoTitle);
    assert.deepEqual(t.keywords, seo.keywords);
    assert.deepEqual(t.tags, t.keywords, `${slug} keywords=tags identik`);
    assert.equal(t.faq.length, 5, `${slug} FAQ 5`);
    assert.equal(t.compiler, 'js');
  }
});

test('gradien + glyph GAJ-8 bebas tabrakan dua arah', () => {
  const csrc = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...csrc.matchAll(/'([a-z0-9-]+)':\s*\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => ({ slug: m[1], pair: [m[2], m[3]] }));
  for (const slug of Object.keys(SEO)) {
    const mine = pairs.find((p) => p.slug === slug);
    assert.ok(mine, `gradien ${slug}`);
    const tabrakan = pairs.filter((p) => p.slug !== slug
      && ((p.pair[0] === mine.pair[0] && p.pair[1] === mine.pair[1])
        || (p.pair[0] === mine.pair[1] && p.pair[1] === mine.pair[0])));
    assert.deepEqual(tabrakan, [], `gradien ${slug} tabrakan`);
  }
  const gsrc = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyphs = new Map([...gsrc.matchAll(/^\s*'([a-z0-9-]+)':\s*'([^']*)'/gm)].map((m) => [m[1], m[2]]));
  for (const slug of Object.keys(SEO)) {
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
  ['kalkulator pajak kendaraan', 'pajak-kendaraan'], ['pkb njkb opsen', 'pajak-kendaraan'],
  ['swdkllj', 'pajak-kendaraan'], ['kode plat nomor daerah', 'pajak-kendaraan'],
  ['token listrik dapat berapa kwh', 'token-listrik'], ['tarif listrik pln per kwh', 'token-listrik'],
  ['ppj token listrik', 'token-listrik'], ['biaya alat elektronik', 'token-listrik'],
  ['split bill online', 'patungan'], ['kalkulator patungan', 'patungan'],
  ['bagi tagihan', 'patungan'], ['kalkulator arisan jadwal', 'patungan'],
];

test('pencarian palet GAJ-8: posisi 0 kueri kendaraan/token/patungan', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm GAJ-8: posisi 0 kueri kendaraan/token/patungan', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-gaj8-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/pajak-kendaraan/index.html'));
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

test('dist GAJ-8: aritmetika 271 sitemap / 272 halaman, llms.txt', { skip: !hasDist && 'dist pajak-kendaraan belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  for (const slug of Object.keys(SEO)) assert.ok(locs.some((u) => u.includes(`/tools/${slug}`)), slug);
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  for (const slug of Object.keys(SEO)) assert.ok(llms.includes(slug), `llms ${slug}`);
  const cat = readFileSync(join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html'), 'utf8');
  for (const slug of Object.keys(SEO)) assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist GAJ-8: FAQ tampil = schema = registry, title/H1/meta, tautan dua arah', { skip: !hasDist && 'dist pajak-kendaraan belum dibangun' }, () => {
  for (const slug of Object.keys(SEO)) {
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
    ['pajak-kendaraan', 'bphtb-pbb'], ['pajak-kendaraan', 'gaji-bersih'],
    ['token-listrik', 'patungan'], ['token-listrik', 'gaji-bersih'],
    ['token-listrik', 'harga-jual-umkm'], ['patungan', 'kwitansi-umkm'],
    ['patungan', 'percentage-calculator'], ['pajak-kendaraan', 'token-listrik'],
  ];
  for (const [a, b] of pairs) {
    const ha = readFileSync(join(DIST, `tools/${a}/index.html`), 'utf8');
    const hb = readFileSync(join(DIST, `tools/${b}/index.html`), 'utf8');
    assert.ok(ha.includes(`/tools/${b}`), `${a} -> ${b}`);
    assert.ok(hb.includes(`/tools/${a}`), `${b} -> ${a}`);
  }
});

test('dist GAJ-8: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist pajak-kendaraan belum dibangun' }, () => {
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

test('dist GAJ-8: dataset kendaraan/listrik lazy hanya halaman pemilik (D-8)', { skip: !hasDist && 'dist pajak-kendaraan belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const datasetChunks = chunks.filter((f) => {
    const s = readFileSync(join(astroDir, f), 'utf8');
    return s.includes('id-pkb') || s.includes('id-plat') || s.includes('id-pln')
      || s.includes('PMK Nomor 16') || s.includes('Permen ESDM Nomor 7');
  });
  assert.ok(datasetChunks.length >= 1, 'chunk dataset kendaraan/listrik ada');
  for (const [slug, prefix] of [['pajak-kendaraan', 'PajakKendaraanTool'], ['token-listrik', 'TokenListrikTool'], ['patungan', 'PatunganTool']]) {
    const chunk = chunks.find((x) => x.startsWith(prefix));
    assert.ok(chunk, `chunk ${prefix} ada`);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${slug} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
    if (slug !== 'patungan') {
      const js = readFileSync(join(astroDir, chunk), 'utf8');
      assert.ok(datasetChunks.some((c) => js.includes(c) || c === chunk), `${prefix} menjangkau chunk dataset`);
    }
  }
  for (const c of datasetChunks) {
    const raw = statSync(join(astroDir, c)).size;
    const gz = gzipSync(readFileSync(join(astroDir, c))).length;
    console.log(`  dataset kendaraan/listrik chunk ${c}: raw ${raw} B, gzip ${gz} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/kalkulator-gaji-pajak-umkm/index.html')],
    ['patungan', join(DIST, 'tools/patungan/index.html')],
    ['gaji-bersih', join(DIST, 'tools/gaji-bersih/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    for (const c of datasetChunks) assert.ok(!html.includes(c), `${label} tidak memuat chunk dataset kendaraan/listrik`);
    assert.ok(!html.includes('.wasm') && !html.includes('wasm_exec'), `${label} 0 wasm`);
  }
});
