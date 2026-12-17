// Tes Sprint PER-4 (Kategori 16 Tes Perangkat & Ketik):
// tes-reaksi spec §2.7 + tes-mouse spec §2.2. Logika murni
// statistik reaksi/jeda acak/riwayat per mode, CPS/grafik per
// detik/peringkat kasar/dugaan double-click/estimasi polling
// median/riwayat per durasi, registry keywords=tags FAQ 5,
// gradien/glyph, pencarian dua jalur, dan (bila dist ada)
// aritmetika 252/18/271/272, FAQ tampil=schema, nol tautan
// mati, chunk lazy, beranda/katalog 0 wasm/0 chunk kategori,
// CSP utuh. Tanpa angka "rata-rata manusia" (U5), polling
// tidak pernah "terverifikasi".
// Jalankan: node --test tests/perangkat-per4.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MODE_REAKSI, PERCOBAAN_SESI, jedaAcak, statistikReaksi,
  ringkasanHasilReaksi, detailHasilReaksi, uraiEntriReaksi,
  entriSekelasReaksi, terbaikPribadiReaksi,
} from '../src/lib/perangkat/reaksi.ts';
import {
  DURASI_CPS, AMBANG_DOUBLE_MS, cpsDari, cpsPerDetik, formatCps,
  peringkatCps, deteksiDoubleClick, namaTombol, estimasiPolling,
  ringkasanHasilMouse, detailHasilMouse, uraiEntriMouse,
  entriSekelasMouse, terbaikPribadiMouse,
} from '../src/lib/perangkat/mouse.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Reaksi: jeda + statistik ----------
test('jeda acak reaksi: selalu 1–4 detik', () => {
  assert.equal(jedaAcak(() => 0), 1000);
  assert.equal(jedaAcak(() => 0.5), 2500);
  assert.ok(jedaAcak(() => 0.999) < 4000);
  assert.equal(PERCOBAAN_SESI, 5);
  assert.deepEqual(MODE_REAKSI.map((m) => m.id), ['mouse', 'sentuh', 'spasi']);
});

test('statistik reaksi: rata-rata/terbaik/terburuk/median, invalid dibuang', () => {
  const s = statistikReaksi([300, 200, 250, 400, 350]);
  assert.equal(s.jumlah, 5);
  assert.equal(s.rataRata, 300);
  assert.equal(s.terbaik, 200);
  assert.equal(s.terburuk, 400);
  assert.equal(s.median, 300);
  assert.equal(statistikReaksi([200, 300]).median, 250);
  assert.deepEqual(statistikReaksi([]),
    { jumlah: 0, rataRata: null, terbaik: null, terburuk: null, median: null });
  assert.equal(statistikReaksi([0, -5, NaN, 220]).jumlah, 1);
});

test('riwayat reaksi terpisah per mode, terbaik = rata-rata terendah', () => {
  const hasil = { rataRata: 250.4, terbaik: 210.2, mode: 'mouse' };
  assert.equal(ringkasanHasilReaksi(hasil), '250 ms rata-rata 5');
  assert.equal(detailHasilReaksi(hasil), 'Mode klik mouse · terbaik 210 ms');
  const list = [
    { t: 3, ringkasan: '190 ms rata-rata 5', detail: 'Mode ketuk sentuh · terbaik 170 ms' },
    { t: 2, ringkasan: ringkasanHasilReaksi(hasil), detail: detailHasilReaksi(hasil) },
    { t: 1, ringkasan: '265 ms rata-rata 5', detail: 'Mode klik mouse · terbaik 230 ms' },
    { t: 0, ringkasan: 'rusak', detail: 'entah' },
  ];
  assert.equal(uraiEntriReaksi(list[3]), null);
  assert.equal(entriSekelasReaksi(list, 'mouse').length, 2);
  assert.equal(terbaikPribadiReaksi(list, 'mouse').rataRata, 250,
    'skor sentuh 190 tidak mencemari kelas mouse');
  assert.equal(terbaikPribadiReaksi(list, 'sentuh').rataRata, 190);
  assert.equal(terbaikPribadiReaksi(list, 'spasi'), null);
});

// ---------- Mouse: CPS + grafik + peringkat ----------
test('CPS dari klik/detik + format koma + durasi spec', () => {
  assert.deepEqual(DURASI_CPS, [1, 5, 10, 30, 60]);
  assert.equal(cpsDari(42, 5), 8.4);
  assert.equal(cpsDari(0, 5), 0);
  assert.equal(cpsDari(10, 0), 0);
  assert.equal(formatCps(8.44), '8,4');
  assert.equal(formatCps(8.46), '8,5');
  assert.equal(formatCps(10), '10,0');
});

test('grafik CPS per detik: bucket per detik, luar jendela dibuang', () => {
  assert.deepEqual(cpsPerDetik([0, 100, 900, 1000, 1500, 4999], 5),
    [3, 2, 0, 0, 1]);
  assert.deepEqual(cpsPerDetik([0, 500, 999, 1000], 1), [3],
    'durasi 1 detik satu batang, klik sesudah jendela dibuang');
  assert.deepEqual(cpsPerDetik([-1, NaN], 5), [0, 0, 0, 0, 0]);
});

test('peringkat CPS deskriptif perkiraan kasar tanpa persentil', () => {
  assert.equal(peringkatCps(3), 'klik santai');
  assert.equal(peringkatCps(6), 'klik cepat');
  assert.equal(peringkatCps(8.4), 'klik sangat cepat');
  assert.match(peringkatCps(14), /ekstrem/);
  for (const c of [3, 6, 8, 14]) {
    assert.ok(!/%|persentil/.test(peringkatCps(c)));
  }
});

// ---------- Mouse: double-click + tombol ----------
test('dugaan double-click: ambang <25 ms heuristik, klik wajar lolos', () => {
  assert.equal(AMBANG_DOUBLE_MS, 25);
  const kejadian = deteksiDoubleClick([0, 12, 400, 900, 918, 2000]);
  assert.deepEqual(kejadian, [
    { padaMs: 12, jedaMs: 12 },
    { padaMs: 918, jedaMs: 18 },
  ]);
  assert.deepEqual(deteksiDoubleClick([0, 25, 200]), [],
    'tepat 25 ms tidak ditandai (di bawah ambang)');
  assert.deepEqual(deteksiDoubleClick([0, 150, 320]), [],
    'klik ganda disengaja manusia tidak ditandai');
  assert.deepEqual(deteksiDoubleClick([100, 100]), [], 'jeda nol bukan kejadian');
  assert.equal(namaTombol(0), 'kiri');
  assert.equal(namaTombol(1), 'tengah (roda)');
  assert.equal(namaTombol(2), 'kanan');
  assert.equal(namaTombol(3), 'samping 4 (mundur)');
  assert.equal(namaTombol(4), 'samping 5 (maju)');
});

// ---------- Mouse: estimasi polling ----------
test('estimasi polling: median interval, jeda berhenti dibuang, data kurang null', () => {
  // Event tiap 8 ms -> 125 Hz.
  const cap125 = Array.from({ length: 60 }, (_, i) => i * 8);
  const est = estimasiPolling(cap125);
  assert.ok(Math.abs(est.hz - 125) < 0.001, `hz ${est.hz}`);
  assert.equal(est.medianIntervalMs, 8);
  assert.equal(est.sampel, 59);
  // Event tiap 1 ms (coalesced rapat) -> 1000 Hz estimasi.
  const cap1000 = Array.from({ length: 80 }, (_, i) => i);
  assert.ok(Math.abs(estimasiPolling(cap1000).hz - 1000) < 0.001);
  // Lonjakan + jeda berhenti tidak merusak median.
  const campur = [...cap125, 5000, 5008, 5016, 5024, 5032, 5040,
    5048, 5056, 5064, 5072, 5080];
  assert.ok(Math.abs(estimasiPolling(campur).hz - 125) < 0.001);
  assert.equal(estimasiPolling([0, 8, 16]), null, '<10 interval tidak diklaim');
  assert.equal(estimasiPolling([]), null);
});

test('riwayat mouse terpisah per durasi+sumber, terbaik CPS tertinggi', () => {
  const hasil = { cps: 8.44, klik: 42, durasi: 5, sumber: 'mouse' };
  assert.equal(ringkasanHasilMouse(hasil), '8,4 CPS · 42 klik');
  assert.equal(detailHasilMouse(hasil), '5 detik · mouse');
  assert.equal(detailHasilMouse({ ...hasil, sumber: 'sentuh' }),
    '5 detik · sentuh (tak sebanding mouse)');
  const list = [
    { t: 4, ringkasan: '12,0 CPS · 60 klik', detail: '5 detik · sentuh (tak sebanding mouse)' },
    { t: 3, ringkasan: '9,0 CPS · 90 klik', detail: '10 detik · mouse' },
    { t: 2, ringkasan: ringkasanHasilMouse(hasil), detail: detailHasilMouse(hasil) },
    { t: 1, ringkasan: '7,0 CPS · 35 klik', detail: '5 detik · mouse' },
    { t: 0, ringkasan: 'rusak', detail: 'entah' },
  ];
  assert.equal(uraiEntriMouse(list[4]), null);
  assert.equal(entriSekelasMouse(list, 5, 'mouse').length, 2);
  assert.equal(terbaikPribadiMouse(list, 5, 'mouse').cps, 8.4,
    'skor sentuh/durasi lain tidak mencemari');
  assert.equal(terbaikPribadiMouse(list, 5, 'sentuh').cps, 12);
  assert.equal(terbaikPribadiMouse(list, 60, 'mouse'), null);
});

// ---------- Registry ----------
test('registry tes-reaksi spec §2.7: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-reaksi');
  assert.ok(t, 'tes-reaksi terdaftar');
  assert.equal(t.title, 'Tes Waktu Reaksi');
  assert.equal(t.seoTitle, 'Tes Waktu Reaksi Online — Seberapa Cepat Kamu? (ms)');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-reaksi');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes reaksi', 'reaction time', 'kecepatan reaksi',
    'tes refleks', 'tes waktu reaksi online milidetik',
    'cek kecepatan refleks gamer', 'reaction test hp dan pc']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /Berapa ms yang bagus/);
  assert.match(t.faq[1].q, /beda antara HP dan PC/);
  assert.match(t.faq[2].q, /rata-rata 5/);
  assert.match(t.faq[3].q, /144 Hz/);
  assert.ok(!/rata-rata (orang|manusia|pengguna) (adalah|sebesar|di kisaran) \d/
    .test(JSON.stringify(t)), 'tanpa angka konteks karangan (U5)');
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /milidetik/);
});

test('registry tes-mouse spec §2.2: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-mouse');
  assert.ok(t, 'tes-mouse terdaftar');
  assert.equal(t.title, 'Tes Mouse & CPS');
  assert.equal(t.seoTitle,
    'Tes Mouse & CPS Online — Klik per Detik + Polling Rate');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-mouse');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes cps', 'cps test', 'tes mouse', 'polling rate',
    'double click test', 'tes cps klik per detik online',
    'cek mouse double click sendiri', 'estimasi polling rate mouse hz']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /Berapa CPS yang bagus/);
  assert.match(t.faq[1].q, /polling terbaca lebih rendah/);
  assert.match(t.faq[2].q, /double-click sendiri/);
  assert.match(t.faq[3].q, /klik kanan ikut dihitung/);
  assert.match(t.faq[4].q, /Bisakah di HP/);
  assert.ok(!/persentil \d|lebih cepat dari \d+%/.test(JSON.stringify(t)),
    'tanpa persentil karangan');
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /CPS/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Tes Perangkat & Ketik'), jumlahToolKategori('Tes Perangkat & Ketik'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Tes Perangkat & Ketik') >= 10,
    'kategori tidak menyusut dari 10 tool saat sprint ini');
});

test('gradien + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['tes-reaksi', '#06b6d4>#dc2626', '#dc2626>#06b6d4'],
    ['tes-mouse', '#0284c7>#9333ea', '#9333ea>#0284c7'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['tes-reaksi', 'tes-mouse']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: arena/mode/caveat/polling probe, tanpa fetch', () => {
  const rk = readFileSync(
    join(root, 'src/components/tools/TesReaksiTool.astro'), 'utf8');
  for (const pola of ['data-rk-arena', 'data-rk-mode', 'data-rk-baru',
    'data-rk-batang', 'data-rk-hasil', 'data-rk-kartu', 'data-rk-unduh',
    'data-rk-riwayat', 'Tunggu hijau', 'KLIK!', 'Terlalu cepat!',
    'kamu + perangkatmu', 'rata-rata manusia', 'performance.now()',
    'requestAnimationFrame', 'prefers-reduced-motion', ':global',
    '/tools/tes-mouse/', '/tools/typing-test/']) {
    assert.ok(rk.includes(pola), `reaksi memuat ${pola}`);
  }
  const tm = readFileSync(
    join(root, 'src/components/tools/TesMouseTool.astro'), 'utf8');
  for (const pola of ['data-tm-arena', 'data-tm-durasi', 'data-tm-sumber',
    'data-tm-cincin', 'data-tm-grafik-hidup', 'data-tm-panel',
    'data-tm-tombol', 'data-tm-roda-atas', 'data-tm-double-list',
    'data-tm-area-gerak', 'data-tm-hz', 'data-tm-meter', 'data-tm-kartu',
    'data-tm-unduh', 'data-tm-riwayat', 'getCoalescedEvents',
    'Estimasi dari event browser', 'tidak sebanding dengan mouse',
    'perkiraan kasar', 'contextmenu', 'prefers-reduced-motion', ':global',
    '/tools/tes-reaksi/', '/tools/tes-keyboard/']) {
    assert.ok(tm.includes(pola), `mouse memuat ${pola}`);
  }
  for (const [nama, isi] of [['reaksi', rk], ['mouse', tm]]) {
    assert.ok(!isi.includes('fetch('), `${nama} tanpa fetch`);
    assert.ok(!isi.includes('getUserMedia'), `${nama} tanpa izin perangkat`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'tes-reaksi': 'TesReaksiTool.astro'"));
  assert.ok(slugPage.includes("'tes-mouse': 'TesMouseTool.astro'"));
  assert.match(slugPage, /'tes-reaksi': \[[^\]]*'tes-mouse'/);
  assert.match(slugPage, /'tes-mouse': \[[^\]]*'tes-reaksi'/);
  assert.match(slugPage, /'tes-keyboard': \[[^\]]*'tes-mouse'[^\]]*'tes-reaksi'/);
  assert.match(slugPage, /'typing-test': \[[^\]]*'tes-reaksi'/);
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
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
        .toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['tes reaksi', 'tes-reaksi'],
  ['reaction time', 'tes-reaksi'],
  ['kecepatan reaksi', 'tes-reaksi'],
  ['tes refleks', 'tes-reaksi'],
  ['tes cps', 'tes-mouse'],
  ['cps test', 'tes-mouse'],
  ['tes mouse', 'tes-mouse'],
  ['polling rate', 'tes-mouse'],
  ['double click', 'tes-mouse'],
];
test('pencarian palet PER-4: posisi 0 kueri reaksi+mouse', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-4: posisi 0 kueri reaksi+mouse', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per4-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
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
const hasDist = existsSync(join(DIST, 'tools/tes-reaksi/index.html'))
  && existsSync(join(DIST, 'tools/tes-mouse/index.html'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');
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

test('dist PER-4: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist tes-reaksi/tes-mouse belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-reaksi/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-mouse/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/tes-reaksi/'));
    assert.ok(llms.includes('/tools/tes-mouse/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    for (const slug of ['tes-keyboard', 'typing-test', 'tes-reaksi', 'tes-mouse']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist PER-4: FAQ tampil = schema = registry, title/meta/H1, tautan dua arah',
  { skip: !hasDist && 'dist tes-reaksi/tes-mouse belum dibangun' }, () => {
    for (const slug of ['tes-reaksi', 'tes-mouse']) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      assert.match(html, new RegExp(`<h1[^>]*>${t.title.replace('&', '&amp;')}<\\/h1>`),
        `H1 ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.equal(faqLd.mainEntity.length, 5);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)), `FAQ tampil ${slug} q${i}`);
        assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `FAQ tampil ${slug} a${i}`);
      });
    }
    const rk = readFileSync(join(DIST, 'tools/tes-reaksi/index.html'), 'utf8');
    const tm = readFileSync(join(DIST, 'tools/tes-mouse/index.html'), 'utf8');
    assert.ok(rk.includes('/tools/tes-mouse/'));
    assert.ok(tm.includes('/tools/tes-reaksi/'));
    const kb = readFileSync(join(DIST, 'tools/tes-keyboard/index.html'), 'utf8');
    assert.ok(kb.includes('/tools/tes-mouse/') && kb.includes('/tools/tes-reaksi/'),
      'balik dari tes-keyboard');
    const tt = readFileSync(join(DIST, 'tools/typing-test/index.html'), 'utf8');
    assert.ok(tt.includes('/tools/tes-reaksi/'), 'balik dari typing-test');
  });

test('dist PER-4: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist tes-reaksi/tes-mouse belum dibangun' }, () => {
    const files = htmlFiles();
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1)
      .replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const url = m[1];
        if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
        const normUrl = url.endsWith('/') ? url : url + '/';
        if (!ada.has(normUrl)) mati.push(`${f.slice(DIST.length)} -> ${url}`);
      }
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');

    const penanda = {
      'tes-reaksi': ['free.tes-reaksi.history.v1', 'Tunggu hijau'],
      'tes-mouse': ['getCoalescedEvents', 'Dugaan double-click'],
    };
    for (const slug of ['tes-reaksi', 'tes-mouse']) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(!html.includes('.wasm'), `halaman ${slug} tanpa wasm`);
      const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
        .map((m) => m[1]);
      let chunkTool = null;
      for (const c of new Set(chunks)) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
        if (penanda[slug].some((p) => isi.includes(p))) chunkTool = c;
      }
      assert.ok(chunkTool, `chunk ${slug} terpisah (lazy)`);
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      for (const halaman of ['index.html', 'kategori/tes-perangkat-ketik/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
