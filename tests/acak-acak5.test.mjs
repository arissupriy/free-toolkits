// Tes Sprint ACAK-5 (Fase 5 Kategori 17): og-image-generator
// spec §2.7 + kode-ke-gambar §2.8 (252/18/271/272, census 756).
// Refactor aliran token delta D-7: fixture HTML dibuat SEBELUM
// refactor (tests/fixtures/highlight-acak5.json, 23 sampel
// json/go/ts/xml/sql/yaml/toml) wajib identik byte-per-byte;
// bahasa python/php/java/bash berfixture sendiri. Font delta
// D-3.6: Anton OFL subset terukur <=60 KB + teks lisensi OFL
// Anton/Inter/JetBrains Mono di repo. Layout/wrap/auto-fit OG,
// dimensi ekspor kode persis, registry keywords=tags FAQ 5,
// gradien D-9/glyph, pencarian dua jalur, dist aritmetika/
// FAQ tampil=schema/nol tautan mati/chunk+font lazy/CSP.
// Runtime editor/font ekspor dibuktikan smoke CDP
// acak-acak5-smoke.mjs. Safari/Firefox/perangkat nyata
// UNVERIFIED headless.
// Jalankan: node --test tests/acak-acak5.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { highlightCode, tokenize } from '../src/lib/dev-pipeline/highlight.ts';
import {
  UKURAN_OG, TEMPLATE_OG, TEMA_KODE, bungkusTeks, autoFitTeks, metaTagOg,
  zonaAman, periksaKode, deteksiBahasa, tokenPerBaris, dimensiKode,
  MAKS_BARIS_KODE, MAKS_KOLOM_KODE,
} from '../src/lib/acak-pipeline/kreator.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Refactor token: fixture identik ----------
test('fixture highlight sebelum refactor: HTML identik byte-per-byte 7 bahasa', () => {
  const fx = readJson('tests/fixtures/highlight-acak5.json');
  let total = 0;
  for (const [lang, arr] of Object.entries(fx)) {
    for (const { code, html } of arr) {
      total++;
      assert.equal(highlightCode(code, lang), html,
        `output ${lang} berubah: ${JSON.stringify(code.slice(0, 40))}`);
      assert.equal(tokenize(code, lang).map((t) => t.text).join(''), code,
        `aliran token ${lang} kehilangan teks`);
    }
  }
  assert.equal(total, 23);
  assert.deepEqual(Object.keys(fx).sort(),
    ['go', 'json', 'sql', 'toml', 'ts', 'xml', 'yaml']);
});

test('bahasa tambahan python/php/java/bash berfixture token sendiri', () => {
  const kasus = [
    ['python', 'def sapa(nama): # halo\n    return f"Halo {nama}"',
      ['tok-kw', 'def'], ['tok-com', '# halo'], ['tok-kw', 'return']],
    ['python', '@dataclass\nclass K:\n    aktif = True\n    x = None',
      ['tok-kw', '@dataclass'], ['tok-bool', 'True'], ['tok-bool', 'None']],
    ['php', '<?php\n$nama = "Aris"; // c\necho $nama;',
      ['tok-key', '$nama'], ['tok-str', '"Aris"'], ['tok-kw', 'echo']],
    ['java', 'public class A { int x = 42; }',
      ['tok-kw', 'public'], ['tok-kw', 'class'], ['tok-num', '42']],
    ['bash', '#!/bin/bash\necho "halo $USER" # sapa\nif [ -f x ]; then ls; fi',
      ['tok-com', '#!/bin/bash'], ['tok-kw', 'echo'], ['tok-kw', 'if']],
  ];
  for (const [lang, code, ...harap] of kasus) {
    const tokens = tokenize(code, lang);
    assert.equal(tokens.map((t) => t.text).join(''), code, `${lang} utuh`);
    for (const [type, text] of harap) {
      assert.ok(tokens.some((t) => t.type === type && t.text === text),
        `${lang} token ${type} ${JSON.stringify(text)}: ${JSON.stringify(tokens)}`);
    }
  }
  // String python triple + komentar # di dalam string bukan komentar.
  const py = tokenize('x = """a # bukan\nkomentar"""\ny = "# juga bukan"', 'python');
  assert.ok(py.some((t) => t.type === 'tok-str' && t.text.includes('# bukan')));
  assert.ok(!py.some((t) => t.type === 'tok-com'));
});

// ---------- OG: ukuran/template/wrap/auto-fit/meta ----------
test('ukuran OG persis spec + zona aman di dalam kanvas', () => {
  assert.deepEqual(UKURAN_OG.map((u) => [u.w, u.h]),
    [[1200, 630], [1080, 1080], [1080, 1920], [1600, 900]]);
  for (const u of UKURAN_OG) {
    const z = zonaAman(u);
    assert.ok(z.x > 0 && z.y > 0 && z.x + z.w < u.w && z.y + z.h < u.h);
  }
  assert.ok(TEMPLATE_OG.length >= 6);
  assert.equal(new Set(TEMPLATE_OG.map((t) => t.id)).size, TEMPLATE_OG.length);
});

test('wrap teks: kata utuh, kata superpanjang dipecah, paragraf dipertahankan', () => {
  const ukur = (s) => s.length * 10;
  assert.deepEqual(bungkusTeks('halo dunia kreator', 110, ukur),
    ['halo dunia', 'kreator']);
  const panjang = bungkusTeks('a'.repeat(25), 100, ukur);
  assert.deepEqual(panjang.map((l) => l.length), [10, 10, 5]);
  assert.deepEqual(bungkusTeks('satu\n\ndua', 100, ukur), ['satu', '', 'dua']);
  for (const baris of bungkusTeks('kata '.repeat(50), 130, ukur)) {
    assert.ok(ukur(baris) <= 130);
  }
});

test('auto-fit berhenti di minimum terbaca + meluber dinyatakan', () => {
  const ukurPada = (s, ukuran) => s.length * ukuran * 0.55;
  const muat = autoFitTeks({ teks: 'Judul Singkat', lebarMaks: 1000,
    tinggiMaks: 300, ukurPada, awal: 110, minimum: 36 });
  assert.equal(muat.meluber, false);
  assert.ok(muat.ukuran > 36);
  const sempit = autoFitTeks({ teks: 'Judul yang sangat panjang '.repeat(12),
    lebarMaks: 600, tinggiMaks: 200, ukurPada, awal: 110, minimum: 36 });
  assert.equal(sempit.ukuran, 36, 'berhenti di minimum, tidak mengecil diam');
  assert.equal(sempit.meluber, true);
  assert.ok(sempit.baris.length > 3);
});

test('meta tag og/twitter lengkap + escape atribut', () => {
  const meta = metaTagOg({ judul: 'Judul "Hebat" <b>', deskripsi: 'Desk & co',
    url: 'https://arc.ai.id/a', gambar: 'https://arc.ai.id/og.png',
    lebar: 1200, tinggi: 630 });
  for (const pola of ['og:type', 'og:title', 'og:description', 'og:url',
    'og:image', 'og:image:width" content="1200"', 'og:image:height" content="630"',
    'twitter:card" content="summary_large_image"', 'twitter:image']) {
    assert.ok(meta.includes(pola), pola);
  }
  assert.ok(meta.includes('&quot;Hebat&quot; &lt;b&gt;'));
  assert.ok(meta.includes('Desk &amp; co'));
  assert.ok(!meta.includes('<b>'));
});

// ---------- Kode: batas/deteksi/token/dimensi ----------
test('periksa kode: batas 200/120 berlabel baris terpanjang, tanpa potong', () => {
  assert.equal(MAKS_BARIS_KODE, 200);
  assert.equal(MAKS_KOLOM_KODE, 120);
  const ok = periksaKode('const a = 1;\nconsole.log(a);');
  assert.deepEqual(ok.peringatan, []);
  assert.equal(ok.baris, 2);
  const panjang = periksaKode('x'.repeat(150));
  assert.equal(panjang.terpanjang.kolom, 150);
  assert.match(panjang.peringatan[0], /Baris terpanjang nomor 1 selebar 150 kolom/);
  assert.match(panjang.peringatan[0], /tidak dipotong/);
  const banyak = periksaKode(Array(250).fill('kode();').join('\n'));
  assert.match(banyak.peringatan[0], /250 baris melewati batas terbaca 200/);
  const tab = periksaKode('\tx');
  assert.equal(tab.terpanjang.kolom, 5, 'tab dihitung 4 spasi');
});

test('deteksi bahasa sederhana; tak dikenal plain tidak menebak', () => {
  assert.equal(deteksiBahasa('{"a":1}'), 'json');
  assert.equal(deteksiBahasa('<div class="x">halo</div>'), 'xml');
  assert.equal(deteksiBahasa('SELECT id FROM t WHERE x=1'), 'sql');
  assert.equal(deteksiBahasa('package main\nfunc main() {}'), 'go');
  assert.equal(deteksiBahasa('def halo():\n    print("hai")'), 'python');
  assert.equal(deteksiBahasa('<?php echo $x;'), 'php');
  assert.equal(deteksiBahasa('public class A { }'), 'java');
  assert.equal(deteksiBahasa('#!/bin/bash\necho halo'), 'bash');
  assert.equal(deteksiBahasa('const x = () => 1;'), 'ts');
  assert.equal(deteksiBahasa('nama: Aris\nkota: Jakarta'), 'yaml');
  assert.equal(deteksiBahasa('[server]\nport = 8080'), 'toml');
  assert.equal(deteksiBahasa('halo dunia apa kabar'), 'plain');
  assert.equal(deteksiBahasa(''), 'plain');
});

test('token per baris utuh + dimensi ekspor kode persis', () => {
  const kode = 'const a = 1;\n// c\nconsole.log(a);';
  const baris = tokenPerBaris(kode, 'ts');
  assert.equal(baris.length, 3);
  assert.deepEqual(baris.map((b) => b.map((t) => t.text).join('')),
    kode.split('\n'));
  assert.deepEqual(tokenPerBaris('a\tb', 'plain'), [[{ type: 'plain', text: 'a    b' }]]);
  // Dimensi: padding 56, font 28 (tinggi baris 43), char 16.8,
  // 3 baris, kolom 15, nomor baris gutter 1 digit.
  const dim = dimensiKode({ baris: 3, kolomTerpanjang: 15, ukuranFont: 28,
    padding: 56, lebarKarakter: 16.8, nomorBaris: true });
  const gutter = Math.ceil(1 * 16.8) + 18;
  const lebarJendela = 56 + gutter + Math.max(Math.ceil(15 * 16.8), 320);
  assert.equal(dim.lebarJendela, lebarJendela);
  assert.equal(dim.lebar, lebarJendela + 112);
  assert.equal(dim.tinggiJendela, 48 + 28 + 3 * 43 + 20);
  assert.equal(dim.tinggi, dim.tinggiJendela + 112);
  const manual = dimensiKode({ baris: 3, kolomTerpanjang: 15, ukuranFont: 28,
    padding: 56, lebarKarakter: 16.8, nomorBaris: false, lebarJendela: 800 });
  assert.equal(manual.lebar, 912);
  assert.ok(TEMA_KODE.length >= 4);
  for (const t of TEMA_KODE) {
    for (const k of ['tok-kw', 'tok-str', 'tok-num', 'tok-com', 'tok-key', 'tok-bool']) {
      assert.ok(t.token[k], `${t.id} warna ${k}`);
    }
  }
});

// ---------- Font OFL ----------
test('font: Anton subset <=60KB + teks lisensi OFL tiga font di repo', () => {
  const anton = statSync(join(root, 'public/fonts/anton-latin.woff2')).size;
  console.log(`font Anton subset: ${anton} B (anggaran 61440 B)`);
  assert.ok(anton <= 60 * 1024, `Anton ${anton} B <= 60 KB`);
  assert.ok(anton > 5000, 'Anton bukan berkas kosong');
  for (const [berkas, nama] of [
    ['OFL-Anton.txt', 'Anton Project Authors'],
    ['OFL-Inter.txt', 'Inter Project Authors'],
    ['OFL-JetBrainsMono.txt', 'JetBrains Mono Project Authors'],
  ]) {
    const isi = readFileSync(join(root, 'public/fonts', berkas), 'utf8');
    assert.ok(isi.includes(nama), berkas);
    assert.ok(isi.includes('SIL OPEN FONT LICENSE Version 1.1'), berkas);
  }
  const pkg = readJson('package.json');
  assert.ok(!JSON.stringify(pkg).toLowerCase().includes('anton'),
    'font bukan dependensi npm');
});

// ---------- Registry ----------
test('registry ACAK-5: 232/18, kategori 10, keywords=tags, FAQ 5, meta', () => {
  const harap = {
    'og-image-generator': {
      seo: 'Generator OG Image 1200×630 & Banner Sosmed Online',
      kw: ['og image generator', 'open graph', 'banner sosmed', 'thumbnail',
        'kreator', 'blog', 'umkm', 'sosmed'],
      faq: [/Ukuran OG image/, /watermark/, /logo sendiri/, /meta tag/, /Canva/],
    },
    'kode-ke-gambar': {
      seo: 'Kode ke Gambar Online — Ubah Snippet Jadi Gambar Cantik',
      kw: ['kode ke gambar', 'code to image', 'screenshot kode', 'snippet',
        'developer', 'kreator', 'sosmed'],
      faq: [/Bahasa apa saja/, /diunggah/, /salin gambar/, /resolusi/, /tokenizer/],
    },
  };
  for (const [slug, h] of Object.entries(harap)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
    assert.equal(t.compiler, 'js');
    assert.equal(t.component, slug);
    assert.equal(t.wasm, '');
    assert.equal(t.seoTitle, h.seo);
    assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
    for (const k of h.kw) assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
    assert.equal(t.faq.length, 5);
    h.faq.forEach((pola, i) => assert.match(
      `${t.faq[i].q} ${t.faq[i].a}`, pola, `FAQ ${slug} ${i}`));
    assert.ok(t.howTo.length >= 3);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Acak, Permainan & Kreator Sosial'), jumlahToolKategori('Acak, Permainan & Kreator Sosial'), 'jumlah tool kategori dinamis dari registry');
});

test('gradien D-9 + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['og-image-generator', '#db2777>#2563eb', '#2563eb>#db2777'],
    ['kode-ke-gambar', '#7c2d12>#db2777', '#db2777>#7c2d12'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['og-image-generator', 'kode-ke-gambar']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
});

test('sumber komponen: FontFace/fonts.ready, batas jujur, pembeda, tanpa fetch/CDN', () => {
  const og = readFileSync(
    join(root, 'src/components/tools/OgImageTool.astro'), 'utf8');
  for (const pola of ['data-og-kanvas', 'data-og-ukuran', 'data-og-template',
    'data-og-judul', 'data-og-unduh-png', 'data-og-unduh-jpg', 'data-og-salin',
    'data-og-meta', 'data-og-mockup-img', 'data-og-nudge', 'data-og-sunting',
    'pastikanFont', 'anton-latin.woff2', 'OFL-Anton.txt', 'OFL-Inter.txt',
    'tanpa watermark', 'zona aman adalah panduan',
    '/tools/screenshot-mockup/', '/tools/qr-code-generator/',
    'tidak membuat QR sendiri', ':global']) {
    assert.ok(og.includes(pola), `og memuat ${pola}`);
  }
  assert.ok(!og.includes('fetch('), 'og tanpa fetch');
  assert.ok(!/https:\/\/(fonts|cdn)/.test(og), 'og tanpa CDN font');
  const kode = readFileSync(
    join(root, 'src/components/tools/KodeKeGambarTool.astro'), 'utf8');
  for (const pola of ['data-kode-editor', 'data-kode-kanvas', 'data-kode-tema',
    'data-kode-latar', 'data-kode-bahasa', 'data-kode-unduh', 'data-kode-salin',
    'data-kode-tempel', 'tokenPerBaris', 'pastikanFont', 'OFL-JetBrainsMono.txt',
    'tokenizer ringan, bukan parser', 'skala 2×',
    '/tools/og-image-generator/', '/tools/screenshot-mockup/', ':global']) {
    assert.ok(kode.includes(pola), `kode memuat ${pola}`);
  }
  assert.ok(!kode.includes('fetch('), 'kode tanpa fetch');
  assert.ok(!/Math\.random\s*[(,)]/.test(kode), 'kode tanpa Math.random');
  // Math.random og hanya acak template berlabel inspirasi.
  assert.equal([...og.matchAll(/Math\.random\(\)/g)].length, 1);
  assert.ok(og.includes('Acak template (inspirasi)'));
  const kreator = readFileSync(
    join(root, 'src/lib/acak-pipeline/kreator.ts'), 'utf8');
  assert.ok(kreator.includes('new FontFace('), 'FontFace API eksplisit');
  assert.ok(kreator.includes('document.fonts.load'));
  assert.ok(kreator.includes('document.fonts.ready'));
  assert.ok(kreator.includes('document.fonts.check'));
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'og-image-generator': 'OgImageTool.astro'"));
  assert.ok(slugPage.includes("'kode-ke-gambar': 'KodeKeGambarTool.astro'"));
  assert.match(slugPage,
    /'og-image-generator': \[[^\]]*'kode-ke-gambar'[^\]]*'screenshot-mockup'[^\]]*'qr-code-generator'/);
  assert.match(slugPage,
    /'kode-ke-gambar': \[[^\]]*'og-image-generator'[^\]]*'screenshot-mockup'[^\]]*'json-format'[^\]]*'regex-tester'/);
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
  ['og image generator', 'og-image-generator'],
  ['open graph', 'og-image-generator'],
  ['banner sosmed', 'og-image-generator'],
  ['buat og image', 'og-image-generator'],
  ['gambar pratinjau tautan', 'og-image-generator'],
  ['kode ke gambar', 'kode-ke-gambar'],
  ['code to image', 'kode-ke-gambar'],
  ['screenshot kode', 'kode-ke-gambar'],
  ['gambar kode', 'kode-ke-gambar'],
];
test('pencarian palet ACAK-5: posisi 0 kueri og+kode', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ACAK-5: posisi 0 kueri og+kode', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak5-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/og-image-generator/index.html'))
  && existsSync(join(DIST, 'tools/kode-ke-gambar/index.html'));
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

test('dist ACAK-5: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist og/kode belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/og-image-generator/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/kode-ke-gambar/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/og-image-generator/'));
    assert.ok(llms.includes('/tools/kode-ke-gambar/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu',
      'truth-or-dare', 'bingo-generator', 'bracket-turnamen',
      'og-image-generator', 'kode-ke-gambar']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
    // Font Anton + lisensi ikut terdistribusi.
    assert.ok(existsSync(join(DIST, 'fonts/anton-latin.woff2')));
    assert.ok(existsSync(join(DIST, 'fonts/OFL-Anton.txt')));
    assert.ok(existsSync(join(DIST, 'fonts/OFL-Inter.txt')));
    assert.ok(existsSync(join(DIST, 'fonts/OFL-JetBrainsMono.txt')));
  });

test('dist ACAK-5: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist og/kode belum dibangun' }, () => {
    for (const slug of ['og-image-generator', 'kode-ke-gambar']) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      const judulEsc = t.title.replace('&', '&amp;')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(html, new RegExp(`<h1[^>]*>${judulEsc}<\\/h1>`), `H1 ${slug}`);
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
    const og = readFileSync(join(DIST, 'tools/og-image-generator/index.html'), 'utf8');
    const kode = readFileSync(join(DIST, 'tools/kode-ke-gambar/index.html'), 'utf8');
    for (const slug of ['kode-ke-gambar', 'screenshot-mockup', 'qr-code-generator']) {
      assert.ok(og.includes(`/tools/${slug}/`), `og -> ${slug}`);
    }
    for (const slug of ['og-image-generator', 'screenshot-mockup', 'json-format', 'regex-tester']) {
      assert.ok(kode.includes(`/tools/${slug}/`), `kode -> ${slug}`);
    }
    // @font-face Anton hidup di CSS komponen og; Astro menggabung
    // CSS semua tool ke _slug_.css bersama (pola Caveat existing),
    // tetapi berkas woff2 hanya diunduh browser saat font dipakai
    // (halaman og) — dibuktikan log request smoke. Beranda/
    // kategori tidak merujuk CSS itu sama sekali.
    const cssOg = [...og.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.css)/g)]
      .map((m) => readFileSync(join(DIST, '_astro', m[1]), 'utf8')).join('');
    assert.ok(cssOg.includes('anton-latin.woff2'), 'CSS og merujuk font Anton');
    for (const halaman of ['index.html', 'kategori/acak-permainan-kreator/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      const css = [...h.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.css)/g)]
        .map((m) => readFileSync(join(DIST, '_astro', m[1]), 'utf8')).join('');
      assert.ok(!h.includes('anton-latin') && !css.includes('anton-latin'),
        `${halaman} tanpa font Anton`);
    }
  });

test('dist ACAK-5: nol tautan mati, chunk+font lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist og/kode belum dibangun' }, () => {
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
      'og-image-generator': ['Meta tag tersalin', 'tanpa watermark, font'],
      'kode-ke-gambar': ['Kode tertempel', 'tanpa pewarnaan'],
    };
    for (const slug of ['og-image-generator', 'kode-ke-gambar']) {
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
      for (const halaman of ['index.html', 'kategori/acak-permainan-kreator/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
        assert.ok(!h.includes('anton-latin'), `${halaman} tanpa font Anton`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("font-src 'self' data:"),
      "CSP font-src 'self' utuh");
  });
