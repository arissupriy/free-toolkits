// Tes Sprint ACAK-6 (Fase 5 Kategori 17): meme-generator
// spec §2.9 + mockup-postingan §2.10 berlabel permanen
// (252/18/271/272, census 756, kategori 10/10). Integritas
// anti-penipuan §1.D.7/delta D-3.3: model mockup selalu
// memuat pil MOCKUP + pita label sebagai lapisan terakhir
// dan TIDAK menerima parameter peniada; grep sumber
// komponen+lib membuktikan tidak ada toggle/parameter
// penghilang label, tidak ada logo platform/lencana
// terverifikasi, meme tanpa pustaka template terkenal.
// Layout teks meme wrap/auto-fit, dimensi ekspor persis,
// registry keywords=tags FAQ 5, gradien D-9/glyph,
// pencarian dua jalur, dist aritmetika/FAQ tampil=schema/
// nol tautan mati/chunk lazy/CSP. Bukti piksel label pada
// PNG hasil unduhan: smoke CDP acak-acak6-smoke.mjs.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan: node --test tests/acak-acak6.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LABEL_MOCKUP, PIL_MOCKUP, RASIO_MEME, RASIO_MOCKUP, STIKER_MEME,
  LATAR_MEME, dimensiMeme, layoutTeksMeme, jepitPosisi, modelMockup,
  jepitTeksMockup, inisialAvatar, formatAngka, geometriLabelMockup,
  MAKS_SISI_MEME, MAKS_TEKS_MOCKUP,
} from '../src/lib/acak-pipeline/meme-mockup.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Meme: dimensi/layout/stiker ----------
test('dimensi ekspor meme persis: rasio tetap + asli dijepit dinyatakan', () => {
  assert.deepEqual(RASIO_MEME.map((r) => r.id), ['asli', '1-1', '4-5', '9-16']);
  assert.deepEqual(dimensiMeme('1-1', { w: 4000, h: 3000 }),
    { w: 1080, h: 1080, diturunkan: false });
  assert.deepEqual(dimensiMeme('4-5'), { w: 1080, h: 1350, diturunkan: false });
  assert.deepEqual(dimensiMeme('9-16'), { w: 1080, h: 1920, diturunkan: false });
  assert.deepEqual(dimensiMeme('asli', { w: 800, h: 600 }),
    { w: 800, h: 600, diturunkan: false });
  const besar = dimensiMeme('asli', { w: 4000, h: 2000 });
  assert.equal(besar.w, MAKS_SISI_MEME);
  assert.equal(besar.h, 800);
  assert.equal(besar.diturunkan, true, 'penurunan skala dinyatakan');
  assert.deepEqual(dimensiMeme('asli', null),
    { w: 1080, h: 1080, diturunkan: false }, 'tanpa gambar latar gradien');
});

test('layout teks meme: huruf besar klasik, wrap, auto-fit minimum terbaca', () => {
  const ukurPada = (s, ukuran) => s.length * ukuran * 0.55;
  const atas = layoutTeksMeme({ teks: 'ketika kode jalan', lebarKanvas: 1080,
    tinggiKanvas: 1080, ukuranPilihan: 96, hurufBesar: true, ukurPada });
  assert.equal(atas.teks, 'KETIKA KODE JALAN');
  assert.equal(atas.meluber, false);
  for (const b of atas.baris) assert.ok(ukurPada(b, atas.ukuran) <= 1080 * 0.92 + 1);
  const bebas = layoutTeksMeme({ teks: 'Teks Bebas', lebarKanvas: 1080,
    tinggiKanvas: 1080, ukuranPilihan: 72, hurufBesar: false, ukurPada });
  assert.equal(bebas.teks, 'Teks Bebas', 'kotak bebas tidak dipaksa huruf besar');
  const panjang = layoutTeksMeme({ teks: 'kata sangat panjang '.repeat(40),
    lebarKanvas: 1080, tinggiKanvas: 1080, ukuranPilihan: 120,
    hurufBesar: true, ukurPada });
  assert.equal(panjang.ukuran, 30, 'berhenti di minimum terbaca');
  assert.equal(panjang.meluber, true, 'meluber dinyatakan');
  assert.deepEqual(jepitPosisi(-1, 2), { x: 0.04, y: 0.96 });
  assert.deepEqual(jepitPosisi(0.5, 0.5), { x: 0.5, y: 0.5 });
  assert.deepEqual(STIKER_MEME.map((s) => s.id),
    ['bintang', 'hati', 'ledakan', 'panah', 'gelembung']);
  assert.ok(LATAR_MEME.length >= 4);
});

// ---------- Mockup: watermark permanen di model ----------
const ISI = { nama: 'Nama Kamu', handle: '@namakamu', teks: 'Contoh postingan',
  suka: 128, komentar: 24, bagikan: 9, tema: 'terang', rasioId: '1-1',
  adaFoto: false, adaAvatar: false };

test('model mockup: pil + pita label selalu ada, label lapisan terakhir', () => {
  for (const rasioId of ['1-1', '4-5', '9-16']) {
    for (const tema of ['terang', 'gelap']) {
      for (const adaFoto of [false, true]) {
        const m = modelMockup({ ...ISI, rasioId, tema, adaFoto });
        const jenis = m.lapisan.map((l) => l.jenis);
        assert.ok(jenis.includes('pil-mockup'), 'pil MOCKUP di bingkai');
        assert.equal(jenis[jenis.length - 1], 'label-mockup',
          'label lapisan terakhir (digambar paling atas)');
        assert.equal(m.lapisan.find((l) => l.jenis === 'pil-mockup').teks, PIL_MOCKUP);
        assert.equal(m.lapisan[m.lapisan.length - 1].teks, LABEL_MOCKUP);
        assert.equal(LABEL_MOCKUP, 'MOCKUP — contoh tampilan');
      }
    }
  }
  assert.deepEqual(RASIO_MOCKUP.map((r) => [r.w, r.h]),
    [[1080, 1080], [1080, 1350], [1080, 1920]]);
  const g = geometriLabelMockup(1080, 1080);
  assert.equal(g.x, 0); assert.equal(g.w, 1080, 'pita selebar penuh');
  assert.equal(g.y + g.h, 1080, 'pita menempel bawah gambar hasil');
  assert.ok(g.h >= 56 && g.ukuranFont >= 26, 'label terbaca di hasil');
});

test('model mockup tidak punya parameter peniada label (integritas)', () => {
  // Bahkan bila pemanggil menyelundupkan flag, model tetap berlabel.
  const m = modelMockup({ ...ISI, watermark: false, label: false,
    tampilkanLabel: false, bersih: true });
  assert.equal(m.lapisan[m.lapisan.length - 1].jenis, 'label-mockup');
  assert.ok(m.lapisan.some((l) => l.jenis === 'pil-mockup'));
  const lib = readFileSync(join(root, 'src/lib/acak-pipeline/meme-mockup.ts'), 'utf8');
  const komp = readFileSync(
    join(root, 'src/components/tools/MockupPostinganTool.astro'), 'utf8');
  for (const [nama, sumber] of [['lib', lib], ['komponen', komp]]) {
    assert.ok(!/(watermark|label|mockup)\w*\s*[:=]\s*(false|true)/i.test(sumber),
      `${nama}: tidak ada flag saklar label`);
    assert.ok(!/data-mp-(label|watermark)/.test(sumber),
      `${nama}: tidak ada kontrol UI label`);
    assert.ok(!/(sembunyikan|matikan|nonaktifkan|toggle)\w*\s*(label|watermark|mockup)/i
      .test(sumber), `${nama}: tidak ada jalur mematikan label`);
  }
  // Satu jalur gambar pratinjau=ekspor, label digambar tanpa syarat.
  assert.equal([...komp.matchAll(/gambarKe\(/g)].length, 3,
    'definisi + pratinjau + ekspor, jalur yang sama');
  assert.ok(komp.includes('c.fillText(lib(LABEL_MOCKUP)'), 'pita label digambar (lib = terjemahan EN label yang sama)');
  assert.ok(komp.includes('c.fillText(PIL_MOCKUP'), 'pil digambar');
  assert.ok(!/if\s*\([^)]*\)\s*\{?\s*c\.fillText\(lib\(LABEL_MOCKUP\)/.test(komp),
    'label tidak di dalam syarat');
});

test('mockup generik: tanpa logo platform/lencana, identitas fiktif, jepit teks', () => {
  const komp = readFileSync(
    join(root, 'src/components/tools/MockupPostinganTool.astro'), 'utf8');
  for (const pola of ['tanpa logo platform', 'tanpa lencana terverifikasi',
    'bukan fake-chat', '@namakamu', 'Untuk presentasi & portofolio',
    'tidak disalahgunakan sebagai bukti postingan asli',
    'mengurangi, bukan menghilangkan', '/tools/screenshot-mockup/',
    'membingkai screenshot yang sudah ada', 'menyusun contoh postingan generik',
    'data-mp-unduh-png', 'Unduh PNG berlabel', 'pastikanFont', ':global']) {
    assert.ok(komp.includes(pola), `mockup memuat ${pola}`);
  }
  assert.ok(!komp.includes('fetch('), 'mockup tanpa fetch');
  const m = modelMockup({ ...ISI, handle: '  @Nama Kamu ' });
  assert.equal(m.handleTampil, '@NamaKamu');
  assert.equal(modelMockup({ ...ISI, handle: '' }).handleTampil, '@namakamu');
  assert.equal(inisialAvatar('Nama Kamu'), 'NK');
  assert.equal(inisialAvatar(''), 'NK');
  assert.equal(formatAngka(950), '950');
  assert.equal(formatAngka(1250), '1,3 rb');
  assert.equal(formatAngka(2_400_000), '2,4 jt');
  const panjang = jepitTeksMockup('a'.repeat(MAKS_TEKS_MOCKUP + 50));
  assert.equal(panjang.dijepit, true);
  assert.ok(panjang.teks.endsWith('…'));
  assert.equal(jepitTeksMockup('singkat').dijepit, false);
});

test('meme: tanpa pustaka template terkenal, gambar pengguna + buatan sendiri', () => {
  const komp = readFileSync(join(root, 'src/components/tools/MemeTool.astro'), 'utf8');
  for (const pola of ['tanpa pustaka template meme terkenal',
    'karya berhak cipta', 'data-mm-gambar', 'data-mm-atas', 'data-mm-bawah',
    'data-mm-tambah-bebas', 'data-mm-stiker', 'data-mm-rasio',
    'data-mm-outline', 'data-mm-unduh-png', 'data-mm-unduh-jpg',
    'data-mm-salin', 'data-mm-nudge', 'data-mm-sunting', 'strokeText',
    'pastikanFont', 'anton-latin.woff2', 'tanpa watermark',
    '/tools/mockup-postingan/', '/tools/screenshot-mockup/',
    '/tools/og-image-generator/', ':global']) {
    assert.ok(komp.includes(pola), `meme memuat ${pola}`);
  }
  assert.ok(!komp.includes('fetch('), 'meme tanpa fetch');
  assert.ok(!/https:\/\/(fonts|cdn)/.test(komp), 'meme tanpa CDN font');
  assert.ok(!/\b(drake|distracted boyfriend|doge|pepe|wojak|chad)\b/i.test(
    komp.replace(/tanpa pustaka template meme terkenal/g, '')),
    'tidak ada nama template meme terkenal');
});

// ---------- Registry ----------
test('registry ACAK-6: 232/18, kategori 10/10, keywords=tags, FAQ 5, meta', () => {
  const harap = {
    'meme-generator': {
      seo: 'Meme Generator Online — Buat Meme dari Gambarmu Sendiri',
      kw: ['meme generator', 'buat meme', 'meme online', 'kreator', 'sosmed', 'hiburan'],
      faq: [/watermark/, /gambar sendiri/, /diunggah/, /Instagram/, /outline/],
    },
    'mockup-postingan': {
      seo: 'Mockup Postingan Sosmed Berlabel — untuk Presentasi & Portofolio',
      kw: ['mockup postingan', 'mockup sosmed', 'contoh postingan',
        'mockup instagram', 'kreator', 'desainer', 'umkm', 'presentasi'],
      faq: [/watermark bisa dihapus/, /meniru akun/, /Untuk apa/, /diunggah/, /Ukuran/],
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
  // Kata fake/palsu tidak di title/keywords mockup (spec §2.10).
  const mock = registry.find((x) => x.slug === 'mockup-postingan');
  assert.ok(!/fake|palsu/i.test(`${mock.title} ${mock.seoTitle} ${mock.keywords.join(' ')}`));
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
    ['meme-generator', '#f97316>#a21caf', '#a21caf>#f97316'],
    ['mockup-postingan', '#9d174d>#f97316', '#f97316>#9d174d'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['meme-generator', 'mockup-postingan']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'meme-generator': 'MemeTool.astro'"));
  assert.ok(slugPage.includes("'mockup-postingan': 'MockupPostinganTool.astro'"));
  assert.match(slugPage,
    /'meme-generator': \[[^\]]*'mockup-postingan'[^\]]*'og-image-generator'[^\]]*'screenshot-mockup'/);
  assert.match(slugPage,
    /'mockup-postingan': \[[^\]]*'screenshot-mockup'[^\]]*'og-image-generator'[^\]]*'meme-generator'/);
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
  ['meme generator', 'meme-generator'],
  ['buat meme', 'meme-generator'],
  ['meme online', 'meme-generator'],
  ['mockup postingan', 'mockup-postingan'],
  ['mockup sosmed', 'mockup-postingan'],
  ['contoh postingan', 'mockup-postingan'],
  ['mockup instagram', 'mockup-postingan'],
];
test('pencarian palet ACAK-6: posisi 0 kueri meme+mockup', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ACAK-6: posisi 0 kueri meme+mockup', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak6-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/meme-generator/index.html'))
  && existsSync(join(DIST, 'tools/mockup-postingan/index.html'));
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

test('dist ACAK-6: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist meme/mockup belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/meme-generator/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/mockup-postingan/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/meme-generator/'));
    assert.ok(llms.includes('/tools/mockup-postingan/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu',
      'truth-or-dare', 'bingo-generator', 'bracket-turnamen',
      'og-image-generator', 'kode-ke-gambar', 'meme-generator',
      'mockup-postingan']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist ACAK-6: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist meme/mockup belum dibangun' }, () => {
    for (const slug of ['meme-generator', 'mockup-postingan']) {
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
    const meme = readFileSync(join(DIST, 'tools/meme-generator/index.html'), 'utf8');
    const mock = readFileSync(join(DIST, 'tools/mockup-postingan/index.html'), 'utf8');
    for (const slug of ['mockup-postingan', 'og-image-generator', 'screenshot-mockup']) {
      assert.ok(meme.includes(`/tools/${slug}/`), `meme -> ${slug}`);
    }
    for (const slug of ['screenshot-mockup', 'og-image-generator', 'meme-generator']) {
      assert.ok(mock.includes(`/tools/${slug}/`), `mockup -> ${slug}`);
    }
    assert.ok(mock.includes('MOCKUP — contoh tampilan'), 'label tampil di halaman');
    assert.ok(meme.includes('tanpa pustaka template meme terkenal'));
  });

test('dist ACAK-6: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist meme/mockup belum dibangun' }, () => {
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
      'meme-generator': ['tanpa watermark, font', 'Kotak teks bebas'],
      'mockup-postingan': ['terbakar permanen', 'Unduh PNG berlabel'],
    };
    for (const slug of ['meme-generator', 'mockup-postingan']) {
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
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("font-src 'self' data:"),
      "CSP font-src 'self' utuh");
  });
