// Tes Sprint ISL-1 (Kategori 15): fondasi falak + shell kategori
// + jadwal-sholat. Gerbang fixture delta D-3.5 (turun label):
// capture resmi SIHAT mustahil dari lingkungan ISL-1, fixture
// pembanding dua sumber independen (myQuran relay 3 kota
// WIB/WITA/WIT x 2 bulan + AzanMap hitungan) — selisih <=1 menit
// terhadap myQuran, pola ihtiyat terhadap AzanMap. Dataset kota
// kontrak D-5, parameter status bukti + hash, Hijriah tabular,
// opsi Muhammadiyah, registry keywords=tags FAQ, gradien/glyph,
// pencarian dua jalur, dan (bila dist ada) aritmetika
// 252/18/271/272, FAQ tampil=schema, nol tautan mati, chunk lazy,
// beranda/kategori 0 wasm/0 chunk adhan-suncalc, CSP utuh.
// Jalankan: node --test tests/islami-isl1.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KOTA_PRESET, KOTA_META, FALAK_META, LABEL_METODE, bearingKiblat,
  geserTanggal, hijriahTabular, jadwalBulan, jadwalHari, kotaBySlug,
} from '../src/lib/falak/index.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const menit = (s) => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };

// ---------- Fixture pembanding (delta D-3.5) ----------
const fixture = readJson('tests/fixtures/falak-pembanding.json');

test('fixture myQuran: selisih <=1 menit, 3 kota WIB/WITA/WIT x 2 bulan', () => {
  assert.equal(fixture.myquran.length, 18);
  const kotaUnik = new Set(fixture.myquran.map((r) => r.kota));
  assert.deepEqual([...kotaUnik].sort(), ['Jakarta', 'Jayapura', 'Makassar']);
  let maks = 0;
  for (const row of fixture.myquran) {
    const k = KOTA_PRESET.find((x) => x.nama === row.kota);
    assert.ok(k, row.kota);
    const j = jadwalHari(k.lat, k.lng, k.zona, row.tanggal);
    j.waktu.forEach((w, i) => {
      const selisih = w.menit - menit(row.waktu[i]);
      maks = Math.max(maks, Math.abs(selisih));
      assert.ok(Math.abs(selisih) <= 1,
        `${row.kota} ${row.tanggal} ${w.id}: kita ${w.label} vs pembanding ${row.waktu[i]} (selisih ${selisih})`);
    });
  }
  console.log(`  fixture myQuran selisih maks ${maks} menit (18 baris x 8 waktu)`);
});

test('fixture AzanMap hitungan mentah: pola ihtiyat +2/-3 terhadap kita', () => {
  assert.equal(fixture.azanmap.length, 9);
  const harap = { subuh: 2, terbit: -3, dzuhur: 2, ashar: 2, maghrib: 2, isya: 2 };
  for (const row of fixture.azanmap) {
    const k = KOTA_PRESET.find((x) => x.nama === row.kota);
    const j = jadwalHari(k.lat, k.lng, k.zona, row.tanggal);
    fixture.kolomAzanmap.forEach((kolom, i) => {
      if (!row.waktu[i]) return;
      const w = j.waktu.find((x) => x.id === kolom);
      const selisih = w.menit - menit(row.waktu[i]);
      assert.ok(Math.abs(selisih - harap[kolom]) <= 1,
        `${row.kota} ${row.tanggal} ${kolom}: selisih ${selisih}, harap ${harap[kolom]}±1`);
    });
  }
});

test('label metode turun jujur D-3.5, bukan klaim resmi', () => {
  assert.equal(LABEL_METODE, 'Kriteria umum Indonesia — Subuh −20° (Kemenag), Isya −18°, ihtiyat 2 menit');
  assert.equal(FALAK_META.statusLabel, 'turun-label-delta-d3.5');
  const params = readJson('src/data/falak-params.json');
  assert.equal(params.parameter.sudutSubuh.statusBukti, 'resmi-langsung');
  assert.equal(params.parameter.imsakMenitSebelumSubuh.statusBukti, 'resmi-langsung');
  assert.equal(params.parameter.sudutSubuhMuhammadiyah.statusBukti, 'resmi-organisasi');
  for (const key of ['sudutIsya', 'ashar', 'ihtiyatMenit', 'dhuhaMenitSesudahTerbit', 'pembulatan']) {
    assert.equal(params.parameter[key].statusBukti, 'hasil-fitting-pembanding', key);
  }
  const hash = createHash('sha256').update(JSON.stringify(params.parameter)).digest('hex');
  assert.equal(hash, params.meta.sha256, 'sha256 falak-params cocok');
});

// ---------- Dataset kota (delta D-5) ----------
test('kota-preset: 72 kota, 38 ibu kota, kontrak per baris, hash', () => {
  assert.equal(KOTA_PRESET.length, 72);
  assert.equal(KOTA_PRESET.filter((k) => k.ibuKotaProvinsi).length, 38);
  assert.equal(new Set(KOTA_PRESET.map((k) => k.slug)).size, 72);
  assert.equal(new Set(KOTA_PRESET.map((k) => k.nama + '|' + k.provinsi)).size, 72);
  const provinsi = new Set(KOTA_PRESET.filter((k) => k.ibuKotaProvinsi).map((k) => k.provinsi));
  assert.equal(provinsi.size, 38, '38 provinsi beribu kota');
  for (const k of KOTA_PRESET) {
    assert.ok(k.lat >= -11 && k.lat <= 6.5, `${k.nama} lat`);
    assert.ok(k.lng >= 94.5 && k.lng <= 141.5, `${k.nama} lng`);
    assert.ok(['WIB', 'WITA', 'WIT'].includes(k.zona), `${k.nama} zona`);
    assert.ok(k.titikAcuan && k.sumber.includes('GeoNames') && k.dicekPada, `${k.nama} provenans`);
  }
  // Pengecualian zona nyata: Kalbar/Kalteng WIB
  assert.equal(kotaBySlug('pontianak').zona, 'WIB');
  assert.equal(kotaBySlug('palangka-raya').zona, 'WIB');
  assert.equal(kotaBySlug('makassar').zona, 'WITA');
  assert.equal(kotaBySlug('jayapura').zona, 'WIT');
  const data = readJson('src/data/kota-preset.json');
  const hash = createHash('sha256').update(JSON.stringify(data.kota)).digest('hex');
  assert.equal(hash, data.meta.sha256, 'sha256 kota-preset cocok');
  assert.equal(KOTA_META.jumlah, 72);
});

// ---------- Mesin falak ----------
test('jadwalHari: urutan 8 waktu, imsak=subuh-10, dhuha=terbit+27, zona kota', () => {
  const j = jadwalHari(-6.2146, 106.8451, 'WIB', '2026-12-13');
  assert.deepEqual(j.waktu.map((w) => w.id),
    ['imsak', 'subuh', 'terbit', 'dhuha', 'dzuhur', 'ashar', 'maghrib', 'isya']);
  const byId = Object.fromEntries(j.waktu.map((w) => [w.id, w]));
  assert.equal(byId.subuh.menit - byId.imsak.menit, 10);
  assert.equal(byId.dhuha.menit - byId.terbit.menit, 27);
  for (let i = 1; i < j.waktu.length; i++) assert.ok(j.waktu[i].menit > j.waktu[i - 1].menit);
  // Zona kota, bukan perangkat: titik sama zona WIT tampil +2 jam dari WIB
  const jWit = jadwalHari(-6.2146, 106.8451, 'WIT', '2026-12-13');
  assert.equal(jWit.waktu[1].menit - j.waktu[1].menit, 120);
});

test('opsi Muhammadiyah: hanya Subuh bergeser ~8 menit lebih lambat', () => {
  const umum = jadwalHari(-6.2146, 106.8451, 'WIB', '2026-12-13', 'umum');
  const muh = jadwalHari(-6.2146, 106.8451, 'WIB', '2026-12-13', 'muhammadiyah');
  const geser = muh.waktu[1].menit - umum.waktu[1].menit;
  assert.ok(geser >= 6 && geser <= 10, `geser Subuh ${geser} menit`);
  for (const id of ['terbit', 'dzuhur', 'ashar', 'maghrib', 'isya']) {
    assert.equal(
      muh.waktu.find((w) => w.id === id).menit,
      umum.waktu.find((w) => w.id === id).menit, id);
  }
  assert.ok(muh.waktu[1].kriteria.includes('734/KEP/I.0/B/2021'));
});

test('jadwalBulan + bearing kiblat + geserTanggal', () => {
  assert.equal(jadwalBulan(-5.1486, 119.4319, 'WITA', 2026, 2).length, 28);
  assert.equal(jadwalBulan(-5.1486, 119.4319, 'WITA', 2026, 8).length, 31);
  const bJakarta = bearingKiblat(-6.2146, 106.8451);
  assert.ok(bJakarta > 294 && bJakarta < 296, `bearing Jakarta ${bJakarta}`);
  const bMakassar = bearingKiblat(-5.1486, 119.4319);
  assert.ok(bMakassar > 291 && bMakassar < 294, `bearing Makassar ${bMakassar}`);
  assert.equal(geserTanggal('2026-12-31', 1), '2027-01-01');
  assert.equal(geserTanggal('2026-03-01', -1), '2026-02-28');
});

test('Hijriah tabular civil: jangkar probe perencanaan + Ramadan', () => {
  // Probe Node perencanaan 2026-12-13: islamic-civil = 3 Rajab 1448
  assert.deepEqual(
    (({ tahun, bulan, tanggal }) => [tahun, bulan, tanggal])(hijriahTabular('2026-12-13')),
    [1448, 7, 3]);
  const ramadan = hijriahTabular('2026-02-18');
  assert.equal(ramadan.isRamadan, true);
  assert.equal(ramadan.label, '1 Ramadan 1447 H');
  // Konsistensi maju: 30 hari sesudah 1 Ramadan bukan Ramadan lagi (tabular 30 hari)
  assert.equal(hijriahTabular('2026-03-20').isRamadan, false);
});

// ---------- Registry / gradien / glyph ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry jadwal-sholat: kategori, keywords=tags, FAQ 6, meta kalimat pertama', () => {
  const t = bySlug.get('jadwal-sholat');
  assert.ok(t);
  assert.equal(t.category, 'Islami & Budaya');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'jadwal-sholat');
  assert.deepEqual(t.keywords, t.tags);
  assert.equal(t.faq.length, 6);
  assert.ok(t.description.startsWith('Jadwal sholat hari ini kriteria umum Indonesia'));
  assert.ok(!t.title.includes('Kemenag'), 'title tidak mengklaim Kemenag (D-3.5)');
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
});

test('gradien kategori/tool bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  const hitung = (p) => pairs.filter(([a, b]) => a === p[0] && b === p[1]).length;
  const balik = (p) => pairs.filter(([a, b]) => a === p[1] && b === p[0]).length;
  assert.equal(hitung(['#047857', '#b45309']), 1, 'gradien kategori tepat satu');
  assert.equal(balik(['#047857', '#b45309']), 0, 'balik gradien kategori nol');
  assert.equal(hitung(['#059669', '#d97706']), 1, 'gradien tool tepat satu');
  assert.equal(balik(['#059669', '#d97706']), 0, 'balik gradien tool nol');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'jadwal-sholat');
  assert.ok(mine, 'glyph jadwal-sholat ada');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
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
  ['jadwal sholat', 'jadwal-sholat'], ['jadwal sholat hari ini', 'jadwal-sholat'],
['imsak maghrib hari ini', 'jadwal-sholat'],
  ['waktu sholat', 'jadwal-sholat'], ['prayer times indonesia', 'jadwal-sholat'],
];

test('pencarian palet ISL-1: posisi 0 kueri jadwal', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}"`);
  }
});

test('pencarian wasm ISL-1: posisi 0 kueri jadwal', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl1-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/jadwal-sholat/index.html'));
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

test('dist ISL-1: aritmetika 271 sitemap / 272 halaman, llms, kategori', { skip: !hasDist && 'dist jadwal-sholat belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/jadwal-sholat')), 'sitemap tool');
  assert.ok(locs.some((u) => u.includes('/kategori/islami-budaya')), 'sitemap kategori');
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('jadwal-sholat'), 'llms tool');
  assert.ok(llms.includes('Islami'), 'llms seksi kategori');
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  assert.ok(cat.includes('/tools/jadwal-sholat'), 'kartu kategori');
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-1: FAQ tampil = schema = registry, title/H1/meta/canonical ?kota', { skip: !hasDist && 'dist jadwal-sholat belum dibangun' }, () => {
  const t = bySlug.get('jadwal-sholat');
  const html = readFileSync(join(DIST, 'tools/jadwal-sholat/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema');
  assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), t.faq.map((f) => [f.q, f.a]));
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), 'meta');
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  assert.ok(canonical.endsWith('/tools/jadwal-sholat/'), `canonical halaman dasar: ${canonical}`);
  assert.ok(!canonical.includes('?kota='), 'canonical tanpa query kota');
  // Chip kota terindeks + slug ?kota= semuanya sah
  const chipSlugs = [...html.matchAll(/href="\/tools\/jadwal-sholat\/\?kota=([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.equal(chipSlugs.length, 72, 'chip 72 kota');
  for (const s of chipSlugs) assert.ok(kotaBySlug(s), `slug kota sah ${s}`);
  assert.ok(text.includes('Kriteria umum Indonesia'), 'label metode tampil');
  assert.ok(text.includes('Bukan jadwal resmi Kemenag'), 'bukan resmi tampil');
});

test('dist ISL-1: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist jadwal-sholat belum dibangun' }, () => {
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

test('dist ISL-1: chunk lazy jadwal terukur, beranda/kategori bersih', { skip: !hasDist && 'dist jadwal-sholat belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunk = chunks.find((x) => x.startsWith('JadwalSholatTool'));
  assert.ok(chunk, 'chunk JadwalSholatTool ada');
  const raw = statSync(join(astroDir, chunk)).size;
  const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
  console.log(`  jadwal-sholat chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
  // Chunk dataset falak/kota yang dijangkau halaman jadwal
  const js = readFileSync(join(astroDir, chunk), 'utf8');
  const refs = chunks.filter((c) => c !== chunk && js.includes(c));
  for (const c of refs) {
    console.log(`  chunk rujukan ${c}: raw ${statSync(join(astroDir, c)).size} B, gzip ${gzipSync(readFileSync(join(astroDir, c))).length} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
    assert.ok(!html.includes('JadwalSholatTool'), `${label} 0 chunk jadwal`);
    assert.ok(!html.includes(chunk), `${label} 0 chunk adhan/suncalc`);
  }
});
