// Tes Sprint ACAK-4 (Fase 5 Kategori 17): bingo-generator
// spec §2.4 + bracket-turnamen §2.3 (228/18/247/248, census
// 744). Kontrak keadilan delta D-4: kartu unik ter-hash
// terbukti, rentang kolom klasik benar, panggilan permutasi
// utuh 1-75 tanpa pengulangan, bye bracket benar untuk SEMUA
// n 2-64, kemajuan pemenang/juara, seri ditolak, tiga jalur
// hasil sama stub byte (animasi penuh/lewati/reduced-motion
// tidak mengubah nomor panggilan / seeding acak). Registry
// keywords=tags FAQ 5, gradien D-9/glyph, pencarian dua
// jalur, dan (bila dist ada) aritmetika/FAQ tampil=schema/
// nol tautan mati/chunk lazy + pdf-lib hanya halaman bingo/
// beranda+katalog bersih/CSP. Runtime papan/pemanggil/
// bracket hidup dibuktikan smoke CDP acak-acak4-smoke.mjs.
// Fullscreen sejati, seret/suara perangkat nyata,
// Safari/Firefox UNVERIFIED headless.
// Jalankan: node --test tests/acak-acak4.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  HURUF_BINGO, RENTANG_KOLOM, SEL_BEBAS, buatKartuAngka, buatKartuKata,
  buatSetKartuAngka, buatSetKartuKata, deteksiBingo, hashKartuBingo,
  hurufNomor, koreksiManual, panggilBerikutnya, permainanBaru,
  siapkanKata, teksRiwayatBingo,
} from '../src/lib/acak-pipeline/bingo.ts';
import {
  MAKS_PESERTA, MIN_PESERTA, acakSeeding, buatKeadaanBracket,
  hitungBracket, namaBabak, teksRingkasanBracket, terapkanHasil,
  tukarSeeding, ukuranBracket, urutanSeed,
} from '../src/lib/acak-pipeline/bracket.ts';
import { hasilDulu } from '../src/lib/acak-pipeline/acak.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

function constSource(byte) {
  return (buf) => { buf.fill(byte); };
}
const KATA30 = Array.from({ length: 30 }, (_, i) => `kata${i + 1}`);

// ---------- Bingo: kartu angka rentang kolom ----------
test('kartu angka: 5x5 B-I-N-G-O, tengah bebas, rentang kolom klasik, tanpa duplikat kolom', () => {
  assert.deepEqual([...HURUF_BINGO], ['B', 'I', 'N', 'G', 'O']);
  assert.deepEqual(RENTANG_KOLOM.map((r) => [...r]),
    [[1, 15], [16, 30], [31, 45], [46, 60], [61, 75]]);
  for (let k = 0; k < 200; k++) {
    const kartu = buatKartuAngka();
    assert.equal(kartu.sel.length, 25);
    assert.equal(kartu.sel[12], SEL_BEBAS);
    for (let kolom = 0; kolom < 5; kolom++) {
      const [awal, akhir] = RENTANG_KOLOM[kolom];
      const isi = [];
      for (let baris = 0; baris < 5; baris++) {
        const sel = kartu.sel[baris * 5 + kolom];
        if (sel === SEL_BEBAS) continue;
        const n = Number(sel);
        assert.ok(n >= awal && n <= akhir,
          `kolom ${HURUF_BINGO[kolom]} berisi ${n} di luar ${awal}-${akhir}`);
        isi.push(n);
      }
      assert.equal(isi.length, kolom === 2 ? 4 : 5);
      assert.equal(new Set(isi).size, isi.length, 'tanpa duplikat dalam kolom');
    }
    assert.equal(kartu.hash, hashKartuBingo(kartu.sel));
  }
  assert.equal(hurufNomor(1), 'B');
  assert.equal(hurufNomor(15), 'B');
  assert.equal(hurufNomor(16), 'I');
  assert.equal(hurufNomor(45), 'N');
  assert.equal(hurufNomor(46), 'G');
  assert.equal(hurufNomor(75), 'O');
  for (const buruk of [0, 76, 1.5, NaN]) {
    assert.throws(() => hurufNomor(buruk), /1-75/);
  }
});

test('keunikan kartu ter-hash: set 60 angka + 60 kata semua hash berbeda', () => {
  const setAngka = buatSetKartuAngka(60);
  assert.equal(setAngka.length, 60);
  assert.equal(new Set(setAngka.map((k) => k.hash)).size, 60,
    '60 kartu angka unik ter-hash');
  assert.equal(new Set(setAngka.map((k) => k.sel.join('|'))).size, 60,
    'isi kartu angka pun unik');
  const setKata = buatSetKartuKata(60, KATA30);
  assert.equal(new Set(setKata.map((k) => k.hash)).size, 60,
    '60 kartu kata unik ter-hash');
  for (const kartu of setKata) {
    assert.equal(kartu.sel[12], SEL_BEBAS);
    const kata = kartu.sel.filter((s) => s !== SEL_BEBAS);
    assert.equal(kata.length, 24);
    assert.equal(new Set(kata).size, 24, '24 kata unik per kartu');
    assert.ok(kata.every((s) => KATA30.includes(s)));
  }
  // Tepi jumlah kartu.
  assert.equal(buatSetKartuAngka(1).length, 1);
  for (const buruk of [0, 61, -1, 2.5]) {
    assert.throws(() => buatSetKartuAngka(buruk), /jumlah kartu/);
  }
  // Sumber byte degenerat: kartu kedua tidak pernah unik ->
  // gagal berpesan, bukan berputar selamanya.
  assert.throws(() => buatSetKartuAngka(2, constSource(42)),
    /tidak berhasil membuat kartu unik/);
});

test('kata kustom: <24 unik pesan kekurangan persis, duplikat ditandai', () => {
  const delapanBelas = KATA30.slice(0, 18);
  assert.throws(() => buatKartuKata(delapanBelas),
    /butuh minimal 24 kata unik, kamu punya 18/);
  const siap = siapkanKata([...KATA30, 'Kata1', ' kata2 ', '']);
  assert.equal(siap.unik.length, 30);
  assert.equal(siap.cukup, true);
  assert.equal(siap.kurang, 0);
  assert.deepEqual(siap.duplikat.map((d) => d.jumlah), [2, 2]);
  const kurang = siapkanKata(delapanBelas);
  assert.equal(kurang.cukup, false);
  assert.equal(kurang.kurang, 6);
  // Tepat 24 unik cukup.
  assert.equal(buatKartuKata(KATA30.slice(0, 24)).sel.length, 25);
});

// ---------- Bingo: pemanggil permutasi utuh ----------
test('panggilan: permutasi utuh 1-75, tanpa pengulangan sampai habis dinyatakan', () => {
  let keadaan = permainanBaru();
  assert.equal(keadaan.sisa.length, 75);
  assert.deepEqual([...keadaan.sisa].sort((a, b) => a - b),
    Array.from({ length: 75 }, (_, i) => i + 1), 'permutasi utuh 1-75');
  const keluar = [];
  for (let i = 0; i < 75; i++) {
    const hasil = panggilBerikutnya(keadaan);
    keadaan = hasil.keadaan;
    keluar.push(hasil.nomor);
  }
  assert.equal(new Set(keluar).size, 75, 'tidak ada nomor berulang');
  assert.equal(keadaan.sisa.length, 0);
  assert.equal(keadaan.terpanggil.length, 75);
  const habis = panggilBerikutnya(keadaan);
  assert.equal(habis.nomor, null, 'habis dinyatakan, bukan undi ulang');
  assert.deepEqual(habis.keadaan, keadaan);
});

test('koreksi manual: invarian sisa+terpanggil permutasi utuh selalu', () => {
  let keadaan = permainanBaru(constSource(7));
  for (let i = 0; i < 10; i++) keadaan = panggilBerikutnya(keadaan).keadaan;
  const belum = keadaan.sisa[0];
  keadaan = koreksiManual(keadaan, belum);
  assert.ok(keadaan.terpanggil.includes(belum));
  assert.ok(!keadaan.sisa.includes(belum));
  keadaan = koreksiManual(keadaan, belum);
  assert.ok(!keadaan.terpanggil.includes(belum));
  assert.ok(keadaan.sisa.includes(belum));
  const semua = [...keadaan.sisa, ...keadaan.terpanggil];
  assert.equal(semua.length, 75);
  assert.equal(new Set(semua).size, 75, 'tanpa duplikat sesudah koreksi');
  assert.throws(() => koreksiManual(keadaan, 76), /1-75/);
  assert.match(teksRiwayatBingo([7, 22]), /B-7, I-22/);
  assert.match(teksRiwayatBingo([]), /Belum ada nomor/);
});

test('deteksi bingo jujur: garis sah hanya bila angka terpanggil', () => {
  const kartu = buatKartuAngka(constSource(42));
  const baris0 = [0, 1, 2, 3, 4];
  const angkaBaris0 = baris0.map((i) => Number(kartu.sel[i]));
  // Ditandai penuh tapi belum terpanggil: belum sah.
  let hasil = deteksiBingo(kartu, new Set(baris0), new Set());
  assert.equal(hasil.garisDitandai.length, 1);
  assert.equal(hasil.garisSah.length, 0);
  assert.equal(hasil.bingo, false);
  assert.deepEqual(hasil.belumTerpanggil.sort(),
    angkaBaris0.map(String).sort());
  // Terpanggil semua: bingo sah.
  hasil = deteksiBingo(kartu, new Set(baris0), new Set(angkaBaris0));
  assert.equal(hasil.bingo, true);
  assert.equal(hasil.garisSah.length, 1);
  assert.deepEqual(hasil.belumTerpanggil, []);
  // Diagonal lewat tengah bebas: 4 tanda + bebas cukup.
  const diag = [0, 6, 18, 24];
  hasil = deteksiBingo(kartu, new Set(diag),
    new Set(diag.map((i) => Number(kartu.sel[i]))));
  assert.equal(hasil.bingo, true, 'diagonal tengah bebas sah');
  // Penuh.
  hasil = deteksiBingo(kartu,
    new Set(Array.from({ length: 25 }, (_, i) => i)),
    new Set(Array.from({ length: 75 }, (_, i) => i + 1)));
  assert.equal(hasil.penuh, true);
  assert.equal(hasil.garisSah.length, 12);
  // Mode kata: tanda saja (terpanggil null).
  const kartuKata = buatKartuKata(KATA30, constSource(3));
  hasil = deteksiBingo(kartuKata, new Set(baris0), null);
  assert.equal(hasil.bingo, true);
});

// ---------- Bracket: bye semua n 2-64 ----------
test('bye bracket benar untuk semua n 2-64', () => {
  assert.equal(MIN_PESERTA, 2);
  assert.equal(MAKS_PESERTA, 64);
  for (let n = 2; n <= 64; n++) {
    const nama = Array.from({ length: n }, (_, i) => `P${i + 1}`);
    const bracket = hitungBracket(buatKeadaanBracket(nama));
    let ukuran = 2;
    while (ukuran < n) ukuran *= 2;
    assert.equal(bracket.ukuran, ukuran, `n=${n} ukuran`);
    assert.equal(bracket.jumlahBye, ukuran - n, `n=${n} jumlah bye`);
    assert.equal(bracket.babak.length, Math.log2(ukuran), `n=${n} babak`);
    const babak1 = bracket.babak[0];
    assert.equal(babak1.length, ukuran / 2);
    const matchBye = babak1.filter((m) => m.bye);
    assert.equal(matchBye.length, ukuran - n, `n=${n} match bye`);
    // Bye untuk unggulan teratas: pemenang bye = P1..P(bye).
    assert.deepEqual(
      matchBye.map((m) => m.pemenang.nama).sort(
        (a, b) => Number(a.slice(1)) - Number(b.slice(1))),
      Array.from({ length: ukuran - n }, (_, i) => `P${i + 1}`),
      `n=${n} bye unggulan teratas`);
    // Semua peserta muncul tepat sekali di babak pertama.
    const slotNama = babak1.flatMap((m) => m.slot)
      .filter(Boolean).map((p) => p.nama);
    assert.equal(slotNama.length, n);
    assert.equal(new Set(slotNama).size, n, `n=${n} peserta unik di bracket`);
    // Match non-bye babak pertama siap dimainkan.
    for (const m of babak1) {
      if (!m.bye) assert.equal(m.siap, true, `n=${n} ${m.id} siap`);
    }
    assert.equal(bracket.juara, null);
  }
  assert.deepEqual(urutanSeed(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  assert.deepEqual(urutanSeed(4), [1, 4, 2, 3]);
  assert.equal(namaBabak(1), 'Final');
  assert.equal(namaBabak(2), 'Semifinal');
  assert.equal(namaBabak(4), 'Perempat Final');
  assert.equal(namaBabak(8), 'Babak 16 Besar');
  assert.equal(namaBabak(32), 'Babak 64 Besar');
  for (const buruk of [0, 1, 65, 2.5]) {
    assert.throws(() => ukuranBracket(buruk), /2-64/);
    if (Number.isInteger(buruk)) {
      assert.throws(
        () => buatKeadaanBracket(Array.from({ length: Math.max(0, buruk) }, (_, i) => `P${i}`)),
        /2-64/);
    }
  }
});

test('kemajuan pemenang sampai juara + skor + seri ditolak + reset hilir', () => {
  let keadaan = buatKeadaanBracket(['A', 'B', 'C', 'D', 'E']);
  let bracket = hitungBracket(keadaan);
  // 5 peserta, ukuran 8, bye A/B/C; D vs E satu-satunya match awal.
  assert.equal(bracket.jumlahBye, 3);
  const matchDE = bracket.babak[0].find((m) => m.siap);
  assert.deepEqual(matchDE.slot.map((s) => s.nama), ['D', 'E']);
  // Seri ditolak berpesan.
  assert.throws(
    () => terapkanHasil(keadaan, matchDE.id, matchDE.slot[0].id, [2, 2]),
    /Skor seri ditolak.*eliminasi tunggal tidak mengenal seri/);
  // Pemenang bukan peserta match ditolak.
  assert.throws(
    () => terapkanHasil(keadaan, matchDE.id, keadaan.peserta[0].id),
    /salah satu peserta/);
  // Match bye tidak dicatat manual.
  const matchBye = bracket.babak[0].find((m) => m.bye);
  assert.throws(
    () => terapkanHasil(keadaan, matchBye.id, matchBye.pemenang.id), /bye/);
  // E menang skor 1-3, maju semifinal lawan A.
  keadaan = terapkanHasil(keadaan, matchDE.id, matchDE.slot[1].id, [1, 3]).keadaan;
  bracket = hitungBracket(keadaan);
  assert.deepEqual(bracket.babak[1][0].slot.map((s) => s?.nama), ['A', 'E']);
  assert.deepEqual(bracket.babak[0].find((m) => m.id === matchDE.id).skor, [1, 3]);
  // Semifinal: A dan B menang; final A vs B; A juara.
  keadaan = terapkanHasil(keadaan, 'b1m0', keadaan.peserta[0].id).keadaan;
  keadaan = terapkanHasil(keadaan, 'b1m1', keadaan.peserta[1].id).keadaan;
  bracket = hitungBracket(keadaan);
  assert.deepEqual(bracket.babak[2][0].slot.map((s) => s?.nama), ['A', 'B']);
  keadaan = terapkanHasil(keadaan, 'b2m0', keadaan.peserta[0].id, [2, 0]).keadaan;
  bracket = hitungBracket(keadaan);
  assert.equal(bracket.juara.nama, 'A');
  assert.match(teksRingkasanBracket(keadaan), /Juara: A/);
  assert.match(teksRingkasanBracket(keadaan), /3 bye/);
  // Ubah pemenang semifinal: hasil final yang tidak cocok direset.
  const ubah = terapkanHasil(keadaan, 'b1m0', keadaan.peserta[4].id);
  assert.equal(ubah.direset, 1, 'final direset');
  const sesudah = hitungBracket(ubah.keadaan);
  assert.equal(sesudah.juara, null);
  assert.deepEqual(sesudah.babak[2][0].slot.map((s) => s?.nama), ['E', 'B']);
});

test('seeding: tukar manual + acak CSPRNG permutasi, hasil tereset', () => {
  const keadaan = buatKeadaanBracket(['A', 'B', 'C', 'D']);
  const tukar = tukarSeeding(keadaan, 0, 3);
  assert.deepEqual(tukar.peserta.map((p) => p.nama), ['D', 'B', 'C', 'A']);
  assert.deepEqual(tukar.hasil, {});
  const acak1 = acakSeeding(keadaan, constSource(42));
  const acak2 = acakSeeding(keadaan, constSource(42));
  assert.deepEqual(acak1.peserta.map((p) => p.id),
    acak2.peserta.map((p) => p.id), 'stub sama seeding sama');
  assert.deepEqual(acak1.peserta.map((p) => p.nama).sort(), ['A', 'B', 'C', 'D'],
    'seeding acak permutasi utuh');
  // Bracket 64 penuh: 6 babak, juara sesudah 63 match.
  let besar = buatKeadaanBracket(
    Array.from({ length: 64 }, (_, i) => `Tim ${i + 1}`));
  for (let r = 0; r < 6; r++) {
    const bracket = hitungBracket(besar);
    for (const m of bracket.babak[r]) {
      assert.equal(m.siap, true, `babak ${r} ${m.id} siap`);
      besar = terapkanHasil(besar, m.id, m.slot[0].id).keadaan;
    }
  }
  assert.equal(hitungBracket(besar).juara.nama, 'Tim 1');
});

// ---------- Tiga jalur hasil sama (delta D-4) ----------
test('tiga jalur animasi hasil sama: panggilan bingo + seeding bracket stub byte', async () => {
  for (const opts of [{}, { lewati: true }, { kurangiGerak: true }]) {
    const permainan = permainanBaru(constSource(42));
    const nomor = await hasilDulu(
      () => permainan.sisa[0],
      async () => {},
      opts,
    );
    assert.equal(nomor, permainanBaru(constSource(42)).sisa[0],
      `jalur ${JSON.stringify(opts)} nomor sama`);
    const seeding = await hasilDulu(
      () => acakSeeding(
        buatKeadaanBracket(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
        constSource(42)).peserta.map((p) => p.nama).join(','),
      async () => {},
      opts,
    );
    assert.equal(seeding, acakSeeding(
      buatKeadaanBracket(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
      constSource(42)).peserta.map((p) => p.nama).join(','));
  }
  // Permutasi panggilan stub deterministik utuh.
  const stub = permainanBaru(constSource(42));
  assert.equal(new Set(stub.sisa).size, 75);
});

// ---------- Registry ----------
test('registry bingo-generator spec §2.4: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'bingo-generator');
  assert.ok(t, 'bingo-generator terdaftar');
  assert.equal(t.title, 'Generator & Permainan Bingo');
  assert.equal(t.seoTitle, 'Generator Kartu Bingo & Permainan Bingo Online');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'bingo-generator');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['bingo generator', 'kartu bingo', 'bingo online',
    'bingo kata', 'cetak bingo', 'guru', 'kelas', 'permainan',
    'acara', 'cetak']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /tiap kartu bingo berbeda/);
  assert.match(t.faq[1].q, /kata pelajaran/);
  assert.match(t.faq[2].q, /Berapa kartu bisa dicetak/);
  assert.match(t.faq[3].q, /nomor panggilan bisa berulang/);
  assert.match(t.faq[4].q, /berhadiah atau perjudian/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Bb]ingo/);
});

test('registry bracket-turnamen spec §2.3 + aritmetika 228/18 kategori 6', () => {
  const t = registry.find((x) => x.slug === 'bracket-turnamen');
  assert.ok(t, 'bracket-turnamen terdaftar');
  assert.equal(t.title, 'Bracket Turnamen');
  assert.equal(t.seoTitle, 'Bracket Turnamen Online — Bagan Eliminasi & Catat Skor');
  assert.equal(t.category, 'Acak, Permainan & Kreator Sosial');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'bracket-turnamen');
  assert.equal(t.wasm, '');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['bracket turnamen', 'bagan turnamen',
    'tournament bracket', 'bagan lomba', 'eliminasi',
    'turnamen', 'lomba', 'esports', 'komunitas']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /Apa itu bye/);
  assert.match(t.faq[1].q, /seeding.*diacak/);
  assert.match(t.faq[2].q, /bracket saya tersimpan/);
  assert.match(t.faq[3].q, /double elimination/);
  assert.match(t.faq[3].a, /Belum/);
  assert.match(t.faq[4].q, /skor seri/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /[Bb]racket|[Bb]agan turnamen/);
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
    ['bingo-generator', '#c026d3>#f59e0b', '#f59e0b>#c026d3'],
    ['bracket-turnamen', '#be185d>#ea580c', '#ea580c>#be185d'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['bingo-generator', 'bracket-turnamen']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: hasilDulu, batas jujur, :global, pdf-lib lazy, tanpa Math.random/fetch', () => {
  const bingo = readFileSync(
    join(root, 'src/components/tools/BingoTool.astro'), 'utf8');
  for (const pola of ['data-bingo-tab', 'data-bingo-mode', 'data-bingo-panggil',
    'data-bingo-papan', 'data-bingo-digital', 'data-bingo-unduh-png',
    'data-bingo-unduh-pdf', 'data-bingo-hemat', 'data-bingo-presentasi',
    'hasilDulu', 'buatSetKartuAngka', 'buatSetKartuKata', 'permainanBaru',
    'koreksiManual', 'deteksiBingo', 'ledakkanKonfeti', 'masukPresentasi',
    "import('pdf-lib')", 'unik ter-hash', 'bukan bingo berhadiah',
    'prefers-reduced-motion', ':global',
    '/tools/spin-wheel/', '/tools/acak-nama/', '/tools/truth-or-dare/']) {
    assert.ok(bingo.includes(pola), `bingo memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(bingo), 'bingo tanpa Math.random');
  assert.ok(!bingo.includes('fetch('), 'bingo tanpa fetch');
  const bracket = readFileSync(
    join(root, 'src/components/tools/BracketTool.astro'), 'utf8');
  for (const pola of ['data-bracket-editor', 'data-bracket-seeding',
    'data-bracket-acak-seeding', 'data-bracket-urungkan',
    'data-bracket-unduh', 'data-bracket-salin', 'data-bracket-presentasi',
    'data-bracket-tampilan', 'hitungBracket', 'terapkanHasil',
    'acakSeeding', 'ledakkanKonfeti', 'masukPresentasi',
    'free.bracket-turnamen.v1', 'Double elimination dan round robin belum',
    'Skor seri ditolak', 'prefers-reduced-motion', ':global',
    '/tools/acak-nama/', '/tools/spin-wheel/', '/tools/dadu-koin-kartu/']) {
    assert.ok(bracket.includes(pola), `bracket memuat ${pola}`);
  }
  assert.ok(!/Math\.random\s*[(,)]/.test(bracket), 'bracket tanpa Math.random');
  assert.ok(!bracket.includes('fetch('), 'bracket tanpa fetch');
  for (const f of ['bingo.ts', 'bracket.ts']) {
    const isi = readFileSync(join(root, `src/lib/acak-pipeline/${f}`), 'utf8');
    assert.ok(!/Math\.random\s*[(,)]/.test(isi), `${f} tanpa Math.random`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'bingo-generator': 'BingoTool.astro'"));
  assert.ok(slugPage.includes("'bracket-turnamen': 'BracketTool.astro'"));
  assert.match(slugPage,
    /'bingo-generator': \[[^\]]*'spin-wheel'[^\]]*'acak-nama'[^\]]*'truth-or-dare'[^\]]*'dadu-koin-kartu'/);
  assert.match(slugPage,
    /'bracket-turnamen': \[[^\]]*'acak-nama'[^\]]*'spin-wheel'[^\]]*'dadu-koin-kartu'/);
  // Tautan bingo/bracket yang dijanjikan ACAK-2/3 kini terpasang.
  assert.match(slugPage, /'spin-wheel': \[[^\]]*'bingo-generator'/);
  assert.match(slugPage, /'acak-nama': \[[^\]]*'bracket-turnamen'/);
  assert.match(slugPage, /'dadu-koin-kartu': \[[^\]]*'bracket-turnamen'[^\]]*'bingo-generator'/);
  assert.match(slugPage, /'truth-or-dare': \[[^\]]*'bingo-generator'/);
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
  ['bingo generator', 'bingo-generator'],
  ['kartu bingo', 'bingo-generator'],
  ['bingo online', 'bingo-generator'],
  ['bingo kata', 'bingo-generator'],
  ['cetak bingo', 'bingo-generator'],
  ['buat kartu bingo', 'bingo-generator'],
  ['bracket turnamen', 'bracket-turnamen'],
  ['bagan turnamen', 'bracket-turnamen'],
  ['tournament bracket', 'bracket-turnamen'],
  ['bagan lomba', 'bracket-turnamen'],
  ['bracket online', 'bracket-turnamen'],
  ['tournament bracket generator', 'bracket-turnamen'],
];
test('pencarian palet ACAK-4: posisi 0 kueri bingo+bracket', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm ACAK-4: posisi 0 kueri bingo+bracket', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-acak4-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/bingo-generator/index.html'))
  && existsSync(join(DIST, 'tools/bracket-turnamen/index.html'));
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

test('dist ACAK-4: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist bingo-generator/bracket-turnamen belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/bingo-generator/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/bracket-turnamen/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/bingo-generator/'));
    assert.ok(llms.includes('/tools/bracket-turnamen/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/acak-permainan-kreator/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama', 'dadu-koin-kartu',
      'truth-or-dare', 'bingo-generator', 'bracket-turnamen']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist ACAK-4: FAQ tampil = schema = registry, title/meta/H1, tautan saudara',
  { skip: !hasDist && 'dist bingo-generator/bracket-turnamen belum dibangun' }, () => {
    for (const slug of ['bingo-generator', 'bracket-turnamen']) {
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
    const bingo = readFileSync(join(DIST, 'tools/bingo-generator/index.html'), 'utf8');
    const bracket = readFileSync(join(DIST, 'tools/bracket-turnamen/index.html'), 'utf8');
    for (const slug of ['spin-wheel', 'acak-nama', 'truth-or-dare', 'dadu-koin-kartu']) {
      assert.ok(bingo.includes(`/tools/${slug}/`), `bingo -> ${slug}`);
      assert.ok(bracket.includes(`/tools/${slug}/`), `bracket -> ${slug}`);
    }
  });

test('dist ACAK-4: nol tautan mati, chunk lazy + pdf-lib hanya bingo, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist bingo-generator/bracket-turnamen belum dibangun' }, () => {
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
      'bingo-generator': ['PANGGIL', 'Kartu pemain baru'],
      'bracket-turnamen': ['Acak seeding', 'Catat skor'],
    };
    const chunkPerSlug = {};
    for (const slug of ['bingo-generator', 'bracket-turnamen']) {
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
    // pdf-lib hanya dirujuk chunk bingo (import dinamis), tidak
    // di chunk bracket/beranda/katalog.
    const isiBingo = readFileSync(
      join(DIST, '_astro', chunkPerSlug['bingo-generator']), 'utf8');
    const isiBracket = readFileSync(
      join(DIST, '_astro', chunkPerSlug['bracket-turnamen']), 'utf8');
    assert.ok(/pdf-lib|PDFDocument/.test(isiBingo),
      'bingo merujuk pdf-lib dinamis');
    assert.ok(!/PDFDocument/.test(isiBracket),
      'bracket tanpa pdf-lib');
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
