// Tes Sprint ISL-3 (Kategori 15): tasbih-digital spec §2.6.
// Logika murni target/putaran/undo/-1/sesi/preferensi,
// registry keywords=tags FAQ spec, gradien/glyph, pencarian
// dua jalur, dan (bila dist ada) aritmetika 252/18/271/272,
// FAQ tampil=schema, nol tautan mati, chunk lazy,
// beranda/kategori 0 wasm/0 chunk kategori, CSP utuh.
// Jalankan: node --test tests/islami-isl3.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PRESET_DZIKIR, TARGET_PRESET, buatState, ketuk, kurangi,
  resetDenganUndo, pulihkanUndo, gantiDzikir, gantiTarget,
  validasiTarget, progres, labelDzikir, sesiKosong, catatSesi,
  normalisasiSesi, totalSesi, prefsDefault, normalisasiPrefs,
  tanggalLokal, KUNCI_STORAGE,
} from '../src/lib/tasbih.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---------- Preset ----------
test('preset dzikir spec §2.6 + Arab, target preset', () => {
  assert.deepEqual(PRESET_DZIKIR.map((d) => d.label),
    ['Subhanallah', 'Alhamdulillah', 'Allahu Akbar', 'Astaghfirullah', 'La ilaha illallah', 'Shalawat']);
  for (const d of PRESET_DZIKIR) assert.match(d.arab, /[\u0600-\u06FF]/, `Arab ${d.label}`);
  assert.deepEqual([...TARGET_PRESET], [33, 99, 100, 1000]);
  assert.equal(KUNCI_STORAGE, 'free.tasbih-digital.v1');
});

// ---------- Ketuk / target / putaran ----------
test('ketuk naik, capai target = putaran + cincin penuh, ketuk berikut putaran baru', () => {
  let s = buatState({ target: 3 });
  let r = ketuk(s); s = r.state;
  assert.equal(s.hitung, 1); assert.equal(r.capaiTarget, false);
  s = ketuk(s).state; assert.equal(s.hitung, 2);
  r = ketuk(s); s = r.state;
  assert.equal(s.hitung, 3); assert.equal(s.putaran, 1); assert.equal(r.capaiTarget, true);
  assert.equal(progres(s), 1);
  r = ketuk(s); s = r.state; // lanjut putaran berikutnya
  assert.equal(s.hitung, 1); assert.equal(s.putaran, 1); assert.equal(r.capaiTarget, false);
  s = ketuk(ketuk(s).state).state;
  assert.equal(s.hitung, 3); assert.equal(s.putaran, 2);
});

test('target 1: tiap ketuk capai target', () => {
  let s = buatState({ target: 1 });
  let r = ketuk(s); s = r.state;
  assert.deepEqual([s.hitung, s.putaran, r.capaiTarget], [1, 1, true]);
  r = ketuk(s); s = r.state;
  assert.deepEqual([s.hitung, s.putaran, r.capaiTarget], [1, 2, true]);
});

test('-1: turun, lantai 0, dari penuh membatalkan putaran', () => {
  let s = buatState({ target: 3, hitung: 3, putaran: 2 });
  s = kurangi(s);
  assert.deepEqual([s.hitung, s.putaran], [2, 1]);
  s = kurangi(kurangi(s));
  assert.equal(s.hitung, 0);
  s = kurangi(s);
  assert.deepEqual([s.hitung, s.putaran], [0, 1], 'lantai 0, putaran lama utuh');
});

// ---------- Reset + undo ----------
test('reset ber-undo satu ketuk memulihkan hitung/putaran/dzikir', () => {
  const s = buatState({ target: 33, hitung: 17, putaran: 2, dzikirId: 'alhamdulillah' });
  const { state: nol, undo } = resetDenganUndo(s);
  assert.deepEqual([nol.hitung, nol.putaran, nol.dzikirId], [0, 0, 'alhamdulillah']);
  const pulih = pulihkanUndo(nol, undo);
  assert.deepEqual([pulih.hitung, pulih.putaran, pulih.dzikirId], [17, 2, 'alhamdulillah']);
  assert.equal(pulihkanUndo(nol, null), nol, 'undo kosong = state apa adanya');
});

test('ganti dzikir mereset hitung tetapi dapat di-undo; label kustom', () => {
  const s = buatState({ hitung: 20, putaran: 1 });
  const { state: baru, undo } = gantiDzikir(s, 'astaghfirullah');
  assert.deepEqual([baru.hitung, baru.putaran, baru.dzikirId], [0, 0, 'astaghfirullah']);
  assert.equal(pulihkanUndo(baru, undo).hitung, 20);
  const kustom = buatState({ dzikirId: 'kustom', kustomLabel: 'Ya Latif', kustomArab: 'يَا لَطِيفُ' });
  assert.deepEqual(labelDzikir(kustom), { label: 'Ya Latif', arab: 'يَا لَطِيفُ' });
  assert.equal(labelDzikir(buatState({ dzikirId: 'kustom', kustomLabel: '  ' })).label, 'Dzikir kustom');
  assert.equal(labelDzikir(buatState({})).label, 'Subhanallah');
});

// ---------- Target ----------
test('validasi target + ganti target menjepit hitung', () => {
  assert.equal(validasiTarget(33), 33);
  assert.equal(validasiTarget('99'), 99);
  assert.equal(validasiTarget(0), null);
  assert.equal(validasiTarget(-5), null);
  assert.equal(validasiTarget(2.5), null);
  assert.equal(validasiTarget('abc'), null);
  assert.equal(validasiTarget(100001), null);
  const s = gantiTarget(buatState({ target: 99, hitung: 50, putaran: 1 }), 33);
  assert.deepEqual([s.target, s.hitung, s.putaran], [33, 33, 1], 'jepit tanpa putaran otomatis');
  assert.equal(gantiTarget(s, 0), s, 'target tak sah diabaikan');
});

// ---------- Sesi hari ini ----------
test('sesi: catat +1/-1 per label, lantai 0, putaran tercatat, total', () => {
  let sesi = sesiKosong('2026-12-13');
  sesi = catatSesi(sesi, 'Subhanallah', 1, false);
  sesi = catatSesi(sesi, 'Subhanallah', 1, true);
  sesi = catatSesi(sesi, 'Alhamdulillah', 1, false);
  sesi = catatSesi(sesi, 'Subhanallah', -1, false);
  const sub = sesi.entri.find((e) => e.label === 'Subhanallah');
  assert.deepEqual([sub.total, sub.putaran], [1, 1]);
  assert.equal(totalSesi(sesi), 2);
  sesi = catatSesi(sesi, 'Alhamdulillah', -1, false);
  sesi = catatSesi(sesi, 'Alhamdulillah', -1, false);
  assert.equal(sesi.entri.find((e) => e.label === 'Alhamdulillah').total, 0, 'lantai 0');
});

test('sesi basi (tanggal lain) dibuang; data rusak -> kosong', () => {
  const lama = { tanggal: '2026-12-12', entri: [{ label: 'Subhanallah', total: 99, putaran: 3 }] };
  assert.deepEqual(normalisasiSesi(lama, '2026-12-13'), sesiKosong('2026-12-13'));
  assert.equal(normalisasiSesi(lama, '2026-12-12').entri[0].total, 99);
  assert.deepEqual(normalisasiSesi(null, '2026-12-13'), sesiKosong('2026-12-13'));
  assert.deepEqual(normalisasiSesi({ tanggal: '2026-12-13', entri: 'x' }, '2026-12-13').entri, []);
  const kotor = normalisasiSesi({ tanggal: '2026-12-13', entri: [
    { label: 'A', total: -3, putaran: 1.5 }, { label: '', total: 5, putaran: 0 }, null,
  ] }, '2026-12-13');
  assert.deepEqual(kotor.entri, [{ label: 'A', total: 0, putaran: 1 }]);
  assert.equal(tanggalLokal(new Date(2026, 11, 13, 23, 59)), '2026-12-13');
});

// ---------- Preferensi ----------
test('preferensi: default suara mati/getar hidup/wake mati, normalisasi ketat', () => {
  const d = prefsDefault();
  assert.deepEqual([d.getar, d.suara, d.wakeLock, d.target, d.dzikirId], [true, false, false, 33, 'subhanallah']);
  const p = normalisasiPrefs({ dzikirId: 'ngawur', target: 1000000, hitung: -2, putaran: 2.9,
    getar: 'ya', suara: true, wakeLock: true, kustomLabel: 'x'.repeat(200) });
  assert.deepEqual([p.dzikirId, p.target, p.hitung, p.putaran, p.getar, p.suara, p.wakeLock],
    ['subhanallah', 33, 0, 2, true, true, true]);
  assert.equal(p.kustomLabel.length, 80, 'label kustom dibatasi');
  assert.deepEqual(normalisasiPrefs(null), d);
  assert.deepEqual(normalisasiPrefs('rusak'), d);
});

// ---------- Registry / gradien / glyph ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-3: 218/17, keywords=tags, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const t = bySlug.get('tasbih-digital');
  assert.equal(t.category, 'Islami & Budaya');
  assert.equal(t.component, 'tasbih-digital');
  assert.equal(t.title, 'Tasbih Digital — Penghitung Dzikir Sentuh Besar');
  assert.deepEqual(t.keywords, t.tags);
  assert.deepEqual(t.keywords, ['tasbih digital', 'tasbih online', 'penghitung dzikir', 'dzikir counter', 'tasbih 33 99']);
  assert.deepEqual(t.faq.map((f) => f.q), [
    'Apakah tasbih ini bekerja offline?',
    'Bisakah membuat dzikir sendiri?',
    'Kenapa tidak bergetar di iPhone?',
  ]);
  assert.ok(t.description.startsWith('Tasbih digital dengan lingkaran sentuh raksasa, target 33/99/100,'));
  assert.ok(t.faq[2].a.includes('iOS') && t.faq[2].a.includes('disembunyikan'));
  assert.ok(t.faq[0].a.includes('offline'));
  assert.ok(t.description.includes('tanpa akun'));
  assert.ok(!/pahala|keberkahan|leaderboard/i.test(t.description + t.faq.map((f) => f.a).join(' ')),
    'tanpa klaim pahala/leaderboard');
});

test('gradien tasbih #065f46->#65a30d bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  assert.equal(pairs.filter(([a, b]) => a === '#065f46' && b === '#65a30d').length, 1);
  assert.equal(pairs.filter(([a, b]) => a === '#65a30d' && b === '#065f46').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'tasbih-digital');
  assert.ok(mine, 'glyph tasbih ada');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
});

test('sumber komponen: getar/wake/suara/keyboard/reduced-motion defensif, tanpa fetch/font eksternal', () => {
  const src = readFileSync(join(root, 'src/components/tools/TasbihDigitalTool.astro'), 'utf8');
  for (const pola of ['navigator.vibrate', "'vibrate' in navigator", 'wakeLock', 'AudioContext',
    'prefers-reduced-motion', 'free.tasbih-digital.v1', 'aria-live', '/tools/jadwal-sholat/',
    'data-tb-lingkaran', 'hilang bila data situs dibersihkan', 'tanpa akun']) {
    assert.ok(src.includes(pola) || readFileSync(join(root, 'src/lib/tasbih.ts'), 'utf8').includes(pola),
      `memuat ${pola}`);
  }
  assert.ok(!src.includes('fetch('), 'tanpa fetch');
  assert.ok(!/@font-face|fonts\.googleapis|http:\/\//.test(src), 'tanpa font/origin eksternal');
  assert.ok(src.includes('/tools/kalender-puasa/'), 'link kalender tertunda ISL-3 dipasang ISL-4');
  assert.ok(!/adzan|azan/i.test(src.replace(/tanpa audio adzan/gi, '')), 'tanpa audio adzan');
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
  ['tasbih digital', 'tasbih-digital'], ['tasbih online', 'tasbih-digital'],
  ['penghitung dzikir', 'tasbih-digital'], ['dzikir counter', 'tasbih-digital'],
  ['tasbih 33 99', 'tasbih-digital'],
];

test('pencarian palet ISL-3: posisi 0 kueri tasbih', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm ISL-3: posisi 0 kueri tasbih', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl3-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/tasbih-digital/index.html'));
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

test('dist ISL-3: aritmetika 271 sitemap / 272 halaman, llms, kategori 6 kartu', { skip: !hasDist && 'dist ISL-3 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/tasbih-digital')), 'sitemap tasbih');
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('tasbih-digital'), 'llms tasbih');
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-3: FAQ tampil = schema = registry, title/H1/meta/canonical, link jadwal', { skip: !hasDist && 'dist ISL-3 belum dibangun' }, () => {
  const t = bySlug.get('tasbih-digital');
  const html = readFileSync(join(DIST, 'tools/tasbih-digital/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema tasbih');
  assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]), t.faq.map((f) => [f.q, f.a]));
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title tasbih');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1 tasbih');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]), metaDescription(t.description), 'meta tasbih');
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  assert.ok(canonical.endsWith('/tools/tasbih-digital/'), `canonical: ${canonical}`);
  assert.ok(html.includes('/tools/jadwal-sholat/'), 'link jadwal-sholat');
  assert.ok(html.includes('/tools/kalender-puasa/'), 'tasbih link kalender-puasa (ISL-4)');
  const jadwalHtml = readFileSync(join(DIST, 'tools/jadwal-sholat/index.html'), 'utf8');
  assert.ok(jadwalHtml.includes('/tools/tasbih-digital/'), 'jadwal link balik tasbih');
});

test('dist ISL-3: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-3 belum dibangun' }, () => {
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

test('dist ISL-3: chunk lazy tasbih terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-3 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunk = chunks.find((x) => x.startsWith('TasbihDigitalTool'));
  assert.ok(chunk, 'chunk TasbihDigitalTool ada');
  const raw = statSync(join(astroDir, chunk)).size;
  const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
  console.log(`  TasbihDigitalTool chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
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
    assert.ok(!html.includes(chunk), `${label} 0 chunk tasbih`);
    assert.ok(!html.includes('TasbihDigitalTool') && !html.includes('ArahKiblatTool')
      && !html.includes('ImsakiyahCetakTool') && !html.includes('JadwalSholatTool'),
      `${label} 0 chunk kategori Islami`);
  }
});
