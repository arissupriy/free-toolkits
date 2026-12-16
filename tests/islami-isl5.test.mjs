// Tes Sprint ISL-5 (Kategori 15): freeze zakat-params +
// kalkulator-zakat spec §2.2.
//
// Sumber fixture (dibuka langsung 2026-12-13, halaman pusat
// BAZNAS RI — bukan subdomain daerah):
// - https://baznas.go.id/zakatpenghasilan — SK Ketua BAZNAS
//   15/2026: nisab 85 gram emas 14 karat = Rp91.681.728/thn
//   = Rp7.640.144/bln, kadar 2,5%, contoh resmi
//   Rp10.000.000/bln -> Rp250.000/bln.
// - https://baznas.go.id/zakatfitrah — SK 14/2026: fitrah
//   2,5 kg/3,5 liter beras atau Rp50.000/jiwa.
// - https://baznas.go.id/fidyah — SK 14/2026: fidyah
//   Rp65.000/jiwa/hari (kini terbaca di halaman pusat;
//   perencanaan baru punya kutipan daerah).
// Jalankan: node --test tests/islami-isl5.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ZAKAT_META, ZAKAT_PARAMS, datasetBasi, fidyah, formatRupiah, labelSumber,
  parseRupiah, ringkasanTeks, zakatEmas, zakatFitrah, zakatMaal,
  zakatPenghasilan, zakatPerdagangan,
} from '../src/lib/zakat.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---------- Dataset beku + provenans ----------
test('zakat-params: angka SK persis, hash cocok, meta provenans lengkap', () => {
  const data = readJson('src/data/zakat-params.json');
  assert.equal(createHash('sha256').update(JSON.stringify(data.parameter)).digest('hex'),
    data.meta.sha256, 'sha256 parameter cocok meta');
  assert.deepEqual(
    [ZAKAT_PARAMS.nisabGramEmas, ZAKAT_PARAMS.karatEmasNisab, ZAKAT_PARAMS.kadarPersen,
     ZAKAT_PARAMS.nisabRupiahTahun, ZAKAT_PARAMS.nisabRupiahBulan],
    [85, 14, 2.5, 91681728, 7640144]);
  assert.equal(ZAKAT_PARAMS.nisabRupiahBulan * 12, ZAKAT_PARAMS.nisabRupiahTahun);
  assert.deepEqual(
    [ZAKAT_PARAMS.fitrah.kgBerasPerJiwa, ZAKAT_PARAMS.fitrah.literBerasPerJiwa,
     ZAKAT_PARAMS.fitrah.rupiahPerJiwa, ZAKAT_PARAMS.fidyah.rupiahPerJiwaPerHari,
     ZAKAT_PARAMS.fidyah.mudPerJiwaPerHari],
    [2.5, 3.5, 50000, 65000, 1]);
  assert.deepEqual(ZAKAT_PARAMS.contohResmi, { penghasilanBulan: 10000000, zakatBulan: 250000 });
  // Harga emas preset turunan SK, bukan pasar live.
  assert.equal(ZAKAT_PARAMS.hargaEmasPerGramTurunanSk,
    Math.round(ZAKAT_PARAMS.nisabRupiahTahun / 85));
  for (const f of ['sumberResmi', 'nomorAturan', 'tanggalBerlaku', 'validUntil', 'frozenAt', 'sha256']) {
    assert.ok(ZAKAT_META[f], `meta.${f} hadir`);
  }
  assert.equal(ZAKAT_META.frozenAt, '2026-12-13');
  assert.equal(ZAKAT_META.validUntil, '2027-01-01');
  assert.ok(ZAKAT_META.sumberResmi.every((u) => u.startsWith('https://baznas.go.id/')),
    'semua sumber halaman pusat baznas.go.id');
  assert.match(labelSumber(), /SK Ketua BAZNAS No\. 15 Tahun 2026/);
  assert.match(labelSumber(), /SK Ketua BAZNAS No\. 14 Tahun 2026/);
});

test('banner basi: jam dimock sebelum/sesudah validUntil 2027-01-01', () => {
  assert.equal(datasetBasi(new Date('2026-12-13T12:00:00+07:00')), false);
  assert.equal(datasetBasi(new Date('2026-12-31T23:59:00+07:00')), false);
  assert.equal(datasetBasi(new Date('2027-01-01T00:00:00+07:00')), true);
  assert.equal(datasetBasi(new Date('2027-06-01T12:00:00+07:00')), true);
});

// ---------- Fixture hitungan ----------
test('contoh resmi BAZNAS: Rp10.000.000/bln -> Rp250.000/bln', () => {
  const h = zakatPenghasilan({ penghasilan: 10000000, mode: 'bruto' });
  assert.equal(h.mencapaiNisab, true);
  assert.equal(h.zakat, 250000);
  assert.equal(h.zakatTahun, 3000000);
});

test('ambang nisab tepat: di bawah = tidak wajib, tepat di nisab = wajib', () => {
  const bawah = zakatPenghasilan({ penghasilan: 7640143, mode: 'bruto' });
  assert.deepEqual([bawah.mencapaiNisab, bawah.zakat, bawah.kurang], [false, 0, 1]);
  const tepat = zakatPenghasilan({ penghasilan: 7640144, mode: 'bruto' });
  assert.equal(tepat.mencapaiNisab, true);
  assert.equal(tepat.zakat, 191004); // 7.640.144/40 = 191.003,6 -> bulat rupiah
  const maalBawah = zakatMaal({ totalHarta: 91681727 });
  assert.deepEqual([maalBawah.mencapaiNisab, maalBawah.kurang], [false, 1]);
  const maalTepat = zakatMaal({ totalHarta: 91681728 });
  assert.equal(maalTepat.mencapaiNisab, true);
  assert.equal(maalTepat.zakat, 2292043); // /40 = 2.292.043,2
  const emasBawah = zakatEmas({ gram: 84.99 });
  assert.deepEqual([emasBawah.mencapaiNisab, emasBawah.kurangGram], [false, 0.01]);
  const emasTepat = zakatEmas({ gram: 85 });
  assert.equal(emasTepat.mencapaiNisab, true);
  assert.equal(emasTepat.nilai, 85 * 1078609);
});

test('bruto vs bersih berlabel: potongan hanya di mode bersih', () => {
  const bruto = zakatPenghasilan({ penghasilan: 10000000, potongan: 4000000, mode: 'bruto' });
  assert.deepEqual([bruto.dasar, bruto.zakat, bruto.potongan], [10000000, 250000, 0]);
  const bersih = zakatPenghasilan({ penghasilan: 10000000, potongan: 4000000, mode: 'bersih' });
  assert.deepEqual([bersih.dasar, bersih.mencapaiNisab, bersih.kurang], [6000000, false, 1640144]);
  const bersihWajib = zakatPenghasilan({ penghasilan: 12000000, potongan: 2000000, mode: 'bersih' });
  assert.deepEqual([bersihWajib.dasar, bersihWajib.zakat], [10000000, 250000]);
});

test('maal/perdagangan: utang dikurangkan, dasar tidak negatif', () => {
  const maal = zakatMaal({ totalHarta: 150000000, utang: 10000000 });
  assert.deepEqual([maal.dasar, maal.zakat], [140000000, 3500000]);
  const dagang = zakatPerdagangan({ stokModal: 120000000, kasPiutang: 30000000, utang: 10000000 });
  assert.deepEqual([dagang.dasar, dagang.zakat], [140000000, 3500000]);
  const minus = zakatMaal({ totalHarta: 1000000, utang: 5000000 });
  assert.deepEqual([minus.dasar, minus.mencapaiNisab], [0, false]);
});

test('emas: harga manual ditandai, zakat gram setara', () => {
  const preset = zakatEmas({ gram: 100 });
  assert.deepEqual([preset.hargaManual, preset.nilai, preset.zakat, preset.zakatGram],
    [false, 107860900, 2696523, 2.5]); // 107.860.900/40=2.696.522,5 -> setengah ke atas
  const manual = zakatEmas({ gram: 100, hargaPerGram: 2000000 });
  assert.deepEqual([manual.hargaManual, manual.nilai, manual.zakat], [true, 200000000, 5000000]);
});

test('fitrah: uang acuan RI, beras kg/liter, manual ditandai', () => {
  const uang = zakatFitrah({ jiwa: 4, satuan: 'uang' });
  assert.deepEqual([uang.totalRupiah, uang.totalKg, uang.totalLiter, uang.manual],
    [200000, 10, 14, false]);
  const kg = zakatFitrah({ jiwa: 4, satuan: 'kg' });
  assert.deepEqual([kg.hargaPerSatuan, kg.totalRupiah, kg.manual], [20000, 200000, false]);
  const liter = zakatFitrah({ jiwa: 4, satuan: 'liter' });
  assert.equal(liter.hargaPerSatuan, 14286); // 50.000/3,5 dibulatkan
  assert.equal(liter.totalRupiah, 200000); // preset persis 4 x 50.000, bukan 14 x 14.286 = 200.004
  const manual = zakatFitrah({ jiwa: 4, satuan: 'uang', rupiahPerJiwa: 40000 });
  assert.deepEqual([manual.totalRupiah, manual.manual], [160000, true]);
  const berasManual = zakatFitrah({ jiwa: 2, satuan: 'kg', hargaPerSatuan: 15000 });
  assert.deepEqual([berasManual.totalRupiah, berasManual.manual], [75000, true]);
});

test('fidyah: SK 14/2026 Rp65.000 + takaran mud, manual ditandai', () => {
  const h = fidyah({ jiwa: 1, hari: 30 });
  assert.deepEqual([h.totalRupiah, h.totalMud, h.manual], [1950000, 30, false]);
  const dua = fidyah({ jiwa: 2, hari: 10, rupiahPerJiwaPerHari: 50000 });
  assert.deepEqual([dua.totalRupiah, dua.totalMud, dua.manual], [1000000, 20, true]);
});

test('kosong/tidak sah -> null (bukan Rp0), parse/format rupiah', () => {
  assert.equal(zakatPenghasilan({ penghasilan: null, mode: 'bruto' }), null);
  assert.equal(zakatMaal({ totalHarta: null }), null);
  assert.equal(zakatEmas({ gram: null }), null);
  assert.equal(zakatPerdagangan({ stokModal: null }), null);
  assert.equal(zakatFitrah({ jiwa: 0, satuan: 'uang' }), null);
  assert.equal(fidyah({ jiwa: 1, hari: 0 }), null);
  assert.equal(parseRupiah('10.000.000'), 10000000);
  assert.equal(parseRupiah('Rp 7.640.144'), 7640144);
  assert.equal(parseRupiah(''), null);
  assert.equal(formatRupiah(7640144), 'Rp7.640.144');
  assert.match(ringkasanTeks(['Zakat penghasilan: Rp250.000']), /bukan fatwa/);
  assert.match(ringkasanTeks(['x']), /SK Ketua BAZNAS No\. 15/);
});

// ---------- Registry ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-5: 218/17, keywords=tags, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const z = bySlug.get('kalkulator-zakat');
  assert.equal(z.category, 'Islami & Budaya');
  assert.equal(z.title, 'Kalkulator Zakat — Penghasilan, Maal, Emas & Fitrah');
  assert.deepEqual(z.keywords, z.tags);
  assert.deepEqual(z.keywords, ['kalkulator zakat', 'zakat penghasilan', 'nisab zakat',
    'zakat fitrah', 'zakat emas', 'zakat maal', 'cara menghitung zakat', 'fidyah puasa']);
  assert.deepEqual(z.faq.map((f) => f.q), [
    'Berapa nisab zakat penghasilan tahun ini?',
    'Zakat penghasilan dihitung dari gaji bruto atau bersih?',
    'Apakah tabungan di bawah nisab wajib zakat?',
    'Berapa zakat fitrah per jiwa?',
    'Kapan zakat maal dibayar (haul)?',
  ]);
  assert.ok(z.description.startsWith('Hitung zakat penghasilan, maal, emas, perdagangan, fitrah, dan fidyah'));
  assert.match(z.faq[0].a, /Rp91\.681\.728/);
  assert.match(z.faq[0].a, /SK Ketua BAZNAS Nomor 15 Tahun 2026/);
  assert.match(z.faq[3].a, /Rp50\.000/);
  assert.match(z.faq[3].a, /berbeda menurut wilayah/);
});

test('gradien ISL-5 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  assert.equal(pairs.filter(([x, y]) => x === '#166534' && y === '#ca8a04').length, 1);
  assert.equal(pairs.filter(([x, y]) => x === '#ca8a04' && y === '#166534').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'kalkulator-zakat');
  assert.ok(mine, 'glyph kalkulator-zakat');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
});

test('sumber komponen: tab/meter/label/link, tanpa bayar/fetch/dead-link', () => {
  const zk = readFileSync(join(root, 'src/components/tools/KalkulatorZakatTool.astro'), 'utf8');
  for (const pola of ['data-zk-tab', 'data-zk-meter-isi', 'kurang', 'data-zk-mode',
    'data-zk-step', 'data-zk-satuan', 'Salin ringkasan', 'Cetak ringkasan',
    'bukan fatwa', 'tanpa tombol bayar', 'manualmu', 'data-zk-basi',
    '/tools/jadwal-sholat/', '/tools/kalender-puasa/', '/tools/imsakiyah-cetak/',
    'prefers-reduced-motion', 'datasetBasi']) {
    assert.ok(zk.includes(pola), `zakat memuat ${pola}`);
  }
  for (const jenis of ['penghasilan', 'maal', 'emas', 'perdagangan', 'fitrah', 'fidyah']) {
    assert.ok(zk.includes(`data-zk-panel="${jenis}"`), `panel ${jenis}`);
  }
  assert.ok(zk.includes('/tools/waris-faraid/'), 'zakat link waris ISL-6 dua arah');
  assert.ok(!zk.includes('/tools/nama-bayi'), 'nama bayi belum lahir, tanpa dead link');
  assert.ok(!zk.includes('fetch('));
  assert.ok(!/bayar zakat|donasi sekarang|checkout/i.test(
    zk.replace('tanpa tombol bayar/donasi', '')), 'tanpa tombol bayar/donasi');
});

// ---------- Pencarian dua jalur ----------
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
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
  ['kalkulator zakat', 'kalkulator-zakat'], ['zakat penghasilan', 'kalkulator-zakat'],
  ['nisab zakat', 'kalkulator-zakat'], ['zakat fitrah', 'kalkulator-zakat'],
  ['zakat emas', 'kalkulator-zakat'], ['zakat maal', 'kalkulator-zakat'],
  ['cara menghitung zakat', 'kalkulator-zakat'], ['fidyah puasa', 'kalkulator-zakat'],
];

test('pencarian palet ISL-5: posisi 0 kueri zakat', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm ISL-5: posisi 0 kueri zakat', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl5-${process.pid}.cjs`;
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
    assert.equal(search(q)[0]?.id, expect,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'tools/kalkulator-zakat/index.html'));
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

test('dist ISL-5: aritmetika 271 sitemap / 272 halaman, llms, kategori 7 kartu', { skip: !hasDist && 'dist ISL-5 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/kalkulator-zakat')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('kalkulator-zakat'));
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital',
    'konverter-hijriah', 'kalender-puasa', 'kalkulator-zakat']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-5: FAQ tampil = schema = registry, title/H1/meta/canonical, link klaster', { skip: !hasDist && 'dist ISL-5 belum dibangun' }, () => {
  const t = bySlug.get('kalkulator-zakat');
  const html = readFileSync(join(DIST, 'tools/kalkulator-zakat/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema kalkulator-zakat');
  assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
    t.faq.map((f) => [f.q, f.a]));
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]),
    metaDescription(t.description), 'meta');
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  assert.ok(canonical.endsWith('/tools/kalkulator-zakat/'), `canonical: ${canonical}`);
  assert.ok(html.includes('/tools/nama-bayi-islami/'),
    'related nama bayi ISL-8');
  for (const slug of ['jadwal-sholat', 'kalender-puasa', 'imsakiyah-cetak']) {
    assert.ok(html.includes(`/tools/${slug}/`), `zakat link ${slug}`);
    const balik = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
    assert.ok(balik.includes('/tools/kalkulator-zakat/'), `${slug} link balik zakat`);
  }
  assert.ok(text.includes('SK Ketua BAZNAS No. 15 Tahun 2026'), 'label SK tampil');
  assert.ok(text.includes('bukan fatwa'), 'disclaimer tampil');
});

test('dist ISL-5: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-5 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
  const dead = [];
  for (const f of htmlFiles()) {
    for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#]*)"/g)) {
      const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?(\?.*)?$/);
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

test('dist ISL-5: chunk lazy terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-5 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunk = chunks.find((x) => x.startsWith('KalkulatorZakatTool'));
  assert.ok(chunk, 'chunk KalkulatorZakatTool ada');
  const raw = statSync(join(astroDir, chunk)).size;
  const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
  console.log(`  KalkulatorZakatTool chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
  const js = readFileSync(join(astroDir, chunk), 'utf8');
  for (const c of chunks.filter((x) => x !== chunk && js.includes(x))) {
    console.log(`  chunk rujukan ${c}: raw ${statSync(join(astroDir, c)).size} B, gzip ${gzipSync(readFileSync(join(astroDir, c))).length} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
    assert.ok(!html.includes(chunk), `${label} 0 chunk zakat`);
    assert.ok(!html.includes('KalkulatorZakatTool') && !html.includes('KalenderPuasaTool')
      && !html.includes('TasbihDigitalTool') && !html.includes('JadwalSholatTool'),
    `${label} 0 chunk kategori Islami`);
  }
});
