// Tes Sprint PER-3 (Kategori 16 Tes Perangkat & Ketik):
// typing-test spec §2.8 + dataset kata kurasi tangan
// src/data/kata-typing.json (324 kata, lisensi bersih).
// Logika murni target 3 mode/sesi ketik/WPM/akurasi/konsistensi/
// heatmap/terbaik pribadi, integritas dataset, registry
// keywords=tags FAQ 5, gradien/glyph, pencarian dua jalur, dan
// (bila dist ada) aritmetika 252/18/271/272, FAQ tampil=schema,
// nol tautan mati, chunk lazy, beranda/katalog 0 wasm/0 chunk
// kategori, CSP utuh.
// Jalankan: node --test tests/perangkat-per3.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  KATA, META_KATA, MODE_TYPING, DURASI_TYPING, buatTarget,
  buatSesiTyping, ketikKarakter, hapusKarakter, skorSesi, wpmDari,
  konsistensiDari, hurufTerseringSalah, levelSalah,
  ringkasanHasil, detailHasil, uraiEntri, entriSekelas, terbaikPribadi,
} from '../src/lib/perangkat/typing.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

function rngSeed(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// ---------- Dataset kurasi tangan (U7) ----------
test('dataset kata: 200-400, unik, a-z kecil, provenans tercatat', () => {
  assert.ok(KATA.length >= 200 && KATA.length <= 400, `${KATA.length} kata`);
  assert.equal(KATA.length, 324);
  assert.equal(new Set(KATA).size, KATA.length, 'tanpa duplikat');
  for (const k of KATA) assert.match(k, /^[a-z]{2,12}$/, `kata valid: ${k}`);
  assert.equal(META_KATA.jumlah, KATA.length);
  assert.equal(META_KATA.frozenAt, '2026-12-13');
  assert.match(META_KATA.metode, /[Kk]urasi tangan/);
  assert.match(META_KATA.sumber, /TIDAK menyalin/);
  assert.match(META_KATA.lisensi, /bebas/);
  // Kata fungsi paling umum wajib ada (sanity kurasi).
  for (const k of ['yang', 'dan', 'tidak', 'saya', 'kerja', 'waktu', 'hari']) {
    assert.ok(KATA.includes(k), `kata umum ${k}`);
  }
});

// ---------- Target tiga mode ----------
test('target umum: dari dataset, tanpa pengulangan berurutan', () => {
  const t = buatTarget('umum', 200, rngSeed(7));
  assert.equal(t.length, 200);
  for (const k of t) assert.ok(KATA.includes(k), k);
  for (let i = 1; i < t.length; i++) assert.notEqual(t[i], t[i - 1]);
});

test('target tanda baca: huruf besar + tanda, basis dataset sama', () => {
  const t = buatTarget('tanda-baca', 300, rngSeed(11));
  assert.match(t[0], /^[A-Z]/, 'awal kalimat huruf besar');
  assert.ok(t.some((k) => /[.,?!]$/.test(k)), 'ada tanda baca akhir');
  assert.ok(t.some((k) => /^[A-Z]/.test(k)), 'ada huruf besar');
  for (const k of t) {
    const basis = k.toLowerCase().replace(/[^a-z]/g, '');
    assert.ok(KATA.includes(basis), `basis dataset: ${k}`);
  }
});

test('target angka: digit + ribuan titik + desimal koma', () => {
  const t = buatTarget('angka', 400, rngSeed(3));
  for (const k of t) assert.match(k, /^[0-9][0-9.,]*$/, k);
  assert.ok(t.some((k) => /^\d{1,2}\.\d{3}$/.test(k)), 'format ribuan 1.250');
  assert.ok(t.some((k) => /^\d+,\d+$/.test(k)), 'desimal koma 3,5');
  for (let i = 1; i < t.length; i++) assert.notEqual(t[i], t[i - 1]);
});

// ---------- Sesi ketik & skor ----------
test('ketik benar penuh: kata benar + spasi persis ikut karakter benar', () => {
  let s = buatSesiTyping(['halo', 'dunia']);
  for (const c of 'halo ') s = ketikKarakter(s, c);
  const skor = skorSesi(s);
  assert.equal(skor.kataBenar, 1);
  assert.equal(skor.kataSalah, 0);
  assert.equal(skor.karakterBenar, 5, '4 huruf + 1 spasi persis');
  assert.equal(skor.karakterSalah, 0);
  assert.equal(skor.akurasi, 100);
});

test('ketik salah + terlewat + ekstra: dihitung jujur', () => {
  let s = buatSesiTyping(['halo', 'dunia', 'lagi']);
  for (const c of 'halx ') s = ketikKarakter(s, c); // 1 salah
  for (const c of 'dun ') s = ketikKarakter(s, c); // 2 terlewat
  let skor = skorSesi(s);
  assert.equal(skor.kataBenar, 0);
  assert.equal(skor.kataSalah, 2);
  assert.equal(skor.karakterBenar, 3 + 3, 'hal + dun, spasi tak persis');
  assert.equal(skor.karakterSalah, 1 + 2);
  // Ekstra melewati panjang kata tampil salah.
  for (const c of 'lagiii') s = ketikKarakter(s, c);
  skor = skorSesi(s);
  assert.equal(skor.karakterSalah, 3 + 2, 'dua i ekstra');
});

test('spasi awal diabaikan, backspace kembali ke kata sebelum', () => {
  let s = buatSesiTyping(['halo', 'dunia']);
  s = ketikKarakter(s, ' ');
  assert.equal(s.aktif, 0);
  assert.equal(s.totalKetik, 0, 'spasi awal tidak dinilai');
  for (const c of 'halo ') s = ketikKarakter(s, c);
  assert.equal(s.aktif, 1);
  s = hapusKarakter(s);
  assert.equal(s.aktif, 0, 'backspace di awal kata kembali');
  assert.equal(s.ketik[0], 'halo');
  s = hapusKarakter(s);
  assert.equal(s.ketik[0], 'hal');
});

test('akurasi dari ketikan: koreksi tidak menghapus penilaian', () => {
  let s = buatSesiTyping(['halo']);
  s = ketikKarakter(s, 'x'); // salah
  s = hapusKarakter(s);
  for (const c of 'halo') s = ketikKarakter(s, c);
  const skor = skorSesi(s);
  assert.equal(s.totalKetik, 5);
  assert.equal(skor.akurasi, 80, '4 benar dari 5 ketikan');
  assert.equal(skor.karakterBenar, 4);
});

test('WPM = (karakter benar / 5) / menit; konsistensi dari sebaran', () => {
  assert.equal(wpmDari(250, 60), 50);
  assert.equal(wpmDari(125, 30), 50);
  assert.equal(wpmDari(0, 60), 0);
  assert.equal(wpmDari(100, 0), 0);
  assert.equal(konsistensiDari([50]), null, 'sampel <2 tidak diklaim');
  assert.equal(konsistensiDari([50, 50, 50]), 100);
  const goyah = konsistensiDari([20, 80, 20, 80]);
  assert.ok(goyah !== null && goyah < 50, `goyah ${goyah}`);
  assert.equal(konsistensiDari([0, 0]), null);
});

test('heatmap huruf tersering salah + level 0-4', () => {
  let s = buatSesiTyping(['halo', 'lagi', 'lari']);
  for (const c of 'xalo xagi xari') s = ketikKarakter(s, c);
  assert.deepEqual(hurufTerseringSalah(s, 2), [
    { huruf: 'h', jumlah: 1 }, { huruf: 'l', jumlah: 2 },
  ].sort((a, b) => b.jumlah - a.jumlah));
  assert.equal(levelSalah(0, 5), 0);
  assert.equal(levelSalah(5, 5), 4);
  assert.equal(levelSalah(1, 5), 1);
  assert.equal(levelSalah(3, 0), 0);
});

// ---------- Riwayat: skor terpisah + terbaik pribadi ----------
test('riwayat urai per mode/durasi/sumber, terbaik sekelas saja', () => {
  const hasil = {
    wpm: 42.4, akurasi: 96.2, konsistensi: 88, kataBenar: 40,
    kataSalah: 3, mode: 'umum', durasi: 60, sumber: 'fisik',
  };
  assert.equal(ringkasanHasil(hasil), '42 WPM · akurasi 96%');
  assert.equal(detailHasil(hasil), 'Kata umum · 60 detik · keyboard fisik');
  const list = [
    { t: 3, ringkasan: '55 WPM · akurasi 90%', detail: 'Kata umum · 60 detik · keyboard layar' },
    { t: 2, ringkasan: ringkasanHasil(hasil), detail: detailHasil(hasil) },
    { t: 1, ringkasan: '38 WPM · akurasi 99%', detail: 'Kata umum · 60 detik · keyboard fisik' },
    { t: 0, ringkasan: 'rusak', detail: 'entah' },
  ];
  assert.equal(uraiEntri(list[3]), null);
  assert.equal(entriSekelas(list, 'umum', 60, 'fisik').length, 2);
  assert.equal(terbaikPribadi(list, 'umum', 60, 'fisik').wpm, 42,
    'skor layar 55 tidak mencemari kelas fisik');
  assert.equal(terbaikPribadi(list, 'umum', 60, 'sentuh').wpm, 55);
  assert.equal(terbaikPribadi(list, 'angka', 60, 'fisik'), null);
  assert.deepEqual(DURASI_TYPING, [15, 30, 60, 120]);
  assert.deepEqual(MODE_TYPING.map((m) => m.id), ['umum', 'tanda-baca', 'angka']);
});

// ---------- Registry ----------
test('registry typing-test spec §2.8: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'typing-test');
  assert.ok(t, 'typing-test terdaftar');
  assert.equal(t.title, 'Typing Test Bahasa Indonesia');
  assert.equal(t.seoTitle,
    'Typing Test Bahasa Indonesia — Tes Kecepatan Mengetik (WPM)');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'typing-test');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['typing test', 'tes mengetik', 'kecepatan mengetik',
    'wpm', 'tes ngetik', 'typing test bahasa indonesia online',
    'tes kecepatan mengetik untuk lamaran kerja',
    'latihan mengetik 10 jari wpm']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /WPM yang bagus untuk kerja admin/);
  assert.match(t.faq[1].q, /Bagaimana WPM dihitung/);
  assert.match(t.faq[3].q, /sertifikat resmi/);
  assert.match(t.faq[3].a, /Tidak/);
  assert.ok(!/rata-rata (orang|manusia|pengguna) (adalah|sebesar) \d/.test(
    JSON.stringify(t.faq)), 'tanpa angka konteks karangan (U5)');
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /WPM/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Tes Perangkat & Ketik'), jumlahToolKategori('Tes Perangkat & Ketik'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Tes Perangkat & Ketik') >= 10,
    'kategori tidak menyusut dari 10 tool saat sprint ini');
});

test('gradien tool + glyph unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  assert.ok(cats.includes("'typing-test': ['#0e7490', '#7c3aed']"),
    'gradien tool delta D-9');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  assert.equal(pairs.filter((p) => p === '#0e7490>#7c3aed').length, 1);
  assert.equal(pairs.filter((p) => p === '#7c3aed>#0e7490').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const glyph = glyphs.match(/'typing-test': '([^']+)'/)?.[1];
  assert.ok(glyph && glyph.length > 40);
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  assert.equal(semua.filter((g) => g === glyph).length, 1, 'glyph unik');
});

test('sumber komponen: aliran/kursor/mode/autocorrect/viewport, tanpa fetch', () => {
  const tt = readFileSync(
    join(root, 'src/components/tools/TypingTestTool.astro'), 'utf8');
  for (const pola of ['data-tt-aliran', 'data-tt-input', 'data-tt-durasi',
    'data-tt-mode', 'data-tt-sumber', 'data-tt-ulang', 'data-tt-wpm',
    'data-tt-grafik-hidup', 'data-tt-heatmap', 'data-tt-kartu',
    'data-tt-unduh', 'data-tt-salin', 'data-tt-riwayat',
    'autocorrect="off"', 'autocapitalize="none"', 'spellcheck="false"',
    'visualViewport', 'kb-terbuka', 'tidak sebanding',
    'karakter benar ÷ 5', 'bukan sertifikat', 'terbaik pribadi',
    'prefers-reduced-motion', ':global', '/tools/tes-keyboard/']) {
    assert.ok(tt.includes(pola), `komponen memuat ${pola}`);
  }
  assert.ok(!tt.includes('fetch('), 'tanpa fetch');
  assert.ok(!tt.includes('getUserMedia'), 'tanpa izin perangkat');
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'typing-test': 'TypingTestTool.astro'"));
  assert.match(slugPage, /'typing-test': \[[^\]]*'tes-keyboard'/,
    'tautan ke tes-keyboard');
  assert.match(slugPage, /'tes-keyboard': \[[^\]]*'typing-test'/,
    'tautan balik tes-keyboard');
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
  ['typing test', 'typing-test'],
  ['tes mengetik', 'typing-test'],
  ['kecepatan mengetik', 'typing-test'],
  ['wpm', 'typing-test'],
  ['tes ngetik', 'typing-test'],
];
test('pencarian palet PER-3: posisi 0 kueri typing', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-3: posisi 0 kueri typing', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per3-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/typing-test/index.html'));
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

test('dist PER-3: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist typing-test belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/typing-test/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-keyboard/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/typing-test/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    assert.ok(kat.includes('/tools/typing-test/'));
    assert.ok(kat.includes('/tools/tes-keyboard/'));
  });

test('dist PER-3: FAQ tampil = schema = registry, title/meta/H1, tautan dua arah',
  { skip: !hasDist && 'dist typing-test belum dibangun' }, () => {
    const t = registry.find((x) => x.slug === 'typing-test');
    const html = readFileSync(join(DIST, 'tools/typing-test/index.html'), 'utf8');
    assert.ok(html.includes(
      '<title>Typing Test Bahasa Indonesia — Tes Kecepatan Mengetik (WPM) | free-toolkits</title>'));
    assert.match(html, /<h1[^>]*>Typing Test Bahasa Indonesia<\/h1>/);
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
    assert.ok(html.includes('/tools/tes-keyboard/'));
    const kb = readFileSync(join(DIST, 'tools/tes-keyboard/index.html'), 'utf8');
    assert.ok(kb.includes('/tools/typing-test/'), 'balik dari tes-keyboard');
  });

test('dist PER-3: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist typing-test belum dibangun' }, () => {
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

    const html = readFileSync(join(DIST, 'tools/typing-test/index.html'), 'utf8');
    assert.ok(!html.includes('.wasm'), 'halaman typing tanpa wasm');
    const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
      .map((m) => m[1]);
    let ttChunk = null;
    for (const c of new Set(chunks)) {
      const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
      if (isi.includes('free.typing-test.history.v1')
        || isi.includes('huruf tersering salah')) ttChunk = c;
    }
    assert.ok(ttChunk, 'chunk typing-test terpisah (lazy)');
    const raw = statSync(join(DIST, '_astro', ttChunk)).size;
    const gz = gzipSync(readFileSync(join(DIST, '_astro', ttChunk))).length;
    console.log(`chunk typing-test ${ttChunk}: ${raw} B raw / ${gz} B gzip`);
    for (const halaman of ['index.html', 'kategori/tes-perangkat-ketik/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes(ttChunk), `${halaman} tanpa chunk kategori`);
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
