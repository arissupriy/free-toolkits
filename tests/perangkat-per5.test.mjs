// Tes Sprint PER-5 (Kategori 16 Tes Perangkat & Ketik):
// tes-layar spec §2.5 + tes-refresh-rate spec §2.6. Logika murni
// urutan 9 pola/temuan perkiraan/ringkasan sesi, statistik
// interval frame median-sebaran-jitter-drop/outlier dibuang/
// simulasi fps, registry keywords=tags FAQ 5, gradien/glyph,
// pencarian dua jalur, dan (bila dist ada) aritmetika
// 252/18/271/272, FAQ tampil=schema, nol tautan mati, chunk
// lazy, beranda/katalog 0 wasm/0 chunk kategori, CSP utuh.
// Tanpa klaim deteksi otomatis/perbaikan, tanpa sub-Hz/EDID.
// Jalankan: node --test tests/perangkat-per5.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  POLA_LAYAR, JUMLAH_POLA, polaBerikutnya, polaSebelumnya,
  normalisasiTerperiksa, buatTemuan, normalisasiTemuan, labelPosisi,
  ringkasanHasilLayar, detailHasilLayar,
} from '../src/lib/perangkat/layar.ts';
import {
  statistikFrame, saringInterval, hzBulat, formatMs, posisiSimulasi,
  ringkasanHasilRefresh, detailHasilRefresh, uraiEntriRefresh,
} from '../src/lib/perangkat/refresh.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Layar: pola + temuan ----------
test('9 pola spec §2.5 berurutan, tiap pola ada baris yang-dicari', () => {
  assert.equal(JUMLAH_POLA, 9);
  assert.deepEqual(POLA_LAYAR.map((p) => p.id),
    ['putih', 'hitam', 'merah', 'hijau', 'biru', 'abu', 'gradien', 'catur', 'teks']);
  for (const p of POLA_LAYAR) {
    assert.ok(p.label.length > 2 && p.cari.length > 20, p.id);
  }
  assert.match(POLA_LAYAR[1].cari, /bleeding/);
  assert.match(POLA_LAYAR[6].cari, /[Bb]anding/);
});

test('urutan pola memutar dua arah (ketuk berikutnya, geser sebelumnya)', () => {
  assert.equal(polaBerikutnya(0), 1);
  assert.equal(polaBerikutnya(8), 0, 'sesudah pola terakhir kembali ke putih');
  assert.equal(polaSebelumnya(0), 8, 'sebelum putih ke teks kecil');
  assert.equal(polaSebelumnya(5), 4);
  let i = 0;
  for (let n = 0; n < 9; n++) i = polaBerikutnya(i);
  assert.equal(i, 0, 'sembilan ketuk = satu putaran penuh');
});

test('terperiksa ternormalisasi: unik, id dikenal, urut spec', () => {
  assert.deepEqual(normalisasiTerperiksa(['biru', 'putih', 'biru', 'ngawur', 3]),
    ['putih', 'biru']);
  assert.deepEqual(normalisasiTerperiksa('putih'), []);
  assert.deepEqual(normalisasiTerperiksa(null), []);
});

test('temuan perkiraan: jepit 0..1, invalid null, label posisi 3x3', () => {
  assert.deepEqual(buatTemuan(0.25, 0.75), { x: 0.25, y: 0.75 });
  assert.deepEqual(buatTemuan(-0.5, 1.4), { x: 0, y: 1 });
  assert.equal(buatTemuan(NaN, 0.5), null);
  assert.equal(labelPosisi({ x: 0.9, y: 0.1 }), 'kanan atas');
  assert.equal(labelPosisi({ x: 0.1, y: 0.9 }), 'kiri bawah');
  assert.equal(labelPosisi({ x: 0.5, y: 0.5 }), 'tengah layar');
  assert.equal(labelPosisi({ x: 0.9, y: 0.5 }), 'kanan tengah');
  assert.equal(normalisasiTemuan([{ x: 0.1, y: 0.2 }, { x: 'a' }, null]).length, 1);
  assert.equal(normalisasiTemuan(Array.from({ length: 30 },
    () => ({ x: 0.5, y: 0.5 }))).length, 20, 'maks 20 penanda');
});

test('ringkasan sesi layar berlabel perkiraan, bukan deteksi otomatis', () => {
  assert.equal(ringkasanHasilLayar({ terperiksa: 9, temuan: 0 }),
    '9/9 pola diperiksa · tanpa temuan ditandai');
  assert.equal(ringkasanHasilLayar({ terperiksa: 7, temuan: 2 }),
    '7/9 pola diperiksa · 2 temuan ditandai');
  assert.match(detailHasilLayar([{ x: 0.9, y: 0.1 }]),
    /kanan atas.*bukan deteksi otomatis/);
  assert.match(detailHasilLayar([]), /bukan deteksi otomatis/);
});

// ---------- Refresh: statistik interval frame ----------
test('60 Hz stabil: median 16,7 ms, sebaran rapat, jitter kecil', () => {
  const s = statistikFrame(Array.from({ length: 120 }, () => 1000 / 60));
  assert.equal(s.jumlah, 120);
  assert.ok(Math.abs(s.medianMs - 16.667) < 0.01);
  assert.equal(hzBulat(s.hzMedian), 60);
  assert.equal(hzBulat(s.hzRendah), 60);
  assert.equal(hzBulat(s.hzTinggi), 60);
  assert.ok(s.jitterMs < 0.01);
  assert.equal(s.frameDrop, 0);
});

test('144 Hz + frame drop terhitung, outlier tab-tidak-aktif dibuang', () => {
  const dasar = Array.from({ length: 100 }, () => 1000 / 144);
  const s = statistikFrame([...dasar, 20.8, 20.8, 5000, NaN, -3, 0]);
  assert.equal(s.jumlah, 102, 'jeda 5 dtk + invalid tidak masuk sampel');
  assert.equal(hzBulat(s.hzMedian), 144);
  assert.equal(s.frameDrop, 2, 'interval 3x median = frame drop');
  assert.ok(s.jitterMs > 0);
  assert.deepEqual(saringInterval([0.5, 1, 250, 251]), [1, 250]);
});

test('statistik kosong jujur null, format ms koma, Hz bulat tanpa sub-Hz', () => {
  const s = statistikFrame([]);
  assert.deepEqual(s, { jumlah: 0, medianMs: null, hzMedian: null,
    hzRendah: null, hzTinggi: null, jitterMs: null, frameDrop: 0 });
  assert.equal(hzBulat(59.94), 60);
  assert.equal(hzBulat(null), null);
  assert.equal(formatMs(6.944), '6,9');
  assert.equal(formatMs(null), '—');
});

test('simulasi fps terkuantisasi: 30 fps melangkah lebih kasar dari 120', () => {
  // Pada 100 ms: 30 fps sudah di langkah 3 (100 ms), 120 fps halus.
  const p30a = posisiSimulasi(30, 100);
  const p30b = posisiSimulasi(30, 110);
  assert.equal(p30a, p30b, 'di antara langkah 30 fps posisi diam');
  assert.notEqual(posisiSimulasi(120, 100), posisiSimulasi(120, 110));
  assert.equal(posisiSimulasi(60, 0), 0);
  assert.ok(posisiSimulasi(60, 1200) > 0.99, 'tengah durasi di ujung lintasan');
  assert.equal(posisiSimulasi(0, 100), 0);
});

test('ringkasan riwayat refresh terurai, format asing ditolak', () => {
  const h = { hz: 144, hzRendah: 141, hzTinggi: 146, frameDrop: 3, sampel: 300 };
  assert.equal(ringkasanHasilRefresh(h), '144 Hz terukur di browser');
  assert.match(detailHasilRefresh(h), /141–146 Hz · 3 frame drop dari 300 frame/);
  assert.deepEqual(uraiEntriRefresh({ ringkasan: ringkasanHasilRefresh(h) }),
    { hz: 144 });
  assert.equal(uraiEntriRefresh({ ringkasan: '144 Hz panel' }), null);
});

// ---------- Registry ----------
test('registry tes-layar spec §2.5: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-layar');
  assert.ok(t, 'tes-layar terdaftar');
  assert.equal(t.title, 'Tes Layar & Dead Pixel');
  assert.equal(t.seoTitle, 'Tes Layar & Dead Pixel Online — Warna Penuh');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-layar');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['dead pixel', 'tes layar', 'cek layar', 'tes monitor',
    'stuck pixel', 'cek dead pixel monitor dan hp online',
    'tes layar warna penuh merah hijau biru',
    'periksa layar laptop baru garansi']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /beda dead pixel dan stuck pixel/);
  assert.match(t.faq[1].q, /Pola warna apa/);
  assert.match(t.faq[2].q, /diperbaiki dari halaman ini/);
  assert.match(t.faq[2].a, /Tidak dijanjikan/);
  assert.match(t.faq[3].q, /layar penuh/);
  assert.match(t.faq[4].q, /klaim garansi/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /dead pixel/);
});

test('registry tes-refresh-rate spec §2.6: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-refresh-rate');
  assert.ok(t, 'tes-refresh-rate terdaftar');
  assert.equal(t.title, 'Tes Refresh Rate');
  assert.equal(t.seoTitle, 'Tes Refresh Rate Online — Cek Hz Monitor & HP');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-refresh-rate');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['refresh rate', 'tes hz', 'cek monitor hz', '144hz test',
    'tes refresh rate monitor online', 'cek layar hp 120hz atau 60hz',
    'monitor 144hz terbaca 60hz']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /144 Hz terbaca 60/);
  assert.match(t.faq[1].q, /beda refresh rate dan fps/);
  assert.match(t.faq[2].q, /berfluktuasi/);
  assert.match(t.faq[3].q, /menaikkan Hz/);
  assert.match(t.faq[4].q, /di HP akurat/);
  assert.match(t.faq[4].a, /refresh adaptif \(LTPO\)/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /refresh rate/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Tes Perangkat & Ketik'), jumlahToolKategori('Tes Perangkat & Ketik'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Tes Perangkat & Ketik') >= 10,
    'kategori tidak menyusut dari 10 tool saat sprint ini');
});

test('gradien + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['tes-layar', '#0891b2>#db2777', '#db2777>#0891b2'],
    ['tes-refresh-rate', '#0284c7>#4f46e5', '#4f46e5>#0284c7'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['tes-layar', 'tes-refresh-rate']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: pola/fullscreen/wake-lock + rAF/caveat, tanpa fetch', () => {
  const ly = readFileSync(
    join(root, 'src/components/tools/TesLayarTool.astro'), 'utf8');
  for (const pola of ['data-ly-panggung', 'data-ly-chip', 'data-ly-mulai',
    'data-ly-overlay', 'data-ly-pill', 'data-ly-denah', 'data-ly-temuan',
    'data-ly-simpan', 'data-ly-kartu', 'data-ly-unduh', 'data-ly-riwayat',
    'requestFullscreen', 'wakeLock', 'Mode viewport', 'Yang dicari',
    'bukan deteksi otomatis', 'tidak menjanjikan perbaikan',
    'prefers-reduced-motion', ':global',
    '/tools/tes-refresh-rate/', '/tools/tes-reaksi/']) {
    assert.ok(ly.includes(pola), `layar memuat ${pola}`);
  }
  const rr = readFileSync(
    join(root, 'src/components/tools/TesRefreshRateTool.astro'), 'utf8');
  for (const pola of ['data-rr-hz', 'data-rr-meter', 'data-rr-grafik',
    'data-rr-bola', 'data-rr-sim-bola', 'data-rr-simpan', 'data-rr-kartu',
    'data-rr-unduh', 'data-rr-riwayat', 'requestAnimationFrame',
    'visibilitychange', 'bukan pembacaan EDID', 'sub-Hz tidak diklaim',
    'refresh yang sedang aktif', 'Simulasi banding fps',
    'prefers-reduced-motion', ':global',
    '/tools/tes-layar/', '/tools/tes-reaksi/', '/tools/tes-mouse/']) {
    assert.ok(rr.includes(pola), `refresh memuat ${pola}`);
  }
  for (const [nama, isi] of [['layar', ly], ['refresh', rr]]) {
    assert.ok(!isi.includes('fetch('), `${nama} tanpa fetch`);
    assert.ok(!isi.includes('getUserMedia'), `${nama} tanpa izin perangkat`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'tes-layar': 'TesLayarTool.astro'"));
  assert.ok(slugPage.includes("'tes-refresh-rate': 'TesRefreshRateTool.astro'"));
  assert.match(slugPage, /'tes-layar': \[[^\]]*'tes-refresh-rate'/);
  assert.match(slugPage, /'tes-refresh-rate': \[[^\]]*'tes-layar'/);
  assert.match(slugPage, /'tes-reaksi': \[[^\]]*'tes-refresh-rate'/);
  assert.match(slugPage, /'tes-mouse': \[[^\]]*'tes-refresh-rate'/);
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
  ['dead pixel', 'tes-layar'],
  ['tes layar', 'tes-layar'],
  ['cek layar', 'tes-layar'],
  ['stuck pixel', 'tes-layar'],
  ['tes monitor', 'tes-layar'],
  ['refresh rate', 'tes-refresh-rate'],
  ['tes refresh rate', 'tes-refresh-rate'],
  ['cek monitor hz', 'tes-refresh-rate'],
  ['144hz', 'tes-refresh-rate'],
];
test('pencarian palet PER-5: posisi 0 kueri layar+refresh', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-5: posisi 0 kueri layar+refresh', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per5-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/tes-layar/index.html'))
  && existsSync(join(DIST, 'tools/tes-refresh-rate/index.html'));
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

test('dist PER-5: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist tes-layar/tes-refresh-rate belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-layar/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-refresh-rate/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/tes-layar/'));
    assert.ok(llms.includes('/tools/tes-refresh-rate/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    for (const slug of ['tes-keyboard', 'typing-test', 'tes-reaksi',
      'tes-mouse', 'tes-layar', 'tes-refresh-rate']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist PER-5: FAQ tampil = schema = registry, title/meta/H1, tautan dua arah',
  { skip: !hasDist && 'dist tes-layar/tes-refresh-rate belum dibangun' }, () => {
    for (const slug of ['tes-layar', 'tes-refresh-rate']) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      assert.match(html, new RegExp(`<h1[^>]*>${t.title.replace('&', '&amp;')}<\\/h1>`),
        `H1 ${slug}`);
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
    const ly = readFileSync(join(DIST, 'tools/tes-layar/index.html'), 'utf8');
    const rr = readFileSync(join(DIST, 'tools/tes-refresh-rate/index.html'), 'utf8');
    assert.ok(ly.includes('/tools/tes-refresh-rate/'));
    assert.ok(rr.includes('/tools/tes-layar/'));
    const rk = readFileSync(join(DIST, 'tools/tes-reaksi/index.html'), 'utf8');
    assert.ok(rk.includes('/tools/tes-refresh-rate/'), 'balik dari tes-reaksi');
    const tm = readFileSync(join(DIST, 'tools/tes-mouse/index.html'), 'utf8');
    assert.ok(tm.includes('/tools/tes-refresh-rate/'), 'balik dari tes-mouse');
  });

test('dist PER-5: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist tes-layar/tes-refresh-rate belum dibangun' }, () => {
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
      'tes-layar': ['denah temuan (perkiraan)', 'Pola tampil layar penuh'],
      'tes-refresh-rate': ['free.tes-refresh-rate.history.v1', 'Hz terukur di browser'],
    };
    for (const slug of ['tes-layar', 'tes-refresh-rate']) {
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
      for (const halaman of ['index.html', 'kategori/tes-perangkat-ketik/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
