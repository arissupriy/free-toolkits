// Tes Sprint PER-2 (Kategori 16 Tes Perangkat & Ketik):
// fondasi src/lib/perangkat/ (kartu hasil, riwayat lokal,
// probe) + shell kategori + tes-keyboard spec §2.1.
// Logika murni layout/pemetaan code/chatter/heatmap/riwayat/
// model kartu, registry keywords=tags FAQ 5, gradien/glyph,
// pencarian dua jalur, dan (bila dist ada) aritmetika
// 252/18/271/272, FAQ tampil=schema, nol tautan mati, chunk
// lazy, beranda/katalog 0 wasm/0 chunk kategori, CSP utuh.
// Jalankan: node --test tests/perangkat-per2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LAYOUTS, LAYOUT_IDS, AMBANG_CHATTER_MS, daftarTombol,
  totalTeruji, buatSesiKeyboard, tekanTombol, lepasTombol,
  ringkasanSesi, levelHeatmap, labelTombol,
} from '../src/lib/perangkat/keyboard.ts';
import {
  MAKS_RIWAYAT, kunciRiwayat, tambahRiwayat, normalisasiRiwayat,
  bacaRiwayat, simpanRiwayat, hapusRiwayat,
} from '../src/lib/perangkat/riwayat.ts';
import {
  KARTU_W, KARTU_H, buatModelKartu, teksRingkasan, namaBerkasKartu,
} from '../src/lib/perangkat/kartu.ts';
import { sentuhUtama, LABEL_LOKAL } from '../src/lib/perangkat/probe.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Layout keyboard ----------
test('layout Full/TKL/60/Laptop: lebar baris konsisten, code unik', () => {
  assert.deepEqual([...LAYOUT_IDS], ['full', 'tkl', 'enampuluh', 'laptop']);
  const lebarHarap = { full: 23, tkl: 18.5, enampuluh: 15, laptop: 15 };
  for (const id of LAYOUT_IDS) {
    const layout = LAYOUTS[id];
    for (const baris of layout.baris) {
      const lebar = baris.reduce((n, t) => n + t.w, 0);
      assert.equal(lebar, lebarHarap[id], `${id} baris lebar ${lebar}`);
    }
    const codes = daftarTombol(layout).map((t) => t.code);
    assert.equal(new Set(codes).size, codes.length, `${id} code unik`);
  }
});

test('total teruji mengecualikan tombol OS/firmware', () => {
  assert.equal(totalTeruji(LAYOUTS.full), 101);
  assert.equal(totalTeruji(LAYOUTS.tkl), 84);
  assert.equal(totalTeruji(LAYOUTS.enampuluh), 58);
  assert.equal(totalTeruji(LAYOUTS.laptop), 77);
  const os = daftarTombol(LAYOUTS.full).filter((t) => t.os).map((t) => t.code);
  assert.deepEqual(os.sort(), ['ContextMenu', 'MetaLeft', 'MetaRight']);
  assert.equal(labelTombol(LAYOUTS.full, 'KeyA'), 'A');
  assert.equal(labelTombol(LAYOUTS.full, 'KodeAneh123'), 'KodeAneh123',
    'code tak terpetakan tampil mentah (U3)');
});

// ---------- Sesi: tekan/lepas/ringkasan ----------
test('tekan menyalakan + menghitung, repeat tidak menambah hitungan', () => {
  let s = buatSesiKeyboard('full');
  let r = tekanTombol(s, 'KeyA', 1000); s = r.sesi;
  assert.deepEqual([r.baru, r.terpetakan, r.chatter], [true, true, false]);
  assert.equal(s.hitungan.KeyA, 1);
  assert.deepEqual(s.ditahan, ['KeyA']);
  r = tekanTombol(s, 'KeyA', 1100, { repeat: true }); s = r.sesi;
  assert.equal(s.hitungan.KeyA, 1, 'repeat tahan bukan tekan ulang');
  s = lepasTombol(s, 'KeyA', 1200);
  assert.deepEqual(s.ditahan, []);
  r = tekanTombol(s, 'KeyA', 1500); s = r.sesi;
  assert.deepEqual([r.baru, s.hitungan.KeyA], [false, 2]);
  const ring = ringkasanSesi(s);
  assert.deepEqual([ring.teruji, ring.total, ring.totalTekan], [1, 101, 2]);
  assert.equal(ring.belum.length, 100);
  assert.ok(!ring.belum.includes('KeyA'));
});

test('tekan bersamaan terbaca: maks simultan tercatat (indikasi NKRO)', () => {
  let s = buatSesiKeyboard('tkl');
  for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) {
    s = tekanTombol(s, c, 1000).sesi;
  }
  assert.equal(ringkasanSesi(s).maksBersamaan, 5);
  s = lepasTombol(s, 'KeyW', 1100);
  s = tekanTombol(s, 'Space', 1150).sesi;
  assert.equal(ringkasanSesi(s).maksBersamaan, 5, 'maks tidak turun');
});

test('code tak terpetakan dicatat mentah, tidak masuk teruji', () => {
  let s = buatSesiKeyboard('enampuluh');
  const r = tekanTombol(s, 'MediaPlayPause', 1000); s = r.sesi;
  assert.equal(r.terpetakan, false);
  assert.deepEqual(s.takTerpetakan, ['MediaPlayPause']);
  assert.equal(ringkasanSesi(s).teruji, 0);
  // Tombol di layout lain (numpad saat 60%) juga tak terpetakan di sesi ini.
  s = tekanTombol(s, 'Numpad7', 1100).sesi;
  assert.deepEqual(s.takTerpetakan, ['MediaPlayPause', 'Numpad7']);
});

test('dugaan chatter: lepas-tekan < ambang dinyatakan, bukan vonis', () => {
  assert.equal(AMBANG_CHATTER_MS, 30);
  let s = buatSesiKeyboard('full');
  s = tekanTombol(s, 'KeyE', 1000).sesi;
  s = lepasTombol(s, 'KeyE', 1080);
  const cepat = tekanTombol(s, 'KeyE', 1080 + AMBANG_CHATTER_MS - 1);
  assert.equal(cepat.chatter, true);
  s = lepasTombol(cepat.sesi, 'KeyE', 1200);
  const wajar = tekanTombol(s, 'KeyE', 1200 + AMBANG_CHATTER_MS + 70);
  assert.equal(wajar.chatter, false, 'tekan ulang manusiawi bukan chatter');
  const ring = ringkasanSesi(wajar.sesi);
  assert.deepEqual(ring.chatter, [{ code: 'KeyE', label: 'E', jumlah: 1 }]);
});

test('sumber sesi fisik vs sentuh tercatat jujur', () => {
  let s = buatSesiKeyboard('full');
  s = tekanTombol(s, 'KeyA', 1000, { sumber: 'sentuh' }).sesi;
  assert.deepEqual(s.sumber, ['sentuh']);
  s = tekanTombol(s, 'KeyB', 1100).sesi;
  assert.deepEqual(s.sumber, ['sentuh', 'fisik']);
});

test('level heatmap 0..4 menurut frekuensi relatif', () => {
  assert.equal(levelHeatmap(0, 10), 0);
  assert.equal(levelHeatmap(1, 10), 1);
  assert.equal(levelHeatmap(5, 10), 2);
  assert.equal(levelHeatmap(8, 10), 3);
  assert.equal(levelHeatmap(10, 10), 4);
  assert.equal(levelHeatmap(3, 0), 0);
});

// ---------- Riwayat lokal ----------
test('riwayat: kunci free.<slug>.history.v1, maks 20, terbaru dulu', () => {
  assert.equal(kunciRiwayat('tes-keyboard'), 'free.tes-keyboard.history.v1');
  assert.equal(MAKS_RIWAYAT, 20);
  let list = [];
  for (let i = 0; i < 25; i++) {
    list = tambahRiwayat(list, { t: 1000 + i, ringkasan: `sesi ${i}` });
  }
  assert.equal(list.length, 20);
  assert.equal(list[0].ringkasan, 'sesi 24');
  assert.equal(list.at(-1).ringkasan, 'sesi 5');
});

test('riwayat: normalisasi membuang entri rusak, storage aman', () => {
  const raw = [
    { t: 5, ringkasan: 'ok', detail: 'Full-size' },
    { t: 'x', ringkasan: 'rusak' },
    null, 'sampah', { t: 6 },
    { t: 7, ringkasan: 'ok2', detail: 42 },
  ];
  assert.deepEqual(normalisasiRiwayat(raw), [
    { t: 5, ringkasan: 'ok', detail: 'Full-size' },
    { t: 7, ringkasan: 'ok2' },
  ]);
  assert.deepEqual(normalisasiRiwayat('bukan array'), []);
  assert.deepEqual(normalisasiRiwayat(null), []);

  const mem = new Map();
  const storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  simpanRiwayat(storage, 'tes-keyboard', [{ t: 1, ringkasan: 'a' }]);
  assert.deepEqual(bacaRiwayat(storage, 'tes-keyboard'),
    [{ t: 1, ringkasan: 'a' }]);
  hapusRiwayat(storage, 'tes-keyboard');
  assert.deepEqual(bacaRiwayat(storage, 'tes-keyboard'), []);
  const rusak = { getItem: () => '{bukan json', setItem() {}, removeItem() {} };
  assert.deepEqual(bacaRiwayat(rusak, 'tes-keyboard'), []);
  const meledak = {
    getItem() { throw new Error('diblokir'); },
    setItem() { throw new Error('penuh'); },
    removeItem() { throw new Error('diblokir'); },
  };
  assert.deepEqual(bacaRiwayat(meledak, 'x'), []);
  simpanRiwayat(meledak, 'x', []); // tidak melempar
  hapusRiwayat(meledak, 'x');
});

// ---------- Kartu hasil ----------
test('model kartu 1200x630, baris maks 4, ringkasan teks + nama berkas', () => {
  assert.deepEqual([KARTU_W, KARTU_H], [1200, 630]);
  const m = buatModelKartu({
    judul: 'Tes Keyboard Online', skor: '87/101',
    subjudul: 'tombol teruji · layout Full-size',
    baris: ['a', 'b', 'c', 'd', 'e'], tanggal: '13 Desember 2026',
  });
  assert.equal(m.baris.length, 4);
  assert.deepEqual(m.gradien, ['#0891b2', '#7c3aed'], 'gradien kategori bawaan');
  const teks = teksRingkasan(m);
  assert.match(teks, /Tes Keyboard Online/);
  assert.match(teks, /87\/101 tombol teruji/);
  assert.match(teks, /arc\.ai\.id/);
  assert.equal(namaBerkasKartu('tes-keyboard', '2026-12-13'),
    'tes-keyboard-2026-12-13.png');
  assert.equal(namaBerkasKartu('Tes Keyboard!', '13/12/2026'),
    'tes-keyboard-13122026.png');
});

// ---------- Probe ----------
test('probe sentuh utama + label lokal', () => {
  assert.equal(sentuhUtama({ coarse: true, fine: false, maxTouchPoints: 5 }), true);
  assert.equal(sentuhUtama({ coarse: true, fine: true, maxTouchPoints: 10 }), false,
    'laptop layar sentuh bukan sentuh-utama');
  assert.equal(sentuhUtama({ coarse: false, fine: true, maxTouchPoints: 0 }), false);
  assert.match(LABEL_LOKAL, /lokal/);
  assert.match(LABEL_LOKAL, /tidak dikirim/);
});

// ---------- Registry + shell kategori ----------
test('registry tes-keyboard spec §2.1: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-keyboard');
  assert.ok(t, 'tes-keyboard terdaftar');
  assert.equal(t.title, 'Tes Keyboard Online');
  assert.equal(t.seoTitle, 'Tes Keyboard Online — Cek Tombol Mati & Nyangkut');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-keyboard');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes keyboard', 'keyboard test', 'cek tombol keyboard',
    'keyboard rusak', 'tes tombol']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /Windows/);
  assert.match(t.faq[4].q, /NKRO/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /menyala/);
  // Aritmetika registry: 239 tool, kategori tepat 8 tool (PER-6).
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Tes Perangkat & Ketik'), jumlahToolKategori('Tes Perangkat & Ketik'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Tes Perangkat & Ketik') >= 10,
    'kategori tidak menyusut dari 10 tool saat sprint ini');
});

test('shell kategori: gradien kategori + tool ter-audit, intro, glyph', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  assert.ok(cats.includes("'Tes Perangkat & Ketik': ['#0891b2', '#7c3aed']"),
    'gradien kategori spec §1.A');
  assert.ok(cats.includes("'tes-keyboard': ['#0891b2', '#2563eb']"),
    'gradien tool delta D-9');
  assert.ok(cats.includes("'Tes Perangkat & Ketik': ["), 'CATEGORY_INTROS ada');
  assert.match(cats, /tes perangkat online/i);
  // Audit tabrakan dua arah terhadap seluruh pasangan terdaftar.
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const target of ['#0891b2>#7c3aed', '#0891b2>#2563eb']) {
    assert.equal(pairs.filter((p) => p === target).length, 1, `${target} sekali`);
    const [a, b] = target.split('>');
    assert.equal(pairs.filter((p) => p === `${b}>${a}`).length, 0,
      `${target} arah balik nol`);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  assert.ok(glyphs.includes("'tes-keyboard':"), 'glyph tes-keyboard');
  const glyph = glyphs.match(/'tes-keyboard': '([^']+)'/)?.[1];
  assert.ok(glyph && glyph.length > 40);
  const semuaGlyph = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)]
    .map((m) => m[2]);
  assert.equal(semuaGlyph.filter((g) => g === glyph).length, 1, 'glyph unik');
});

test('sumber komponen: panggung/heatmap/chatter/kartu/riwayat, tanpa fetch', () => {
  const kb = readFileSync(
    join(root, 'src/components/tools/TesKeyboardTool.astro'), 'utf8');
  for (const pola of ['data-kb-panggung', 'data-kb-layout', 'data-kb-mode',
    'data-kb-reset', 'data-kb-unduh', 'data-kb-salin', 'data-kb-simpan',
    'data-kb-riwayat', 'data-kb-hapus-riwayat', 'data-kb-kartu',
    'KeyboardEvent', 'code', 'keyCode', 'legacy',
    'bukan pengujian keyboard fisik', 'Terbaik dengan keyboard fisik',
    'tidak dapat diuji dari browser', 'tekan bersamaan terbaca',
    'dugaan chatter', 'heuristik', 'Bluetooth',
    'prefers-reduced-motion', ':global',
    '/tools/scratchpad-notes/', '/tools/word-counter/']) {
    assert.ok(kb.includes(pola), `komponen memuat ${pola}`);
  }
  assert.ok(!kb.includes('fetch('), 'tanpa fetch');
  assert.ok(!kb.includes('getUserMedia'), 'tanpa izin perangkat');
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'tes-keyboard': 'TesKeyboardTool.astro'"));
  assert.ok(slugPage.includes(
    "'tes-keyboard': ['typing-test', 'tes-mouse', 'tes-reaksi', 'tes-layar', 'tes-gamepad', 'scratchpad-notes', 'word-counter']"),
    'tautan silang typing-test (PER-3) + mouse/reaksi (PER-4) + layar (PER-5) + gamepad (PER-7) + relevan live');
  assert.match(slugPage, /'scratchpad-notes': \[[^\]]*'tes-keyboard'/,
    'tautan balik scratchpad');
  assert.match(slugPage, /'word-counter': \[[^\]]*'tes-keyboard'/,
    'tautan balik word-counter');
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
  ['tes keyboard', 'tes-keyboard'],
  ['keyboard test', 'tes-keyboard'],
  ['cek tombol keyboard', 'tes-keyboard'],
  ['keyboard rusak', 'tes-keyboard'],
  ['tes tombol', 'tes-keyboard'],
];
test('pencarian palet PER-2: posisi 0 kueri tes keyboard', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-2: posisi 0 kueri tes keyboard', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per2-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/tes-keyboard/index.html'));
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

test('dist PER-2: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist tes-keyboard belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-keyboard/')));
    assert.ok(locs.some((u) => u.endsWith('/kategori/tes-perangkat-ketik/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('## Tes Perangkat & Ketik'));
    assert.ok(llms.includes('/tools/tes-keyboard/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    assert.ok(kat.includes('/tools/tes-keyboard/'));
    assert.match(norm(kat), /tes perangkat online/i);
  });

test('dist PER-2: FAQ tampil = schema = registry, title/meta/H1',
  { skip: !hasDist && 'dist tes-keyboard belum dibangun' }, () => {
    const t = registry.find((x) => x.slug === 'tes-keyboard');
    const html = readFileSync(join(DIST, 'tools/tes-keyboard/index.html'), 'utf8');
    assert.ok(html.includes(
      '<title>Tes Keyboard Online — Cek Tombol Mati &amp; Nyangkut | free-toolkits</title>')
      || html.includes(
        '<title>Tes Keyboard Online — Cek Tombol Mati & Nyangkut | free-toolkits</title>'));
    assert.match(html, /<h1[^>]*>Tes Keyboard Online<\/h1>/);
    const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
      .map((m) => norm(m[1]));
    assert.equal(faqBlok.length, 5);
    const ld = [...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]));
    const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
      .find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, 'FAQPage schema ada');
    assert.equal(faqLd.mainEntity.length, 5);
    t.faq.forEach((f, i) => {
      assert.equal(faqLd.mainEntity[i].name, f.q);
      assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
      assert.ok(faqBlok[i].includes(norm(f.q)), `FAQ tampil q${i}`);
      assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `FAQ tampil a${i}`);
    });
    // Tautan dua arah relevan live tampil.
    assert.ok(html.includes('/tools/scratchpad-notes/'));
    assert.ok(html.includes('/tools/word-counter/'));
    const scratch = readFileSync(join(DIST, 'tools/scratchpad-notes/index.html'), 'utf8');
    assert.ok(scratch.includes('/tools/tes-keyboard/'), 'balik dari scratchpad');
    const wc = readFileSync(join(DIST, 'tools/word-counter/index.html'), 'utf8');
    assert.ok(wc.includes('/tools/tes-keyboard/'), 'balik dari word-counter');
  });

test('dist PER-2: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist tes-keyboard belum dibangun' }, () => {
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

    const html = readFileSync(join(DIST, 'tools/tes-keyboard/index.html'), 'utf8');
    assert.ok(!html.includes('.wasm'), 'halaman keyboard tanpa wasm');
    const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
      .map((m) => m[1]);
    let kbChunk = null;
    for (const c of new Set(chunks)) {
      const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
      if (isi.includes('free.tes-keyboard.history.v1')
        || isi.includes('dugaan chatter')) kbChunk = c;
    }
    assert.ok(kbChunk, 'chunk tes-keyboard terpisah (lazy)');
    const raw = statSync(join(DIST, '_astro', kbChunk)).size;
    const gz = gzipSync(readFileSync(join(DIST, '_astro', kbChunk))).length;
    console.log(`chunk tes-keyboard ${kbChunk}: ${raw} B raw / ${gz} B gzip`);
    for (const halaman of ['index.html', 'kategori/tes-perangkat-ketik/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes(kbChunk), `${halaman} tanpa chunk kategori`);
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
    }
    // Katalog (beranda memuat katalog) juga bersih dari chunk ini.
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
