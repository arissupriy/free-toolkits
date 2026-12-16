// Tes Sprint PER-8 (integrasi akhir Fase 4, Kategori 16 Tes
// Perangkat & Ketik): audit gabungan 10 tool — registry FAQ 5 +
// keywords=tags identik, gradien kategori + 10 per-tool bebas
// tabrakan dua arah (compute seluruh categories.ts), glyph unik,
// intro kategori final, tautan balik 3 tool live (tone PER-7,
// recorder + scanner PER-8), pencarian palet + wasm posisi 0
// kueri representatif 10 tool + regresi kueri lama rawan
// kanibalisasi, dan (bila dist segar) FAQ tampil=schema=registry
// 10/10, aritmetika 252/18/271/272 dari dist, sitemap 240 semua
// arc.ai.id, llms.txt 239 tool, nol tautan mati seluruh dist,
// graf tautan sekategori + perjalanan cek perangkat, chunk
// kategori lazy + beranda/katalog 0 chunk kategori & 0 wasm,
// tanpa MediaRecorder di chunk kategori, CSP utuh. Runtime
// privasi + screenshot dibuktikan smoke CDP
// perangkat-per8-smoke.mjs. Perangkat nyata + Safari/Firefox
// tetap UNVERIFIED (register U1–U8 adendum plan).
// Jalankan: node --test tests/perangkat-per8.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { searchTerms } from '../src/lib/search-terms.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const TOOLS = ['tes-keyboard', 'typing-test', 'tes-reaksi', 'tes-mouse',
  'tes-layar', 'tes-refresh-rate', 'tes-mic', 'tes-webcam',
  'tes-speaker', 'tes-gamepad'];
const GRADIEN = {
  'tes-keyboard': '#0891b2>#2563eb', 'typing-test': '#0e7490>#7c3aed',
  'tes-reaksi': '#06b6d4>#dc2626', 'tes-mouse': '#0284c7>#9333ea',
  'tes-layar': '#0891b2>#db2777', 'tes-refresh-rate': '#0284c7>#4f46e5',
  'tes-mic': '#06b6d4>#059669', 'tes-webcam': '#155e75>#6d28d9',
  'tes-speaker': '#0891b2>#d97706', 'tes-gamepad': '#164e63>#a21caf',
};

test('registry 10/10: kategori, FAQ 5, keywords=tags identik, aritmetika 232/18', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const kat = registry.filter((t) => t.category === 'Tes Perangkat & Ketik');
  assert.deepEqual(kat.map((t) => t.slug).sort(), [...TOOLS].sort(),
    'kategori tepat 10 tool spec §2');
  for (const slug of TOOLS) {
    const t = registry.find((x) => x.slug === slug);
    assert.equal(t.compiler, 'js', `${slug} JS murni`);
    assert.equal(t.faq.length, 5, `${slug} FAQ 5`);
    for (const f of t.faq) assert.ok(f.q && f.a, `${slug} FAQ q+a terisi`);
    assert.deepEqual(t.keywords, t.tags, `${slug} keywords=tags identik`);
    assert.ok(t.keywords.length >= 3, `${slug} keywords terisi`);
    assert.ok(t.seoTitle && t.title && t.description, `${slug} SEO terisi`);
  }
});

test('gradien kategori + 10 per-tool bebas tabrakan dua arah (compute)', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  const target = ['#0891b2>#7c3aed', ...TOOLS.map((s) => GRADIEN[s])];
  assert.equal(new Set(target).size, 11, '11 pasangan saling unik');
  for (const pair of target) {
    const [a, b] = pair.split('>');
    assert.equal(pairs.filter((p) => p === pair).length, 1,
      `${pair} tepat satu kemunculan`);
    assert.equal(pairs.filter((p) => p === `${b}>${a}`).length, 0,
      `arah terbalik ${b}>${a} nol`);
  }
  console.log(`gradien: ${pairs.length} kemunculan, ${new Set(pairs).size} unik; ` +
    'kategori + 10 tool bebas tabrakan dua arah');
  // Intro kategori final: menyebut kesepuluh tool, tanpa "menyusul".
  const introBlok = cats.slice(cats.indexOf('CATEGORY_INTROS'));
  const intro = introBlok.match(/'Tes Perangkat & Ketik': \[([\s\S]*?)\n  \],/)?.[1] ?? '';
  for (const kata of ['keyboard', 'mengetik', 'reaksi', 'CPS', 'dead pixel',
    'refresh rate', 'mikrofon', 'webcam', 'speaker', 'gamepad',
    'tidak direkam', '100% lokal']) {
    assert.ok(intro.toLowerCase().includes(kata.toLowerCase()),
      `intro kategori menyebut ${kata}`);
  }
  assert.ok(!/menyusul|segera hadir/i.test(intro), 'intro tanpa janji menyusul');
});

test('glyph 10/10 unik di seluruh glyphs.ts', () => {
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)];
  const nilai = semua.map((m) => m[2]);
  for (const slug of TOOLS) {
    const glyph = semua.find((m) => m[1] === slug)?.[2];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug} ada`);
    assert.equal(nilai.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('tautan balik 3 tool live + batas §1.C di sumber komponen', () => {
  const baca = (f) => readFileSync(join(root, `src/components/tools/${f}`), 'utf8');
  assert.ok(baca('ToneNoiseGeneratorTool.astro').includes('/tools/tes-speaker/'),
    'tone -> tes-speaker (PER-7)');
  const rec = baca('ScreenWebcamRecorderTool.astro');
  assert.ok(rec.includes('/tools/tes-mic/'), 'recorder -> tes-mic (PER-8)');
  assert.ok(rec.includes('/tools/tes-webcam/'), 'recorder -> tes-webcam (PER-8)');
  assert.ok(baca('QrBarcodeScannerTool.astro').includes('/tools/tes-webcam/'),
    'scanner -> tes-webcam (PER-8)');
  // Arah sebaliknya dari tool kategori ke tool live tetangga.
  assert.ok(baca('TesSpeakerTool.astro').includes('/tools/tone-noise-generator/'));
  assert.ok(baca('TesMicTool.astro').includes('/tools/screen-webcam-recorder/'));
  assert.ok(baca('TesWebcamTool.astro').includes('/tools/screen-webcam-recorder/'));
  assert.ok(baca('TesWebcamTool.astro').includes('/tools/qr-barcode-scanner/'));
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
// Dua kueri representatif per tool (intent spec §2).
const QUERIES = [
  ['tes keyboard', 'tes-keyboard'], ['keyboard test', 'tes-keyboard'],
  ['typing test', 'typing-test'], ['tes mengetik', 'typing-test'],
  ['tes reaksi', 'tes-reaksi'], ['reaction time', 'tes-reaksi'],
  ['tes mouse', 'tes-mouse'], ['tes cps', 'tes-mouse'],
  ['tes layar', 'tes-layar'], ['dead pixel', 'tes-layar'],
  ['tes refresh rate', 'tes-refresh-rate'], ['polling rate', 'tes-mouse'],
  ['tes mic', 'tes-mic'], ['mic test', 'tes-mic'],
  ['tes webcam', 'tes-webcam'], ['cek kamera', 'tes-webcam'],
  ['tes speaker', 'tes-speaker'], ['tes stereo', 'tes-speaker'],
  ['tes gamepad', 'tes-gamepad'], ['cek drift', 'tes-gamepad'],
];
// Kueri lama rawan kanibalisasi: tool lama harus tetap posisi 0.
const REGRESI = [
  ['qr scanner', 'qr-barcode-scanner'],
  ['white noise', 'tone-noise-generator'],
  ['generator nada', 'tone-noise-generator'],
  ['rekam layar', 'screen-webcam-recorder'],
];
test('pencarian palet PER-8: posisi 0 10 tool + regresi kueri lama', () => {
  for (const [q, expect] of [...QUERIES, ...REGRESI]) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3).map((x) => x.slug))}`);
  }
  // Kanibalisasi dicatat apa adanya, tanpa hack ranking:
  // "kamera" -> exif-viewer di atas tes-webcam; "layar" ->
  // screen-webcam-recorder di atas tes-layar (judul lama memuat
  // kata itu); kueri spesifik kategori tetap menang di atas.
  console.log('kanibalisasi palet (apa adanya):',
    ['kamera', 'layar', 'tes'].map((q) =>
      `"${q}" -> ${paletteSearch(q).slice(0, 3).map((x) => x.slug).join(', ')}`).join(' | '));
});
test('pencarian wasm PER-8: posisi 0 10 tool + regresi kueri lama', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per8-${process.pid}.cjs`;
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
  for (const [q, expect] of [...QUERIES, ...REGRESI]) {
    assert.equal(search(q)[0]?.id, expect,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3).map((h) => h.id))}`);
  }
  console.log('kanibalisasi wasm (apa adanya):',
    ['kamera', 'layar', 'tes'].map((q) =>
      `"${q}" -> ${search(q).slice(0, 3).map((h) => h.id).join(', ')}`).join(' | '));
});

// ---------- Dist (hanya bila segar: memuat tautan balik PER-8) ----------
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'tools/screen-webcam-recorder/index.html'))
  && readFileSync(join(DIST, 'tools/screen-webcam-recorder/index.html'), 'utf8')
    .includes('/tools/tes-mic/');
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
const halaman = (slug) => readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');

test('dist PER-8: aritmetika 252/18/271/272, sitemap arc.ai.id, llms 232, kategori 10 kartu',
  { skip: !hasDist && 'dist PER-8 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.every((u) => u.startsWith('https://arc.ai.id/')),
      'semua loc arc.ai.id');
    for (const slug of TOOLS) {
      assert.ok(locs.includes(`https://arc.ai.id/tools/${slug}/`),
        `sitemap memuat ${slug}`);
    }
    assert.ok(locs.includes('https://arc.ai.id/kategori/tes-perangkat-ketik/'));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const katDirs = readdirSync(join(DIST, 'kategori'), { withFileTypes: true })
      .filter((e) => e.isDirectory());
    assert.equal(katDirs.length, jumlahKategori(), 'halaman kategori dinamis dari registry');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const t of registry) {
      assert.ok(llms.includes(`/tools/${t.slug}/`), `llms memuat ${t.slug}`);
    }
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    const kartu = [...new Set([...kat.matchAll(/href="\/tools\/([a-z0-9-]+)\/"/g)]
      .map((m) => m[1]))];
    assert.deepEqual(kartu.sort(), [...TOOLS].sort(),
      'halaman kategori tepat 10 kartu tool kategori');
  });

test('dist PER-8: FAQ 5 tampil = schema = registry 10/10',
  { skip: !hasDist && 'dist PER-8 belum dibangun' }, () => {
    for (const slug of TOOLS) {
      const t = registry.find((x) => x.slug === slug);
      const html = halaman(slug);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug} = 5`);
      const ld = [...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.equal(faqLd.mainEntity.length, 5, `schema ${slug} = 5`);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q, `${slug} schema q${i} = registry`);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a,
          `${slug} schema a${i} = registry`);
        assert.ok(faqBlok[i].includes(norm(f.q)), `${slug} tampil q${i}`);
        assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `${slug} tampil a${i}`);
      });
    }
  });

test('dist PER-8: graf tautan sekategori + perjalanan cek perangkat + tautan balik',
  { skip: !hasDist && 'dist PER-8 belum dibangun' }, () => {
    const tautan = (slug) => new Set(
      [...halaman(slug).matchAll(/href="\/tools\/([a-z0-9-]+)\/"/g)].map((m) => m[1]));
    for (const slug of TOOLS) {
      const sama = [...tautan(slug)].filter((s) => TOOLS.includes(s) && s !== slug);
      assert.ok(sama.length >= 2, `${slug} menaut >=2 sekategori (${sama.length})`);
    }
    // Asimetri graf dicatat apa adanya (seksi terkait per tool
    // memang berbeda isi); syarat spec §3.C adalah >=2 sekategori
    // + perjalanan cek perangkat utuh, bukan graf simetris penuh.
    const asimetri = [];
    for (const slug of TOOLS) {
      for (const s of tautan(slug)) {
        if (TOOLS.includes(s) && s !== slug && !tautan(s).has(slug)) {
          asimetri.push(`${slug}->${s}`);
        }
      }
    }
    console.log(`graf sekategori: asimetri ${asimetri.length} ` +
      `(${asimetri.join(', ') || 'tidak ada'})`);
    const perjalanan = ['tes-layar', 'tes-keyboard', 'tes-webcam',
      'tes-mic', 'tes-speaker'];
    for (let i = 0; i < perjalanan.length - 1; i++) {
      assert.ok(tautan(perjalanan[i]).has(perjalanan[i + 1]),
        `perjalanan ${perjalanan[i]} -> ${perjalanan[i + 1]}`);
    }
    assert.ok(tautan('tone-noise-generator').has('tes-speaker'));
    assert.ok(tautan('screen-webcam-recorder').has('tes-mic'));
    assert.ok(tautan('screen-webcam-recorder').has('tes-webcam'));
    assert.ok(tautan('qr-barcode-scanner').has('tes-webcam'));
  });

test('dist PER-8: nol tautan mati seluruh dist, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist PER-8 belum dibangun' }, () => {
    const files = htmlFiles();
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1)
      .replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    let totalTautan = 0;
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const url = m[1];
        if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
        totalTautan++;
        const normUrl = url.endsWith('/') ? url : url + '/';
        if (!ada.has(normUrl)) mati.push(`${f.slice(DIST.length)} -> ${url}`);
      }
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');
    console.log(`tautan internal diperiksa: ${totalTautan} di ${files.length} halaman, mati 0`);

    // Chunk per tool kategori: penanda riwayat lokal per slug.
    const beranda = readFileSync(join(DIST, 'index.html'), 'utf8');
    const katalog = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    assert.ok(!beranda.includes('.wasm'), 'beranda 0 wasm');
    assert.ok(!katalog.includes('.wasm'), 'katalog kategori 0 wasm');
    for (const slug of TOOLS) {
      const html = halaman(slug);
      assert.ok(!html.includes('.wasm'), `${slug} tanpa wasm`);
      const chunks = [...new Set(
        [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)].map((m) => m[1]))];
      let chunkTool = null;
      for (const c of chunks) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
        assert.ok(!isi.includes('MediaRecorder'),
          `chunk ${slug} (${c}) tanpa MediaRecorder`);
        if (isi.includes(slug)) chunkTool = c;
      }
      assert.ok(chunkTool, `chunk ${slug} terpisah (lazy)`);
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      assert.ok(!beranda.includes(chunkTool), `beranda tanpa chunk ${slug}`);
      assert.ok(!katalog.includes(chunkTool), `katalog tanpa chunk ${slug}`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.equal(readFileSync(join(DIST, '_headers'), 'utf8'), headers,
      'dist _headers = public _headers (CSP diff nol)');
  });
