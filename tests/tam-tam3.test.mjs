// Tes Sprint TAM-3 (Fase 6 tambahan kategori lama):
// keterbacaan-teks spec §5.5.2 + teks-tulisan-tangan §5.4.2 +
// font-subset §5.4.1 (252/18/271/272, census 786). Unit:
// penghitung suku kata Indonesia korpus berlabel, skor
// indikator relatif + teks pendek, tata letak/paginasi tulisan
// tangan + cakupan glyph OFL (U7), subset fixture font OFL
// existing (opentype.js 2.0.2 + wawoff2 2.0.1). Registry
// keywords=tags FAQ 5, gradien D-11/glyph, CROSS_LINKS dua
// arah, pencarian dua jalur, dist aritmetika/FAQ
// tampil=schema/nol tautan mati/chunk lazy/CSP/lisensi.
// Smoke CDP: tam-tam3-smoke.mjs. Safari/Firefox/perangkat
// nyata UNVERIFIED headless; rumus keterbacaan UNVERIFIED
// sebagai standar (U6) — yang dikunci komponennya.
// Jalankan: node --test tests/tam-tam3.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  hitungSukuKata, pisahKalimat, analisisKeterbacaan,
  laporanKeterbacaan, CONTOH_KETERBACAAN,
} from '../src/lib/tambahan-pipeline/keterbacaan.ts';
import {
  GAYA_TULISAN, karakterTakDidukung, tataLetak, CONTOH_TULISAN,
} from '../src/lib/tambahan-pipeline/tulisan-tangan.ts';
import {
  PRESET_SUBSET, deteksiFormatFont, karakterUnik, unicodeRange,
  snippetFontFace, namaBerkasHasil,
} from '../src/lib/tambahan-pipeline/font-subset.ts';
import { muatFont, buatHasil }
  from '../src/lib/tambahan-pipeline/font-engine.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Keterbacaan: korpus suku kata berlabel ----------
test('suku kata Indonesia: korpus berlabel (diftong, hiatus, kluster)', () => {
  const korpus = {
    teks: 1, dan: 1, struktur: 2, sekolah: 3, membaca: 3,
    keterbacaan: 5, pemberdayaan: 5, masyarakat: 4, Indonesia: 5,
    pandai: 2, sungai: 2, kalau: 2, saudara: 3, kaidah: 2,
    main: 2, daun: 2, baik: 2, air: 2, naik: 2,
    dia: 2, buat: 2, keadaan: 4, keuangan: 4, teori: 3,
    keluarga: 4, biasa: 3, semua: 3, juara: 3, puisi: 3,
    koordinasi: 5, evaluasi: 5, transparan: 3, bertanggungjawab: 5,
    KTP: 1, '': 0,
  };
  for (const [kata, harap] of Object.entries(korpus)) {
    assert.equal(hitungSukuKata(kata), harap, `suku kata "${kata}"`);
  }
});

test('keterbacaan: contoh, skor relatif, sorotan, teks pendek jujur', () => {
  const h = analisisKeterbacaan(CONTOH_KETERBACAAN);
  assert.equal(h.cukup, true);
  assert.ok(h.skor >= 0 && h.skor <= 100);
  assert.ok(h.kalimat.some((k) => k.tingkat === 'sulit'),
    'paragraf berat contoh tersorot sulit');
  assert.ok(h.kalimat.some((k) => k.tingkat === 'mudah'));
  assert.ok(h.kataSulit.some((k) => k.kata === 'pemberdayaan'));
  assert.ok(h.saran.some((s) => /terpanjang/.test(s)));
  const laporan = laporanKeterbacaan(h, true);
  assert.match(laporan, /bukan standar resmi/);
  assert.match(laporan, /Flesch Inggris tidak dipakai/);

  const pendek = analisisKeterbacaan('Halo dunia. Ini pendek.');
  assert.equal(pendek.cukup, false);
  assert.equal(pendek.skor, null, 'teks pendek tanpa angka palsu');
  assert.match(pendek.saran[0], /minimal 30 kata/);

  const mudah = analisisKeterbacaan(
    'Anak itu bermain bola. Ia tertawa riang. Ibu memanggilnya pulang. '
    + 'Mereka makan bersama. Ayah bercerita lucu. Semua merasa senang. '
    + 'Malam tiba dengan tenang. Anak itu tidur nyenyak sekali. Besok pagi ia bangun segar.');
  const sulit = analisisKeterbacaan(
    'Pelaksanaan pemberdayaan masyarakat berkelanjutan memerlukan perencanaan '
    + 'komprehensif dan koordinasi antarpemangku kepentingan. Mekanisme '
    + 'pemantauan evaluasi terstruktur mempertanggungjawabkan kebermanfaatan '
    + 'penyelenggaraan kegiatan tersebut secara transparan. Pertanggungjawaban '
    + 'keberlanjutan program memerlukan keterlibatan menyeluruh seluruh pihak.');
  assert.ok(mudah.skor > sulit.skor,
    `teks mudah ${mudah.skor} > teks sulit ${sulit.skor}`);
  assert.deepEqual(pisahKalimat('Dr. Sari datang. Ia membawa berkas no. 5. Selesai!'),
    ['Dr. Sari datang.', 'Ia membawa berkas no. 5.', 'Selesai!']);
});

// ---------- Tulisan tangan ----------
test('tulisan tangan: tata letak deterministik, paginasi, cakupan glyph', () => {
  const opsi = {
    lebarIsi: 300, barisPerHalaman: 3, jarakBaris: 60,
    ukur: (k) => k.length * 18, spasi: 12,
  };
  const a = tataLetak(CONTOH_TULISAN, opsi);
  const b = tataLetak(CONTOH_TULISAN, opsi);
  assert.deepEqual(a, b, 'variasi deterministik dari seed teks');
  assert.ok(a.length >= 2, 'teks contoh terpaginasi pada baris sempit');
  for (const hal of a) assert.ok(hal.baris.length <= 3);
  const kataPertama = a[0].baris.flatMap((x) => x.kata)[0];
  assert.equal(kataPertama.kata, 'Selamat');
  assert.ok(Math.abs(kataPertama.rotasi) <= 0.02, 'rotasi halus terbatas');
  assert.deepEqual(karakterTakDidukung('Halo é — “dunia”'), []);
  assert.deepEqual(karakterTakDidukung('Halo 世界 😀'), ['世', '界', '😀']);
  assert.equal(GAYA_TULISAN.length, 3);
  for (const g of GAYA_TULISAN) {
    assert.ok(existsSync(join(root, 'public', g.file)), g.file);
    assert.ok(existsSync(join(root, 'public', g.lisensi)), g.lisensi);
  }
});

// ---------- Font subset ----------
test('font-subset: format magic, preset, snippet, nama berkas', () => {
  assert.equal(deteksiFormatFont(new Uint8Array([0x77, 0x4f, 0x46, 0x32])), 'woff2');
  assert.equal(deteksiFormatFont(new Uint8Array([0x77, 0x4f, 0x46, 0x46])), 'woff');
  assert.equal(deteksiFormatFont(new Uint8Array([...'OTTO'].map((c) => c.charCodeAt(0)))), 'otf');
  assert.equal(deteksiFormatFont(new Uint8Array([0, 1, 0, 0])), 'ttf');
  assert.equal(deteksiFormatFont(new Uint8Array([...'ttcf'].map((c) => c.charCodeAt(0)))), 'ttc');
  assert.equal(deteksiFormatFont(new Uint8Array([1, 2, 3, 4])), 'tidak-dikenal');
  const indo = PRESET_SUBSET.find((p) => p.id === 'indonesia');
  for (const c of 'abcXYZ019éè—“”') assert.ok(indo.karakter.includes(c), c);
  assert.equal(unicodeRange([' ', 'A', 'B', 'C', 'a']), 'U+0020, U+0041-0043, U+0061');
  const snippet = snippetFontFace('Caveat', 'caveat-subset.woff2', 'woff2', ['A', 'B']);
  assert.match(snippet, /@font-face/);
  assert.match(snippet, /unicode-range: U\+0041-0042;/);
  assert.equal(namaBerkasHasil('Font Saya!.ttf', 'woff2', true), 'Font-Saya-subset.woff2');
});

test('font-subset: subset fixture OFL existing + konversi + tolak rusak', async () => {
  const bytes = new Uint8Array(
    readFileSync(join(root, 'public/fonts/caveat-600-latin.woff2')));
  const font = await muatFont(bytes);
  assert.equal(font.format, 'woff2');
  assert.match(font.nama, /Caveat/);
  assert.equal(font.punyaGlyph('A'), true);
  assert.equal(font.punyaGlyph('Ω'), false, 'glyph hilang terdeteksi');
  const karakter = karakterUnik(
    ' ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?');
  const woff2 = await buatHasil(font, karakter, 'woff2');
  assert.equal(Buffer.from(woff2.slice(0, 4)).toString(), 'wOF2');
  assert.ok(woff2.length < bytes.length,
    `subset ${woff2.length} < asli ${bytes.length}`);
  const ulang = await muatFont(woff2);
  assert.equal(ulang.punyaGlyph('Z'), true);
  assert.equal(ulang.punyaGlyph('é'), false, 'glyph di luar subset benar-benar hilang');
  const otf = await buatHasil(font, karakter, 'otf');
  assert.equal(Buffer.from(otf.slice(0, 4)).toString(), 'OTTO');
  const ttf = await buatHasil(font, null, 'ttf');
  assert.ok(ttf.length > bytes.length, 'WOFF2 -> TTF dekompresi');
  await assert.rejects(() => muatFont(new Uint8Array([1, 2, 3, 4, 5])),
    /bukan font/);
  await assert.rejects(
    () => muatFont(new Uint8Array([...'ttcf', 0, 1, 0, 0].map(
      (c) => typeof c === 'string' ? c.charCodeAt(0) : c))),
    /TTC/);
  // Cakupan glyph Indonesia 3 font OFL (probe U7 dikunci tes).
  const cakupan = [...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'
    + '0123456789àáâäèéêëìíîïòóôöùúûüýÿñçÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜÝÑÇ.,!?;:\'"()—–“”‘’…•€'];
  for (const g of GAYA_TULISAN) {
    const f = await muatFont(new Uint8Array(
      readFileSync(join(root, 'public', g.file))));
    assert.deepEqual(cakupan.filter((c) => !f.punyaGlyph(c)), [],
      `${g.family} cakupan Indonesia lengkap`);
  }
  const pkg = readJson('package.json');
  assert.equal(pkg.dependencies['opentype.js'], '2.0.2', 'pin eksplisit D-9');
  assert.equal(pkg.dependencies.wawoff2, '2.0.1', 'pin eksplisit D-9');
  assert.ok(!('fontkit' in pkg.dependencies), 'fontkit tidak diperlukan (probe)');
  for (const lisensi of ['public/licenses/opentype-js-MIT.txt',
    'public/licenses/wawoff2-MIT.txt']) {
    assert.match(readFileSync(join(root, lisensi), 'utf8'), /MIT|Permission is hereby granted/);
  }
});

// ---------- Registry ----------
const HARAP = {
  'keterbacaan-teks': {
    kategori: 'Manipulasi Teks & Penulisan',
    seo: 'Cek Keterbacaan Teks Bahasa Indonesia Online',
    kw: ['keterbacaan teks', 'readability bahasa indonesia', 'cek skor baca',
      'kalimat efektif', 'analisis teks'],
    faq: [/Rumus apa/, /disimpan/, /Untuk siapa/, /standar keterbacaan resmi/,
      /teks pendek/],
  },
  'teks-tulisan-tangan': {
    kategori: 'Desain, CSS, Warna & SVG',
    seo: 'Teks Jadi Tulisan Tangan — di Kertas Bergaris Online',
    kw: ['text to handwriting', 'tulisan tangan online', 'buat tulisan tangan',
      'teks ke tulisan tangan', 'handwriting generator'],
    faq: [/disimpan/, /dicetak A4/, /Gaya tulisan/, /tulisan tangan saya sendiri/,
      /miring dan naik-turun/],
  },
  'font-subset': {
    kategori: 'Desain, CSS, Warna & SVG',
    seo: 'Font Subset & Konverter — TTF ke WOFF2 Lebih Ringan',
    kw: ['font subset online', 'ttf ke woff2', 'convert font',
      'woff2 converter', 'perkecil font web'],
    faq: [/diunggah/, /Format apa saja/, /merusak font/, /Glyph apa/,
      /boleh men-subset/],
  },
};
test('registry TAM-3: 246/18, keywords=tags, FAQ 5, meta, kategori rumah', () => {
  for (const [slug, h] of Object.entries(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, h.kategori, slug);
    assert.equal(t.compiler, 'js');
    assert.equal(t.component, slug);
    assert.equal(t.wasm, '');
    assert.equal(t.seoTitle, h.seo);
    assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
    for (const k of h.kw) assert.ok(t.keywords.includes(k), `keyword spec ${slug}: ${k}`);
    assert.equal(t.faq.length, 5);
    h.faq.forEach((pola, i) => assert.match(`${t.faq[i].q} ${t.faq[i].a}`, pola, `FAQ ${slug} ${i}`));
    assert.ok(t.howTo.length >= 3);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Manipulasi Teks & Penulisan'), jumlahToolKategori('Manipulasi Teks & Penulisan'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Manipulasi Teks & Penulisan') >= 17,
    'kategori tidak menyusut dari 17 tool saat sprint ini');
  assert.equal(cats.get('Desain, CSS, Warna & SVG'), jumlahToolKategori('Desain, CSS, Warna & SVG'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Desain, CSS, Warna & SVG') >= 17,
    'kategori tidak menyusut dari 17 tool saat sprint ini');
});

test('gradien D-11 + glyph + CROSS_LINKS dua arah TAM-3', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['keterbacaan-teks', '#14b8a6>#047857', '#047857>#14b8a6'],
    ['teks-tulisan-tangan', '#ec4899>#be123c', '#be123c>#ec4899'],
    ['font-subset', '#c026d3>#6b21a8', '#6b21a8>#c026d3'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  assert.match(cats, /\{n\} tool gratis untuk teks/);
  assert.match(cats, /\{n\} tool gratis untuk desain/);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of Object.keys(HARAP)) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  for (const [slug, komp] of [['keterbacaan-teks', 'KeterbacaanTeksTool'],
    ['teks-tulisan-tangan', 'TeksTulisanTanganTool'],
    ['font-subset', 'FontSubsetTool']]) {
    assert.ok(slugPage.includes(`'${slug}': '${komp}.astro'`), `map ${slug}`);
  }
  const tautan = (slug) => {
    const m = slugPage.match(new RegExp(`  '${slug}': \\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1]) : [];
  };
  const pasangan = [
    ['keterbacaan-teks', 'bionic-reading'], ['keterbacaan-teks', 'word-counter'],
    ['keterbacaan-teks', 'find-and-replace'], ['keterbacaan-teks', 'slug-generator'],
    ['teks-tulisan-tangan', 'font-subset'], ['teks-tulisan-tangan', 'twibbon'],
    ['teks-tulisan-tangan', 'meme-generator'], ['teks-tulisan-tangan', 'case-converter'],
    ['teks-tulisan-tangan', 'tanda-tangan'],
    ['font-subset', 'fluid-typography-calculator'], ['font-subset', 'svg-optimizer'],
    ['font-subset', 'css-gradient-generator'], ['font-subset', 'og-image-generator'],
  ];
  for (const [a, b] of pasangan) {
    assert.ok(tautan(a).includes(b), `${a} -> ${b}`);
    assert.ok(tautan(b).includes(a), `${b} -> ${a} (tautan balik)`);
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
  ['keterbacaan', 'keterbacaan-teks'], ['cek keterbacaan', 'keterbacaan-teks'],
  ['skor baca', 'keterbacaan-teks'], ['kalimat efektif', 'keterbacaan-teks'],
  ['tulisan tangan', 'teks-tulisan-tangan'],
  ['text to handwriting', 'teks-tulisan-tangan'],
  ['buat tulisan tangan', 'teks-tulisan-tangan'],
  ['font subset', 'font-subset'], ['ttf ke woff2', 'font-subset'],
  ['woff2 converter', 'font-subset'], ['perkecil font', 'font-subset'],
];
test('pencarian palet TAM-3: posisi 0 kueri representatif', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm TAM-3: posisi 0 kueri representatif', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam3-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest.search));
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
const hasDist = Object.keys(HARAP)
  .every((slug) => existsSync(join(DIST, `tools/${slug}/index.html`)));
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

test('dist TAM-3: aritmetika 271 sitemap / 272 halaman, llms, kategori',
  { skip: !hasDist && 'dist TAM-3 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
    }
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
    }
    assert.match(llms, regexJumlahAlat());
    for (const [kat, slug] of [
      ['manipulasi-teks-penulisan', 'keterbacaan-teks'],
      ['desain-css-warna-svg', 'teks-tulisan-tangan'],
      ['desain-css-warna-svg', 'font-subset']]) {
      const html = readFileSync(join(DIST, `kategori/${kat}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `kategori ${kat} memuat ${slug}`);
    }
    for (const lisensi of ['licenses/opentype-js-MIT.txt',
      'licenses/wawoff2-MIT.txt']) {
      assert.ok(existsSync(join(DIST, lisensi)), lisensi);
    }
  });

test('dist TAM-3: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist TAM-3 belum dibangun' }, () => {
    for (const slug of Object.keys(HARAP)) {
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
    const pasangan = {
      'keterbacaan-teks': ['bionic-reading', 'word-counter'],
      'teks-tulisan-tangan': ['font-subset', 'tanda-tangan'],
      'font-subset': ['fluid-typography-calculator', 'teks-tulisan-tangan'],
    };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['word-counter', 'keterbacaan-teks'],
      ['bionic-reading', 'keterbacaan-teks'],
      ['tanda-tangan', 'teks-tulisan-tangan'],
      ['fluid-typography-calculator', 'font-subset']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
    const fsHtml = readFileSync(join(DIST, 'tools/font-subset/index.html'), 'utf8');
    assert.ok(fsHtml.includes('/licenses/opentype-js-MIT.txt'));
    assert.ok(fsHtml.includes('/licenses/wawoff2-MIT.txt'));
    assert.ok(fsHtml.includes('Engine &amp; lisensi') || fsHtml.includes('Engine & lisensi'));
  });

test('dist TAM-3: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist TAM-3 belum dibangun' }, () => {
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
      'keterbacaan-teks': ['laporan-keterbacaan.txt'],
      'teks-tulisan-tangan': ['tulisan-tangan-halaman-'],
      'font-subset': ['Menghitung hasil'],
    };
    const chunkEngine = [];
    for (const slug of Object.keys(HARAP)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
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
      for (const halaman of ['index.html',
        'kategori/manipulasi-teks-penulisan/index.html',
        'kategori/desain-css-warna-svg/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
        assert.ok(!h.includes('caveat-600'), `${halaman} tanpa font tulisan tangan`);
      }
    }
    // Chunk engine font (opentype/wawoff2) hanya dirujuk halaman
    // font-subset (dinamis), tidak di beranda/katalog/halaman lain.
    const semuaChunk = readdirSync(join(DIST, '_astro'))
      .filter((f) => f.endsWith('.js'));
    for (const c of semuaChunk) {
      const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
      if (isi.includes('ConvertTTFToWOFF2') || isi.includes('charToGlyphIndex')) {
        chunkEngine.push(c);
        const raw = statSync(join(DIST, '_astro', c)).size;
        console.log(`chunk engine font ${c}: ${raw} B raw / `
          + `${gzipSync(readFileSync(join(DIST, '_astro', c))).length} B gzip`);
        assert.ok(raw < 25 * 1024 * 1024, 'di bawah gerbang 25 MiB');
      }
    }
    assert.ok(chunkEngine.length >= 1, 'chunk opentype terpisah');
    // wawoff2: binding self-host per arah (worker klasik),
    // bukan chunk bundle — runtime terbundle tidak init.
    for (const aset of ['wawoff2/compress_binding.js',
      'wawoff2/decompress_binding.js', 'wawoff2/font-worker.js']) {
      assert.ok(existsSync(join(DIST, aset)), aset);
      const raw = statSync(join(DIST, aset)).size;
      console.log(`aset wawoff2 ${aset}: ${raw} B raw`);
      assert.ok(raw < 25 * 1024 * 1024, 'di bawah gerbang 25 MiB');
    }
    for (const halaman of ['index.html',
      'kategori/desain-css-warna-svg/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('wawoff2'), `${halaman} tanpa wawoff2`);
    }
    for (const halaman of ['index.html', 'tools/keterbacaan-teks/index.html',
      'tools/teks-tulisan-tangan/index.html',
      'kategori/desain-css-warna-svg/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      for (const c of chunkEngine) {
        assert.ok(!h.includes(c), `${halaman} tanpa chunk engine ${c}`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("default-src 'self';"), 'CSP default-src utuh');
  });
