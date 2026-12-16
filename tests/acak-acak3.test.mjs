// Tes Sprint ACAK-3 (Fase 5 Kategori 17): dadu-koin-kartu
// spec §2.5 + truth-or-dare §2.6 (228/18/247/248, census
// 738). Kontrak keadilan delta D-4: hasil diputuskan CSPRNG
// sebelum animasi (hasilDulu), dek permutasi utuh tanpa
// duplikat, dadu/koin tepi + distribusi stub, tiga jalur
// hasil sama stub byte. Dataset delta D-6: skema id unik/
// jenis/tingkat/teks, total >=300 + >=75/sel sesuai catatan
// provenans, tanpa duplikat ternormalisasi, kata terlarang
// pagar §2.6 nol temuan. Registry keywords=tags FAQ 5,
// gradien D-9/glyph, pencarian dua jalur, dan (bila dist
// ada) aritmetika/FAQ tampil=schema/nol tautan mati/chunk
// lazy + dataset hanya halaman truth-or-dare/beranda+katalog
// bersih/CSP. Runtime meja berguling, koin berputar, kartu
// terbalik dibuktikan smoke CDP acak-acak3-smoke.mjs.
// Fullscreen sejati, swipe/suara perangkat nyata,
// Safari/Firefox UNVERIFIED headless.
// Jalankan: node --test tests/acak-acak3.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAKS_DADU, lemparDadu, lemparKoin, buatDek, kocokDek,
  teksHasilDadu, teksHasilKoin, teksHasilKartu,
} from '../src/lib/acak-pipeline/meja.ts';
import {
  KATA_TERLARANG, normalisasiTeksKartu, saringKartu,
  permutasiSesi, teksKartuTod,
} from '../src/lib/acak-pipeline/truth-dare.ts';
import { hasilDulu } from '../src/lib/acak-pipeline/acak.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const dataset = readJson('src/data/truth-or-dare.json');

/** Stub sumber byte konstan: hasil sama berapa pun konsumsi
 * byte sebelum undian (bukti tiga jalur animasi). */
function constSource(byte) {
  return (buf) => { buf.fill(byte); };
}
/** Stub byte berurutan untuk distribusi deterministik. */
function seqSource(mulai = 0) {
  let n = mulai;
  return (buf) => { for (let i = 0; i < buf.length; i++) buf[i] = (n++) % 256; };
}

// ---------- Dadu & koin: tepi + distribusi stub ----------
test('lemparDadu: 1-6 dadu wajah 1-6, total konsisten, tepi ditolak', () => {
  assert.equal(MAKS_DADU, 6);
  for (let jumlah = 1; jumlah <= 6; jumlah++) {
    const h = lemparDadu(jumlah);
    assert.equal(h.wajah.length, jumlah);
    assert.ok(h.wajah.every((w) => w >= 1 && w <= 6));
    assert.equal(h.total, h.wajah.reduce((s, w) => s + w, 0));
    assert.ok(h.total >= jumlah && h.total <= jumlah * 6);
  }
  for (const buruk of [0, 7, -1, 2.5, NaN]) {
    assert.throws(() => lemparDadu(buruk), /jumlah dadu/);
  }
  // Stub byte 42: 42 mod 6 = 0 -> wajah 1 tiap dadu.
  assert.deepEqual(lemparDadu(2, constSource(42)), { wajah: [1, 1], total: 2 });
  assert.deepEqual(lemparDadu(1, constSource(250)), { wajah: [5], total: 5 });
});

test('distribusi dadu stub berurutan: enam wajah seimbang longgar', () => {
  const src = seqSource(0);
  const hitung = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6000; i++) hitung[lemparDadu(1, src).wajah[0] - 1]++;
  for (const h of hitung) {
    assert.ok(h > 850 && h < 1150, `wajah seimbang: ${hitung}`);
  }
});

test('lemparKoin: kepala/ekor, stub deterministik, distribusi seimbang', () => {
  assert.equal(lemparKoin(constSource(42)), 'kepala', '42 mod 2 = 0');
  assert.equal(lemparKoin(constSource(43)), 'ekor');
  const src = seqSource(0);
  let kepala = 0;
  for (let i = 0; i < 4000; i++) if (lemparKoin(src) === 'kepala') kepala++;
  assert.ok(kepala > 1850 && kepala < 2150, `koin seimbang: ${kepala}/4000`);
});

// ---------- Dek remi: permutasi utuh ----------
test('buatDek: 52 unik empat lambang, +2 Joker = 54, label Indonesia', () => {
  const dek = buatDek(false);
  assert.equal(dek.length, 52);
  assert.equal(new Set(dek.map((k) => k.id)).size, 52);
  for (const lambang of ['sekop', 'hati', 'keriting', 'wajik']) {
    assert.equal(dek.filter((k) => k.lambang === lambang).length, 13, lambang);
  }
  assert.equal(dek.filter((k) => k.merah).length, 26);
  assert.ok(dek.some((k) => k.label === 'As Sekop'));
  assert.ok(dek.some((k) => k.label === 'Queen Hati' && k.merah));
  assert.ok(!dek.some((k) => k.joker));
  const dek54 = buatDek(true);
  assert.equal(dek54.length, 54);
  assert.equal(new Set(dek54.map((k) => k.id)).size, 54);
  assert.deepEqual(dek54.filter((k) => k.joker).map((k) => k.label),
    ['Joker 1', 'Joker 2']);
});

test('kocokDek: permutasi utuh tanpa duplikat/hilang, stub deterministik', () => {
  for (const joker of [false, true]) {
    const dek = buatDek(joker);
    const kocok = kocokDek(dek);
    assert.equal(kocok.length, dek.length);
    assert.deepEqual(kocok.map((k) => k.id).sort(), dek.map((k) => k.id).sort());
    assert.deepEqual(dek.map((k) => k.id), buatDek(joker).map((k) => k.id),
      'dek asal utuh');
  }
  const a = kocokDek(buatDek(false), constSource(42));
  const b = kocokDek(buatDek(false), constSource(42));
  assert.deepEqual(a.map((k) => k.id), b.map((k) => k.id));
  assert.equal(a[0].label, '2 Wajik', 'kartu teratas stub byte 42');
  // Ambil tanpa pengulangan: 52 tarikan = 52 kartu berbeda.
  assert.equal(new Set(a.map((k) => k.id)).size, 52);
});

test('teks hasil meja ramah WhatsApp + label observasi koin jujur', () => {
  assert.match(teksHasilDadu({ wajah: [3, 4], total: 7 }), /\*Hasil lempar dadu\*/);
  assert.match(teksHasilDadu({ wajah: [3, 4], total: 7 }), /Total: 7/);
  const koin = teksHasilKoin('kepala', 3, 2);
  assert.match(koin, /Kepala/);
  assert.match(koin, /bukan prediksi/);
  const kartu = teksHasilKartu(buatDek(false).slice(0, 2), 50);
  assert.match(kartu, /As Sekop/);
  assert.match(kartu, /Sisa tumpukan: 50 kartu/);
  for (const t of [teksHasilDadu({ wajah: [6], total: 6 }), koin, kartu]) {
    assert.match(t, /arc\.ai\.id/);
  }
});

// ---------- Keadilan tiga jalur: hasil sama stub byte ----------
test('hasilDulu stub byte: dadu/koin/dek penuh=lewati=langsung', async () => {
  for (const putuskan of [
    () => lemparDadu(3, constSource(42)),
    () => lemparKoin(constSource(43)),
    () => kocokDek(buatDek(true), constSource(42)).map((k) => k.id),
    () => permutasiSesi(
      saringKartu(dataset.kartu, 'truth', 'keluarga'), constSource(42),
    ).map((k) => k.id),
  ]) {
    const jalur = [];
    for (const opts of [{}, { lewati: true }, { kurangiGerak: true }]) {
      jalur.push(await hasilDulu(putuskan, () => {}, opts));
    }
    assert.deepEqual(jalur[0], jalur[1]);
    assert.deepEqual(jalur[0], jalur[2]);
  }
});

// ---------- Dataset truth-or-dare (delta D-6) ----------
test('dataset: provenans + pagar tercatat, total >=300, >=75/sel', () => {
  assert.match(dataset.provenans.metode, /orisinal/);
  assert.match(dataset.provenans.metode, /Bukan salinan/);
  assert.match(dataset.provenans.pernyataanOrisinal, /orisinal/);
  assert.equal(dataset.provenans.tanggal, '2026-12-14');
  assert.ok(Array.isArray(dataset.pagarKurasi)
    && dataset.pagarKurasi.length >= 6, 'pagar kurasi tertulis');
  assert.equal(dataset.kartu.length, dataset.provenans.total);
  assert.ok(dataset.kartu.length >= 300, `total ${dataset.kartu.length}`);
  for (const jenis of ['truth', 'dare']) {
    for (const tingkat of ['keluarga', 'teman']) {
      const sel = saringKartu(dataset.kartu, jenis, tingkat);
      assert.ok(sel.length >= 75, `${jenis}-${tingkat}: ${sel.length}`);
      assert.equal(dataset.provenans.jumlahPerSel[`${jenis}-${tingkat}`],
        sel.length, `catatan jumlah ${jenis}-${tingkat} sesuai isi`);
    }
  }
  console.log(`dataset truth-or-dare: ${dataset.kartu.length} kartu`,
    dataset.provenans.jumlahPerSel);
});

test('dataset: skema id unik/jenis/tingkat/teks terbaca panggung', () => {
  const ids = new Set();
  for (const k of dataset.kartu) {
    assert.match(k.id, /^(tk|dk|tt|dt)-\d{3}$/, k.id);
    assert.ok(!ids.has(k.id), `id duplikat ${k.id}`);
    ids.add(k.id);
    assert.ok(['truth', 'dare'].includes(k.jenis), k.id);
    assert.ok(['keluarga', 'teman'].includes(k.tingkat),
      `${k.id}: hanya Keluarga/Teman, tanpa dewasa/pasangan`);
    assert.equal(typeof k.teks, 'string');
    assert.ok(k.teks.trim().length >= 20, `${k.id} terlalu pendek`);
    assert.ok(k.teks.length <= 120,
      `${k.id} terlalu panjang untuk panggung: ${k.teks.length}`);
    assert.ok(!/[<>]/.test(k.teks), `${k.id} tanpa markup`);
  }
});

test('dataset: tanpa duplikat ternormalisasi', () => {
  const terlihat = new Map();
  for (const k of dataset.kartu) {
    const n = normalisasiTeksKartu(k.teks);
    assert.ok(!terlihat.has(n),
      `duplikat ${k.id} = ${terlihat.get(n)}: ${k.teks}`);
    terlihat.set(n, k.id);
  }
  assert.equal(terlihat.size, dataset.kartu.length);
});

test('dataset: kata/frasa terlarang pagar §2.6 nol temuan', () => {
  assert.ok(KATA_TERLARANG.length >= 25, 'daftar terlarang substansial');
  const temuan = [];
  for (const k of dataset.kartu) {
    const teks = k.teks.toLowerCase();
    for (const kata of KATA_TERLARANG) {
      if (teks.includes(kata)) temuan.push(`${k.id}: "${kata}"`);
    }
  }
  assert.deepEqual(temuan, []);
});

test('permutasi sesi tod: utuh tanpa ulang, stub kartu pertama pasti', () => {
  for (const jenis of ['truth', 'dare']) {
    for (const tingkat of ['keluarga', 'teman']) {
      const sel = saringKartu(dataset.kartu, jenis, tingkat);
      const sesi = permutasiSesi(sel);
      assert.equal(sesi.length, sel.length);
      assert.deepEqual(sesi.map((k) => k.id).sort(),
        sel.map((k) => k.id).sort());
    }
  }
  const truth = permutasiSesi(
    saringKartu(dataset.kartu, 'truth', 'keluarga'), constSource(42));
  assert.equal(truth[0].id, 'tk-041', 'kartu truth pertama stub byte 42');
  const teks = teksKartuTod(truth[0], 'Keluarga', 'Budi');
  assert.match(teks, /TRUTH \(Keluarga\) untuk Budi/);
  assert.match(teks, /arc\.ai\.id/);
});

// ---------- Registry ----------
test('registry dadu-koin-kartu spec §2.5: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'dadu-koin-kartu');
  assert.ok(t, 'dadu-koin-kartu terdaftar');
  assert.equal(t.title, 'Dadu, Koin & Kartu — Meja Permainan');
  assert.equal(t.seoTitle,
    'Dadu, Koin & Kartu Online — Lempar dan Kocok untuk Bermain');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'dadu-koin-kartu');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['dadu online', 'lempar dadu', 'lempar koin',
    'kocok kartu', 'kartu remi acak', 'dice roller',
    'permainan', 'board game', 'keluarga']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /dadunya adil/);
  assert.match(t.faq[1].q, /tanpa pengulangan/);
  assert.match(t.faq[2].q, /dadu d20/);
  assert.match(t.faq[3].q, /Joker/);
  assert.match(t.faq[4].q, /taruhan atau judi/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Dd]adu online/);
});

test('registry truth-or-dare spec §2.6 + aritmetika 228/18 kategori 6', () => {
  const t = registry.find((x) => x.slug === 'truth-or-dare');
  assert.ok(t, 'truth-or-dare terdaftar');
  assert.equal(t.title, 'Truth or Dare Bahasa Indonesia');
  assert.equal(t.seoTitle,
    'Truth or Dare Bahasa Indonesia — Kartu Pertanyaan & Tantangan Acak');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'truth-or-dare');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['truth or dare', 'pertanyaan truth or dare',
    'tantangan', 'permainan kartu', 'permainan', 'ice breaking',
    'keluarga', 'teman']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /aman untuk anak/);
  assert.match(t.faq[1].q, /pertanyaan sendiri/);
  assert.match(t.faq[2].q, /berulang/);
  assert.match(t.faq[3].q, /bergiliran dengan nama pemain/);
  assert.match(t.faq[4].q, /jawaban saya disimpan/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Tt]ruth or dare/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Acak, Permainan & Kreator Sosial'), 10,
    'kategori berisi 10 tool sesudah ACAK-6');
});

test('gradien D-9 + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['dadu-koin-kartu', '#dc2626>#b45309', '#b45309>#dc2626'],
    ['truth-or-dare', '#a21caf>#db2777', '#db2777>#a21caf'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['dadu-koin-kartu', 'truth-or-dare']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: hasilDulu, batas §4.A/pagar, :global, tanpa Math.random/fetch', () => {
  const dkk = readFileSync(
    join(root, 'src/components/tools/DaduKoinKartuTool.astro'), 'utf8');
  for (const pola of ['data-dkk-tab', 'data-dkk-lempar', 'data-dkk-koin-lempar',
    'data-dkk-tumpukan', 'data-dkk-kocok', 'data-dkk-joker',
    'data-dkk-presentasi', 'hasilDulu', 'lemparDadu', 'lemparKoin',
    'kocokDek', 'ledakkanKonfeti', 'masukPresentasi',
    'Mode Dadu', 'Mode Koin', 'Mode Kartu Remi',
    'frekuensi observasi', 'bukan taruhan',
    'prefers-reduced-motion', ':global',
    '/tools/random-picker/', '/tools/truth-or-dare/']) {
    assert.ok(dkk.includes(pola), `dadu-koin-kartu memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(dkk), 'dadu-koin-kartu tanpa Math.random');
  assert.ok(!dkk.includes('fetch('), 'dadu-koin-kartu tanpa fetch');
  assert.ok(!dkk.includes('devicemotion') || dkk.includes('Tanpa goyang perangkat'),
    'devicemotion hanya disebut sebagai ditolak');
  const tod = readFileSync(
    join(root, 'src/components/tools/TruthOrDareTool.astro'), 'utf8');
  for (const pola of ['data-tod-tingkat', 'data-tod-ambil', 'data-tod-lewati',
    'data-tod-berikutnya', 'data-tod-kocok-ulang', 'data-tod-kustom-tambah',
    'data-tod-presentasi', 'hasilDulu', 'permutasiSesi', 'saringKartu',
    'ledakkanKonfeti', 'masukPresentasi', 'kartu buatanmu',
    'free.truth-or-dare.v1', 'free.truth-or-dare-kustom.v1',
    'Tanpa input jawaban', 'tanpa hukuman',
    'prefers-reduced-motion', ':global',
    '/tools/spin-wheel/', '/tools/dadu-koin-kartu/']) {
    assert.ok(tod.includes(pola), `truth-or-dare memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(tod), 'truth-or-dare tanpa Math.random');
  assert.ok(!tod.includes('fetch('), 'truth-or-dare tanpa fetch');
  for (const f of ['meja.ts', 'truth-dare.ts']) {
    const isi = readFileSync(join(root, `src/lib/acak-pipeline/${f}`), 'utf8');
    assert.ok(!/Math\.random\s*[(,)]/.test(isi), `${f} tanpa Math.random`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'dadu-koin-kartu': 'DaduKoinKartuTool.astro'"));
  assert.ok(slugPage.includes("'truth-or-dare': 'TruthOrDareTool.astro'"));
  assert.match(slugPage,
    /'dadu-koin-kartu': \[[^\]]*'random-picker'[^\]]*'truth-or-dare'/);
  assert.match(slugPage,
    /'truth-or-dare': \[[^\]]*'spin-wheel'[^\]]*'dadu-koin-kartu'/);
  // Tautan balik random-picker terpasang ACAK-7 (integrasi akhir).
  assert.ok(/'random-picker': \[[^\]]*'dadu-koin-kartu'/.test(slugPage),
    'tautan balik random-picker terpasang (ACAK-7)');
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
  ['dadu online', 'dadu-koin-kartu'],
  ['lempar koin', 'dadu-koin-kartu'],
  ['kocok kartu', 'dadu-koin-kartu'],
  ['kartu remi acak', 'dadu-koin-kartu'],
  ['truth or dare', 'truth-or-dare'],
  ['pertanyaan truth or dare', 'truth-or-dare'],
  ['truth or dare bahasa indonesia', 'truth-or-dare'],
  ['ice breaking', 'truth-or-dare'],
];
test('pencarian palet ACAK-3: posisi 0 kueri dadu-koin-kartu+truth-or-dare', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ACAK-3: posisi 0 kueri dadu-koin-kartu+truth-or-dare', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak3-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/dadu-koin-kartu/index.html'))
  && existsSync(join(DIST, 'tools/truth-or-dare/index.html'));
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

test('dist ACAK-3: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist dadu-koin-kartu/truth-or-dare belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/dadu-koin-kartu/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/truth-or-dare/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/dadu-koin-kartu/'));
    assert.ok(llms.includes('/tools/truth-or-dare/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu', 'truth-or-dare']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist ACAK-3: FAQ tampil = schema = registry, title/meta/H1, tautan saudara',
  { skip: !hasDist && 'dist dadu-koin-kartu/truth-or-dare belum dibangun' }, () => {
    for (const slug of ['dadu-koin-kartu', 'truth-or-dare']) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      const judulEsc = t.title.replace('&', '&amp;')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(html, new RegExp(`<h1[^>]*>${judulEsc}<\\/h1>`),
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
    const dkk = readFileSync(join(DIST, 'tools/dadu-koin-kartu/index.html'), 'utf8');
    const tod = readFileSync(join(DIST, 'tools/truth-or-dare/index.html'), 'utf8');
    assert.ok(dkk.includes('/tools/random-picker/'), 'meja -> random-picker');
    assert.ok(dkk.includes('/tools/truth-or-dare/'), 'meja -> truth-or-dare');
    assert.ok(tod.includes('/tools/spin-wheel/'), 'tod -> spin-wheel');
    assert.ok(tod.includes('/tools/dadu-koin-kartu/'), 'tod -> meja');
  });

test('dist ACAK-3: nol tautan mati, chunk lazy+dataset, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist dadu-koin-kartu/truth-or-dare belum dibangun' }, () => {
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
      'dadu-koin-kartu': ['LEMPAR DADU', 'KOCOK ULANG'],
      'truth-or-dare': ['Kartu Berikutnya', 'kartu buatanmu'],
    };
    const chunkPerSlug = {};
    for (const slug of ['dadu-koin-kartu', 'truth-or-dare']) {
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
      chunkPerSlug[slug] = chunkTool;
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      for (const halaman of ['index.html', 'kategori/acak-permainan-kreator/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    // Dataset hanya di chunk truth-or-dare: teks kartu contoh
    // tidak bocor ke chunk meja/beranda/katalog.
    const contohKartu = dataset.kartu[0].teks.slice(0, 40);
    const isiTod = readFileSync(join(DIST, '_astro', chunkPerSlug['truth-or-dare']), 'utf8');
    const isiDkk = readFileSync(join(DIST, '_astro', chunkPerSlug['dadu-koin-kartu']), 'utf8');
    assert.ok(isiTod.includes(contohKartu), 'dataset di chunk truth-or-dare');
    assert.ok(!isiDkk.includes(contohKartu), 'dataset tidak di chunk meja');
    for (const halaman of ['index.html', 'kategori/acak-permainan-kreator/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes(contohKartu), `${halaman} tanpa dataset`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
