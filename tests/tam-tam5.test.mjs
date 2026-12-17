// Tes Sprint TAM-5 (Fase 6 tambahan kategori lama):
// excel-ke-json spec §5.3.1 + sqlite-viewer §5.3.2
// (252/18/271/272, census 798). Unit: pemetaan kolom +
// konversi tipe Indonesia + CSV anti formula-injection +
// arah balik JSON/CSV; fixture XLSX asli ditulis+dibaca
// engine terpin (tanggal/mata uang/sel teks formula);
// validasi query hanya-baca + magic bytes + ekspor hasil;
// fixture DB asli sql.js (query, error apa adanya,
// query_only menolak tulis). Registry keywords=tags FAQ 5,
// gradien D-11/glyph, CROSS_LINKS dua arah, pencarian dua
// jalur, dist aritmetika/FAQ tampil=schema/nol tautan
// mati/chunk lazy/CSP/lisensi. Smoke CDP: tam-tam5-smoke.mjs.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan: node --test tests/tam-tam5.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CONTOH_SHEET, amanFormulaCsv, deteksiFormatExcel, namaHasilExcel,
  objekKeCsv, parseAngkaIndonesia, parseBalikKeTabel, parseCsv,
  parseTanggal, pemetaanDariSheet, sheetKeObjek,
} from '../src/lib/tambahan-pipeline/excel.ts';
import {
  adalahSqlite, contohQuery, formatSelDb, hasilKeCsv, hasilKeJson,
  kutipIdent, urutkanBaris, validasiQueryBaca,
} from '../src/lib/tambahan-pipeline/sqlite.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- Excel: pemetaan + konversi ----------
test('excel contoh: pemetaan tipe + objek JSON tanggal ISO', () => {
  const data = CONTOH_SHEET[0].data;
  const peta = pemetaanDariSheet(data);
  assert.deepEqual(peta.map((p) => [p.kunci, p.tipe]), [
    ['tanggal', 'tanggal'], ['produk', 'teks'], ['jumlah', 'angka'],
    ['harga_satuan', 'angka'], ['lunas', 'boolean'],
  ]);
  const objek = sheetKeObjek(data, peta);
  assert.equal(objek.length, 4);
  assert.deepEqual(objek[0], {
    tanggal: '2026-12-01', produk: 'Kopi Arabika 1kg',
    jumlah: 12, harga_satuan: 185000, lunas: true,
  });
  // Ganti nama kunci + matikan kolom.
  peta[1].kunci = 'nama_produk'; peta[4].aktif = false;
  const objek2 = sheetKeObjek(data, peta);
  assert.equal(objek2[0].nama_produk, 'Kopi Arabika 1kg');
  assert.ok(!('lunas' in objek2[0]));
});

test('excel header kosong/ganda tidak saling menimpa', () => {
  const peta = pemetaanDariSheet([
    ['nama', '', 'nama', null],
    ['a', 1, 'b', 2],
  ]);
  assert.deepEqual(peta.map((p) => p.kunci),
    ['nama', 'kolom_2', 'nama_2', 'kolom_4']);
});

test('angka Indonesia + tanggal dd/mm/yyyy eksplisit per tipe', () => {
  assert.equal(parseAngkaIndonesia('1.250.000'), 1250000);
  assert.equal(parseAngkaIndonesia('Rp1.250.000,50'), 1250000.5);
  assert.equal(parseAngkaIndonesia('3,5'), 3.5);
  assert.equal(parseAngkaIndonesia('1250000.5'), 1250000.5);
  assert.equal(parseAngkaIndonesia('(2.500)'), -2500);
  assert.equal(parseAngkaIndonesia('bukan angka'), null);
  assert.equal(parseTanggal('14/12/2026'), '2026-12-14');
  assert.equal(parseTanggal('2026-12-14'), '2026-12-14');
  assert.equal(parseTanggal('32/13/2026'), null);
  const data = [['harga', 'tgl'], ['1.250.000', '14/12/2026']];
  const peta = pemetaanDariSheet(data);
  // Bawaan teks: tidak ditebak diam-diam.
  assert.deepEqual(sheetKeObjek(data, peta),
    [{ harga: '1.250.000', tgl: '14/12/2026' }]);
  peta[0].tipe = 'angka'; peta[1].tipe = 'tanggal';
  assert.deepEqual(sheetKeObjek(data, peta),
    [{ harga: 1250000, tgl: '2026-12-14' }]);
});

test('CSV hasil anti formula-injection + kutip benar', () => {
  assert.equal(amanFormulaCsv('=2+3'), "'=2+3");
  assert.equal(amanFormulaCsv('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(amanFormulaCsv('Kopi'), 'Kopi');
  const csv = objekKeCsv(
    [{ nama: '=HYPERLINK("x")', harga: 12500, catatan: 'a,b' },
     { nama: 'Teh', harga: -500, catatan: null }],
    ['nama', 'harga', 'catatan']);
  assert.match(csv, /"'=HYPERLINK\(""x""\)",12500,"a,b"/);
  assert.match(csv, /Teh,-500,/); // angka negatif asli tidak di-escape
});

test('deteksi format dari isi: xlsx/xls lama/bukan', () => {
  assert.equal(deteksiFormatExcel(
    new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1])), 'xlsx');
  assert.equal(deteksiFormatExcel(new Uint8Array(
    [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])), 'xls-lama');
  assert.equal(deteksiFormatExcel(enc.encode('halo dunia')), 'bukan-excel');
  assert.equal(namaHasilExcel('Data Penjualan.xlsx', 'Sheet 1', 'json'),
    'Data-Penjualan-Sheet-1.json');
});

test('arah balik JSON/CSV -> tabel, bersarang dinyatakan teks', () => {
  const t = parseBalikKeTabel(
    '[{"nama":"Kopi","harga":185000},{"nama":"Teh","stok":3,"meta":{"a":1}}]');
  assert.deepEqual(t.header, ['nama', 'harga', 'stok', 'meta']);
  assert.deepEqual(t.baris[0], ['Kopi', 185000, null, null]);
  assert.equal(t.baris[1][3], '{"a":1}');
  const csv = parseBalikKeTabel('nama;harga\n"Kopi; Arabika";185000\nTeh;42000');
  assert.deepEqual(csv.header, ['nama', 'harga']);
  assert.equal(csv.baris[0][0], 'Kopi; Arabika');
  assert.deepEqual(parseCsv('a,b\r\n"1","2,5"\r\n'), [['a', 'b'], ['1', '2,5']]);
  assert.throws(() => parseBalikKeTabel('[1,2]'), /array objek/);
  assert.throws(() => parseBalikKeTabel('{rusak'), /JSON tidak valid/);
});

test('fixture XLSX asli: tulis+dibaca engine terpin', async () => {
  const writeXlsxFile = (await import('write-excel-file/node')).default;
  const readXlsxFile = (await import('read-excel-file/node')).default;
  const tmp = `/tmp/tam5-fixture-${process.pid}.xlsx`;
  await writeXlsxFile([
    {
      sheet: 'Penjualan',
      data: [
        [{ value: 'tanggal', fontWeight: 'bold' }, { value: 'produk' },
         { value: 'harga' }, { value: 'catatan' }],
        [{ value: new Date(Date.UTC(2026, 11, 14)), type: Date, format: 'dd/mm/yyyy' },
         { value: 'Kopi Arabika 1kg' },
         { value: 1250000, type: Number, format: '#,##0' },
         { value: '=2+3' }],
      ],
    },
    { sheet: 'Kedua', data: [['x'], [1]] },
  ]).toFile(tmp);
  const sheets = await readXlsxFile(tmp);
  assert.deepEqual(sheets.map((s) => s.sheet), ['Penjualan', 'Kedua']);
  const peta = pemetaanDariSheet(sheets[0].data);
  const objek = sheetKeObjek(sheets[0].data, peta);
  assert.equal(objek[0].tanggal, '2026-12-14');
  assert.equal(objek[0].harga, 1250000);
  assert.equal(objek[0].catatan, '=2+3'); // teks formula tetap teks
  const csv = objekKeCsv(objek, peta.map((p) => p.kunci));
  assert.match(csv, /'=2\+3/); // CSV-nya yang dilindungi
});

// ---------- SQLite: hanya-baca ----------
test('magic bytes SQLite + kutip identifier', () => {
  assert.ok(adalahSqlite(enc.encode('SQLite format 3\0sisa')));
  assert.ok(!adalahSqlite(enc.encode('SQLite format 2\0sisa')));
  assert.ok(!adalahSqlite(new Uint8Array([0x50, 0x4b, 3, 4])));
  assert.equal(kutipIdent('tabel "aneh"'), '"tabel ""aneh"""');
});

test('validasi query: SELECT lolos, tulis ditolak segala rupa', () => {
  for (const q of [
    'SELECT * FROM produk LIMIT 100;',
    'WITH x AS (SELECT 1) SELECT * FROM x',
    'EXPLAIN QUERY PLAN SELECT * FROM produk',
    'PRAGMA table_info(produk)',
    "SELECT 'delete from x' AS teks", // kata tulis di string bukan perintah
    'select count(*) from pesanan -- hapus nanti',
  ]) assert.ok(validasiQueryBaca(q).ok, q);
  for (const q of [
    'DELETE FROM produk',
    'INSERT INTO produk VALUES (1)',
    'WITH x AS (SELECT 1) DELETE FROM produk',
    'SELECT 1; DROP TABLE produk',
    'PRAGMA journal_mode=WAL',
    'PRAGMA writable_schema=ON',
    'ATTACH DATABASE \'x.db\' AS x',
    'VACUUM',
    'CREATE TABLE jahat (x)',
    '',
  ]) assert.ok(!validasiQueryBaca(q).ok, q || '(kosong)');
  assert.match(validasiQueryBaca('DELETE FROM produk').pesan, /hanya-baca/);
});

test('ekspor hasil CSV/JSON + sortir + format sel', () => {
  const hasil = {
    kolom: ['nama', 'harga', 'data'],
    baris: [['=cmd', 12500, new Uint8Array([0, 255])],
            ['Teh', null, null]],
    terpotong: false, ms: 3,
  };
  assert.match(hasilKeCsv(hasil), /'=cmd,12500,blob:2B:00ff/);
  const json = JSON.parse(hasilKeJson(hasil));
  assert.equal(json[0].data, 'blob:2B:00ff');
  assert.equal(json[1].harga, null);
  assert.equal(formatSelDb(null), 'NULL');
  assert.equal(formatSelDb(new Uint8Array(5)), 'BLOB 5 byte');
  const urut = urutkanBaris([[3], [null], [1]], 0, true);
  assert.deepEqual(urut, [[1], [3], [null]]); // NULL terakhir
  const chips = contohQuery([
    { nama: 'produk', jenis: 'table', sql: '', tabelInduk: 'produk' },
    { nama: 'sqlite_sequence', jenis: 'table', sql: '', tabelInduk: 'x' },
  ]);
  assert.ok(chips[0].sql.includes('FROM "produk"'));
  assert.ok(!chips.some((c) => c.sql.includes('sqlite_sequence"')));
});

test('fixture DB asli sql.js: query + error + query_only', async () => {
  const initSqlJs = (await import('sql.js')).default;
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  db.run("CREATE TABLE produk (id INTEGER PRIMARY KEY, nama TEXT, harga INTEGER);"
    + "INSERT INTO produk VALUES (1,'Kopi',185000),(2,'Teh',42000);");
  const bytes = db.export();
  assert.ok(adalahSqlite(bytes));
  const db2 = new SQL.Database(bytes);
  db2.run('PRAGMA query_only = ON;');
  const res = db2.exec('SELECT nama, harga FROM produk ORDER BY harga DESC');
  assert.deepEqual(res[0].values, [['Kopi', 185000], ['Teh', 42000]]);
  assert.throws(() => db2.exec('SELECT * FROM tidakada'),
    /no such table: tidakada/);
  assert.throws(() => db2.run("INSERT INTO produk VALUES (3,'X',1)"),
    /readonly/i);
  db.close(); db2.close();
});

// ---------- Registry ----------
const HARAP = {
  'excel-ke-json': {
    kategori: 'Developer, Kode & Format Data',
    seo: 'Excel ke JSON & CSV — Konversi XLSX Tanpa Upload',
    kw: ['excel ke json', 'xlsx to json', 'excel ke csv',
      'json ke excel', 'convert excel online'],
    faq: [/diunggah/, /\.xls lama/, /formula/, /Indonesia/, /batas/],
  },
  'sqlite-viewer': {
    kategori: 'Developer, Kode & Format Data',
    seo: 'SQLite Viewer Online — Buka & Query File .db Tanpa Upload',
    kw: ['sqlite viewer online', 'buka file db', 'sqlite browser',
      'query sqlite online', 'lihat isi database'],
    faq: [/diunggah/, /mengubah data/, /ukuran maksimum/,
      /berkas apa/i, /query apa/i],
  },
};
test('registry TAM-5: 248/18, keywords=tags, FAQ 5, meta, kategori rumah', () => {
  for (const [slug, h] of Object.entries(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, h.kategori, slug);
    assert.equal(t.compiler, 'js');
    assert.equal(t.component, slug);
    assert.equal(t.wasm, '');
    assert.equal(t.seoTitle, h.seo);
    assert.equal(t.title, h.seo);
    assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
    for (const k of h.kw) assert.ok(t.keywords.includes(k), `keyword spec ${slug}: ${k}`);
    assert.equal(t.faq.length, 5);
    h.faq.forEach((pola, i) => assert.match(`${t.faq[i].q} ${t.faq[i].a}`, pola, `FAQ ${slug} ${i}`));
    assert.ok(t.howTo.length >= 3);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Developer, Kode & Format Data'), jumlahToolKategori('Developer, Kode & Format Data'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Developer, Kode & Format Data') >= 24,
    'kategori tidak menyusut dari 24 tool saat sprint ini');
});

test('gradien D-11 + glyph + CROSS_LINKS dua arah + pin engine TAM-5', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['excel-ke-json', '#10b981>#15803d', '#15803d>#10b981'],
    ['sqlite-viewer', '#0284c7>#1e40af', '#1e40af>#0284c7'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  assert.match(cats, /\{n\} tool gratis untuk bekerja/);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of Object.keys(HARAP)) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  for (const [slug, komp] of [['excel-ke-json', 'ExcelKeJsonTool'],
    ['sqlite-viewer', 'SqliteViewerTool']]) {
    assert.ok(slugPage.includes(`'${slug}': '${komp}.astro'`), `map ${slug}`);
  }
  const tautan = (slug) => {
    const m = slugPage.match(new RegExp(`  '${slug}': \\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1]) : [];
  };
  const pasangan = [
    ['excel-ke-json', 'json-csv'],
    ['excel-ke-json', 'csv-viewer'],
    ['excel-ke-json', 'json-format'],
    ['excel-ke-json', 'sqlite-viewer'],
    ['sqlite-viewer', 'sql-formatter'],
    ['sqlite-viewer', 'json-format'],
    ['sqlite-viewer', 'file-type-detector'],
  ];
  for (const [a, b] of pasangan) {
    assert.ok(tautan(a).includes(b), `${a} -> ${b}`);
    assert.ok(tautan(b).includes(a), `${b} -> ${a} (tautan balik)`);
  }
  // Pin eksplisit D-9 + notice lisensi D-12 + nol penyimpanan/jaringan.
  const pkg = readJson('package.json');
  assert.equal(pkg.dependencies['read-excel-file'], '9.3.27');
  assert.equal(pkg.dependencies['write-excel-file'], '4.1.13');
  assert.equal(pkg.dependencies['sql.js'], '1.17.0');
  for (const lisensi of ['read-excel-file-MIT.txt',
    'write-excel-file-MIT.txt', 'sql-js-MIT.txt']) {
    const isi = readFileSync(join(root, 'public/licenses', lisensi), 'utf8');
    assert.match(isi, /MIT/, lisensi);
  }
  for (const berkas of ['src/lib/tambahan-pipeline/excel.ts',
    'src/lib/tambahan-pipeline/sqlite.ts',
    'src/components/tools/ExcelKeJsonTool.astro',
    'src/components/tools/SqliteViewerTool.astro']) {
    const isi = readFileSync(join(root, berkas), 'utf8');
    assert.ok(!/localStorage|sessionStorage|indexedDB|console\.(log|info|debug)/.test(isi),
      `${berkas} nol penyimpanan/console`);
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(isi),
      `${berkas} nol jaringan`);
  }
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
  ['excel ke json', 'excel-ke-json'],
  ['xlsx to json', 'excel-ke-json'],
  ['excel ke csv', 'excel-ke-json'],
  ['json ke excel', 'excel-ke-json'],
  ['convert excel online', 'excel-ke-json'],
  ['sqlite viewer online', 'sqlite-viewer'],
  ['buka file db', 'sqlite-viewer'],
  ['sqlite browser', 'sqlite-viewer'],
  ['query sqlite online', 'sqlite-viewer'],
  ['lihat isi database', 'sqlite-viewer'],
  ['sqlite viewer', 'sqlite-viewer'],
];
test('pencarian palet TAM-5: posisi 0 kueri representatif', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm TAM-5: posisi 0 kueri representatif', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam5-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest.search));
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(typeof globalThis.wasmRun, 'function');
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
const hasDist = Object.keys(HARAP)
  .every((slug) => existsSync(join(DIST, `tools/${slug}/index.html`)));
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

test('dist TAM-5: aritmetika 271 sitemap / 272 halaman, llms, kategori',
  { skip: !hasDist && 'dist TAM-5 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
    }
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
    }
    assert.match(llms, regexJumlahAlat());
    const html = readFileSync(
      join(DIST, 'kategori/developer-kode-format-data/index.html'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(html.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist TAM-5: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist TAM-5 belum dibangun' }, () => {
    for (const slug of Object.keys(HARAP)) {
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
      // Blok Engine & lisensi tertaut notice.
      assert.ok(html.includes('Engine &amp; lisensi'), `lisensi blok ${slug}`);
    }
    const pasangan = {
      'excel-ke-json': ['json-csv', 'csv-viewer', 'sqlite-viewer'],
      'sqlite-viewer': ['sql-formatter', 'excel-ke-json', 'file-type-detector'],
    };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['json-csv', 'excel-ke-json'],
      ['csv-viewer', 'excel-ke-json'],
      ['sql-formatter', 'sqlite-viewer'],
      ['file-type-detector', 'sqlite-viewer']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-5: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist TAM-5 belum dibangun' }, () => {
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
      'excel-ke-json': ['hasil-json-ke-excel.xlsx'],
      'sqlite-viewer': ['hasil-query-sqlite.csv'],
    };
    for (const slug of Object.keys(HARAP)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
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
      assert.ok(raw < 25 * 1024 * 1024, 'di bawah gerbang 25 MiB');
      for (const halaman of ['index.html',
        'kategori/developer-kode-format-data/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
        assert.ok(!h.includes('/sqlite/'), `${halaman} tanpa aset sqlite`);
      }
    }
    // Engine excel tidak di beranda; wasm sql.js self-host terukur.
    const beranda = readFileSync(join(DIST, 'index.html'), 'utf8');
    assert.ok(!/read-excel|write-excel|sql-wasm/.test(beranda));
    const wasm = statSync(join(DIST, 'sqlite/sql-wasm-browser.wasm')).size;
    const glue = statSync(join(DIST, 'sqlite/sql-wasm-browser.js')).size;
    console.log(`sql.js wasm ${wasm} B / glue ${glue} B (self-host lazy)`);
    assert.equal(wasm, 688280);
    assert.ok(existsSync(join(DIST, 'sqlite/sqlite-worker.js')));
    for (const lisensi of ['read-excel-file-MIT.txt',
      'write-excel-file-MIT.txt', 'sql-js-MIT.txt']) {
      assert.ok(existsSync(join(DIST, 'licenses', lisensi)), lisensi);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("default-src 'self';"), 'CSP default-src utuh');
  });
