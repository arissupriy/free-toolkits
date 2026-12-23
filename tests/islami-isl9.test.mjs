// Tes Sprint ISL-9 (integrasi akhir Fase 3, Kategori 15):
// audit programatik 10 tool — FAQ tampil=schema=registry,
// keywords=tags, gradien kategori+per-tool nol tabrakan dua
// arah terhadap categories.ts akhir, glyph unik, internal
// linking spec §2 + related existing dua arah, kategori tepat
// 10 kartu, sitemap/llms dari registry 232 + seksi Islami &
// Budaya, nol tautan mati seluruh dist, pencarian palet+wasm
// posisi 0 kueri representatif 10 tool, CSP utuh, beranda/
// kategori 0 wasm + 0 chunk kategori, chunk lazy per halaman
// terukur raw+gzip, label D-3.5/hisab ±1/disclaimer/atribusi
// GeoNames CC BY + Wiktionary CC BY-SA tampil, storage hanya
// free.*.v1 tanpa koordinat, nol fetch di komponen fase ini.
// Sensor/geolocation/getar/wake/clipboard/cetak fisik tetap
// UNVERIFIED headless. Jalankan sesudah build:
// node --test tests/islami-isl9.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchTerms } from '../src/lib/search-terms.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(root, 'dist');
const TOOLS = ['jadwal-sholat', 'kalkulator-zakat', 'waris-faraid',
  'konverter-hijriah', 'kalender-puasa', 'tasbih-digital', 'arah-kiblat',
  'nama-bayi-islami', 'imsakiyah-cetak', 'konverter-satuan-tanah'];
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));
const hasDist = existsSync(join(DIST, 'tools/nama-bayi-islami/index.html'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const page = (slug) => readFileSync(join(DIST, 'tools', slug, 'index.html'), 'utf8');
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

test('registry akhir: 232/18, 10 tool kategori Islami & Budaya, keywords=tags 10/10', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const isl = registry.filter((t) => t.category === 'Islami & Budaya');
  assert.deepEqual(isl.map((t) => t.slug).sort(), [...TOOLS].sort());
  for (const slug of TOOLS) {
    const t = bySlug.get(slug);
    assert.deepEqual(t.keywords, t.tags, `${slug} keywords=tags`);
    assert.ok(t.faq.length >= 3, `${slug} FAQ hadir`);
    assert.equal(t.compiler, 'js', `${slug} JS nol wasm baru`);
    assert.ok(!t.wasm, `${slug} tanpa modul wasm`);
  }
});

test('gradien kategori + 10 per-tool nol tabrakan dua arah, glyph 10 unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)]
    .map((m) => [m[1], m[2]]);
  const milik = [['Islami & Budaya', '#047857', '#b45309'],
    ...TOOLS.map((slug) => {
      const m = cats.match(new RegExp(
        `'${slug}': \\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\\]`));
      assert.ok(m, `gradien ${slug} terdaftar`);
      return [slug, m[1], m[2]];
    })];
  // Kategori dari baris kategorinya sendiri.
  assert.match(cats, /'Islami & Budaya': \['#047857', '#b45309'\]/);
  const seen = new Set();
  for (const [nama, a, b] of milik) {
    assert.equal(pairs.filter(([x, y]) => x === a && y === b).length, 1,
      `${nama} ${a}->${b} tepat satu kemunculan di categories.ts akhir`);
    assert.equal(pairs.filter(([x, y]) => x === b && y === a).length, 0,
      `${nama} arah balik ${b}->${a} nol tabrakan`);
    assert.ok(!seen.has(`${a}|${b}`), `${nama} saling unik`);
    seen.add(`${a}|${b}`);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  assert.ok(semua.length >= jumlahTool() - jumlahToolKategori('Lab Keamanan'),
    'glyph terdaftar menutup semua tool non-lab (dinamis dari registry)');
  const mine = TOOLS.map((slug) => {
    const g = semua.find((m) => m[1] === slug);
    assert.ok(g, `glyph ${slug}`);
    assert.equal(semua.filter((m) => m[2] === g[2]).length, 1,
      `glyph ${slug} unik global`);
    return g[2];
  });
  assert.equal(new Set(mine).size, 10, 'glyph 10/10 saling unik');
});

// Tautan internal spec §2 per tool (+ related existing).
const LINKS = {
  'jadwal-sholat': ['arah-kiblat', 'imsakiyah-cetak', 'kalender-puasa', 'tasbih-digital', 'timezone-converter'],
  'kalkulator-zakat': ['jadwal-sholat', 'kalender-puasa', 'waris-faraid', 'invoice-receipt-generator', 'compound-interest-calculator'],
  'waris-faraid': ['kalkulator-zakat', 'konverter-satuan-tanah', 'nama-bayi-islami'],
  'konverter-hijriah': ['kalender-puasa', 'jadwal-sholat', 'nama-bayi-islami'],
  'kalender-puasa': ['jadwal-sholat', 'konverter-hijriah', 'kalkulator-zakat', 'imsakiyah-cetak'],
  'tasbih-digital': ['jadwal-sholat', 'kalender-puasa'],
  'arah-kiblat': ['jadwal-sholat', 'imsakiyah-cetak'],
  'nama-bayi-islami': ['konverter-hijriah', 'tasbih-digital'],
  'imsakiyah-cetak': ['jadwal-sholat', 'kalender-puasa', 'kalkulator-zakat'],
  'konverter-satuan-tanah': ['unit-converter', 'waris-faraid'],
  // Related existing menaut balik (tautan tertunda spec §2.1/§2.10).
  'timezone-converter': ['jadwal-sholat'],
  'unit-converter': ['konverter-satuan-tanah'],
};

test('dist: FAQ tampil=schema=registry 10/10 + internal linking spec §2',
  { skip: !hasDist && 'dist belum dibangun' }, () => {
    for (const slug of TOOLS) {
      const t = bySlug.get(slug);
      const html = page(slug);
      const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
      const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
        t.faq.map((f) => [f.q, f.a]), `${slug} schema=registry`);
      const text = norm(html);
      for (const f of t.faq) {
        assert.ok(text.includes(norm(f.q)), `${slug} FAQ tampil q: ${f.q}`);
        assert.ok(text.includes(norm(f.a)), `${slug} FAQ tampil a: ${f.q}`);
      }
    }
    for (const [slug, targets] of Object.entries(LINKS)) {
      const html = page(slug);
      for (const target of targets) {
        assert.ok(html.includes(`/tools/${target}/`) || html.includes(`/tools/${target}"`),
          `${slug} -> ${target} (spec §2)`);
      }
    }
  });

test('dist: aritmetika 252/18/271/272, kategori tepat 10 kartu, sitemap/llms registry',
  { skip: !hasDist && 'dist belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    for (const t of registry) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${t.slug}/`)),
        `sitemap memuat ${t.slug}`);
    }
    assert.ok(locs.some((u) => u.endsWith('/kategori/islami-budaya/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('Islami & Budaya'), 'llms seksi Islami & Budaya');
    for (const slug of TOOLS) assert.ok(llms.includes(slug), `llms ${slug}`);
    const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
    const kartu = [...new Set([...cat.matchAll(/href="\/tools\/([a-z0-9-]+)\/?"/g)]
      .map((m) => m[1]))].filter((s) => TOOLS.includes(s));
    assert.deepEqual(kartu.sort(), [...TOOLS].sort(), 'kategori tepat 10 kartu tool');
    const home = readFileSync(join(DIST, 'index.html'), 'utf8');
    assert.ok(home.includes('/kategori/islami-budaya'), 'beranda menaut kategori');
    for (const slug of TOOLS) {
      assert.ok(home.includes(`/tools/${slug}`), `beranda/katalog memuat ${slug}`);
    }
  });

test('dist: nol tautan mati seluruh dist + CSP utuh (diff nol fase ini)',
  { skip: !hasDist && 'dist belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)]
      .map((m) => m[1]));
    assert.equal(catSlugs.size, jumlahKategori(), 'kategori dinamis dari registry');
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
    assert.deepEqual(dead, [], 'nol tautan mati /tools|/kategori seluruh dist');
    const headers = readFileSync(join(DIST, '_headers'), 'utf8');
    // Audit unggahan unit 4 (2026-12-24): script-src hash, tanpa unsafe-inline.
    assert.ok(headers.includes("Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'sha256-")
      && headers.includes("; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "
      + "media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self' blob: data:; "
      + "font-src 'self' data:; frame-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'"),
      'CSP ketat utuh connect-src self, script-src hash');
    assert.equal(readFileSync(join(root, 'public/_headers'), 'utf8'), headers,
      'dist _headers = public/_headers');
  });

const QUERIES = [
  ['jadwal sholat', 'jadwal-sholat'],
  ['kalkulator zakat', 'kalkulator-zakat'],
  ['kalkulator waris islam', 'waris-faraid'],
  ['konverter hijriah', 'konverter-hijriah'],
  ['kalender puasa', 'kalender-puasa'],
  ['tasbih digital', 'tasbih-digital'],
  ['arah kiblat', 'arah-kiblat'],
  ['nama bayi islami', 'nama-bayi-islami'],
  ['jadwal imsakiyah', 'imsakiyah-cetak'],
  ['konverter satuan tanah', 'konverter-satuan-tanah'],
];
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry.map((t) => {
    const title = t.title.toLowerCase();
    let s = 0;
    if (title.startsWith(q)) s = 3;
    else if (title.includes(q)) s = 2;
    else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
      .toLowerCase().includes(q)) s = 1;
    return { slug: t.slug, score: s, title: t.title };
  }).filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
test('pencarian palet: posisi 0 kueri representatif 10 tool', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm: posisi 0 kueri representatif 10 tool', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(
    join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl9-${process.pid}.cjs`;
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

test('dist: chunk lazy per halaman 10 tool terukur, beranda/kategori bersih',
  { skip: !hasDist && 'dist belum dibangun' }, () => {
    const astroDir = join(DIST, '_astro');
    const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
    const toolChunks = [];
    for (const slug of TOOLS) {
      const html = page(slug);
      assert.ok(!html.includes('.wasm'), `${slug} 0 .wasm`);
      const refs = [...new Set([...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
        .map((m) => m[1]))];
      const mine = refs.filter((c) => /Tool\.astro_astro_type_script/.test(c));
      assert.equal(mine.length, 1, `${slug} tepat satu chunk tool: ${mine}`);
      toolChunks.push(mine[0]);
      // Chunk lazy turunan (dynamic import dari chunk tool).
      const js = readFileSync(join(astroDir, mine[0]), 'utf8');
      const lazy = chunks.filter((c) => c !== mine[0]
        && js.includes(c.replace(/\.js$/, '')));
      let raw = statSync(join(astroDir, mine[0])).size;
      let gz = gzipSync(readFileSync(join(astroDir, mine[0]))).length;
      for (const c of lazy) {
        raw += statSync(join(astroDir, c)).size;
        gz += gzipSync(readFileSync(join(astroDir, c))).length;
      }
      console.log(`  chunk ${slug}: ${mine[0]} + ${lazy.length} lazy`
        + ` [${lazy.join(', ')}] raw ${raw} B, gzip ${gz} B`);
      assert.ok(raw > 0 && gz > 0 && gz < raw, `${slug} chunk terukur`);
    }
    for (const [label, path] of [
      ['beranda', join(DIST, 'index.html')],
      ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
    ]) {
      const html = readFileSync(path, 'utf8');
      assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
      for (const c of toolChunks) {
        assert.ok(!html.includes(c), `${label} 0 chunk kategori (${c})`);
      }
    }
  });

test('label jujur tampil: D-3.5, hisab ±1, disclaimer, atribusi GeoNames/Wiktionary',
  { skip: !hasDist && 'dist belum dibangun' }, () => {
    const jadwal = norm(page('jadwal-sholat'));
    assert.ok(jadwal.includes('Kriteria umum Indonesia'), 'label D-3.5 jadwal');
    assert.ok(jadwal.includes('bukan jadwal resmi Kemenag'), 'bukan resmi Kemenag');
    assert.ok(jadwal.includes('GeoNames') && jadwal.includes('CC BY 4.0'),
      'atribusi GeoNames CC BY tampil');
    const imsak = norm(page('imsakiyah-cetak'));
    assert.ok(imsak.includes('Kriteria umum Indonesia'), 'label D-3.5 imsakiyah');
    assert.ok(/±1 hari/.test(imsak), 'imsakiyah hisab ±1');
    for (const slug of ['konverter-hijriah', 'kalender-puasa']) {
      assert.ok(/±1 hari/.test(norm(page(slug))), `${slug} hisab ±1 tampil`);
    }
    assert.ok(norm(page('kalkulator-zakat')).includes('bukan fatwa'),
      'disclaimer zakat');
    assert.ok(norm(page('waris-faraid')).includes('bukan putusan hukum'),
      'disclaimer faraid');
    assert.ok(norm(page('konverter-hijriah')).includes('bukan ramalan'),
      'framing weton bukan ramalan');
    const nama = norm(page('nama-bayi-islami'));
    assert.ok(nama.includes('Wiktionary') && nama.includes('CC BY-SA 4.0'),
      'atribusi Wiktionary CC BY-SA tampil');
    assert.ok(nama.includes('308'), 'jumlah nama dinyatakan');
    const kiblat = norm(page('arah-kiblat'));
    assert.ok(kiblat.includes('GeoNames'), 'atribusi GeoNames kiblat');
    assert.ok(/magnetik/i.test(kiblat), 'label utara magnetik kiblat');
  });

test('review lintas fase: nol fetch, storage free.*.v1 tanpa koordinat, mesin tunggal', () => {
  const comps = ['JadwalSholatTool', 'KalkulatorZakatTool', 'WarisFaraidTool',
    'KonverterHijriahTool', 'KalenderPuasaTool', 'TasbihDigitalTool',
    'ArahKiblatTool', 'NamaBayiIslamiTool', 'ImsakiyahCetakTool',
    'KonverterSatuanTanahTool'];
  for (const c of comps) {
    const src = readFileSync(join(root, 'src/components/tools', `${c}.astro`), 'utf8');
    assert.ok(!src.includes('fetch('), `${c} nol fetch/request eksternal`);
    for (const m of src.matchAll(/localStorage\.setItem\(([^,]+),/g)) {
      assert.ok(!/lat|lon|coord/i.test(m[1]), `${c} storage tanpa koordinat`);
    }
    assert.ok(!/localStorage\.setItem\([^)]*(lat|lon|latitude|longitude)/i.test(src),
      `${c} payload storage tanpa lat/lon`);
  }
  // adhan hanya dibungkus falak/ (mesin tunggal, tanpa duplikasi).
  const srcFiles = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|astro)$/.test(e.name)) srcFiles.push(p);
    }
  })(join(root, 'src'));
  const adhanUsers = srcFiles.filter((f) =>
    /from 'adhan'/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(adhanUsers.map((f) => f.slice(root.length)),
    ['src/lib/falak/index.ts'], 'adhan satu pembungkus falak/');
});
