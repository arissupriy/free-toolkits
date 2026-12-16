// Tes Sprint ISL-8 (Kategori 15): dataset nama bayi terkurasi
// + nama-bayi-islami spec §2.8, delta D-9.
//
// Kurasi dibuka langsung 2026-12-13:
// [WK] en.wiktionary.org/wiki/Appendix:Arabic_given_names —
//   ratusan nama Arab/gender/glosa Inggris (CC BY-SA 4.0).
// [OA-P] openarabic.org/arabic-girl-names/ — 160 nama
//   perempuan, tiap baris mengaitkan sumber Wiktionary per
//   nama (baris Behind-the-Name-saja tidak diambil).
// [OA-L] openarabic.org/arabic-boy-names/ — 166 nama
//   laki-laki, pola sumber yang sama.
// Keputusan lisensi sadar D-9: glosa diturunkan dari
// Wiktionary CC BY-SA 4.0, dataset turunan dilabeli
// CC BY-SA 4.0 + atribusi di meta/UI; arti Indonesia ditulis
// ulang, pilihan dikurasi sendiri, tanpa scraping incumbent
// nama bayi, tanpa entri tanpa sumber, nama bermakna
// negatif/terlarang + glosa tak pasti dikeluarkan.
// Gerbang: 150 L + 150 P + 8 uniseks eksplisit = 308.
// Arti/ejaan per nama UNVERIFIED di luar glosa sumber;
// clipboard browser nyata UNVERIFIED headless.
// Jalankan: node --test tests/islami-isl8.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  NAMA_BAYI, META_NAMA_BAYI, TEMA_NAMA, ASAL_NAMA,
  saringNama, acakNama, padananSerasi, parseFavorit,
  toggleFavorit, teksFavorit, tambahRangkaian, teksRangkaian,
  kunciNama, namaByKunci, normalisasiCari,
} from '../src/lib/nama-bayi.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---------- Freeze dataset ----------
test('dataset freeze: 308 = 150 L + 150 P + 8 uniseks, skema + sumber per entri', () => {
  assert.equal(NAMA_BAYI.length, 308);
  assert.equal(META_NAMA_BAYI.jumlah, 308);
  assert.equal(META_NAMA_BAYI.lakiLaki, 150);
  assert.equal(META_NAMA_BAYI.perempuan, 150);
  assert.equal(META_NAMA_BAYI.unisex, 8);
  assert.equal(META_NAMA_BAYI.lisensi, 'CC BY-SA 4.0');
  assert.match(META_NAMA_BAYI.atribusi, /Wiktionary/);
  assert.match(META_NAMA_BAYI.atribusi, /CC BY-SA 4\.0/);
  const hitung = { L: 0, P: 0, unisex: 0 };
  const kunci = new Set();
  const temaSah = new Set(TEMA_NAMA);
  const asalSah = new Set(['Arab', 'Persia', 'Turki', 'Ibrani', 'Aram', 'Yunani']);
  for (const n of NAMA_BAYI) {
    hitung[n.gender]++;
    assert.ok(n.nama.length >= 2 && /^[A-Z]/.test(n.nama), n.nama);
    assert.match(n.arab, /[؀-ۿ]/, `${n.nama} arab hadir`);
    assert.ok(n.arti.length >= 3 && !n.arti.includes('\n'), `${n.nama} arti satu baris`);
    assert.ok(asalSah.has(n.asalBahasa), `${n.nama} asal ${n.asalBahasa}`);
    assert.ok(n.tema.length >= 1 && n.tema.every((t) => temaSah.has(t)), n.nama);
    assert.ok(Array.isArray(n.varianEjaan), n.nama);
    assert.ok(n.sumber.nama.length > 5, `${n.nama} sumber nama`);
    assert.match(n.sumber.url, /^https:\/\/(en\.wiktionary\.org|openarabic\.org)\//,
      `${n.nama} sumber url ${n.sumber.url}`);
    assert.equal(n.sumber.dicekPada, '2026-12-13', n.nama);
    const k = `${n.nama.toLowerCase()}:${n.gender}`;
    assert.ok(!kunci.has(k), `duplikat nama+gender ${k}`);
    kunci.add(k);
  }
  assert.deepEqual(hitung, { L: 150, P: 150, unisex: 8 });
  assert.ok(ASAL_NAMA.includes('Persia') && ASAL_NAMA.includes('Turki'));
  // Hash freeze atas kanon entri (sort_keys, separator rapat).
  const kanon = (v) => Array.isArray(v) ? v.map(kanon)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v;
  const hash = createHash('sha256')
    .update(JSON.stringify(kanon(NAMA_BAYI))).digest('hex');
  assert.equal(hash, META_NAMA_BAYI.hashSha256);
  // Tanpa nama terlarang/negatif yang dikenal.
  for (const jelek of ['Allah', 'Muawiyah', 'Saddam', 'Abbas']) {
    assert.ok(!NAMA_BAYI.some((n) => n.nama === jelek), jelek);
  }
});

// ---------- Filter / cari / acak ----------
test('filter gender/huruf/tema + cari nama/arti/varian hidup', () => {
  assert.equal(saringNama({ gender: 'L' }).length, 150);
  assert.equal(saringNama({ gender: 'P' }).length, 150);
  assert.equal(saringNama({ gender: 'unisex' }).length, 8);
  assert.equal(saringNama().length, 308);
  assert.ok(saringNama({ huruf: 'Z' }).every((n) => n.nama.startsWith('Z')));
  assert.ok(saringNama({ huruf: 'Z' }).some((n) => n.nama === 'Zahra'));
  const cahaya = saringNama({ tema: 'cahaya' });
  assert.ok(cahaya.length >= 8 && cahaya.every((n) => n.tema.includes('cahaya')));
  assert.ok(saringNama({ cari: 'cahaya' }).some((n) => n.nama === 'Nur'));
  assert.ok(saringNama({ cari: 'ZAHRA' }).some((n) => n.nama === 'Zahra'));
  assert.ok(saringNama({ cari: 'melati' }).some((n) => n.nama === 'Yasmin'));
  assert.ok(saringNama({ cari: 'Aisha' }).some((n) => n.nama === 'Aisyah'),
    'cari varian ejaan');
  assert.equal(saringNama({ cari: 'xyzzy-tidak-ada' }).length, 0);
  assert.equal(saringNama({ gender: 'P', huruf: 'Z', tema: 'bunga' })
    .every((n) => n.gender === 'P'), true);
  assert.equal(normalisasiCari('  Az-Zahra! '), 'az zahra');
});

test('acak deterministik menghormati daftar tersaring, kosong undefined', () => {
  const daftar = saringNama({ gender: 'P', tema: 'cahaya' });
  assert.equal(acakNama(daftar, () => 0), daftar[0]);
  assert.equal(acakNama(daftar, () => 0.999999), daftar[daftar.length - 1]);
  assert.equal(acakNama([], () => 0.5), undefined);
  for (let i = 0; i < 20; i++) {
    assert.ok(daftar.includes(acakNama(daftar, () => i / 20)));
  }
});

test('padanan serasi gender+tema sama, bukan dirinya', () => {
  const zahra = NAMA_BAYI.find((n) => n.nama === 'Zahra');
  const p = padananSerasi(zahra);
  assert.ok(p.length > 0 && p.length <= 6);
  assert.ok(p.every((x) => x !== zahra && x.gender === 'P'
    && x.tema.some((t) => zahra.tema.includes(t))));
});

// ---------- Favorit + rangkaian ----------
test('favorit parse/toggle/teks: sampah ditolak, kunci asing dibuang', () => {
  const k = kunciNama(NAMA_BAYI.find((n) => n.nama === 'Zahra'));
  assert.deepEqual(parseFavorit(null), []);
  assert.deepEqual(parseFavorit('bukan json'), []);
  assert.deepEqual(parseFavorit(JSON.stringify({ favorit: [k, 'P:TidakAda', 7, k] })), [k]);
  assert.deepEqual(toggleFavorit([], k), [k]);
  assert.deepEqual(toggleFavorit([k], k), []);
  const teks = teksFavorit([k]);
  assert.match(teks, /Zahra \(زَهْرَة\)/);
  assert.match(teks, /glosa kamus, bukan jaminan sifat/);
  assert.equal(namaByKunci(k).nama, 'Zahra');
});

test('rangkaian 2-3 nama: batas, duplikat, teks per kata tanpa klaim gabungan', () => {
  const a = kunciNama(NAMA_BAYI.find((n) => n.nama === 'Muhammad'));
  const b = kunciNama(NAMA_BAYI.find((n) => n.nama === 'Zahra'));
  const c = kunciNama(NAMA_BAYI.find((n) => n.nama === 'Nur'));
  const d = kunciNama(NAMA_BAYI.find((n) => n.nama === 'Aisyah'));
  let r = tambahRangkaian([], a);
  r = tambahRangkaian(r, a);
  assert.deepEqual(r, [a], 'duplikat ditolak');
  assert.equal(teksRangkaian(r), '', 'satu nama belum rangkaian');
  r = tambahRangkaian(tambahRangkaian(r, b), c);
  assert.deepEqual(tambahRangkaian(r, d), r, 'maksimum 3');
  const teks = teksRangkaian(r);
  assert.match(teks, /^Muhammad Zahra Nur\n/);
  assert.match(teks, /Zahra: bunga/);
  assert.match(teks, /bukan klaim makna gabungan/);
});

// ---------- Registry ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-8: 218/17, keywords=tags spec, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const t = bySlug.get('nama-bayi-islami');
  assert.equal(t.category, 'Islami & Budaya');
  assert.equal(t.title, 'Nama Bayi Islami & Artinya — Laki-laki dan Perempuan');
  assert.deepEqual(t.keywords, t.tags);
  assert.deepEqual(t.keywords, ['nama bayi islami', 'nama bayi laki laki islami',
    'nama bayi perempuan islami', 'arti nama islami', 'nama anak islami']);
  assert.deepEqual(t.faq.map((f) => f.q), [
    'Nama bayi Islami apa yang artinya cahaya?',
    'Bagaimana memilih rangkaian nama?',
    'Apakah arti nama di sini terverifikasi?',
    'Berapa banyak nama di dataset ini?',
  ]);
  assert.ok(t.description.startsWith(
    'Jelajahi nama bayi Islami laki-laki dan perempuan beserta arti dan tulisan Arabnya'));
  const faqTeks = JSON.stringify(t.faq);
  for (const pola of ['308 nama', 'CC BY-SA 4.0', 'glosa kamus', 'ahli bahasa']) {
    assert.ok(faqTeks.includes(pola) || t.description.includes(pola), pola);
  }
  assert.ok(!/terlengkap/i.test(t.description.replace('bukan klaim terlengkap', '')),
    'tanpa klaim terlengkap');
});

test('gradien ISL-8 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  assert.equal(pairs.filter(([x, y]) => x === '#0d9488' && y === '#f59e0b').length, 1);
  assert.equal(pairs.filter(([x, y]) => x === '#f59e0b' && y === '#0d9488').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'nama-bayi-islami');
  assert.ok(mine, 'glyph nama-bayi-islami');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
});

test('sumber komponen: kartu/filter/acak/favorit/rangkaian/kosong, lazy, tanpa fetch', () => {
  const nb = readFileSync(join(root, 'src/components/tools/NamaBayiIslamiTool.astro'), 'utf8');
  for (const pola of ['data-nb-grid', 'data-nb-cari', 'data-nb-gender', 'data-nb-huruf',
    'data-nb-tema', 'data-nb-acak', 'data-nb-detail', 'data-nb-hati',
    'data-nb-fav-salin', 'data-nb-fav-hapus', 'data-nb-rangkaian-salin',
    'data-nb-kosong', 'Longgarkan semua filter', 'Acak nama',
    '308', 'CC BY-SA 4.0', 'glosa kamus, bukan jaminan sifat',
    'free.nama-bayi-islami.v1', "import('../../lib/nama-bayi.ts')",
    '/tools/konverter-hijriah/', 'prefers-reduced-motion', ':global']) {
    assert.ok(nb.includes(pola), `komponen memuat ${pola}`);
  }
  assert.ok(!nb.includes('fetch('));
  const kh = readFileSync(join(root, 'src/components/tools/KonverterHijriahTool.astro'), 'utf8');
  assert.ok(kh.includes('/tools/nama-bayi-islami/'), 'konverter link nama bayi (dua arah)');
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
  ['nama bayi islami', 'nama-bayi-islami'],
  ['nama bayi laki laki islami', 'nama-bayi-islami'],
  ['nama bayi perempuan islami', 'nama-bayi-islami'],
  ['arti nama islami', 'nama-bayi-islami'],
  ['nama anak islami', 'nama-bayi-islami'],
];
test('pencarian palet ISL-8: posisi 0 kueri nama bayi', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ISL-8: posisi 0 kueri nama bayi', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl8-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/nama-bayi-islami/index.html'));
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

test('dist ISL-8: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist ISL-8 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.includes('/tools/nama-bayi-islami')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('nama-bayi-islami'));
    const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
    for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital',
      'konverter-hijriah', 'kalender-puasa', 'kalkulator-zakat', 'waris-faraid',
      'konverter-satuan-tanah', 'nama-bayi-islami']) {
      assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
    }
    assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
  });

test('dist ISL-8: FAQ tampil = schema = registry, title/H1/meta/canonical, link dua arah',
  { skip: !hasDist && 'dist ISL-8 belum dibangun' }, () => {
    const t = bySlug.get('nama-bayi-islami');
    const html = readFileSync(join(DIST, 'tools/nama-bayi-islami/index.html'), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, 'FAQPage schema nama-bayi-islami');
    assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      t.faq.map((f) => [f.q, f.a]));
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
    assert.ok(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1])
      .startsWith('Jelajahi nama bayi Islami'), 'meta');
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
    assert.ok(canonical.endsWith('/tools/nama-bayi-islami/'), `canonical: ${canonical}`);
    assert.ok(html.includes('/tools/konverter-hijriah/'), 'nama bayi link konverter');
    assert.ok(html.includes('308 nama terkurasi'), 'jumlah dataset dinyatakan');
    assert.ok(html.includes('CC BY-SA 4.0'), 'lisensi tampil');
    const kh = readFileSync(join(DIST, 'tools/konverter-hijriah/index.html'), 'utf8');
    assert.ok(kh.includes('/tools/nama-bayi-islami/'), 'konverter link nama bayi (dua arah)');
  });

test('dist ISL-8: nol tautan mati seluruh dist + CSP utuh',
  { skip: !hasDist && 'dist ISL-8 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
    const dead = [];
    for (const f of htmlFiles()) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#]*)"/g)) {
        const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?$/);
        const cm = m[1].match(/^\/kategori\/([a-z0-9-]+)\/?$/);
        if (tm && !bySlug.has(tm[1])) dead.push(`${f} -> ${m[1]}`);
        if (cm && !catSlugs.has(cm[1])) dead.push(`${f} -> ${m[1]}`);
      }
    }
    assert.deepEqual(dead, []);
    const headers = readFileSync(join(DIST, '_headers'), 'utf8');
    assert.match(headers, /Content-Security-Policy:[^\n]*connect-src 'self'/,
      '_headers/CSP utuh');
  });

test('dist ISL-8: chunk dataset lazy terpisah terukur, beranda/kategori bersih',
  { skip: !hasDist && 'dist ISL-8 belum dibangun' }, () => {
    const astroDir = join(DIST, '_astro');
    const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
    const tool = chunks.find((x) => x.startsWith('NamaBayiIslamiTool'));
    assert.ok(tool, 'chunk NamaBayiIslamiTool ada');
    const toolJs = readFileSync(join(astroDir, tool), 'utf8');
    // Dataset chunk: dirujuk dynamic import, memuat data nama,
    // dan bukan chunk tool itu sendiri.
    const dataChunk = chunks.find((x) => x !== tool
      && toolJs.includes(x.replace(/\.js$/, ''))
      && readFileSync(join(astroDir, x), 'utf8').includes('Az-Zahra'));
    assert.ok(dataChunk, 'chunk dataset nama-bayi terpisah dirujuk tool');
    for (const c of [tool, dataChunk]) {
      const raw = statSync(join(astroDir, c)).size;
      const gz = gzipSync(readFileSync(join(astroDir, c))).length;
      console.log(`  chunk ${c}: raw ${raw} B, gzip ${gz} B`);
    }
    assert.ok(!toolJs.includes('Az-Zahra'), 'dataset tidak menempel di chunk tool');
    for (const [label, path] of [
      ['beranda', join(DIST, 'index.html')],
      ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
    ]) {
      const html = readFileSync(path, 'utf8');
      assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
      assert.ok(!html.includes(tool), `${label} 0 chunk nama bayi`);
      assert.ok(!html.includes(dataChunk), `${label} 0 chunk dataset nama bayi`);
    }
  });
