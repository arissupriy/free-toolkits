// Tes Sprint ACAK-2 (Fase 5 Kategori 17): spin-wheel spec
// §2.1 + acak-nama §2.2, halaman kategori lahir (228/18/
// 243/246, census 732). Kontrak keadilan delta D-4: pemenang
// diputuskan CSPRNG sebelum animasi (hasilDulu), sudut berhenti
// roda mendarat tepat di segmen pemenang itu, ketuk-lewati dan
// reduced-motion tidak mengubah hasil (stub byte tiga jalur di
// sini + smoke CDP), eliminasi menghapus tepat satu entri,
// bagi kelompok selisih ≤1. Registry keywords=tags FAQ 5,
// gradien D-9/glyph, pencarian dua jalur, dan (bila dist ada)
// aritmetika/FAQ tampil=schema/nol tautan mati/chunk lazy/
// beranda+katalog bersih/CSP. Runtime roda berputar, kocok
// slot, kartu kelompok, presentasi dibuktikan smoke CDP
// acak-acak2-smoke.mjs. Fullscreen sejati, flick perangkat
// nyata, Safari/Firefox UNVERIFIED headless.
// Jalankan: node --test tests/acak-acak2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MAKS_SEGMEN, PALET_RODA, warnaTeksSegmen, sudutSegmen,
  indeksDiJarum, rotasiAkhir, easingKeluarKubik, rotasiPada,
  tarikJitter, hapusPemenang, teksPemenangRoda,
} from '../src/lib/acak-pipeline/roda.ts';
import {
  rencanaBagi, teksHasilKelompok, teksHasilPilih,
  labelUkuranKelompok,
} from '../src/lib/acak-pipeline/kelompok.ts';
import {
  pilihPemenang, pilihBanyak, bagiKelompok, hasilDulu,
} from '../src/lib/acak-pipeline/acak.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

/** Stub sumber byte konstan: hasil sama berapa pun konsumsi
 * byte sebelum undian (bukti tiga jalur animasi). */
function constSource(byte) {
  return (buf) => { buf.fill(byte); };
}

// ---------- Roda: sudut berhenti tepat di pemenang ----------
test('rotasiAkhir: jarum berhenti di segmen pemenang untuk semua n 2..100', () => {
  assert.equal(MAKS_SEGMEN, 100);
  for (let n = 2; n <= MAKS_SEGMEN; n++) {
    for (const w of [0, 1, n >> 1, n - 1]) {
      for (const jitter of [-0.38, -0.2, 0, 0.2, 0.38]) {
        for (const awal of [0, 1.234, -7.5, 100]) {
          const akhir = rotasiAkhir({
            rotasiAwal: awal, indeksPemenang: w, jumlah: n,
            jitter, putaranPenuh: 6,
          });
          assert.equal(indeksDiJarum(akhir, n), w,
            `n=${n} w=${w} jitter=${jitter} awal=${awal}`);
          assert.ok(akhir > awal + 6 * 2 * Math.PI - 1e-9,
            'minimal putaran penuh yang diminta');
          assert.ok(akhir < awal + 7 * 2 * Math.PI + 1e-9,
            'kurang dari satu putaran ekstra');
        }
      }
    }
  }
});

test('jitter di luar segmen dijepit, tak pernah menyeberang batas', () => {
  for (const jitter of [-5, -0.5, 0.5, 5]) {
    const akhir = rotasiAkhir({
      rotasiAwal: 0, indeksPemenang: 3, jumlah: 8, jitter,
      putaranPenuh: 5,
    });
    assert.equal(indeksDiJarum(akhir, 8), 3, `jitter ${jitter} dijepit`);
  }
  assert.throws(() => rotasiAkhir({
    rotasiAwal: 0, indeksPemenang: 8, jumlah: 8, jitter: 0,
    putaranPenuh: 5,
  }), /indeks/);
  assert.throws(() => rotasiAkhir({
    rotasiAwal: 0, indeksPemenang: 0, jumlah: 1, jitter: 0,
    putaranPenuh: 5,
  }), /jumlah/);
});

test('indeksDiJarum + sudutSegmen: batas segmen konsisten', () => {
  assert.ok(Math.abs(sudutSegmen(4) - Math.PI / 2) < 1e-12);
  assert.equal(indeksDiJarum(0, 8), 0, 'rotasi 0: segmen 0 di jarum atas');
  // Putar searah jarum jam sebesar satu segmen: segmen terakhir
  // yang kini berada di jarum.
  assert.equal(indeksDiJarum(sudutSegmen(8), 8), 7);
  assert.equal(indeksDiJarum(-sudutSegmen(8), 8), 1);
  assert.equal(indeksDiJarum(2 * Math.PI * 10, 8), 0);
});

test('easing ease-out kubik: ujung eksak, monoton, melambat', () => {
  assert.equal(easingKeluarKubik(0), 0);
  assert.equal(easingKeluarKubik(1), 1);
  let sebelum = -1;
  for (let i = 0; i <= 20; i++) {
    const v = easingKeluarKubik(i / 20);
    assert.ok(v > sebelum, 'monoton naik');
    sebelum = v;
  }
  // Paruh pertama menempuh jauh lebih dari separuh jarak
  // (fisika perlambatan), paruh terakhir merayap.
  assert.ok(easingKeluarKubik(0.5) > 0.8);
  assert.equal(rotasiPada(0, 2, 40), 2);
  assert.equal(rotasiPada(1, 2, 40), 40);
  assert.ok(rotasiPada(0.5, 2, 40) > 2 + 38 * 0.8);
});

test('tarikJitter CSPRNG: dalam ±0,35 segmen, stub byte deterministik', () => {
  for (let i = 0; i < 200; i++) {
    const j = tarikJitter();
    assert.ok(j >= -0.35 && j <= 0.35, `jitter ${j}`);
  }
  assert.equal(tarikJitter(constSource(42)), tarikJitter(constSource(42)));
});

test('palet roda: segmen tetangga tak sama warna, teks terbaca', () => {
  assert.ok(PALET_RODA.length >= 6);
  for (let i = 0; i < PALET_RODA.length; i++) {
    assert.notEqual(PALET_RODA[i], PALET_RODA[(i + 1) % PALET_RODA.length]);
    assert.match(warnaTeksSegmen(PALET_RODA[i]), /^#(ffffff|2a1030)$/);
  }
  assert.equal(warnaTeksSegmen('#facc15'), '#2a1030', 'kuning terang teks gelap');
  assert.equal(warnaTeksSegmen('#db2777'), '#ffffff', 'pink teks putih');
});

test('eliminasi: hapus tepat entri pemenang, duplikat lain utuh', () => {
  assert.deepEqual(hapusPemenang(['Ani', 'Budi', 'Ani', 'Citra'], 2),
    ['Ani', 'Budi', 'Citra']);
  assert.deepEqual(hapusPemenang(['Ani', 'Budi'], 0), ['Budi']);
  const asal = ['Ani', 'Budi'];
  hapusPemenang(asal, 0);
  assert.deepEqual(asal, ['Ani', 'Budi'], 'array asal utuh');
  assert.throws(() => hapusPemenang(asal, 2), /indeks/);
});

test('teks pemenang roda ramah WhatsApp + atribusi', () => {
  const teks = teksPemenangRoda('Budi Santoso');
  assert.match(teks, /\*Pemenang roda putar\*/);
  assert.match(teks, /Budi Santoso/);
  assert.match(teks, /arc\.ai\.id/);
});

// ---------- Keadilan tiga jalur: hasil sama ----------
test('hasilDulu stub byte: penuh/lewati/langsung pemenang sama persis', async () => {
  const nama = ['Andi', 'Budi', 'Citra', 'Dedi', 'Eka', 'Fajar', 'Gita', 'Hana'];
  const hasil = [];
  for (const opts of [{}, { lewati: true }, { kurangiGerak: true }]) {
    const modeTerlihat = [];
    const h = await hasilDulu(
      () => pilihPemenang(nama, constSource(42)),
      (r, mode) => { modeTerlihat.push(mode); },
      opts,
    );
    hasil.push(h);
    assert.equal(modeTerlihat.length, 1);
  }
  assert.deepEqual(hasil[0], hasil[1]);
  assert.deepEqual(hasil[0], hasil[2]);
  // Byte 42, n=8: 42 mod 8 = 2 (rejection limit 256).
  assert.deepEqual(hasil[0], { indeks: 2, item: 'Citra' });
});

test('pilihBanyak stub byte: tanpa pengulangan, tiga jalur sama', async () => {
  const nama = Array.from({ length: 12 }, (_, i) => `Siswa ${i + 1}`);
  const a = await hasilDulu(() => pilihBanyak(nama, 3, constSource(42)), () => {});
  const b = await hasilDulu(
    () => pilihBanyak(nama, 3, constSource(42)), () => {}, { lewati: true });
  const c = await hasilDulu(
    () => pilihBanyak(nama, 3, constSource(42)), () => {}, { kurangiGerak: true });
  assert.deepEqual(a, b);
  assert.deepEqual(a, c);
  assert.equal(new Set(a).size, 3);
});

// ---------- Bagi kelompok: rencana + teks ----------
test('rencanaBagi mode jumlah: ukuran selisih ≤1 semua pasangan', () => {
  for (let total = 2; total <= 60; total++) {
    for (let k = 1; k <= Math.min(total, 12); k++) {
      const r = rencanaBagi(total, 'jumlah', k);
      assert.equal(r.jumlahKelompok, k);
      assert.equal(r.ukuran.length, k);
      assert.equal(r.ukuran.reduce((s, x) => s + x, 0), total);
      assert.ok(Math.max(...r.ukuran) - Math.min(...r.ukuran) <= 1,
        `${total}/${k}: ${r.ukuran}`);
    }
  }
  assert.deepEqual(rencanaBagi(32, 'jumlah', 5).ukuran, [7, 7, 6, 6, 6]);
});

test('rencanaBagi mode ukuran: kelompok dari ukuran target', () => {
  assert.deepEqual(rencanaBagi(32, 'ukuran', 7),
    { jumlahKelompok: 5, ukuran: [7, 7, 6, 6, 6] });
  assert.deepEqual(rencanaBagi(10, 'ukuran', 3).ukuran, [3, 3, 2, 2]);
  assert.deepEqual(rencanaBagi(10, 'ukuran', 10).ukuran, [10]);
  assert.throws(() => rencanaBagi(5, 'jumlah', 6), /kelompok/);
  assert.throws(() => rencanaBagi(5, 'jumlah', 0), /kelompok/);
  assert.throws(() => rencanaBagi(5, 'ukuran', 0), /ukuran/);
  assert.throws(() => rencanaBagi(0, 'jumlah', 1), /total/);
});

test('bagiKelompok stub byte tiga jalur sama + selisih ≤1 terbukti', async () => {
  const nama = Array.from({ length: 32 }, (_, i) => `Siswa ${i + 1}`);
  const jalur = [];
  for (const opts of [{}, { lewati: true }, { kurangiGerak: true }]) {
    jalur.push(await hasilDulu(
      () => bagiKelompok(nama, 5, constSource(42)), () => {}, opts));
  }
  assert.deepEqual(jalur[0], jalur[1]);
  assert.deepEqual(jalur[0], jalur[2]);
  assert.deepEqual(jalur[0].map((g) => g.length), [7, 7, 6, 6, 6]);
  assert.deepEqual(jalur[0].flat().sort(), [...nama].sort());
});

test('teks hasil kelompok + pilih: format WhatsApp lengkap', () => {
  const teks = teksHasilKelompok([['Ani', 'Budi'], ['Citra']]);
  assert.match(teks, /\*Hasil bagi kelompok acak\*/);
  assert.match(teks, /\*Kelompok 1\* \(2 orang\)/);
  assert.match(teks, /1\. Ani/);
  assert.match(teks, /\*Kelompok 2\* \(1 orang\)/);
  assert.match(teks, /arc\.ai\.id/);
  const pilih = teksHasilPilih(['Ani', 'Budi']);
  assert.match(pilih, /\*Pemenang acak nama\*/);
  assert.match(pilih, /1\. Ani/);
  assert.match(pilih, /2\. Budi/);
  assert.equal(labelUkuranKelompok([7, 7, 6, 6, 6]),
    '7, 7, 6, 6, 6 — selisih paling banyak 1 orang');
});

// ---------- Registry ----------
test('registry spin-wheel spec §2.1: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'spin-wheel');
  assert.ok(t, 'spin-wheel terdaftar');
  assert.equal(t.title, 'Roda Putar (Spin Wheel) — Undian Kelas');
  assert.equal(t.seoTitle, 'Roda Putar (Spin Wheel) Online — Acak Nama & Undian Kelas');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'spin-wheel');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['spin wheel', 'roda putar', 'roda undian',
    'spin wheel nama', 'wheel of names', 'guru', 'kelas', 'undian',
    'doorprize', 'presentasi']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /benar-benar acak/);
  assert.match(t.faq[1].q, /dihapus lalu putar lagi/);
  assert.match(t.faq[2].q, /tersimpan atau diunggah/);
  assert.match(t.faq[3].q, /maksimal nama/);
  assert.match(t.faq[4].q, /undian berhadiah resmi/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Ss]pin wheel/);
});

test('registry acak-nama spec §2.2 + aritmetika 228/18 kategori lahir 2', () => {
  const t = registry.find((x) => x.slug === 'acak-nama');
  assert.ok(t, 'acak-nama terdaftar');
  assert.equal(t.title, 'Acak Nama & Bagi Kelompok');
  assert.equal(t.seoTitle,
    'Acak Nama & Bagi Kelompok Online — Pilih Siswa dan Tim Secara Acak');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'acak-nama');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['acak nama', 'bagi kelompok acak', 'bagi tim',
    'random name picker', 'pilih nama acak', 'guru', 'kelas',
    'kelompok', 'tim', 'undian']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /kelompok dibagi agar adil/);
  assert.match(t.faq[1].q, /lebih dari satu nama/);
  assert.match(t.faq[2].q, /nama siswa diunggah/);
  assert.match(t.faq[3].q, /menyimpan daftar kelas/);
  assert.match(t.faq[4].q, /undian resmi/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Aa]cak nama/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Acak, Permainan & Kreator Sosial'), 10,
    'kategori lahir ACAK-2, 10 tool sesudah ACAK-6');
});

test('gradien D-9 + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['spin-wheel', '#db2777>#f97316', '#f97316>#db2777'],
    ['acak-nama', '#e11d48>#f59e0b', '#f59e0b>#e11d48'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  assert.ok(cats.includes("'Acak, Permainan & Kreator Sosial': ['#db2777', '#f59e0b']"),
    'gradien kategori shell ACAK-1');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['spin-wheel', 'acak-nama']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: hasilDulu, batas §4.A, disclaimer, :global, tanpa Math.random/fetch', () => {
  const sw = readFileSync(
    join(root, 'src/components/tools/SpinWheelTool.astro'), 'utf8');
  for (const pola of ['data-sw-roda', 'data-sw-putar', 'data-sw-hero',
    'data-sw-eliminasi', 'data-sw-riwayat', 'data-sw-presentasi',
    'data-sw-unduh', 'hasilDulu', 'pilihPemenang', 'rotasiAkhir',
    'indeksDiJarum', 'tarikJitter', 'hapusPemenang', 'ledakkanKonfeti',
    'masukPresentasi', 'free.spin-wheel.v1', 'MAKS_SEGMEN',
    'Tambahkan minimal 2 pilihan', 'Segmen sama besar, peluang sama',
    'Bukan alat undian resmi', 'prefers-reduced-motion', ':global',
    '/tools/acak-nama/', '/tools/random-picker/']) {
    assert.ok(sw.includes(pola), `spin-wheel memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(sw), 'spin-wheel tanpa Math.random');
  assert.ok(!sw.includes('fetch('), 'spin-wheel tanpa fetch');
  const an = readFileSync(
    join(root, 'src/components/tools/AcakNamaTool.astro'), 'utf8');
  for (const pola of ['data-an-tab', 'data-an-kocok', 'data-an-bagi',
    'data-an-grid', 'data-an-kocok-ulang', 'data-an-keluarkan',
    'id="bagi-kelompok"', 'hasilDulu', 'pilihBanyak', 'bagiKelompok',
    'rencanaBagi', 'labelUkuranKelompok', 'teksHasilKelompok',
    'ledakkanKonfeti', 'masukPresentasi', 'free.acak-nama.v1',
    'Mode Pilih Nama', 'Mode Bagi Kelompok', 'Bukan alat undian resmi',
    'prefers-reduced-motion', ':global',
    '/tools/spin-wheel/', '/tools/random-picker/']) {
    assert.ok(an.includes(pola), `acak-nama memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(an), 'acak-nama tanpa Math.random');
  assert.ok(!an.includes('fetch('), 'acak-nama tanpa fetch');
  // Fondasi: Math.random hanya konfeti (daftar putih delta D-4).
  for (const f of ['acak.ts', 'daftar-nama.ts', 'suara.ts',
    'presentasi.ts', 'ekspor.ts', 'roda.ts', 'kelompok.ts']) {
    const isi = readFileSync(join(root, `src/lib/acak-pipeline/${f}`), 'utf8');
    assert.ok(!/Math\.random\s*[(,)]/.test(isi), `${f} tanpa Math.random`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'spin-wheel': 'SpinWheelTool.astro'"));
  assert.ok(slugPage.includes("'acak-nama': 'AcakNamaTool.astro'"));
  assert.match(slugPage,
    /'spin-wheel': \[[^\]]*'acak-nama'[^\]]*'random-picker'/);
  assert.match(slugPage,
    /'acak-nama': \[[^\]]*'spin-wheel'[^\]]*'random-picker'/);
  // Tautan balik random-picker terpasang ACAK-7 (integrasi akhir).
  assert.ok(/'random-picker': \[[^\]]*'spin-wheel'/.test(slugPage),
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
  ['spin wheel', 'spin-wheel'],
  ['roda putar', 'spin-wheel'],
  ['spin wheel nama', 'spin-wheel'],
  ['roda undian', 'spin-wheel'],
  ['acak nama', 'acak-nama'],
  ['bagi kelompok', 'acak-nama'],
  ['bagi kelompok acak', 'acak-nama'],
  ['random name picker', 'acak-nama'],
];
test('pencarian palet ACAK-2: posisi 0 kueri spin-wheel+acak-nama', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ACAK-2: posisi 0 kueri spin-wheel+acak-nama', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak2-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/spin-wheel/index.html'))
  && existsSync(join(DIST, 'tools/acak-nama/index.html'));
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

test('dist ACAK-2: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist spin-wheel/acak-nama belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/spin-wheel/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/acak-nama/')));
    assert.ok(locs.some((u) => u.endsWith('/kategori/acak-permainan-kreator/')),
      'halaman kategori lahir slug override');
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/spin-wheel/'));
    assert.ok(llms.includes('/tools/acak-nama/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
    assert.match(kat, /Acak, Permainan &amp; Kreator Sosial/);
  });

test('dist ACAK-2: FAQ tampil = schema = registry, title/meta/H1, tautan saudara',
  { skip: !hasDist && 'dist spin-wheel/acak-nama belum dibangun' }, () => {
    for (const slug of ['spin-wheel', 'acak-nama']) {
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
    const sw = readFileSync(join(DIST, 'tools/spin-wheel/index.html'), 'utf8');
    const an = readFileSync(join(DIST, 'tools/acak-nama/index.html'), 'utf8');
    assert.ok(sw.includes('/tools/acak-nama/'), 'spin-wheel -> acak-nama');
    assert.ok(an.includes('/tools/spin-wheel/'), 'acak-nama -> spin-wheel');
    assert.ok(sw.includes('/tools/random-picker/'), 'spin-wheel -> random-picker');
    assert.ok(an.includes('/tools/random-picker/'), 'acak-nama -> random-picker');
    assert.ok(an.includes('id="bagi-kelompok"'), 'anchor bagi-kelompok');
  });

test('dist ACAK-2: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist spin-wheel/acak-nama belum dibangun' }, () => {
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
      'spin-wheel': ['Hapus pemenang & putar lagi', 'LEWATI ANIMASI'],
      'acak-nama': ['BAGI KELOMPOK', 'Keluarkan pemenang'],
    };
    for (const slug of ['spin-wheel', 'acak-nama']) {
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
  });
