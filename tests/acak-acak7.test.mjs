// Tes Sprint ACAK-7 (integrasi akhir Fase 5, Kategori 17 Acak,
// Permainan & Kreator Sosial): audit gabungan 10 tool — registry
// FAQ 5 + keywords=tags identik, gradien kategori + 10 per-tool
// bebas tabrakan dua arah (compute seluruh categories.ts), glyph
// unik, intro kategori final, tautan balik 3 tool live
// (random-picker/screenshot-mockup/qr-code-generator, spec §4
// delta D-10), Math.random hanya daftar putih visual (konfeti +
// inspirasi template OG), dataset truth-or-dare 322 per sel,
// font Anton OFL subset <=60 KB, pencarian palet + wasm posisi 0
// kueri representatif 10 tool + regresi kueri tetangga, dan
// (bila dist segar) FAQ tampil=schema=registry 10/10, aritmetika
// 252/18/271/272, sitemap 255 semua arc.ai.id, llms.txt 232,
// nol tautan mati seluruh dist, graf dua arah kategori+tetangga,
// chunk lazy per tool + beranda/katalog 0 chunk kategori & 0
// wasm, CSP utuh. Runtime + screenshot: acak-acak7-smoke.mjs.
// Perangkat nyata/Safari/Firefox tetap UNVERIFIED (U1-U7).
// Jalankan: node --test tests/acak-acak7.test.mjs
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
const TOOLS = ['spin-wheel', 'acak-nama', 'dadu-koin-kartu',
  'truth-or-dare', 'bingo-generator', 'bracket-turnamen',
  'og-image-generator', 'kode-ke-gambar', 'meme-generator',
  'mockup-postingan'];
const GRADIEN = {
  'spin-wheel': '#db2777>#f97316', 'acak-nama': '#e11d48>#f59e0b',
  'dadu-koin-kartu': '#dc2626>#b45309', 'truth-or-dare': '#a21caf>#db2777',
  'bingo-generator': '#c026d3>#f59e0b', 'bracket-turnamen': '#be185d>#ea580c',
  'og-image-generator': '#db2777>#2563eb', 'kode-ke-gambar': '#7c2d12>#db2777',
  'meme-generator': '#f97316>#a21caf', 'mockup-postingan': '#9d174d>#f97316',
};

test('registry 10/10: kategori, FAQ 5, keywords=tags identik, aritmetika 232/18', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const kat = registry.filter((t) => t.category === 'Acak, Permainan & Kreator Sosial');
  for (const slug of TOOLS) assert.ok(kat.some((t) => t.slug === slug), `kategori memuat ${slug}`);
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
  const target = ['#db2777>#f59e0b', ...TOOLS.map((s) => GRADIEN[s])];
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
  const introBlok = cats.slice(cats.indexOf('CATEGORY_INTROS'));
  const intro = introBlok.match(/'Acak, Permainan & Kreator Sosial': \[([\s\S]*?)\n  \],/)?.[1] ?? '';
  for (const kata of ['roda putar', 'acak nama', 'bracket', 'bingo',
    'dadu', 'truth or dare', 'OG image', 'kode menjadi gambar',
    'meme', 'mockup postingan']) {
    assert.ok(intro.toLowerCase().includes(kata.toLowerCase()),
      `intro kategori menyebut ${kata}`);
  }
  assert.ok(!/menyusul|segera hadir/i.test(intro), 'intro tanpa janji menyusul');
  assert.ok(cats.includes("'Acak, Permainan & Kreator Sosial': 'Acak, Permainan & Kreator Sosial — Tool Gratis Online'"),
    'SEO title kategori ada');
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

test('tautan balik 3 tool live + kalimat pembeda dua arah di sumber', () => {
  const baca = (f) => readFileSync(join(root, `src/components/tools/${f}`), 'utf8');
  const rp = baca('RandomPickerTool.astro');
  for (const s of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu']) {
    assert.ok(rp.includes(`/tools/${s}/`), `random-picker -> ${s} (ACAK-7)`);
  }
  assert.ok(rp.includes('berbobot'), 'random-picker kalimat pembeda berbobot');
  const sm = baca('MockupTool.astro');
  assert.ok(sm.includes('/tools/og-image-generator/'), 'screenshot-mockup -> og');
  assert.ok(sm.includes('/tools/mockup-postingan/'), 'screenshot-mockup -> mockup-postingan');
  const qr = baca('QrCodeGeneratorTool.astro');
  assert.ok(qr.includes('/tools/og-image-generator/'), 'qr -> og (ACAK-7)');
  // Arah sebaliknya dari tool kategori ke tetangga live.
  assert.ok(baca('SpinWheelTool.astro').includes('/tools/random-picker/'));
  assert.ok(baca('AcakNamaTool.astro').includes('/tools/random-picker/'));
  assert.ok(baca('DaduKoinKartuTool.astro').includes('/tools/random-picker/'));
  assert.ok(baca('OgImageTool.astro').includes('/tools/screenshot-mockup/') ||
    readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8')
      .includes("'og-image-generator': ['kode-ke-gambar', 'meme-generator', 'mockup-postingan', 'screenshot-mockup', 'qr-code-generator', 'twibbon']"));
  // CROSS_LINKS tautan balik terdaftar persis.
  const slugAstro = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugAstro.includes("'random-picker': ['spin-wheel', 'acak-nama', 'dadu-koin-kartu']"));
  assert.ok(slugAstro.includes("'screenshot-mockup': ['og-image-generator', 'mockup-postingan']"));
  assert.ok(slugAstro.includes("'qr-code-generator': ['og-image-generator', 'qris-decoder', 'shamir-secret']"));
});

test('Math.random hanya daftar putih visual; dataset 322; font Anton OFL', () => {
  const berkas = [
    ...readdirSync(join(root, 'src/lib/acak-pipeline')).map((f) => `src/lib/acak-pipeline/${f}`),
    ...['SpinWheel', 'AcakNama', 'DaduKoinKartu', 'TruthOrDare', 'Bingo',
      'Bracket', 'OgImage', 'KodeKeGambar', 'Meme', 'MockupPostingan']
      .map((n) => `src/components/tools/${n}Tool.astro`),
  ];
  const temuan = [];
  for (const f of berkas) {
    readFileSync(join(root, f), 'utf8').split('\n').forEach((baris, i) => {
      if (baris.includes('Math.random') && !baris.trim().startsWith('//')
        && !baris.trim().startsWith('*')) temuan.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(temuan.sort(), [
    'src/components/tools/OgImageTool.astro:549', // bergeser oleh frontmatter i18n EN (Part 5 chunk C)
    'src/lib/acak-pipeline/konfeti.ts:32',
  ].sort(), `Math.random hanya konfeti + inspirasi template: ${temuan}`);
  const ds = readJson('src/data/truth-or-dare.json');
  const sel = {};
  for (const k of ds.kartu) sel[`${k.jenis}/${k.tingkat}`] = (sel[`${k.jenis}/${k.tingkat}`] ?? 0) + 1;
  assert.equal(ds.kartu.length, 322, 'dataset 322 kartu');
  assert.deepEqual(sel, {
    'truth/keluarga': 80, 'dare/keluarga': 80,
    'truth/teman': 81, 'dare/teman': 81,
  }, 'per sel dataset');
  const anton = statSync(join(root, 'public/fonts/anton-latin.woff2')).size;
  assert.equal(anton, 26208, 'Anton subset 26.208 B');
  assert.ok(anton <= 60 * 1024, 'di bawah anggaran 60 KB');
  for (const f of ['OFL-Anton.txt', 'OFL-Inter.txt', 'OFL-JetBrainsMono.txt']) {
    assert.ok(existsSync(join(root, 'public/fonts', f)), `lisensi ${f} di repo`);
  }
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
  ['spin wheel', 'spin-wheel'], ['roda putar', 'spin-wheel'],
  ['acak nama', 'acak-nama'], ['bagi kelompok', 'acak-nama'],
  ['dadu online', 'dadu-koin-kartu'], ['lempar koin', 'dadu-koin-kartu'],
  ['truth or dare', 'truth-or-dare'], ['ice breaking', 'truth-or-dare'],
  ['bingo generator', 'bingo-generator'], ['kartu bingo', 'bingo-generator'],
  ['bracket turnamen', 'bracket-turnamen'], ['bagan turnamen', 'bracket-turnamen'],
  ['og image generator', 'og-image-generator'], ['banner sosmed', 'og-image-generator'],
  ['kode ke gambar', 'kode-ke-gambar'], ['code to image', 'kode-ke-gambar'],
  ['meme generator', 'meme-generator'], ['buat meme', 'meme-generator'],
  ['mockup postingan', 'mockup-postingan'], ['mockup sosmed', 'mockup-postingan'],
];
// Kueri tetangga rawan kanibalisasi: tool lama tetap posisi 0.
const REGRESI = [
  ['screenshot mockup', 'screenshot-mockup'],
  ['qr code generator', 'qr-code-generator'],
  ['angka acak', 'random-picker'],
];
test('pencarian palet ACAK-7: posisi 0 10 tool + regresi tetangga', () => {
  for (const [q, expect] of [...QUERIES, ...REGRESI]) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3).map((x) => x.slug))}`);
  }
  console.log('kanibalisasi palet (apa adanya):',
    ['dadu', 'roda', 'mockup', 'acak'].map((q) =>
      `"${q}" -> ${paletteSearch(q).slice(0, 3).map((x) => x.slug).join(', ')}`).join(' | '));
});
test('pencarian wasm ACAK-7: posisi 0 10 tool + regresi tetangga', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak7-${process.pid}.cjs`;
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
    ['dadu', 'roda', 'mockup', 'acak'].map((q) =>
      `"${q}" -> ${search(q).slice(0, 3).map((h) => h.id).join(', ')}`).join(' | '));
});

// ---------- Dist (hanya bila segar: memuat tautan balik ACAK-7) ----------
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'tools/random-picker/index.html'))
  && readFileSync(join(DIST, 'tools/random-picker/index.html'), 'utf8')
    .includes('/tools/spin-wheel/');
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

test('dist ACAK-7: aritmetika 252/18/271/272, sitemap arc.ai.id, llms 232, kategori 10 kartu',
  { skip: !hasDist && 'dist ACAK-7 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.every((u) => u.startsWith('https://arc.ai.id/')),
      'semua loc arc.ai.id');
    for (const slug of TOOLS) {
      assert.ok(locs.includes(`https://arc.ai.id/tools/${slug}/`),
        `sitemap memuat ${slug}`);
    }
    assert.ok(locs.includes('https://arc.ai.id/kategori/acak-permainan-kreator/'));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const katDirs = readdirSync(join(DIST, 'kategori'), { withFileTypes: true })
      .filter((e) => e.isDirectory());
    assert.equal(katDirs.length, jumlahKategori(), 'halaman kategori dinamis dari registry');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    assert.ok(llms.includes('Acak, Permainan & Kreator Sosial'),
      'llms memuat seksi kategori');
    for (const t of registry) {
      assert.ok(llms.includes(`/tools/${t.slug}/`), `llms memuat ${t.slug}`);
    }
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    const kartu = [...new Set([...kat.matchAll(/href="\/tools\/([a-z0-9-]+)\/"/g)]
      .map((m) => m[1]))];
    for (const slug of TOOLS) assert.ok(kartu.includes(slug), `kartu kategori memuat ${slug}`);
  });

test('dist ACAK-7: FAQ 5 tampil = schema = registry 10/10',
  { skip: !hasDist && 'dist ACAK-7 belum dibangun' }, () => {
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
      // H1 + meta description dari registry.
      assert.ok(html.includes(`<title>${unesc(t.seoTitle)}`) ||
        norm(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '').includes(norm(t.seoTitle)),
        `${slug} title = seoTitle`);
    }
  });

test('dist ACAK-7: graf dua arah kategori + tetangga + tautan balik',
  { skip: !hasDist && 'dist ACAK-7 belum dibangun' }, () => {
    const tautan = (slug) => new Set(
      [...halaman(slug).matchAll(/href="\/tools\/([a-z0-9-]+)\/"/g)].map((m) => m[1]));
    for (const slug of TOOLS) {
      const sama = [...tautan(slug)].filter((s) => TOOLS.includes(s) && s !== slug);
      assert.ok(sama.length >= 2, `${slug} menaut >=2 sekategori (${sama.length})`);
    }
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
    // Tautan balik + arah sebaliknya wajib dua arah.
    for (const s of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu']) {
      assert.ok(tautan('random-picker').has(s), `random-picker -> ${s}`);
      assert.ok(tautan(s).has('random-picker'), `${s} -> random-picker`);
    }
    for (const s of ['og-image-generator', 'mockup-postingan']) {
      assert.ok(tautan('screenshot-mockup').has(s), `screenshot-mockup -> ${s}`);
      assert.ok(tautan(s).has('screenshot-mockup'), `${s} -> screenshot-mockup`);
    }
    assert.ok(tautan('qr-code-generator').has('og-image-generator'));
    assert.ok(tautan('og-image-generator').has('qr-code-generator'));
    assert.ok(tautan('meme-generator').has('screenshot-mockup'));
  });

test('dist ACAK-7: nol tautan mati seluruh dist, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist ACAK-7 belum dibangun' }, () => {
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

    const beranda = readFileSync(join(DIST, 'index.html'), 'utf8');
    const katalog = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    assert.ok(!beranda.includes('.wasm'), 'beranda 0 wasm');
    assert.ok(!katalog.includes('.wasm'), 'katalog kategori 0 wasm');
    assert.ok(!beranda.includes('anton-latin'), 'beranda tanpa font Anton');
    for (const slug of TOOLS) {
      const html = halaman(slug);
      assert.ok(!html.includes('.wasm'), `${slug} tanpa wasm`);
      const chunks = [...new Set(
        [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)].map((m) => m[1]))];
      let chunkTool = null;
      for (const c of chunks) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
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
