// Tes Sprint PER-7 (Kategori 16 Tes Perangkat & Ketik):
// tes-speaker spec §2.9 + tes-gamepad §2.10 menutup kategori
// 10 tool. Logika murni: pan/gain math + fallback merger, sweep
// log 20 Hz–20 kHz, diagnosis kanal tertukar/mati/mono; pemetaan
// tombol standard vs indeks mentah, format sumbu, deadzone/drift
// heuristic berambang panduan (U4), analisis sampel diam.
// Registry keywords=tags FAQ 5, gradien/glyph, pencarian dua
// jalur, dan (bila dist ada) aritmetika 252/18/271/272, FAQ
// tampil=schema, nol tautan mati, chunk lazy, beranda/katalog
// 0 wasm/0 chunk kategori, CSP utuh. Runtime (AudioContext hanya
// gestur, fake gamepad, getaran probe) dibuktikan smoke CDP
// perangkat-per7-smoke.mjs. Speaker/gamepad nyata + Safari/
// Firefox UNVERIFIED headless (U2).
// Jalankan: node --test tests/perangkat-per7.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  panUntukKanal, gainMergerUntukKanal, gainDariPersen,
  VOLUME_AWAL_PERSEN, VOLUME_MAKS_PERSEN, frekuensiSweep,
  fraksiFrekuensi, formatHz, diagnosisSpeaker,
  ringkasanHasilSpeaker, detailHasilSpeaker,
} from '../src/lib/perangkat/speaker.ts';
import {
  LABEL_TOMBOL_STANDARD, namaTombol, labelPemetaan, formatSumbu,
  magnitudo, zonaDrift, analisisDriftStik,
  ringkasanHasilGamepad, detailHasilGamepad,
} from '../src/lib/perangkat/gamepad.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Speaker: pan/gain/sweep math ----------
test('pan kanal + gain merger fallback + gain slider aman', () => {
  assert.equal(panUntukKanal('kiri'), -1);
  assert.equal(panUntukKanal('tengah'), 0);
  assert.equal(panUntukKanal('kanan'), 1);
  assert.deepEqual(gainMergerUntukKanal('kiri'), { kiri: 1, kanan: 0 });
  assert.deepEqual(gainMergerUntukKanal('kanan'), { kiri: 0, kanan: 1 });
  const tengah = gainMergerUntukKanal('tengah');
  assert.ok(Math.abs(tengah.kiri - Math.SQRT1_2) < 1e-9);
  assert.ok(Math.abs(tengah.kiri ** 2 + tengah.kanan ** 2 - 1) < 1e-9,
    'daya total tengah = satu kanal');
  assert.equal(VOLUME_AWAL_PERSEN, 12, 'gain awal rendah');
  assert.equal(gainDariPersen(VOLUME_AWAL_PERSEN), 0.12);
  assert.equal(gainDariPersen(100), VOLUME_MAKS_PERSEN / 100,
    'langit aman 60%');
  assert.equal(gainDariPersen(-5), 0);
  assert.equal(gainDariPersen(NaN), 0.12);
});

test('sweep logaritmik 20 Hz–20 kHz + format', () => {
  assert.equal(frekuensiSweep(0), 20);
  assert.ok(Math.abs(frekuensiSweep(1) - 20000) < 1e-6);
  assert.ok(Math.abs(frekuensiSweep(0.5) - Math.sqrt(20 * 20000)) < 1e-6,
    'tengah log = rata-rata geometrik');
  assert.equal(frekuensiSweep(-1), 20);
  assert.ok(Math.abs(fraksiFrekuensi(2000) - 2 / 3) < 1e-9);
  assert.equal(fraksiFrekuensi(10), 0);
  assert.equal(fraksiFrekuensi(30000), 1);
  assert.equal(formatHz(440), '440 Hz');
  assert.equal(formatHz(1500), '1,50 kHz');
  assert.equal(formatHz(20000), '20,0 kHz');
  assert.equal(formatHz(0), '—');
});

test('diagnosis kanal: benar/tertukar/mati/mono/belum', () => {
  assert.match(diagnosisSpeaker({}).judul, /Belum ada kanal/);
  const benar = diagnosisSpeaker(
    { kiri: 'kiri', tengah: 'tengah', kanan: 'kanan' });
  assert.match(benar.judul, /Kanal stereo benar/);
  assert.equal(benar.tertukar, false);
  const tertukar = diagnosisSpeaker({ kiri: 'kanan', kanan: 'kiri' });
  assert.match(tertukar.judul, /tertukar/);
  assert.equal(tertukar.tertukar, true);
  assert.match(diagnosisSpeaker({ kiri: 'tidak-terdengar', kanan: 'kanan' })
    .judul, /Kanal kiri tidak terdengar/);
  assert.match(diagnosisSpeaker(
    { kiri: 'tidak-terdengar', kanan: 'tidak-terdengar' }).judul,
    /Tidak ada bunyi/);
  const mono = diagnosisSpeaker({ kiri: 'tengah', kanan: 'tengah' });
  assert.match(mono.judul, /dugaan mono/);
  assert.match(mono.saran, /aksesibilitas mono|Bluetooth/);
  assert.match(diagnosisSpeaker({ kiri: 'kiri' }).judul, /Sebagian/);
  assert.match(ringkasanHasilSpeaker({
    jawaban: { kiri: 'kiri', kanan: 'kanan', tengah: 'tengah' },
    sweepBerhentiHz: 14000, sweepSelesai: false,
  }), /Kiri: terdengar di kiri.*sweep berhenti terdengar ±14,0 kHz/);
  assert.match(detailHasilSpeaker({
    jawaban: {}, sweepBerhentiHz: null, sweepSelesai: true,
  }), /bukan tes pendengaran medis/);
});

// ---------- Gamepad: mapping/drift math ----------
test('pemetaan tombol standard vs indeks mentah jujur', () => {
  assert.equal(LABEL_TOMBOL_STANDARD.length, 17);
  assert.match(namaTombol(0, 'standard'), /^A/);
  assert.match(namaTombol(6, 'standard'), /trigger kiri/);
  assert.equal(namaTombol(0, ''), 'Tombol 0 (indeks mentah)');
  assert.equal(namaTombol(20, 'standard'), 'Tombol 20 (indeks mentah)');
  assert.match(labelPemetaan('standard'), /standard/);
  assert.match(labelPemetaan(''), /indeks mentah/);
  assert.equal(formatSumbu(0.123), '0,12');
  assert.equal(formatSumbu(-1), '−1,00');
  assert.equal(formatSumbu(2), '1,00');
  assert.equal(magnitudo(0.3, 0.4), 0.5);
  assert.equal(magnitudo(NaN, 0), 0);
});

test('zona drift berambang panduan + analisis sampel diam', () => {
  assert.equal(zonaDrift(0.03), 'toleransi');
  assert.equal(zonaDrift(0.05), 'pantau');
  assert.equal(zonaDrift(0.1), 'pantau');
  assert.equal(zonaDrift(0.18), 'drift');
  const diam = analisisDriftStik(
    Array.from({ length: 60 }, () => ({ x: 0.03, y: 0.04 })));
  assert.equal(diam.valid, true);
  assert.ok(Math.abs(diam.simpangan - 0.05) < 1e-9);
  assert.equal(diam.zona, 'pantau');
  const drift = analisisDriftStik(
    Array.from({ length: 60 }, (_, i) =>
      ({ x: 0.18 + (i % 3) * 0.005, y: 0 })));
  assert.equal(drift.valid, true);
  assert.equal(drift.zona, 'drift');
  const tersentuh = analisisDriftStik(
    Array.from({ length: 60 }, (_, i) => ({ x: i / 60, y: 0 })));
  assert.equal(tersentuh.valid, false, 'rentang besar = tersentuh');
  assert.equal(analisisDriftStik([{ x: 0, y: 0 }]).valid, false,
    'sampel kurang tidak valid');
  assert.match(ringkasanHasilGamepad({
    nama: 'Pad Uji', tombolTeruji: 14, tombolTotal: 17,
    driftKiri: 0.18, driftKanan: 0.03,
  }), /Tombol teruji 14\/17.*indikasi drift.*toleransi umum/);
  assert.match(detailHasilGamepad({
    nama: 'Pad Uji', tombolTeruji: 1, tombolTotal: 17,
    driftKiri: null, driftKanan: null,
  }), /belum dijalankan.*Pad Uji/);
});

// ---------- Registry ----------
test('registry tes-speaker spec §2.9: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-speaker');
  assert.ok(t, 'tes-speaker terdaftar');
  assert.equal(t.title, 'Tes Speaker & Kanal Stereo');
  assert.equal(t.seoTitle, 'Tes Speaker Online — Cek Kanal Kiri Kanan & Stereo');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-speaker');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes speaker', 'speaker test', 'tes stereo',
    'cek headphone', 'kiri kanan', 'tes speaker kiri kanan online',
    'headphone bunyi sebelah cek kanal',
    'sweep frekuensi speaker headphone']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /bunyi hanya sebelah/);
  assert.match(t.faq[1].q, /tertukar/);
  assert.match(t.faq[2].q, /tes pendengaran/);
  assert.match(t.faq[3].q, /noise untuk tidur/);
  assert.match(t.faq[4].q, /speaker HP gagal/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /tes speaker/);
});

test('registry tes-gamepad spec §2.10 + aritmetika 232/18 kategori 10', () => {
  const t = registry.find((x) => x.slug === 'tes-gamepad');
  assert.ok(t, 'tes-gamepad terdaftar');
  assert.equal(t.title, 'Tes Gamepad');
  assert.equal(t.seoTitle, 'Tes Gamepad Online — Cek Tombol, Stik & Drift');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-gamepad');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes gamepad', 'gamepad test', 'cek drift',
    'tes controller', 'stik analog', 'tes gamepad online tanpa aplikasi',
    'cek stik controller drift', 'uji controller xbox playstation di browser']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /tidak terdeteksi/);
  assert.match(t.faq[1].q, /disebut drift/);
  assert.match(t.faq[2].q, /apa saja yang didukung/);
  assert.match(t.faq[3].q, /deadzone/);
  assert.match(t.faq[4].q, /dikirim ke server/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /tes gamepad/);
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
    ['tes-speaker', '#0891b2>#d97706', '#d97706>#0891b2'],
    ['tes-gamepad', '#164e63>#a21caf', '#a21caf>#164e63'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  assert.ok(!cats.includes('Tes speaker stereo dan gamepad menyusul'),
    'intro kategori final 10 tool, tanpa menyusul');
  assert.ok(cats.includes('mengukur drift-nya'),
    'intro kategori menyebut speaker + gamepad');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['tes-speaker', 'tes-gamepad']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: batas §1.C, probe, gestur, tautan dua arah', () => {
  const sp = readFileSync(
    join(root, 'src/components/tools/TesSpeakerTool.astro'), 'utf8');
  for (const pola of ['data-sp-panel', 'data-sp-main', 'data-sp-jawab',
    'data-sp-volume', 'data-sp-sweep-mulai', 'data-sp-sweep-tidak',
    'data-sp-kartu', 'data-sp-riwayat', 'StereoPannerNode',
    'createChannelMerger', 'astro:before-swap', 'pagehide',
    'visibilitychange', 'bukan tes pendengaran medis',
    'headphone dianjurkan', 'prefers-reduced-motion', ':global',
    '/tools/tone-noise-generator/', '/tools/tes-mic/']) {
    assert.ok(sp.includes(pola), `speaker memuat ${pola}`);
  }
  assert.ok(!sp.includes('fetch('), 'speaker tanpa fetch');
  assert.ok(!/createBuffer|OfflineAudioContext|MediaRecorder/.test(sp),
    'speaker tanpa noise buffer/ekspor WAV (batas §1.C)');
  const gp = readFileSync(
    join(root, 'src/components/tools/TesGamepadTool.astro'), 'utf8');
  for (const pola of ['data-gp-diagram', 'data-gp-btn', 'data-gp-titik',
    'data-gp-jejak', 'data-gp-trigger', 'data-gp-menunggu',
    'data-gp-pemilih', 'data-gp-drift-mulai', 'data-gp-getar',
    'data-gp-kartu', 'data-gp-riwayat', 'getGamepads',
    'vibrationActuator', 'IntersectionObserver', 'astro:before-swap',
    'pagehide', 'visibilitychange', 'bukan standar pabrik',
    'Deadzone tidak diatur', 'Desktop-first',
    'prefers-reduced-motion', ':global',
    '/tools/tes-keyboard/', '/tools/tes-mouse/', '/tools/tes-reaksi/']) {
    assert.ok(gp.includes(pola), `gamepad memuat ${pola}`);
  }
  assert.ok(!gp.includes('fetch('), 'gamepad tanpa fetch');
  // Tautan tertunda PER-6 + tautan balik tone (dua arah §1.C).
  for (const f of ['TesMicTool.astro', 'TesWebcamTool.astro',
    'ToneNoiseGeneratorTool.astro']) {
    assert.ok(readFileSync(join(root, `src/components/tools/${f}`), 'utf8')
      .includes('/tools/tes-speaker/'), `${f} menaut tes-speaker`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'tes-speaker': 'TesSpeakerTool.astro'"));
  assert.ok(slugPage.includes("'tes-gamepad': 'TesGamepadTool.astro'"));
  assert.match(slugPage,
    /'tes-speaker': \[[^\]]*'tone-noise-generator'[^\]]*'tes-mic'/);
  assert.match(slugPage,
    /'tone-noise-generator': \['tes-speaker'\]/);
  assert.match(slugPage,
    /'tes-gamepad': \[[^\]]*'tes-keyboard'[^\]]*'tes-mouse'[^\]]*'tes-reaksi'/);
  assert.match(slugPage, /'tes-mic': \[[^\]]*'tes-speaker'/);
  assert.match(slugPage, /'tes-webcam': \[[^\]]*'tes-speaker'/);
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
  ['tes speaker', 'tes-speaker'],
  ['speaker test', 'tes-speaker'],
  ['tes stereo', 'tes-speaker'],
  ['cek headphone', 'tes-speaker'],
  ['tes gamepad', 'tes-gamepad'],
  ['gamepad test', 'tes-gamepad'],
  ['cek drift', 'tes-gamepad'],
  ['tes controller', 'tes-gamepad'],
];
test('pencarian palet PER-7: posisi 0 kueri speaker+gamepad', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-7: posisi 0 kueri speaker+gamepad', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per7-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/tes-speaker/index.html'))
  && existsSync(join(DIST, 'tools/tes-gamepad/index.html'));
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

test('dist PER-7: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist tes-speaker/tes-gamepad belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-speaker/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-gamepad/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/tes-speaker/'));
    assert.ok(llms.includes('/tools/tes-gamepad/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    for (const slug of ['tes-keyboard', 'typing-test', 'tes-reaksi',
      'tes-mouse', 'tes-layar', 'tes-refresh-rate', 'tes-mic',
      'tes-webcam', 'tes-speaker', 'tes-gamepad']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist PER-7: FAQ tampil = schema = registry, title/meta/H1, tautan dua arah',
  { skip: !hasDist && 'dist tes-speaker/tes-gamepad belum dibangun' }, () => {
    for (const slug of ['tes-speaker', 'tes-gamepad']) {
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
    const sp = readFileSync(join(DIST, 'tools/tes-speaker/index.html'), 'utf8');
    const gp = readFileSync(join(DIST, 'tools/tes-gamepad/index.html'), 'utf8');
    const tone = readFileSync(
      join(DIST, 'tools/tone-noise-generator/index.html'), 'utf8');
    const mc = readFileSync(join(DIST, 'tools/tes-mic/index.html'), 'utf8');
    const wc = readFileSync(join(DIST, 'tools/tes-webcam/index.html'), 'utf8');
    assert.ok(sp.includes('/tools/tone-noise-generator/'), 'speaker -> tone');
    assert.ok(tone.includes('/tools/tes-speaker/'), 'tone -> speaker');
    assert.ok(sp.includes('/tools/tes-mic/'), 'speaker -> mic');
    assert.ok(mc.includes('/tools/tes-speaker/'), 'mic -> speaker');
    assert.ok(wc.includes('/tools/tes-speaker/'), 'webcam -> speaker');
    for (const slug of ['tes-keyboard', 'tes-mouse', 'tes-reaksi']) {
      assert.ok(gp.includes(`/tools/${slug}/`), `gamepad -> ${slug}`);
      assert.ok(readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8')
        .includes('/tools/tes-gamepad/'), `${slug} -> gamepad`);
    }
  });

test('dist PER-7: nol tautan mati, chunk lazy, beranda bersih, CSP',
  { skip: !hasDist && 'dist tes-speaker/tes-gamepad belum dibangun' }, () => {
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
      'tes-speaker': ['free.tes-speaker.history.v1', 'Kiri saja'],
      'tes-gamepad': ['free.tes-gamepad.history.v1', 'uji drift'],
    };
    for (const slug of ['tes-speaker', 'tes-gamepad']) {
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
