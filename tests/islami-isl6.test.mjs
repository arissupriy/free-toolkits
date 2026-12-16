// Tes Sprint ISL-6 (Kategori 15): mesin faraid BigInt eksak +
// waris-faraid spec §2.3, delta D-7.
//
// Sumber tertulis yang dibuka langsung 2026-12-13 (atribusi
// per kasus di bawah; harapan pecahan delta D-7 tidak disalin
// tanpa sumber):
// [QS] QS An-Nisa 4:11 (anak 2:1, anak perempuan 1/2 & 2/3,
//   orang tua 1/6 bila ada anak, ibu 1/3 -> 1/6 bila ada
//   saudara), 4:12 (suami 1/2->1/4, istri 1/4->1/8, saudara
//   seibu 1/6 & 1/3 bersama), 4:176 (saudara perempuan
//   kandung/seayah 1/2 & 2/3, campuran 2:1) — teks + terjemah
//   Sahih International, legacy.quran.com/4/11-155.
// [RAH] Muhammad ibn Ali ar-Rahbi, Matn ar-Rahbiyyah fi Ilm
//   al-Fara'id (matn Syafi'i; terjemah Abu Hakeem Bilal Davis):
//   bab ahli waris laki-laki/perempuan (cucu hanya dari anak
//   laki-laki, kakek dari ayah), bab penghalang (beda agama/
//   pembunuhan di luar v1 dinyatakan).
// [HAS] Dr. Muhammad Hasan, Kasus-Kasus Kontroversi dalam
//   Kewarisan (IAIN Pontianak Press, cet. I Maret 2023, ISBN
//   978-623-336-119-4; digilib.iainptk.ac.id): Bab II kakek
//   bersama saudara (hlm. 5-18), Bab III gharrawain/
//   umariyyatain (hlm. 19-21) — kakek shahih seperti ayah
//   bila tidak ada ayah, beda pendapat kakek+saudara.
// [RAD] Hilmi Afif Arrifqi, Radd dalam Hukum Waris Islam di
//   Indonesia dan Mesir (skripsi UIN Syarif Hidayatullah
//   Jakarta, 1438H/2017M; repository.uinjkt.ac.id): radd bila
//   sisa sesudah dzawil furudh tanpa ashabah; jumhur suami/
//   istri tidak menerima radd (hanya nasab).
// [MAW] Muhammad Lutfi Hakim, Fiqh Mawaris I (IAIN Pontianak
//   Press, cet. I Jan 2020, ISBN 978-623-7167-85-3): bab
//   hijab (al-hajb) + metode asal masalah — kerangka
//   hijab/'aul (asal masalah dinaikkan) yang dipakai mesin.
// KHI 185/195/209: naskah resmi KHI/Inpres 1/1991 yang memuat
// teks pasal TIDAK berhasil dibuka sesi ini (JDIH BPK hanya
// memuat Inpres 2 hlm. penyebarluasan; jdih.mahkamahagung
// memuat artikel, bukan naskah pasal) -> UNVERIFIED, detail
// pasal tidak ditampilkan sebagai fakta di UI/FAQ; hanya
// arahan umum KUA/Pengadilan Agama. Tes di bawah mengunci itu.
// Jalankan: node --test tests/islami-isl6.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  AHLI_WARIS, alokasiPersen, alokasiRupiah, formatPersen, hitungFaraid,
  hitungHartaBersih, pec, tambahP, teksPecahan,
} from '../src/lib/faraid.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

function perOrang(susunan) {
  const h = hitungFaraid(susunan);
  assert.equal(h.status, 'ok', JSON.stringify(susunan));
  const jumlah = h.baris.reduce((s, b) => tambahP(s, b.total), pec(0));
  assert.equal(teksPecahan(jumlah), '1', `jumlah tepat 1: ${JSON.stringify(susunan)}`);
  return Object.fromEntries(h.baris.map((b) => [b.kunci, teksPecahan(b.perOrang)]));
}

// ---------- Suite 15 kasus baku delta D-7 ----------
// Atribusi per kasus: [QS] fardhu dasar, [MAW] hijab/'aul,
// [RAD] radd, [HAS] umariyyatain + kakek/saudara, [RAH] cakupan.
test('kasus 1 [QS 4:11-12]: istri + anak L + anak P -> 1/8, 7/12, 7/24', () => {
  assert.deepEqual(perOrang({ istri: 1, anakL: 1, anakP: 1 }),
    { istri: '1/8', anakL: '7/12', anakP: '7/24' });
});
test('kasus 2 [QS+MAW aul 15]: suami + 2 anak P + ibu + ayah', () => {
  assert.deepEqual(perOrang({ suami: 1, anakP: 2, ibu: 1, ayah: 1 }),
    { suami: '1/5', anakP: '4/15', ayah: '2/15', ibu: '2/15' });
  assert.equal(hitungFaraid({ suami: 1, anakP: 2, ibu: 1, ayah: 1 }).aul, true);
});
test('kasus 3 [QS 4:12+4:176, MAW aul 7]: suami + 2 saudara P kandung', () => {
  assert.deepEqual(perOrang({ suami: 1, saudaraKandungP: 2 }),
    { suami: '3/7', saudaraKandungP: '2/7' });
});
test('kasus 4 [QS+RAD]: ibu + anak P -> radd 1/4, 3/4', () => {
  assert.deepEqual(perOrang({ ibu: 1, anakP: 1 }), { anakP: '3/4', ibu: '1/4' });
  assert.equal(hitungFaraid({ ibu: 1, anakP: 1 }).radd, true);
});
test('kasus 5 [HAS gharrawain]: istri + ibu + ayah -> 1/4, 1/4, 1/2', () => {
  assert.deepEqual(perOrang({ istri: 1, ibu: 1, ayah: 1 }),
    { istri: '1/4', ayah: '1/2', ibu: '1/4' });
});
test('kasus 6 [HAS gharrawain]: suami + ibu + ayah -> 1/2, 1/6, 1/3', () => {
  assert.deepEqual(perOrang({ suami: 1, ibu: 1, ayah: 1 }),
    { suami: '1/2', ayah: '1/3', ibu: '1/6' });
});
test('kasus 7 [QS 4:11]: anak P + ibu + ayah -> 1/2, 1/6, 1/3 fardhu+sisa', () => {
  assert.deepEqual(perOrang({ anakP: 1, ibu: 1, ayah: 1 }),
    { anakP: '1/2', ayah: '1/3', ibu: '1/6' });
});
test('kasus 8 [QS+RAD]: 2 anak P + ibu -> radd 2/5, 2/5, 1/5', () => {
  assert.deepEqual(perOrang({ anakP: 2, ibu: 1 }), { anakP: '2/5', ibu: '1/5' });
});
test('kasus 9 [QS+MAW hijab]: anak L + saudara L kandung + ibu', () => {
  const h = hitungFaraid({ anakL: 1, saudaraKandungL: 1, ibu: 1 });
  assert.deepEqual(perOrang({ anakL: 1, saudaraKandungL: 1, ibu: 1 }),
    { anakL: '5/6', ibu: '1/6', saudaraKandungL: '0' });
  const s = h.baris.find((b) => b.kunci === 'saudaraKandungL');
  assert.equal(s.status, 'terhalang');
  assert.match(s.dasar, /Terhalang oleh anak laki-laki/);
});
test('kasus 10 [QS 4:12+4:176, RAD]: saudara P kandung+seayah+seibu -> 3/5,1/5,1/5', () => {
  assert.deepEqual(
    perOrang({ saudaraKandungP: 1, saudaraSeayahP: 1, saudaraSeibuP: 1 }),
    { saudaraKandungP: '3/5', saudaraSeayahP: '1/5', saudaraSeibuP: '1/5' });
});
test('kasus 11 [QS+RAH+RAD]: anak P + cucu P + ibu -> radd 3/5,1/5,1/5', () => {
  assert.deepEqual(perOrang({ anakP: 1, cucuP: 1, ibu: 1 }),
    { anakP: '3/5', cucuP: '1/5', ibu: '1/5' });
});
test('kasus 12 [QS+ashabah ma\'a]: anak P + saudara P kandung -> 1/2, 1/2', () => {
  assert.deepEqual(perOrang({ anakP: 1, saudaraKandungP: 1 }),
    { anakP: '1/2', saudaraKandungP: '1/2' });
  const h = hitungFaraid({ anakP: 1, saudaraKandungP: 1 });
  assert.match(h.baris.find((b) => b.kunci === 'saudaraKandungP').dasar,
    /Ashabah ma'a ghayrihi/);
});
test('kasus 13 [QS 4:11+MAW]: ayah + ibu + 2 saudara L kandung -> 5/6, 1/6, 0', () => {
  assert.deepEqual(perOrang({ ayah: 1, ibu: 1, saudaraKandungL: 2 }),
    { ayah: '5/6', ibu: '1/6', saudaraKandungL: '0' });
});
test('kasus 14 [QS 4:12+RAD jumhur]: istri tunggal -> 1/4 + sisa 3/4 eksplisit', () => {
  const h = hitungFaraid({ istri: 1 });
  assert.equal(h.status, 'ok');
  assert.deepEqual(perOrang({ istri: 1 }), { istri: '1/4', sisa: '3/4' });
  assert.equal(h.baris.find((b) => b.kunci === 'sisa').status, 'sisa');
  assert.match(h.baris.find((b) => b.kunci === 'sisa').label, /baitul mal \/ musyawarah/);
});
test('kasus 15 [HAS Bab II]: kakek + saudara L kandung ditolak berpanel, bukan angka', () => {
  const h = hitungFaraid({ kakek: 1, saudaraKandungL: 1 });
  assert.equal(h.status, 'ditolak');
  assert.equal(h.kode, 'kakek-saudara');
  assert.equal(h.pendapat.length, 2);
  assert.match(h.pendapat[0], /Abu Bakr/);
  assert.match(h.pendapat[1], /Zaid bin Tsabit/);
  assert.match(h.pendapat[1], /muqasamah/);
  assert.match(h.arahan, /Pengadilan Agama/);
  assert.equal(h.baris, undefined, 'tanpa angka sepihak');
});

// ---------- Cakupan v1 tambahan ----------
test('kakek tanpa saudara = pengganti ayah; istri 1-4 rata; nenek bersama', () => {
  assert.deepEqual(perOrang({ kakek: 1 }), { kakek: '1' });
  assert.deepEqual(perOrang({ kakek: 1, anakP: 1, ibu: 1 }),
    { anakP: '1/2', ibu: '1/6', kakek: '1/3' });
  assert.deepEqual(perOrang({ istri: 4, anakL: 1 }), { istri: '1/32', anakL: '7/8' });
  assert.deepEqual(perOrang({ nenekIbu: 1, nenekAyah: 1, anakL: 1 }),
    { anakL: '5/6', nenekIbu: '1/12', nenekAyah: '1/12' });
  // Kakek+saudara yang terhalang anak laki-laki bukan beda pendapat.
  assert.deepEqual(perOrang({ kakek: 1, saudaraKandungL: 1, anakL: 1 }),
    { anakL: '5/6', kakek: '1/6', saudaraKandungL: '0' });
  // Bukan umariyyatain bila kakek (bukan ayah): ibu 1/3 penuh.
  assert.deepEqual(perOrang({ suami: 1, ibu: 1, kakek: 1 }),
    { suami: '1/2', ibu: '1/3', kakek: '1/6' });
});
test('musyarakah ditolak berpanel dua pendapat', () => {
  const h = hitungFaraid({ suami: 1, ibu: 1, saudaraSeibuL: 1, saudaraSeibuP: 1, saudaraKandungL: 1 });
  assert.equal(h.status, 'ditolak');
  assert.equal(h.kode, 'musyarakah');
  assert.equal(h.pendapat.length, 2);
});
test('invalid: suami+istri, negatif, pecahan orang, istri >4, kosong', () => {
  assert.equal(hitungFaraid({}).status, 'kosong');
  const h = hitungFaraid({ suami: 1, istri: 1 });
  assert.equal(h.status, 'invalid');
  assert.match(h.pesan.join(' '), /tidak dapat bersamaan/);
  assert.equal(hitungFaraid({ anakL: -1 }).status, 'invalid');
  assert.equal(hitungFaraid({ anakL: 1.5 }).status, 'invalid');
  assert.equal(hitungFaraid({ istri: 5 }).status, 'invalid');
  assert.equal(hitungFaraid({ ayah: 2 }).status, 'invalid');
});
test('properti: sapuan susunan acak berbenih jumlah tepat 1, hijab nol', () => {
  let seed = 20261213;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let ok = 0; let ditolak = 0;
  for (let t = 0; t < 4000; t++) {
    const s = {};
    for (const m of AHLI_WARIS) {
      const r = rnd();
      s[m.kunci] = r < 0.55 ? 0 : m.maks === 1 ? 1
        : m.kunci === 'istri' ? 1 + Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 3);
    }
    if (s.suami && s.istri) s.istri = 0;
    const h = hitungFaraid(s);
    if (h.status === 'ditolak') { ditolak++; continue; }
    if (h.status !== 'ok') continue;
    ok++;
    assert.equal(teksPecahan(h.baris.reduce((a, b) => tambahP(a, b.total), pec(0))), '1');
    for (const b of h.baris) {
      assert.ok(b.total.n >= 0n, 'tidak negatif');
      if (b.status === 'terhalang') assert.equal(b.total.n, 0n);
    }
    // Persen + rupiah sisa terbesar selalu tepat total.
    assert.equal(alokasiPersen(h.baris.map((b) => b.total)).reduce((a, x) => a + x, 0), 10000);
    assert.equal(alokasiRupiah(h.baris.map((b) => b.total), 99999999)
      .reduce((a, x) => a + x, 0), 99999999);
  }
  assert.ok(ok > 3000 && ditolak > 100, `ok ${ok} ditolak ${ditolak}`);
});

// ---------- Harta + pembulatan ----------
test('harta: urutan jenazah->utang->wasiat, wasiat >1/3 diperingatkan', () => {
  const h = hitungHartaBersih({ harta: 240000000, jenazah: 10000000, utang: 20000000, wasiat: 30000000 });
  assert.equal(h.bersih, 180000000);
  assert.equal(h.peringatan.length, 0, 'wasiat 30jt < 1/3 dari 210jt');
  const lebih = hitungHartaBersih({ harta: 90000000, wasiat: 40000000 });
  assert.equal(lebih.bersih, 50000000, 'tetap dikurangkan sesuai isian, bukan diblokir diam');
  assert.match(lebih.peringatan.join(' '), /melebihi sepertiga/);
  assert.match(lebih.peringatan.join(' '), /persetujuan para ahli waris/);
  const kurang = hitungHartaBersih({ harta: 10000000, jenazah: 4000000, utang: 20000000, wasiat: 5000000 });
  assert.equal(kurang.bersih, 0);
  assert.equal(kurang.utangDibayar, 6000000);
  assert.equal(kurang.wasiatDibayar, 0);
  assert.ok(kurang.peringatan.length >= 2, 'kekurangan dinyatakan jujur');
  assert.equal(hitungHartaBersih({ harta: -1 }), null);
  assert.equal(hitungHartaBersih({ harta: 1.5 }), null);
});
test('pembulatan sisa terbesar: total rupiah/persen konsisten, seri urutan baris', () => {
  assert.deepEqual(alokasiRupiah([pec(1, 3), pec(1, 3), pec(1, 3)], 100), [34, 33, 33]);
  assert.deepEqual(alokasiPersen([pec(1, 3), pec(1, 3), pec(1, 3)]), [3334, 3333, 3333]);
  assert.equal(formatPersen(3334), '33,34%');
  assert.deepEqual(alokasiRupiah([pec(1, 8), pec(7, 12), pec(7, 24)], 240000000),
    [30000000, 140000000, 70000000]);
});

// ---------- Registry ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-6: 218/17, keywords=tags, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const w = bySlug.get('waris-faraid');
  assert.equal(w.category, 'Islami & Budaya');
  assert.equal(w.title, 'Kalkulator Waris Islam (Faraid) — Pohon Keluarga Interaktif');
  assert.deepEqual(w.keywords, w.tags);
  assert.deepEqual(w.keywords, ['kalkulator waris islam', 'faraid', 'pembagian warisan',
    'hukum waris islam', 'ahli waris', 'bagian anak perempuan warisan', 'aul radd hijab']);
  assert.deepEqual(w.faq.map((f) => f.q), [
    'Berapa bagian anak perempuan bila ada anak laki-laki?',
    "Apa itu 'aul dan radd?",
    'Apakah wasiat boleh lebih dari sepertiga?',
    'Siapa saja yang terhalang (hijab)?',
    'Apakah hasil ini bisa dipakai di pengadilan?',
  ]);
  assert.ok(w.description.startsWith('Hitung pembagian waris Islam (faraid) dengan pohon keluarga interaktif'));
  assert.match(w.faq[4].a, /Pengadilan Agama/);
  // KHI UNVERIFIED: detail pasal tidak diklaim sebagai fakta.
  assert.ok(!/Pasal 185|Pasal 195|Pasal 209/.test(JSON.stringify(w)),
    'tanpa detail pasal KHI yang belum terverifikasi naskah resmi');
});

test('gradien ISL-6 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  assert.equal(pairs.filter(([x, y]) => x === '#134e4a' && y === '#a16207').length, 1);
  assert.equal(pairs.filter(([x, y]) => x === '#a16207' && y === '#134e4a').length, 0);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  const mine = semua.find((m) => m[1] === 'waris-faraid');
  assert.ok(mine, 'glyph waris-faraid');
  assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, 'glyph unik');
});

test('sumber komponen: pohon/stepper/batang/penolakan/batas, tanpa fetch/dead-link', () => {
  const wf = readFileSync(join(root, 'src/components/tools/WarisFaraidTool.astro'), 'utf8');
  for (const pola of ['data-wf-kartu', 'data-wf-step', 'data-wf-batang', 'data-wf-pilih',
    'data-wf-contoh', 'data-wf-penolakan', 'data-wf-jelas', 'Salin ringkasan',
    'Cetak rincian pembagian', 'bukan putusan hukum', 'Pewaris',
    'terhalang', 'baitul mal', 'dzawil arham', 'munasakhat', 'khuntsa', 'mafqud',
    'Harta bersama', 'Pengadilan Agama', '/tools/kalkulator-zakat/',
    'prefers-reduced-motion', 'Terbukti 100%', 'sisa terbesar']) {
    assert.ok(wf.includes(pola), `waris memuat ${pola}`);
  }
  assert.ok(wf.includes('/tools/konverter-satuan-tanah/'), 'waris link satuan tanah (ISL-7, dua arah)');
  assert.ok(!wf.includes('/tools/nama-bayi'), 'nama bayi belum lahir, tanpa dead link');
  assert.ok(!wf.includes('fetch('));
  assert.ok(!/Pasal 185|Pasal 195|Pasal 209/.test(wf),
    'KHI UNVERIFIED: tanpa detail pasal di UI');
  assert.ok(!/confetti|selebrasi/i.test(wf.replace('tanpa selebrasi', '')),
    'nada tenang tanpa selebrasi');
  const zk = readFileSync(join(root, 'src/components/tools/KalkulatorZakatTool.astro'), 'utf8');
  assert.ok(zk.includes('/tools/waris-faraid/'), 'zakat link waris (dua arah)');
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
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['kalkulator waris islam', 'waris-faraid'], ['faraid', 'waris-faraid'],
  ['pembagian warisan', 'waris-faraid'], ['hukum waris islam', 'waris-faraid'],
  ['ahli waris', 'waris-faraid'], ['bagian anak perempuan warisan', 'waris-faraid'],
  ['aul radd hijab', 'waris-faraid'],
];
test('pencarian palet ISL-6: posisi 0 kueri waris', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ISL-6: posisi 0 kueri waris', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl6-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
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
const hasDist = existsSync(join(DIST, 'tools/waris-faraid/index.html'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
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

test('dist ISL-6: aritmetika 271 sitemap / 272 halaman, llms, kategori 9 kartu', { skip: !hasDist && 'dist ISL-6 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/waris-faraid')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('waris-faraid'));
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital',
    'konverter-hijriah', 'kalender-puasa', 'kalkulator-zakat', 'waris-faraid', 'konverter-satuan-tanah']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-6: FAQ tampil = schema = registry, title/H1/meta/canonical, link zakat dua arah', { skip: !hasDist && 'dist ISL-6 belum dibangun' }, () => {
  const t = bySlug.get('waris-faraid');
  const html = readFileSync(join(DIST, 'tools/waris-faraid/index.html'), 'utf8');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
  const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
  assert.ok(faqLd, 'FAQPage schema waris-faraid');
  assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
    t.faq.map((f) => [f.q, f.a]));
  const text = norm(html);
  for (const f of t.faq) {
    assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
    assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
  }
  assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), 'title');
  assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), 'H1');
  assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]),
    metaDescription(t.description), 'meta');
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
  assert.ok(canonical.endsWith('/tools/waris-faraid/'), `canonical: ${canonical}`);
  assert.ok(html.includes('/tools/nama-bayi-islami/'),
    'related nama bayi ISL-8');
  assert.ok(html.includes('/tools/kalkulator-zakat/'), 'waris link zakat');
  const zakat = readFileSync(join(DIST, 'tools/kalkulator-zakat/index.html'), 'utf8');
  assert.ok(zakat.includes('/tools/waris-faraid/'), 'zakat link balik waris');
  assert.ok(text.includes('bukan putusan hukum'), 'disclaimer tampil');
  assert.ok(text.includes('dzawil arham'), 'di luar v1 dinyatakan tampil');
});

test('dist ISL-6: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-6 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const catSlugs = new Set([...sitemap.matchAll(/\/kategori\/([a-z0-9-]+)/g)].map((m) => m[1]));
  const dead = [];
  for (const f of htmlFiles()) {
    for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#]*)"/g)) {
      const tm = m[1].match(/^\/tools\/([a-z0-9-]+)\/?(\?.*)?$/);
      const cm = m[1].match(/^\/kategori\/([a-z0-9-]+)\/?$/);
      if (tm && !bySlug.has(tm[1])) dead.push(`${f} -> ${m[1]}`);
      if (cm && !catSlugs.has(cm[1])) dead.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead, []);
  assert.equal(
    readFileSync(join(DIST, '_headers'), 'utf8'),
    readFileSync(join(root, 'public/_headers'), 'utf8'),
    '_headers/CSP utuh',
  );
});

test('dist ISL-6: chunk lazy terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-6 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  const chunk = chunks.find((x) => x.startsWith('WarisFaraidTool'));
  assert.ok(chunk, 'chunk WarisFaraidTool ada');
  const raw = statSync(join(astroDir, chunk)).size;
  const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
  console.log(`  WarisFaraidTool chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
  const js = readFileSync(join(astroDir, chunk), 'utf8');
  for (const c of chunks.filter((x) => x !== chunk && js.includes(x))) {
    console.log(`  chunk rujukan ${c}: raw ${statSync(join(astroDir, c)).size} B, gzip ${gzipSync(readFileSync(join(astroDir, c))).length} B`);
  }
  for (const [label, file] of [
    ['beranda', join(DIST, 'index.html')],
    ['kategori', join(DIST, 'kategori/islami-budaya/index.html')],
  ]) {
    const html = readFileSync(file, 'utf8');
    assert.ok(!html.includes('.wasm'), `${label} 0 .wasm`);
    assert.ok(!html.includes(chunk), `${label} 0 chunk waris`);
    assert.ok(!html.includes('WarisFaraidTool') && !html.includes('KalkulatorZakatTool')
      && !html.includes('KalenderPuasaTool') && !html.includes('TasbihDigitalTool')
      && !html.includes('JadwalSholatTool'),
    `${label} 0 chunk kategori Islami`);
  }
});
