// Tes Sprint ISL-2 (Kategori 15): arah-kiblat + imsakiyah-cetak.
// Koordinat Ka'bah beku berprovenans + bearing/jarak fixture
// lingkaran besar independen, Ramadan tabular 29/30, helper
// kompas low-pass/selaras, registry keywords=tags FAQ spec,
// gradien/glyph, pencarian dua jalur, dan (bila dist ada)
// aritmetika 252/18/271/272, FAQ tampil=schema, nol tautan
// mati, chunk lazy, beranda/kategori 0 wasm/0 chunk kategori,
// CSP utuh, print CSS A4 + label D-3.5 di lembar.
// Jalankan: node --test tests/islami-isl2.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KABAH, KABAH_META, LABEL_METODE, bearingKiblat, hijriahTabular,
  jadwalRamadan, jarakKiblatKm, kotaBySlug, lowPassHeading,
  panjangBulanHijriah, selarasKiblat, selisihDerajat, tanggalDariHijriah,
} from '../src/lib/falak/index.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---------- Koordinat Ka'bah beku ----------
test('kabah.json: titik + provenans + hash, silang adhan ±3 m', () => {
  const data = readJson('src/data/kabah.json');
  assert.deepEqual(data.titik, { lat: 21.4225, lng: 39.82617 });
  assert.deepEqual(KABAH, data.titik);
  assert.ok(data.meta.sumber.includes('Kaaba') && data.meta.url.includes('en.wikipedia.org/wiki/Kaaba'));
  assert.equal(data.meta.frozenAt, '2026-12-13');
  assert.ok(data.meta.titikAcuan.includes('Pusat bangunan'));
  assert.ok(KABAH_META.silang.includes('21.4225241'));
  const hash = createHash('sha256').update(JSON.stringify(data.titik)).digest('hex');
  assert.equal(hash, data.meta.sha256, 'sha256 kabah cocok');
  // Titik internal adhan 4.4.6 (dibaca dari Qibla.js terpasang)
  const adhanSrc = readFileSync(join(root, 'node_modules/adhan/lib/esm/Qibla.js'), 'utf8');
  assert.ok(adhanSrc.includes('21.4225241') && adhanSrc.includes('39.8261818'));
});

// ---------- Bearing + jarak fixture independen ----------
const rad = (d) => (d * Math.PI) / 180;
// Lingkaran besar independen (rumus atan2 standar, bukan adhan):
function bearingIndependen(lat, lng) {
  const dLng = rad(KABAH.lng - lng);
  const y = Math.sin(dLng) * Math.cos(rad(KABAH.lat));
  const x = Math.cos(rad(lat)) * Math.sin(rad(KABAH.lat))
    - Math.sin(rad(lat)) * Math.cos(rad(KABAH.lat)) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
function jarakIndependen(lat, lng) {
  // Hukum kosinus bola (berbeda jalur dari haversine produksi)
  const c = Math.sin(rad(lat)) * Math.sin(rad(KABAH.lat))
    + Math.cos(rad(lat)) * Math.cos(rad(KABAH.lat)) * Math.cos(rad(KABAH.lng - lng));
  return 6371.0088 * Math.acos(Math.min(1, Math.max(-1, c)));
}

test('bearing kota acuan cocok hitungan lingkaran besar independen', () => {
  const harap = { jakarta: 295.15, makassar: 292.48, jayapura: 291.34, 'banda-aceh': 292.17, surabaya: 294.03 };
  for (const [slug, nilai] of Object.entries(harap)) {
    const k = kotaBySlug(slug);
    const b = bearingKiblat(k.lat, k.lng);
    assert.ok(Math.abs(b - nilai) < 0.05, `${slug} bearing ${b} vs fixture ${nilai}`);
    assert.ok(Math.abs(b - bearingIndependen(k.lat, k.lng)) < 0.01,
      `${slug} bearing adhan vs independen selisih ${b - bearingIndependen(k.lat, k.lng)}`);
  }
});

test('jarak haversine cocok hukum kosinus independen + fixture km', () => {
  const harap = { jakarta: 7920, makassar: 9148, jayapura: 11238 };
  for (const [slug, km] of Object.entries(harap)) {
    const k = kotaBySlug(slug);
    const j = jarakKiblatKm(k.lat, k.lng);
    assert.ok(Math.abs(j - km) < 3, `${slug} jarak ${j} vs fixture ${km}`);
    assert.ok(Math.abs(j - jarakIndependen(k.lat, k.lng)) < 0.5, `${slug} haversine vs kosinus`);
  }
  assert.ok(jarakKiblatKm(KABAH.lat, KABAH.lng) < 0.001, 'jarak di Ka\'bah nol');
});

test('helper kompas: low-pass sirkular, selisih, selaras ±2°', () => {
  assert.equal(lowPassHeading(null, 350), 350);
  assert.equal(lowPassHeading(359, 1, 0.5), 0, 'low-pass melintasi 0/360 tanpa lompat');
  assert.ok(Math.abs(selisihDerajat(lowPassHeading(10, 20, 0.18), 11.8)) < 1e-9);
  assert.equal(selisihDerajat(1, 359), 2);
  assert.equal(selisihDerajat(359, 1), -2);
  assert.equal(selarasKiblat(295.15, 295.15), true);
  assert.equal(selarasKiblat(293.2, 295.15), true, 'dalam 2°');
  assert.equal(selarasKiblat(293.0, 295.15), false, 'di luar 2°');
  assert.equal(selarasKiblat(359, 1), true, 'selaras melintasi utara');
});

// ---------- Ramadan tabular ----------
test('tanggalDariHijriah bolak-balik + awal Ramadan fixture', () => {
  for (const d of ['2025-01-01', '2026-02-18', '2026-12-13', '2030-12-31', '2027-03-08']) {
    const h = hijriahTabular(d);
    assert.equal(tanggalDariHijriah(h.tahun, h.bulan, h.tanggal), d, `bolak-balik ${d}`);
  }
  assert.equal(tanggalDariHijriah(1447, 9, 1), '2026-02-18');
  assert.equal(tanggalDariHijriah(1448, 9, 1), '2027-02-08');
  assert.equal(panjangBulanHijriah(1448, 9), 30, 'tabular Ramadan 30 (bulan ganjil)');
  assert.equal(panjangBulanHijriah(1448, 8), 29);
});

test('jadwalRamadan 30 dan 29 hari: tanggal, hijriah, imsak/maghrib', () => {
  const jkt = kotaBySlug('jakarta');
  const r30 = jadwalRamadan(jkt.lat, jkt.lng, jkt.zona, 1448, 'umum', 30);
  assert.equal(r30.length, 30);
  assert.equal(r30[0].tanggal, '2027-02-08');
  assert.equal(r30[0].hijriah.label, '1 Ramadan 1448 H');
  assert.equal(r30[29].tanggal, '2027-03-09');
  assert.equal(r30[29].hijriah.label, '30 Ramadan 1448 H');
  const r29 = jadwalRamadan(jkt.lat, jkt.lng, jkt.zona, 1448, 'umum', 29);
  assert.equal(r29.length, 29);
  assert.equal(r29[28].hijriah.label, '29 Ramadan 1448 H');
  for (const j of r30) {
    assert.equal(j.waktu.length, 8);
    const byId = Object.fromEntries(j.waktu.map((w) => [w.id, w]));
    assert.equal(byId.subuh.menit - byId.imsak.menit, 10, 'imsak subuh-10');
    assert.ok(byId.maghrib.menit > byId.ashar.menit && byId.isya.menit > byId.maghrib.menit);
  }
});

// ---------- Registry / gradien / glyph ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-2: 218/17, keywords=tags, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const kiblat = bySlug.get('arah-kiblat');
  assert.equal(kiblat.category, 'Islami & Budaya');
  assert.equal(kiblat.component, 'arah-kiblat');
  assert.deepEqual(kiblat.keywords, kiblat.tags);
  assert.deepEqual(kiblat.keywords, ['arah kiblat', 'kompas kiblat', 'qibla direction', 'arah kiblat derajat', 'kiblat jakarta']);
  assert.equal(kiblat.faq.length, 4);
  assert.ok(kiblat.description.startsWith('Temukan arah kiblat dari lokasimu'));
  assert.ok(kiblat.faq[0].a.includes('295,2°') && kiblat.faq[0].a.includes('7.920'));
  assert.ok(kiblat.faq[1].a.includes('utara magnetik') && kiblat.faq[1].a.includes('theodolit'));
  const imsak = bySlug.get('imsakiyah-cetak');
  assert.equal(imsak.category, 'Islami & Budaya');
  assert.equal(imsak.component, 'imsakiyah-cetak');
  assert.deepEqual(imsak.keywords, imsak.tags);
  assert.deepEqual(imsak.keywords, ['jadwal imsakiyah', 'imsakiyah ramadan', 'jadwal buka puasa', 'imsakiyah cetak', 'jadwal imsakiyah masjid']);
  assert.equal(imsak.faq.length, 4);
  assert.ok(imsak.description.startsWith('Buat jadwal imsakiyah Ramadan sebulan siap cetak A4'));
  // Label D-3.5 persis, tanpa klaim metode resmi Kemenag
  assert.ok(imsak.description.includes(LABEL_METODE.replace('Kriteria umum Indonesia — ', 'kriteria umum Indonesia (')) || imsak.description.includes('Subuh −20°'));
  assert.ok(imsak.faq[3].a.includes(LABEL_METODE), 'FAQ label D-3.5 persis');
  assert.ok(imsak.faq[3].a.includes('bukan jadwal resmi Kemenag'));
  assert.ok(!imsak.title.includes('Kemenag') && !kiblat.title.includes('Kemenag'));
  assert.ok(imsak.faq[0].a.includes('8 Februari 2027') && imsak.faq[0].a.includes('±1 hari'));
});

test('gradien ISL-2 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  const hitung = (p) => pairs.filter(([a, b]) => a === p[0] && b === p[1]).length;
  const balik = (p) => pairs.filter(([a, b]) => a === p[1] && b === p[0]).length;
  for (const p of [['#047857', '#0d9488'], ['#92400e', '#065f46']]) {
    assert.equal(hitung(p), 1, `gradien ${p} tepat satu`);
    assert.equal(balik(p), 0, `balik gradien ${p} nol`);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  for (const slug of ['arah-kiblat', 'imsakiyah-cetak']) {
    const mine = semua.find((m) => m[1] === slug);
    assert.ok(mine, `glyph ${slug} ada`);
    assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, `glyph ${slug} unik`);
  }
});

test('sumber komponen: sensor defensif, tanpa storage koordinat/logo, tanpa fetch', () => {
  const kiblat = readFileSync(join(root, 'src/components/tools/ArahKiblatTool.astro'), 'utf8');
  for (const pola of ['requestPermission', 'deviceorientationabsolute', 'webkitCompassHeading', 'webkitCompassAccuracy', 'navigator.vibrate', 'lowPassHeading', 'prefers-reduced-motion', 'utara magnetik', 'theodolit', 'gambar-8']) {
    assert.ok(kiblat.includes(pola), `kiblat memuat ${pola}`);
  }
  assert.ok(!/localStorage\.setItem\([^)]*(lat|lng|latitude|longitude)/.test(kiblat), 'koordinat tidak disimpan');
  assert.ok(!kiblat.includes('fetch('), 'kiblat tanpa fetch');
  const imsak = readFileSync(join(root, 'src/components/tools/ImsakiyahCetakTool.astro'), 'utf8');
  for (const pola of ['@media print', 'aspect-ratio: 210 / 297', 'aspect-ratio: 297 / 210', 'contenteditable', 'data-im-cetak', 'LABEL_METODE', 'tidak diunggah', 'is-jumat', 'is-hari-ini']) {
    assert.ok(imsak.includes(pola), `imsakiyah memuat ${pola}`);
  }
  assert.ok(!/localStorage\.setItem\([^)]*(logo|nama|catatan)/i.test(imsak), 'logo/nama/catatan tidak disimpan');
  assert.ok(!imsak.includes('fetch('), 'imsakiyah tanpa fetch');
  // falak satu-satunya import adhan
  const falak = readFileSync(join(root, 'src/lib/falak/index.ts'), 'utf8');
  assert.ok(falak.includes("from 'adhan'"));
  assert.ok(!kiblat.includes("from 'adhan'") && !imsak.includes("from 'adhan'"));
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
  ['arah kiblat', 'arah-kiblat'], ['kompas kiblat', 'arah-kiblat'],
  ['qibla direction', 'arah-kiblat'], ['kiblat jakarta', 'arah-kiblat'],
  ['jadwal imsakiyah', 'imsakiyah-cetak'], ['imsakiyah ramadan', 'imsakiyah-cetak'],
  ['imsakiyah cetak', 'imsakiyah-cetak'], ['jadwal buka puasa', 'imsakiyah-cetak'],
];

test('pencarian palet ISL-2: posisi 0 kueri kiblat/imsakiyah', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm ISL-2: posisi 0 kueri kiblat/imsakiyah', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl2-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/arah-kiblat/index.html'))
  && existsSync(join(DIST, 'tools/imsakiyah-cetak/index.html'));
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

test('dist ISL-2: aritmetika 271 sitemap / 272 halaman, llms, kategori 3 kartu', { skip: !hasDist && 'dist ISL-2 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  for (const slug of ['arah-kiblat', 'imsakiyah-cetak']) {
    assert.ok(locs.some((u) => u.includes(`/tools/${slug}`)), `sitemap ${slug}`);
  }
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('arah-kiblat') && llms.includes('imsakiyah-cetak'), 'llms dua tool');
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-2: FAQ tampil = schema = registry, title/H1/meta/canonical, link dua arah', { skip: !hasDist && 'dist ISL-2 belum dibangun' }, () => {
  for (const slug of ['arah-kiblat', 'imsakiyah-cetak']) {
    const t = bySlug.get(slug);
    const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, `FAQPage schema ${slug}`);
    assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), t.faq.map((f) => [f.q, f.a]));
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${slug} ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${slug} ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), `title ${slug}`);
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), `H1 ${slug}`);
    assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), `meta ${slug}`);
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
    assert.ok(canonical.endsWith(`/tools/${slug}/`), `canonical ${slug}: ${canonical}`);
    assert.ok(!canonical.includes('?kota='), `canonical tanpa query ${slug}`);
  }
  const kiblatHtml = readFileSync(join(DIST, 'tools/arah-kiblat/index.html'), 'utf8');
  assert.ok(kiblatHtml.includes('/tools/jadwal-sholat/') && kiblatHtml.includes('/tools/imsakiyah-cetak/'), 'kiblat link jadwal+imsakiyah');
  const chipSlugs = [...kiblatHtml.matchAll(/href="\/tools\/arah-kiblat\/\?kota=([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.equal(chipSlugs.length, 72, 'chip 72 kota kiblat');
  for (const s of chipSlugs) assert.ok(kotaBySlug(s), `slug kota sah ${s}`);
  const imsakHtml = readFileSync(join(DIST, 'tools/imsakiyah-cetak/index.html'), 'utf8');
  assert.ok(imsakHtml.includes('/tools/jadwal-sholat/') && imsakHtml.includes('/tools/arah-kiblat/'), 'imsakiyah link jadwal+kiblat');
  assert.ok(imsakHtml.includes('/tools/kalender-puasa/'), 'imsakiyah link kalender (ISL-4)');
  assert.ok(imsakHtml.includes('/tools/kalkulator-zakat/'), 'imsakiyah link zakat (ISL-5)');
  assert.ok(imsakHtml.includes('/tools/nama-bayi-islami/'), 'imsakiyah related nama bayi ISL-8');
  const textImsak = norm(imsakHtml);
  assert.ok(textImsak.includes(LABEL_METODE), 'label D-3.5 tampil di imsakiyah');
  assert.ok(textImsak.includes('Bukan jadwal resmi Kemenag'), 'bukan resmi tampil');
  const jadwalHtml = readFileSync(join(DIST, 'tools/jadwal-sholat/index.html'), 'utf8');
  assert.ok(jadwalHtml.includes('/tools/arah-kiblat/') && jadwalHtml.includes('/tools/imsakiyah-cetak/'),
    'jadwal link dua arah ke kiblat+imsakiyah');
});

test('dist ISL-2: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-2 belum dibangun' }, () => {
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

test('dist ISL-2: chunk lazy kedua halaman terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-2 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const milik = [];
  for (const nama of ['ArahKiblatTool', 'ImsakiyahCetakTool']) {
    const chunk = chunks.find((x) => x.startsWith(nama));
    assert.ok(chunk, `chunk ${nama} ada`);
    milik.push(chunk);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${nama} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
    const js = readFileSync(join(astroDir, chunk), 'utf8');
    for (const c of chunks.filter((x) => x !== chunk && js.includes(x))) {
      console.log(`  chunk rujukan ${c}: raw ${statSync(join(astroDir, c)).size} B, gzip ${gzipSync(readFileSync(join(astroDir, c))).length} B`);
    }
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
    for (const chunk of milik) assert.ok(!html.includes(chunk), `${label} 0 chunk ${chunk}`);
    assert.ok(!html.includes('ArahKiblatTool') && !html.includes('ImsakiyahCetakTool')
      && !html.includes('JadwalSholatTool'), `${label} 0 chunk kategori Islami`);
  }
});
