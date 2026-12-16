// Tes Sprint ISL-4 (Kategori 15): mesin kalender +
// konverter-hijriah spec §2.4 + kalender-puasa spec §2.5.
//
// Sumber fixture (dibuka/dicek 2026-12-13, delta D-6):
// - Kurup Asapon 1 Sura 1867 Alip = Selasa Pon 24 Mar 1936
//   s.d. 29 Besar 1986 Jimakir = 25 Agu 2052 + tabel jatuhnya
//   1 tiap bulan per nama tahun windu:
//   https://jv.wikipedia.org/wiki/Kurup_Asapon (dibuka
//   langsung); silang Museum Sonobudoyo + tesis UIN Walisongo
//   (docs/plans/15-islami-budaya.md).
// - 17 Agu 1945 = Jumat Legi neptu 11, tanggal Jawa
//   9 Pasa 1876 Ehe: https://kalkulab.id/kalkulator/weton
//   (dibuka langsung sesi ini, bukan dari ingatan).
// - Neptu hari (Min5 Sen4 Sel3 Rab7 Kam8 Jum6 Sab9) dan
//   pasaran (Legi5 Pahing9 Pon7 Wage4 Kliwon8): halaman yang
//   sama + konsistensi ≥2 sumber tertulis di plan.
// - Tabular civil = islamic-civil MDN; disilang implementasi
//   independen Intl islamic-civil Node + padanan terdokumentasi
//   plan (2026-12-13 = 3 Rajab 1448 civil / 4 Rajab umalqura;
//   1 Ramadan 1448 tabular = 8 Feb 2027, adendum ISL-2).
// Jalankan: node --test tests/islami-isl4.test.mjs (sesudah build)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LABEL_HISAB, NAMA_TAHUN_WINDU, PANJANG_TAHUN_WINDU, RENTANG_JAWA,
  acaraDariTanggal, acaraSetahun, buatIcs, hijriahSah, hijriahTabular,
  hitungMundur, isoSah, jawaDariTanggal, panjangBulanHijriah,
  panjangBulanJawa, panjangTahunJawa, penandaHari, probeUmalqura,
  tambahHari, tanggalDariHijriah, tanggalDariJawa, teksTanggalLengkap,
  wetonDariTanggal,
} from '../src/lib/kalender/index.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

// ---------- Tabular Hijriah ----------
test('tabular: padanan terdokumentasi + label hisab', () => {
  assert.equal(hijriahTabular('2026-12-13').label, '3 Rajab 1448 H');
  assert.equal(tanggalDariHijriah(1448, 9, 1), '2027-02-08'); // 1 Ramadan 1448
  assert.equal(hijriahTabular('2027-02-08').isRamadan, true);
  assert.match(LABEL_HISAB, /±1 hari dari keputusan isbat/);
  assert.equal(panjangBulanHijriah(1448, 9), 30); // Ramadan tabular selalu 30
  assert.equal(hijriahSah(1448, 2, 30), false); // Safar 29
  assert.equal(hijriahSah(1448, 9, 30), true);
});

test('tabular bolak-balik identitas rentang luas (1936–2052 + siklus)', () => {
  for (let iso = '1936-01-01'; iso <= '2052-12-31'; iso = tambahHari(iso, 37)) {
    const h = hijriahTabular(iso);
    assert.equal(tanggalDariHijriah(h.tahun, h.bulan, h.tanggal), iso, iso);
  }
  for (let tahun = 1; tahun <= 1600; tahun += 7) {
    for (const bulan of [1, 6, 9, 12]) {
      const iso = tanggalDariHijriah(tahun, bulan, 15);
      const h = hijriahTabular(iso);
      assert.deepEqual([h.tahun, h.bulan, h.tanggal], [tahun, bulan, 15], `${tahun}-${bulan}`);
    }
  }
});

test('tabular = Intl islamic-civil independen (bukan islamic generik)', () => {
  const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-civil', {
    day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
  assert.equal(fmt.resolvedOptions().calendar, 'islamic-civil');
  for (let iso = '1936-03-24'; iso <= '2052-08-25'; iso = tambahHari(iso, 101)) {
    const parts = Object.fromEntries(fmt.formatToParts(
      new Date(Date.parse(iso) + 12 * 3600000)).map((p) => [p.type, p.value]));
    const h = hijriahTabular(iso);
    assert.deepEqual(
      [Number(String(parts.year).replace(/\D/g, '')), Number(parts.month), Number(parts.day)],
      [h.tahun, h.bulan, h.tanggal], iso);
  }
});

test('probe umalqura berlabel: tersedia hanya bila resolvedOptions membuktikan', () => {
  const p = probeUmalqura('2026-12-13');
  if (p.tersedia) {
    assert.equal(p.label, '4 Rajab 1448 H'); // probe plan D-6
    assert.equal(p.sama, false); // beda sehari dari tabular 3 Rajab
  } else {
    assert.equal(p.label, null);
  }
  const src = readFileSync(join(root, 'src/lib/kalender/index.ts'), 'utf8');
  assert.ok(src.includes('islamic-umalqura'));
  assert.ok(!/ca-islamic['"]|calendar:\s*'islamic'/.test(src), 'islamic generik dilarang');
  assert.ok(src.includes('resolvedOptions'));
});

// ---------- Jawa Asapon + weton ----------
test('jangkar Asapon satu windu: Alip..Jimakir hari/pasaran/Masehi', () => {
  // Tabel jv.wikipedia Kurup Asapon (1 Sura tiap nama tahun).
  const harapan = [
    ['Alip', 1867, '1936-03-24', 'Selasa Pon'],
    ['Ehe', 1868, '1937-03-13', 'Sabtu Pahing'],
    ['Jimawal', 1869, '1938-03-03', 'Kamis Pahing'],
    ['Je', 1870, '1939-02-20', 'Senin Legi'],
    ['Dal', 1871, '1940-02-09', 'Jumat Kliwon'],
    ['Be', 1872, '1941-01-29', 'Rabu Kliwon'],
    ['Wawu', 1873, '1942-01-18', 'Minggu Wage'],
    ['Jimakir', 1874, '1943-01-07', 'Kamis Pon'],
  ];
  for (const [nama, tahun, iso, weton] of harapan) {
    const j = jawaDariTanggal(iso);
    assert.deepEqual([j.namaTahun, j.tahun, j.bulan, j.tanggal], [nama, tahun, 1, 1], iso);
    assert.equal(wetonDariTanggal(iso).weton, weton, iso);
    assert.equal(tanggalDariJawa(tahun, 1, 1), iso);
  }
  assert.deepEqual([...PANJANG_TAHUN_WINDU], [354, 355, 354, 354, 355, 354, 354, 355]);
  assert.equal(PANJANG_TAHUN_WINDU.reduce((a, b) => a + b, 0), 2835); // 81 selapan
  assert.deepEqual([...NAMA_TAHUN_WINDU],
    ['Alip', 'Ehe', 'Jimawal', 'Je', 'Dal', 'Be', 'Wawu', 'Jimakir']);
});

test('weton acuan 17 Agu 1945 Jumat Legi neptu 11 = 9 Pasa 1876 Ehe', () => {
  const w = wetonDariTanggal('1945-08-17');
  assert.deepEqual([w.weton, w.neptuHari, w.neptuPasaran, w.neptu], ['Jumat Legi', 6, 5, 11]);
  assert.equal(jawaDariTanggal('1945-08-17').label, '9 Pasa 1876 Ehe');
  // Selapan: +35 hari weton sama.
  assert.equal(wetonDariTanggal(tambahHari('1945-08-17', 35)).weton, 'Jumat Legi');
});

test('rentang Asapon dinyatakan; luar rentang weton tetap, Jawa ditolak', () => {
  assert.equal(RENTANG_JAWA.mulai, '1936-03-24');
  assert.equal(RENTANG_JAWA.selesai, '2052-08-25');
  assert.equal(jawaDariTanggal('2052-08-25').label, '29 Besar 1986 Jimakir');
  assert.equal(jawaDariTanggal('2052-08-26'), null);
  assert.equal(jawaDariTanggal('1936-03-23'), null);
  assert.equal(tanggalDariJawa(1986, 12, 30), null); // tahun terakhir dipotong
  assert.equal(panjangBulanJawa(1986, 12), 29);
  assert.equal(panjangTahunJawa(1986), 354);
  assert.equal(tanggalDariJawa(1866, 1, 1), null);
  // Weton di luar rentang tetap terhitung.
  assert.equal(wetonDariTanggal('1900-01-01').weton, 'Senin Pahing');
  assert.ok(wetonDariTanggal('2100-06-15').neptu >= 7);
  // Bolak-balik Jawa identitas sampel rentang penuh.
  for (let iso = RENTANG_JAWA.mulai; iso <= RENTANG_JAWA.selesai; iso = tambahHari(iso, 53)) {
    const j = jawaDariTanggal(iso);
    assert.equal(tanggalDariJawa(j.tahun, j.bulan, j.tanggal), iso, iso);
  }
  assert.equal(isoSah('2026-02-30'), false);
  assert.equal(isoSah('2026-02-28'), true);
});

test('teks salin lengkap: tiga kalender + weton + framing budaya', () => {
  const teks = teksTanggalLengkap('1945-08-17');
  assert.match(teks, /Jumat, 17 Agustus 1945/);
  assert.match(teks, /Hijriah: \d+ Ramadan 1364 H \(hisab tabular/);
  assert.match(teks, /Jawa: 9 Pasa 1876 Ehe \(kurup Asapon\)/);
  assert.match(teks, /Weton: Jumat Legi — neptu 11/);
  assert.match(teks, /bukan ramalan/);
  assert.match(teksTanggalLengkap('1900-01-01'), /di luar rentang dukungan kurup Asapon/);
});

// ---------- Aturan puasa / hari besar ----------
const jenisPada = (iso) => penandaHari(iso).map((p) => `${p.jenis}:${p.nama}`);
test('aturan: Senin/Kamis, Ayyamul Bidh, Arafah, Asyura/Tasua', () => {
  // Senin 14 Des 2026 (cek hari dari mesin, bukan ingatan).
  assert.ok(jenisPada('2026-12-14').some((x) => x === 'sunnah:Puasa Senin'));
  assert.ok(jenisPada('2026-12-17').some((x) => x === 'sunnah:Puasa Kamis'));
  const bidh = tanggalDariHijriah(1448, 8, 13); // 13 Syaban
  assert.ok(jenisPada(bidh).some((x) => x === 'sunnah:Ayyamul Bidh'));
  assert.ok(jenisPada(tanggalDariHijriah(1448, 12, 9)).some((x) => x === 'sunnah:Puasa Arafah'));
  assert.ok(jenisPada(tanggalDariHijriah(1449, 1, 9)).some((x) => x === 'sunnah:Puasa Tasua'));
  const asyura = jenisPada(tanggalDariHijriah(1449, 1, 10));
  assert.ok(asyura.some((x) => x === 'sunnah:Puasa Asyura'));
  assert.ok(asyura.some((x) => x === 'hari-besar:Hari Asyura'));
});

test('aturan: Ayyamul Bidh konflik haram ditandai, bukan disembunyikan', () => {
  const tasyrik13 = tanggalDariHijriah(1448, 12, 13);
  const penanda = penandaHari(tasyrik13);
  assert.ok(penanda.some((p) => p.jenis === 'haram' && /Tasyrik/.test(p.nama)));
  assert.ok(penanda.some((p) => p.jenis === 'konflik' && /Ayyamul Bidh/.test(p.nama)
    && /tidak dilakukan/.test(p.keterangan)));
  assert.ok(!penanda.some((p) => p.jenis === 'sunnah'), 'tidak ada anjuran sunnah di hari haram');
  for (const tgl of [11, 12]) {
    assert.ok(penandaHari(tanggalDariHijriah(1448, 12, tgl))
      .some((p) => p.jenis === 'haram'));
  }
  const fitri = penandaHari(tanggalDariHijriah(1448, 10, 1));
  assert.ok(fitri.some((p) => p.jenis === 'hari-besar' && p.nama === 'Idul Fitri'));
  assert.ok(fitri.some((p) => p.jenis === 'haram'));
  const adha = penandaHari(tanggalDariHijriah(1448, 12, 10));
  assert.ok(adha.some((p) => p.nama === 'Idul Adha'));
  assert.ok(adha.some((p) => p.jenis === 'haram'));
});

test('aturan: Syawal rentang anjuran, Ramadan wajib, Nuzul tradisi, hari besar', () => {
  for (let tgl = 2; tgl <= 7; tgl++) {
    const p = penandaHari(tanggalDariHijriah(1448, 10, tgl));
    assert.ok(p.some((x) => x.jenis === 'syawal' && /rentang/.test(x.nama)
      && /bukan tanggal pasti/.test(x.keterangan)), `Syawal ${tgl}`);
  }
  assert.ok(!penandaHari(tanggalDariHijriah(1448, 10, 8)).some((p) => p.jenis === 'syawal'));
  const ramadan = penandaHari(tanggalDariHijriah(1448, 9, 13));
  assert.ok(ramadan.some((p) => p.jenis === 'ramadan'));
  assert.ok(!ramadan.some((p) => p.jenis === 'sunnah'), 'Ayyamul Bidh Ramadan bukan sunnah terpisah');
  const nuzul = penandaHari(tanggalDariHijriah(1448, 9, 17));
  assert.ok(nuzul.some((p) => /Nuzulul Quran \(tradisi\)/.test(p.nama)
    && /menurut tradisi/.test(p.keterangan)));
  assert.ok(penandaHari(tanggalDariHijriah(1449, 1, 1))
    .some((p) => p.nama === 'Tahun Baru Hijriah'));
  assert.ok(penandaHari(tanggalDariHijriah(1448, 3, 12))
    .some((p) => /Maulid/.test(p.nama)));
  assert.ok(penandaHari(tanggalDariHijriah(1448, 7, 27))
    .some((p) => p.nama === 'Isra Mikraj'));
});

test('hitung mundur + .ics berlabel hisab', () => {
  const mundur = hitungMundur('2026-12-13');
  assert.deepEqual(mundur.map((x) => [x.nama, x.tanggal, x.sisaHari]), [
    ['Ramadan', '2027-02-08', 57],
    ['Idul Fitri', '2027-03-10', 87],
    ['Idul Adha', '2027-05-17', 155],
  ]);
  const acara = acaraDariTanggal('2027-02-08');
  assert.match(acara.ringkasan, /Awal Ramadan/);
  assert.match(acara.deskripsi, /±1 hari dari keputusan isbat/);
  const ics = buatIcs([acara], '20261213T000000Z');
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20270208/);
  assert.match(ics, /DTEND;VALUE=DATE:20270209/);
  assert.match(ics.replace(/\r\n /g, ''), /DESCRIPTION:[^\r]*isbat/);
  for (const baris of ics.split('\r\n')) assert.ok(baris.length <= 74, baris);
  const setahun = acaraSetahun(2027);
  assert.ok(setahun.length > 140 && setahun.length < 200, `acara 2027: ${setahun.length}`);
  assert.ok(setahun.every((a) => a.deskripsi.includes('isbat')));
});

// ---------- Registry ----------
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const bySlug = new Map(registry.map((t) => [t.slug, t]));

test('registry ISL-4: 218/17, keywords=tags, FAQ spec, meta kalimat pertama', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((x) => x.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const k = bySlug.get('konverter-hijriah');
  assert.equal(k.category, 'Islami & Budaya');
  assert.equal(k.title, 'Konverter Hijriah, Jawa & Weton — Cek Pasaran dan Neptu');
  assert.deepEqual(k.keywords, k.tags);
  assert.deepEqual(k.keywords, ['konverter hijriah', 'hijriah ke masehi', 'kalender jawa',
    'cek weton', 'weton jodoh', 'pasaran', 'neptu', 'tanggal jawa hari ini']);
  assert.deepEqual(k.faq.map((f) => f.q), [
    '1 Ramadan tahun ini tanggal berapa?', 'Apa itu weton dan neptu?',
    'Kenapa tanggal Hijriah bisa beda dari pengumuman pemerintah?',
    'Kalender Jawa dimulai dari kapan?',
  ]);
  assert.ok(k.description.startsWith('Konversi tanggal Masehi, Hijriah, dan Jawa dalam satu tempat'));
  assert.match(k.faq[1].a, /bukan ramalan dan bukan penentu jodoh/);
  assert.match(k.faq[0].a, /8 Februari 2027/);
  assert.match(k.faq[0].a, /isbat/);

  const p = bySlug.get('kalender-puasa');
  assert.equal(p.title, 'Kalender Puasa Sunnah & Hari Besar Islam');
  assert.deepEqual(p.keywords, p.tags);
  assert.deepEqual(p.keywords, ['kalender puasa', 'puasa sunnah', 'puasa senin kamis',
    'ayyamul bidh', 'hari besar islam', 'jadwal puasa sunnah', 'puasa arafah asyura']);
  assert.deepEqual(p.faq.map((f) => f.q), [
    'Puasa sunnah apa saja bulan ini?', 'Kapan Ayyamul Bidh?',
    'Hari apa saja yang haram berpuasa?', 'Kenapa tanggal hari besar bisa geser sehari?',
  ]);
  assert.ok(p.description.startsWith('Kalender puasa sunnah (Senin-Kamis, Ayyamul Bidh, Arafah, Asyura)'));
  assert.match(p.faq[1].a, /Tasyrik/);
});

test('gradien ISL-4 bebas tabrakan dua arah + glyph unik', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})', '(#[0-9a-f]{6})'\]/g)].map((m) => [m[1], m[2]]);
  for (const [a, b] of [['#0f766e', '#b45309'], ['#15803d', '#d97706']]) {
    assert.equal(pairs.filter(([x, y]) => x === a && y === b).length, 1, `${a}->${b}`);
    assert.equal(pairs.filter(([x, y]) => x === b && y === a).length, 0, `${b}->${a}`);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/^ {2}'([a-z0-9-]+)': '(.+)'[,]?$/gm)];
  for (const slug of ['konverter-hijriah', 'kalender-puasa']) {
    const mine = semua.find((m) => m[1] === slug);
    assert.ok(mine, `glyph ${slug}`);
    assert.equal(semua.filter((m) => m[2] === mine[2]).length, 1, `glyph unik ${slug}`);
  }
});

test('sumber komponen: label/framing/link, tanpa fetch/dead-link', () => {
  const kh = readFileSync(join(root, 'src/components/tools/KonverterHijriahTool.astro'), 'utf8');
  for (const pola of ['data-kh-slider', 'id="weton"', 'bukan ramalan, bukan penentu jodoh',
    '/tools/kalender-puasa/', '/tools/jadwal-sholat/', 'prefers-reduced-motion',
    'Salin tanggal lengkap', 'probeUmalqura']) {
    assert.ok(kh.includes(pola), `konverter memuat ${pola}`);
  }
  assert.ok(kh.includes('/tools/nama-bayi-islami/'), 'konverter link nama bayi ISL-8 dua arah');
  assert.ok(!kh.includes('fetch('));
  const kp = readFileSync(join(root, 'src/components/tools/KalenderPuasaTool.astro'), 'utf8');
  for (const pola of ['data-kp-grid', 'data-kp-filter', 'data-kp-sheet', 'Unduh .ics setahun',
    'Cetak kalender tahun ini', '/tools/jadwal-sholat/', '/tools/konverter-hijriah/',
    '/tools/imsakiyah-cetak/', '/tools/tasbih-digital/', 'prefers-reduced-motion',
    'pointerup']) {
    assert.ok(kp.includes(pola), `kalender memuat ${pola}`);
  }
  assert.ok(!kp.includes('/tools/nama-bayi'), 'nama bayi belum lahir, tanpa dead link');
  assert.ok(!kp.includes('fetch('));
  // Tabular dipindah utuh: falak mengimpor kalender, tidak menduplikasi.
  const falak = readFileSync(join(root, 'src/lib/falak/index.ts'), 'utf8');
  assert.ok(falak.includes("from '../kalender/index.ts'"));
  assert.ok(!falak.includes('1948440'), 'epoch tabular hanya di kalender/');
  const jadwal = readFileSync(join(root, 'src/components/tools/JadwalSholatTool.astro'), 'utf8');
  assert.ok(jadwal.includes('hisab tabular ±1 hari'));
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
  ['konverter hijriah', 'konverter-hijriah'], ['hijriah ke masehi', 'konverter-hijriah'],
  ['kalender jawa', 'konverter-hijriah'], ['cek weton', 'konverter-hijriah'],
  ['weton jodoh', 'konverter-hijriah'], ['pasaran', 'konverter-hijriah'],
  ['neptu', 'konverter-hijriah'], ['tanggal jawa hari ini', 'konverter-hijriah'],
  ['kalender puasa', 'kalender-puasa'], ['puasa sunnah', 'kalender-puasa'],
  ['puasa senin kamis', 'kalender-puasa'], ['ayyamul bidh', 'kalender-puasa'],
  ['hari besar islam', 'kalender-puasa'], ['jadwal puasa sunnah', 'kalender-puasa'],
  ['puasa arafah asyura', 'kalender-puasa'],
];

test('pencarian palet ISL-4: posisi 0 kueri konverter + kalender', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});

test('pencarian wasm ISL-4: posisi 0 kueri konverter + kalender', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-isl4-${process.pid}.cjs`;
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
const hasDist = existsSync(join(DIST, 'tools/konverter-hijriah/index.html'))
  && existsSync(join(DIST, 'tools/kalender-puasa/index.html'));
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

test('dist ISL-4: aritmetika 271 sitemap / 272 halaman, llms, kategori 6 kartu', { skip: !hasDist && 'dist ISL-4 belum dibangun' }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  assert.ok(locs.some((u) => u.includes('/tools/konverter-hijriah')));
  assert.ok(locs.some((u) => u.includes('/tools/kalender-puasa')));
  assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('konverter-hijriah') && llms.includes('kalender-puasa'));
  const cat = readFileSync(join(DIST, 'kategori/islami-budaya/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'arah-kiblat', 'imsakiyah-cetak', 'tasbih-digital',
    'konverter-hijriah', 'kalender-puasa']) {
    assert.ok(cat.includes(`/tools/${slug}`), `kartu kategori ${slug}`);
  }
  assert.ok(!cat.includes('.wasm'), 'kategori 0 .wasm');
});

test('dist ISL-4: FAQ tampil = schema = registry, title/H1/meta/canonical, link klaster', { skip: !hasDist && 'dist ISL-4 belum dibangun' }, () => {
  for (const slug of ['konverter-hijriah', 'kalender-puasa']) {
    const t = bySlug.get(slug);
    const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
    const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => { try { return JSON.parse(m[1]); } catch { return null; } });
    const faqLd = lds.flatMap((x) => (Array.isArray(x) ? x : [x])).find((x) => x?.['@type'] === 'FAQPage');
    assert.ok(faqLd, `FAQPage schema ${slug}`);
    assert.deepEqual(faqLd.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      t.faq.map((f) => [f.q, f.a]));
    const text = norm(html);
    for (const f of t.faq) {
      assert.ok(text.includes(norm(f.q)), `FAQ tampil q ${f.q}`);
      assert.ok(text.includes(norm(f.a)), `FAQ tampil a ${f.q}`);
    }
    assert.ok(norm(html.match(/<title>([^<]*)<\/title>/)[1]).includes(norm(t.seoTitle)), `title ${slug}`);
    assert.equal(norm(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]), norm(t.title), `H1 ${slug}`);
    assert.equal(unesc(html.match(/<meta name="description" content="([^"]*)"/)[1]),
      metaDescription(t.description), `meta ${slug}`);
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? '';
    assert.ok(canonical.endsWith(`/tools/${slug}/`), `canonical ${slug}: ${canonical}`);
    assert.ok(html.includes('/tools/nama-bayi-islami/'),
      `${slug} related nama bayi ISL-8`);
  }
  const kh = readFileSync(join(DIST, 'tools/konverter-hijriah/index.html'), 'utf8');
  assert.ok(kh.includes('/tools/kalender-puasa/') && kh.includes('/tools/jadwal-sholat/'));
  assert.ok(kh.includes('id="weton"'), 'deep-link #weton ada');
  const kp = readFileSync(join(DIST, 'tools/kalender-puasa/index.html'), 'utf8');
  for (const slug of ['jadwal-sholat', 'konverter-hijriah', 'imsakiyah-cetak', 'tasbih-digital']) {
    assert.ok(kp.includes(`/tools/${slug}/`), `kalender link ${slug}`);
  }
  const tasbih = readFileSync(join(DIST, 'tools/tasbih-digital/index.html'), 'utf8');
  assert.ok(tasbih.includes('/tools/kalender-puasa/'), 'tasbih link kalender dua arah');
  const jadwal = readFileSync(join(DIST, 'tools/jadwal-sholat/index.html'), 'utf8');
  assert.ok(jadwal.includes('/tools/konverter-hijriah/') && jadwal.includes('/tools/kalender-puasa/'),
    'jadwal link balik konverter+kalender');
});

test('dist ISL-4: nol tautan mati seluruh dist + CSP utuh', { skip: !hasDist && 'dist ISL-4 belum dibangun' }, () => {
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

test('dist ISL-4: chunk lazy kedua tool terukur, beranda/kategori bersih', { skip: !hasDist && 'dist ISL-4 belum dibangun' }, () => {
  const astroDir = join(DIST, '_astro');
  const chunks = readdirSync(astroDir).filter((f) => f.endsWith('.js'));
  for (const nama of ['KonverterHijriahTool', 'KalenderPuasaTool']) {
    const chunk = chunks.find((x) => x.startsWith(nama));
    assert.ok(chunk, `chunk ${nama} ada`);
    const raw = statSync(join(astroDir, chunk)).size;
    const gz = gzipSync(readFileSync(join(astroDir, chunk))).length;
    console.log(`  ${nama} chunk ${chunk}: raw ${raw} B, gzip ${gz} B`);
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
      assert.ok(!html.includes(chunk), `${label} 0 chunk ${nama}`);
      assert.ok(!html.includes('KonverterHijriahTool') && !html.includes('KalenderPuasaTool')
        && !html.includes('TasbihDigitalTool') && !html.includes('JadwalSholatTool'),
      `${label} 0 chunk kategori Islami`);
    }
  }
});
