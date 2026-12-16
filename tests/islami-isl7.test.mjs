// Tes Sprint ISL-7 (Kategori 15): dataset faktor satuan tanah
// berlabel perkiraan adat + konverter-satuan-tanah spec §2.10,
// delta D-7.
//
// Sumber tertulis yang dibuka langsung 2026-12-13 (provenans
// lengkap + URL di src/data/satuan-tanah.json):
// [UBIN] id.wikipedia.org/wiki/Ubin_(luas) (rujukan
//   Tjondronegoro & Wiradi 2008): 1 ubin/ru/tumbak = 14,0625
//   (3,75 × 3,75) m²; 1 bahu = 500 ubin.
// [UPR] Restyanto, Jurnal Perspektif Arsitektur 7(2), Univ.
//   Palangka Raya, Des 2012: ubin = ru = tumbak/tombak =
//   14,0625 m²; bahu (bau, bouw) = 500 ubin = 7.031,25 m²;
//   rantai persegi perkebunan Sumatera = 484 yard² =
//   404,68564424 m²; are 100 m²; hektare 10.000 m²; satuan
//   lokal dapat agak bervariasi.
// [TOKBAN] tokban.com/blog/1-ubin-berapa-meter: ubin = tumbak
//   = ru = 14,0625 m², lisan ±14 m², bata sebutan lokal;
//   bahu 500 ubin = 7.031,25 m²; varian bahu ±7.096,5 m²
//   referensi Jawa lama/Cultuurstelsel, kisaran 7.000–7.400.
// [KALKU] kalkulatorku.net/kalkulator-konversi-satuan-tanah:
//   tumbak/bata/ubin/ru 14,0625, pembulatan 14; are/hektare
//   baku; bahu dicantumkan 7.096,5 ATAU 500 ubin (tidak
//   konsisten internal — preset memilih 500 × 14,0625 =
//   7.031,25, 7.096,5 jadi varian tampil); rante 400 m².
// [INPRO] inproland.id cara menghitung luas tanah: rante
//   400 m² (20 × 20 m) Sumatera Utara, 25 rante = 1 ha;
//   are/hektare baku; luas resmi sertifikat/surat ukur BPN m².
// [FIFA] en.wikipedia.org/wiki/Football_pitch: FIFA
//   merekomendasikan 105 × 68 m (7.140 m²); Laws of the Game
//   mengizinkan rentang — acuan berlabel rekomendasi, bukan
//   standar tunggal. Rumah 36 m² = siluet 6 × 6 m acuan luas,
//   bukan denah baku (dinyatakan di UI).
// Kesimpulan jujur: faktor preset perkiraan adat terverifikasi
// silang, BUKAN baku nasional/legal; variasi daerah UNVERIFIED
// per desa — faktor dapat diedit, label perkiraan permanen.
// Jalankan: node --test tests/islami-isl7.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SATUAN_TANAH, VARIAN_TANAH, PEMBANDING_TANAH, META_SATUAN_TANAH,
  presetFaktor, faktorManual, konversiTanah, semuaNilaiTanah,
  parseAngkaTanah, formatAngkaTanah, provenansKartu, teksSalinTanah,
  luasDariSlider, sliderDariLuas,
} from '../src/lib/satuan-tanah.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const dekat = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(b));

// ---------- Dataset + konsistensi faktor ----------
test('dataset: preset delta D-7 persis, bau = 500 × ubin konsisten internal', () => {
  const f = presetFaktor();
  for (const id of ['tumbak', 'bata', 'ru', 'ubin']) assert.equal(f[id], 14.0625, id);
  assert.equal(f.bau, 7031.25);
  assert.equal(f.bau, 500 * f.ubin, 'bau konsisten 500 ubin, bukan 7.096,5 diam-diam');
  assert.equal(f.rante, 400);
  assert.equal(f.are, 100);
  assert.equal(f.hektare, 10000);
  assert.equal(f.m2, 1);
  assert.equal(SATUAN_TANAH.length, 9);
  assert.deepEqual(SATUAN_TANAH.filter((s) => s.jenis === 'adat').map((s) => s.id),
    ['tumbak', 'bata', 'ru', 'ubin', 'rante', 'bau']);
  for (const s of SATUAN_TANAH) {
    assert.match(s.provenans, s.jenis === 'adat' ? /perkiraan adat/ : /metrik baku/, s.id);
  }
  assert.match(META_SATUAN_TANAH.label, /bukan konstanta baku nasional/);
  assert.match(META_SATUAN_TANAH.label, /bukan ukuran legal/);
  assert.equal(META_SATUAN_TANAH.sumber.length, 6);
  for (const s of META_SATUAN_TANAH.sumber) {
    assert.match(s.url, /^https:\/\//);
    assert.equal(s.dicekPada, '2026-12-13');
    assert.ok(s.klaim.length > 40);
  }
});

test('varian terkenal tercatat: bau bouw, rantai persegi, pembulatan lisan', () => {
  const v = Object.fromEntries(VARIAN_TANAH.map((x) => [x.id, x]));
  assert.equal(v['bau-bouw'].faktorM2, 7096.5);
  assert.match(v['bau-bouw'].catatan, /Cultuurstelsel/);
  assert.equal(v['rante-rantai-persegi'].faktorM2, 404.68564424);
  assert.match(v['rante-rantai-persegi'].catatan, /484 yard/);
  assert.equal(v['tumbak-bulat-lisan'].faktorM2, 14);
  // Pembanding jujur: FIFA rekomendasi (bukan standar tunggal),
  // rumah siluet acuan luas (bukan denah baku).
  const lap = PEMBANDING_TANAH.find((p) => p.id === 'lapangan-sepak-bola');
  assert.deepEqual([lap.panjangM, lap.lebarM, lap.luasM2], [105, 68, 7140]);
  assert.match(lap.catatan, /direkomendasikan FIFA/);
  assert.match(lap.catatan, /rentang/);
  const rumah = PEMBANDING_TANAH.find((p) => p.id === 'rumah-36');
  assert.deepEqual([rumah.panjangM, rumah.lebarM, rumah.luasM2], [6, 6, 36]);
  assert.match(rumah.catatan, /bukan denah/);
});

// ---------- Konversi ----------
test('konversi baku: 250 tumbak, 1 bau, 1 hektare, rante-are', () => {
  const f = presetFaktor();
  assert.equal(konversiTanah(250, 'tumbak', 'm2', f), 3515.625);
  assert.equal(konversiTanah(1, 'bau', 'm2', f), 7031.25);
  assert.equal(konversiTanah(1, 'bau', 'hektare', f), 0.703125);
  assert.equal(konversiTanah(1, 'hektare', 'rante', f), 25);
  assert.equal(konversiTanah(1, 'rante', 'are', f), 4);
  assert.ok(dekat(konversiTanah(1, 'hektare', 'tumbak', f), 711.1111111111111));
  assert.equal(konversiTanah(0, 'tumbak', 'bau', f), 0);
  const semua = semuaNilaiTanah(250, 'tumbak', f);
  assert.equal(semua.length, 9);
  assert.equal(semua.find((x) => x.satuan.id === 'bau').nilai, 0.5);
});

test('konversi bolak-balik identitas semua pasangan + sapuan nilai', () => {
  const f = presetFaktor();
  for (const a of SATUAN_TANAH) {
    for (const b of SATUAN_TANAH) {
      for (const nilai of [0.5, 1, 7.25, 250, 10000]) {
        const pergi = konversiTanah(nilai, a.id, b.id, f);
        const pulang = konversiTanah(pergi, b.id, a.id, f);
        assert.ok(dekat(pulang, nilai, 1e-12), `${nilai} ${a.id}->${b.id}->${a.id} = ${pulang}`);
      }
    }
  }
});

test('invalid ditolak NaN: negatif, tak hingga, faktor nol/negatif', () => {
  const f = presetFaktor();
  assert.ok(Number.isNaN(konversiTanah(-1, 'tumbak', 'm2', f)));
  assert.ok(Number.isNaN(konversiTanah(Infinity, 'tumbak', 'm2', f)));
  assert.ok(Number.isNaN(konversiTanah(NaN, 'tumbak', 'm2', f)));
  assert.ok(Number.isNaN(konversiTanah(1, 'tumbak', 'm2', { ...f, tumbak: 0 })));
  assert.ok(Number.isNaN(konversiTanah(1, 'tumbak', 'm2', { ...f, m2: -1 })));
});

// ---------- Faktor manual + reset ----------
test('faktor manual: label manualmu, varian dapat dipasang, reset preset', () => {
  const preset = presetFaktor();
  assert.deepEqual(faktorManual(preset), []);
  const manual = { ...preset, bau: 7096.5, tumbak: 14 };
  assert.deepEqual(faktorManual(manual).sort(), ['bau', 'tumbak']);
  assert.equal(konversiTanah(1, 'bau', 'm2', manual), 7096.5);
  assert.equal(konversiTanah(100, 'tumbak', 'm2', manual), 1400);
  const bau = SATUAN_TANAH.find((s) => s.id === 'bau');
  assert.match(provenansKartu(bau, manual), /faktor manualmu/);
  assert.match(provenansKartu(bau, manual), /7\.096,5/);
  assert.match(provenansKartu(bau, preset), /perkiraan adat/);
  // Reset = preset baru yang sama persis, tanpa sisa manual.
  assert.deepEqual(presetFaktor(), preset);
  assert.deepEqual(faktorManual(presetFaktor()), []);
  // Teks salin menyatakan manual + BPN.
  const teks = teksSalinTanah(2, 'bau', manual);
  assert.match(teks, /Faktor manualmu untuk: Tumbak, Bau \(bahu\)/);
  assert.match(teks, /pengukuran BPN/);
});

// ---------- Parse + format ----------
test('parse gaya Indonesia/internasional, tolak sampah', () => {
  assert.equal(parseAngkaTanah('250'), 250);
  assert.equal(parseAngkaTanah('2,5'), 2.5);
  assert.equal(parseAngkaTanah('1.234,56'), 1234.56);
  assert.equal(parseAngkaTanah('1234.56'), 1234.56);
  assert.equal(parseAngkaTanah('1.234'), 1234);
  assert.equal(parseAngkaTanah('7.031.250'), 7031250);
  assert.equal(parseAngkaTanah(' 1 234,5 '), 1234.5);
  assert.equal(parseAngkaTanah('-3'), -3);
  for (const buruk of ['', 'abc', '1,2,3', '12a', '--1', '1..2']) {
    assert.ok(Number.isNaN(parseAngkaTanah(buruk)), JSON.stringify(buruk));
  }
});

test('format rapi semua skala: grouping id, kecil signifikan, ekstrem ×10^', () => {
  assert.equal(formatAngkaTanah(0), '0');
  assert.equal(formatAngkaTanah(14.0625), '14,0625');
  assert.equal(formatAngkaTanah(7031.25), '7.031,25');
  assert.equal(formatAngkaTanah(3515.625), '3.515,625');
  assert.equal(formatAngkaTanah(0.703125), '0,7031');
  assert.equal(formatAngkaTanah(0.000142), '0,000142');
  assert.equal(formatAngkaTanah(1000000), '1.000.000');
  assert.equal(formatAngkaTanah(1e15), '1×10^15');
  assert.equal(formatAngkaTanah(2.5e-7), '2,5×10^-7');
  assert.equal(formatAngkaTanah(NaN), '—');
  assert.equal(formatAngkaTanah(Infinity), '—');
  // Ekstrem tidak pernah NaN/overflow teks panjang.
  const f = presetFaktor();
  for (const v of semuaNilaiTanah(1e15, 'tumbak', f)) {
    const teks = formatAngkaTanah(v.nilai);
    assert.ok(!/NaN|Infinity/.test(teks), teks);
    assert.ok(teks.length <= 16, teks);
  }
});

test('teks salin semua satuan chat: lengkap + perkiraan + BPN', () => {
  const teks = teksSalinTanah(250, 'tumbak', presetFaktor());
  for (const pola of ['250 Tumbak', '- Meter persegi (m²): 3.515,625', '- Bau (bahu): 0,5',
    '- Hektare (ha): 0,3516', 'perkiraan umum', 'berbeda antardaerah',
    'Bukan ukuran legal', 'pengukuran BPN']) {
    assert.ok(teks.includes(pola), pola);
  }
  assert.equal(teksSalinTanah(-1, 'tumbak', presetFaktor()), '');
  assert.equal(teksSalinTanah(NaN, 'tumbak', presetFaktor()), '');
});

test('slider logaritmik: ujung, monoton, bolak-balik posisi', () => {
  assert.ok(dekat(luasDariSlider(0), 0.1));
  assert.ok(dekat(luasDariSlider(1000), 1000000));
  let prev = 0;
  for (let p = 0; p <= 1000; p += 50) {
    const luas = luasDariSlider(p);
    assert.ok(luas > prev, `monoton di ${p}`);
    prev = luas;
    assert.ok(Math.abs(sliderDariLuas(luas) - p) <= 1, `bolak-balik ${p}`);
  }
  assert.equal(sliderDariLuas(0), 0);
  assert.equal(sliderDariLuas(NaN), 0);
  assert.equal(sliderDariLuas(1e12), 1000, 'di atas rentang dijepit, bukan overflow');
});

// ---------- Registry ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-7: 218/17, keywords=tags spec, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const t = bySlug.get('konverter-satuan-tanah');
  assert.equal(t.category, 'Islami & Budaya');
  assert.equal(t.title, 'Konverter Satuan Tanah — Tumbak, Bata, Rante, Bau ke Meter');
  assert.deepEqual(t.keywords, t.tags);
  assert.deepEqual(t.keywords, ['konverter satuan tanah', '1 tumbak berapa meter',
    '1 bau berapa hektare', 'rante tanah', 'bata tanah', 'satuan tanah jawa']);
  assert.deepEqual(t.faq.map((f) => f.q), [
    '1 tumbak berapa meter persegi?',
    '1 bau berapa hektare?',
    'Apakah nilai tumbak sama di semua daerah?',
    '1 rante berapa meter persegi?',
    'Apakah hasil konversi ini bisa dipakai untuk sertifikat atau akta?',
  ]);
  assert.ok(t.description.startsWith(
    'Konversi satuan tanah lokal tumbak, bata, rante, dan bau ke meter persegi, are, dan hektare dengan visual petak berskala'));
  // Varian + kejujuran di FAQ, tanpa klaim baku nasional.
  const faqTeks = JSON.stringify(t.faq);
  for (const pola of ['7.096,5', '404,685', '14 m²', 'BPN', 'Tidak selalu']) {
    assert.ok(faqTeks.includes(pola), `FAQ memuat ${pola}`);
  }
  assert.ok(!/baku nasional|standar nasional|resmi nasional/i.test(
    t.description + faqTeks.replace(/bukan ketetapan nasional/g, '')),
  'tanpa klaim baku nasional');
});

test('gradien ISL-7 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  assert.equal(pairs.filter(([x, y]) => x === '#854d0e' && y === '#4d7c0f').length, 1);
  assert.equal(pairs.filter(([x, y]) => x === '#4d7c0f' && y === '#854d0e').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'konverter-satuan-tanah');
  assert.ok(mine, 'glyph konverter-satuan-tanah');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
});

test('sumber komponen: petak/siluet/chip/kartu/slider/manual/BPN, tanpa fetch/dead-link', () => {
  const st = readFileSync(join(root, 'src/components/tools/KonverterSatuanTanahTool.astro'), 'utf8');
  for (const pola of ['data-st-petak', 'data-st-lapangan', 'data-st-rumah', 'data-st-chip',
    'data-st-kartu', 'data-st-jadi-sumber', 'data-st-salin-kartu', 'data-st-slider',
    'data-st-faktor', 'data-st-reset-faktor', 'data-st-salin-semua',
    'Salin hasil konversi (semua satuan)', 'faktor manualmu', 'Petak acuan',
    'Lapangan sepak bola', '105 × 68', 'Rumah 36 m²', 'Jendela skala',
    'bukan ukuran legal', 'BPN', 'perkiraan adat',
    '/tools/unit-converter/', '/tools/waris-faraid/', 'prefers-reduced-motion']) {
    assert.ok(st.includes(pola), `komponen memuat ${pola}`);
  }
  assert.ok(!st.includes('/tools/nama-bayi'), 'nama bayi belum lahir, tanpa dead link');
  assert.ok(!st.includes('fetch('));
  const wf = readFileSync(join(root, 'src/components/tools/WarisFaraidTool.astro'), 'utf8');
  assert.ok(wf.includes('/tools/konverter-satuan-tanah/'), 'waris link tanah (dua arah)');
  const uc = readFileSync(join(root, 'src/components/tools/UnitConverterTool.astro'), 'utf8');
  assert.ok(uc.includes('/tools/konverter-satuan-tanah/'), 'unit-converter link tanah (dua arah)');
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
  ['konverter satuan tanah', 'konverter-satuan-tanah'],
  ['1 tumbak berapa meter', 'konverter-satuan-tanah'],
  ['1 bau berapa hektare', 'konverter-satuan-tanah'],
  ['rante tanah', 'konverter-satuan-tanah'],
  ['bata tanah', 'konverter-satuan-tanah'],
  ['satuan tanah jawa', 'konverter-satuan-tanah'],
];
test('pencarian palet ISL-7: posisi 0 kueri satuan tanah', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ISL-7: posisi 0 kueri satuan tanah', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl7-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/konverter-satuan-tanah/index.html'));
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

test('dist ISL-7: aritmetika 271 sitemap / 272 halaman, llms, kategori 9 kartu', { skip: !hasDist && 'dist ISL-7 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/konverter-satuan-tanah')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('konverter-satuan-tanah'));
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital',
    'konverter-hijriah', 'kalender-puasa', 'kalkulator-zakat', 'waris-faraid',
    'konverter-satuan-tanah']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-7: FAQ tampil = schema = registry, title/H1/meta/canonical, link dua arah', { skip: !hasDist && 'dist ISL-7 belum dibangun' }, () => {
  const t = bySlug.get('konverter-satuan-tanah');
  const html = readFileSync(join(DIST, 'tools/konverter-satuan-tanah/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema konverter-satuan-tanah');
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
  assert.ok(canonical.endsWith('/tools/konverter-satuan-tanah/'), `canonical: ${canonical}`);
  assert.ok(html.includes('/tools/nama-bayi-islami/'), 'related nama bayi ISL-8');
  assert.ok(html.includes('/tools/unit-converter/'), 'tanah link unit-converter');
  assert.ok(html.includes('/tools/waris-faraid/'), 'tanah link waris');
  const waris = readFileSync(join(DIST, 'tools/waris-faraid/index.html'), 'utf8');
  assert.ok(waris.includes('/tools/konverter-satuan-tanah/'), 'waris link balik tanah');
  const unit = readFileSync(join(DIST, 'tools/unit-converter/index.html'), 'utf8');
  assert.ok(unit.includes('/tools/konverter-satuan-tanah/'), 'unit-converter link balik tanah');
  assert.ok(text.includes('bukan ukuran legal'), 'disclaimer tampil');
  assert.ok(text.includes('7.096,5') && text.includes('404,685'), 'varian tampil di workspace');
});

test('dist ISL-7: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-7 belum dibangun' }, () => {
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

test('dist ISL-7: chunk lazy terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-7 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunk = chunks.find((x) => x.startsWith('KonverterSatuanTanahTool'));
  assert.ok(chunk, 'chunk KonverterSatuanTanahTool ada');
  const raw = statSync(join(astroDir, chunk)).size;
  const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
  console.log(`  KonverterSatuanTanahTool chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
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
    assert.ok(!html.includes(chunk), `${label} 0 chunk satuan tanah`);
    assert.ok(!html.includes('KonverterSatuanTanahTool') && !html.includes('WarisFaraidTool')
      && !html.includes('KalkulatorZakatTool') && !html.includes('KalenderPuasaTool')
      && !html.includes('TasbihDigitalTool') && !html.includes('JadwalSholatTool'),
    `${label} 0 chunk kategori Islami`);
  }
});
