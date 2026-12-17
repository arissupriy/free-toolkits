// Tes Sprint TAM-2 (Fase 6 tambahan kategori lama):
// pdf-booklet spec §5.2.8 + potong-halaman-pdf §5.2.9 +
// bandingkan-pdf §5.2.7 (252/18/271/272, census 777).
// Unit: urutan booklet fixture 8/12/16 + ganjil kosong,
// N-up, petunjuk duplex, penempatan halaman berotasi,
// geometri crop 0/90/180/270 + preset + margin otomatis +
// teks terpotong + rentang, diff kata + peta halaman
// fixture revisi + laporan. Engine pdf-lib: booklet hasil
// jumlah/ukuran lembar persis, crop CropBox persis +
// rotasi, contoh fiktif. Registry keywords=tags FAQ 5,
// gradien D-11/glyph, CROSS_LINKS dua arah, pencarian dua
// jalur, dist aritmetika/FAQ tampil=schema/nol tautan
// mati/chunk lazy/CSP. Smoke CDP: tam-tam2-smoke.mjs.
// Safari/Firefox/perangkat nyata UNVERIFIED headless.
// Jalankan: node --test tests/tam-tam2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, degrees } from 'pdf-lib';

import {
  sisiBooklet, sisiNup, sisiUntukMode, halamanKosongBooklet,
  petunjukDuplex, penempatanHalaman, ukuranLembar, KERTAS,
  jepitCrop, kotakCropPdf, cropPresetRasio, cropMarginOtomatis,
  teksTerpotong, parseRentangHalaman, dimensiSesudahCrop,
  diffKata, bandingkanHalaman, ringkasanBanding, laporanBandingHtml,
} from '../src/lib/tambahan-pipeline/pdf-tam2.ts';
import {
  susunBooklet, potongMarginPdf, contohBooklet, contohCrop, contohBanding,
} from '../src/lib/tambahan-pipeline/pdf-tam2-engine.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Booklet: urutan fixture ----------
test('urutan booklet 8/12/16 dikunci fixture jilid tengah', () => {
  const sel = (n) => sisiBooklet(n).map((s) => s.sel);
  assert.deepEqual(sel(8), [[8, 1], [2, 7], [6, 3], [4, 5]]);
  assert.deepEqual(sel(12),
    [[12, 1], [2, 11], [10, 3], [4, 9], [8, 5], [6, 7]]);
  assert.deepEqual(sel(16),
    [[16, 1], [2, 15], [14, 3], [4, 13], [12, 5], [6, 11], [10, 7], [8, 9]]);
  assert.deepEqual(sisiBooklet(8).map((s) => s.sisi),
    ['depan', 'belakang', 'depan', 'belakang']);
  // Ganjil: kosong di akhir dinyatakan.
  assert.deepEqual(sel(10), [[null, 1], [2, null], [10, 3], [4, 9], [8, 5], [6, 7]]);
  assert.equal(halamanKosongBooklet(10), 2);
  assert.equal(halamanKosongBooklet(8), 0);
  assert.equal(halamanKosongBooklet(1), 3);
  assert.deepEqual(sisiBooklet(0), []);
});

test('N-up berurutan + petunjuk duplex per mode/orientasi', () => {
  assert.deepEqual(sisiNup(5, 2).map((s) => s.sel), [[1, 2], [3, 4], [5, null]]);
  assert.deepEqual(sisiNup(5, 4).map((s) => s.sel),
    [[1, 2, 3, 4], [5, null, null, null]]);
  assert.equal(sisiUntukMode('booklet', 8).length, 4);
  assert.match(petunjukDuplex('booklet', 'lanskap'), /sisi pendek/);
  assert.match(petunjukDuplex('booklet', 'lanskap'), /jangan urutkan ulang/);
  assert.match(petunjukDuplex('2up', 'lanskap'), /sisi pendek/);
  assert.match(petunjukDuplex('4up', 'potret'), /sisi panjang/);
  assert.deepEqual(ukuranLembar('F4', 'potret'),
    { w: KERTAS.F4.w, h: KERTAS.F4.h });
  assert.ok(Math.abs(KERTAS.F4.h / KERTAS.F4.w - 330 / 210) < 1e-9, 'F4 210x330');
});

test('penempatan halaman berotasi: asal + rotate per kuadran', () => {
  // Sel 400x300 di (0,0), halaman tampil 200x300 (emb 300x200 rot 90).
  const p90 = penempatanHalaman(300, 200, 90, 0, 0, 400, 300);
  assert.equal(p90.rotate, -90);
  assert.equal(p90.skala, 1);
  assert.deepEqual([p90.x, p90.y], [100, 300]);
  const p0 = penempatanHalaman(200, 300, 0, 0, 0, 400, 300);
  assert.deepEqual([p0.x, p0.y, p0.rotate], [100, 0, 0]);
  const p180 = penempatanHalaman(200, 300, 180, 0, 0, 400, 300);
  assert.deepEqual([p180.x, p180.y, p180.rotate], [300, 300, -180]);
  const p270 = penempatanHalaman(300, 200, 270, 0, 0, 400, 300);
  assert.deepEqual([p270.x, p270.y, p270.rotate], [300, 0, -270]);
});

// ---------- Crop: geometri ----------
test('kotak crop PDF per rotasi 0/90/180/270 dikunci', () => {
  const box = { x: 0, y: 0, width: 200, height: 400 };
  const crop = { kiri: .1, atas: .2, kanan: .3, bawah: .05 };
  assert.deepEqual(kotakCropPdf(box, 0, crop),
    { x: 20, y: 20, width: 120, height: 300 });
  assert.deepEqual(kotakCropPdf(box, 90, crop),
    { x: 40, y: 40, width: 150, height: 240 });
  assert.deepEqual(kotakCropPdf(box, 180, crop),
    { x: 60, y: 80, width: 120, height: 300 });
  assert.deepEqual(kotakCropPdf(box, 270, crop),
    { x: 10, y: 120, width: 150, height: 240 });
  // Offset CropBox bukan nol ikut terbawa.
  assert.deepEqual(kotakCropPdf({ x: 50, y: 60, width: 200, height: 400 }, 0, crop),
    { x: 70, y: 80, width: 120, height: 300 });
  const jepit = jepitCrop({ kiri: .8, kanan: .8, atas: -1, bawah: 2 });
  assert.ok(jepit.kiri + jepit.kanan <= .95 + 1e-9);
  assert.equal(jepit.atas, 0);
});

test('preset rasio + margin otomatis + teks terpotong + rentang', () => {
  const persegi = cropPresetRasio(210, 297, 1);
  assert.ok(Math.abs(persegi.atas - persegi.bawah) < 1e-9);
  const d = dimensiSesudahCrop(210, 297, persegi);
  assert.ok(Math.abs(d.lebarMm - d.tinggiMm) < 1e-6, 'hasil persegi');
  assert.deepEqual(cropPresetRasio(210, 297, 210 / 297),
    { kiri: 0, kanan: 0, atas: 0, bawah: 0 });
  const kotak = [
    { kiri: .2, atas: .15, kanan: .25, bawah: .3 },
    { kiri: .3, atas: .1, kanan: .2, bawah: .5 },
  ];
  const otomatis = cropMarginOtomatis(kotak, .02);
  assert.ok(Math.abs(otomatis.kiri - .18) < 1e-9);
  assert.ok(Math.abs(otomatis.atas - .08) < 1e-9);
  assert.equal(cropMarginOtomatis([]), null, 'scan tanpa teks: tidak tersedia');
  assert.equal(teksTerpotong(kotak, otomatis), 0);
  assert.equal(teksTerpotong(kotak,
    { kiri: .25, atas: 0, kanan: 0, bawah: 0 }), 1);
  assert.deepEqual(parseRentangHalaman('1-3,5', 8), [1, 2, 3, 5]);
  assert.deepEqual(parseRentangHalaman(' 2 , 2-3 ', 8), [2, 3]);
  for (const buruk of ['', '0', '9', '3-1', 'a', '1,,2', '1-']) {
    assert.equal(parseRentangHalaman(buruk, 8), null, buruk);
  }
});

// ---------- Bandingkan: diff fixture ----------
test('diff kata + peta halaman fixture revisi (berubah/baru/hilang)', () => {
  const d = diffKata('biaya lima juta rupiah dibayar awal bulan',
    'biaya enam juta rupiah dibayar awal bulan termasuk pajak');
  assert.equal(d.tambah, 3); // enam, termasuk, pajak
  assert.equal(d.hapus, 1); // lima
  assert.ok(d.potongan.some((p) => p.jenis === 'hapus' && p.teks === 'lima'));
  assert.ok(d.potongan.some((p) => p.jenis === 'tambah' && p.teks.includes('enam')));

  const a = ['sama persis', 'biaya lima juta', 'halaman lama'];
  const b = ['sama persis', 'biaya enam juta', 'halaman lama', 'lampiran baru'];
  const h = bandingkanHalaman(a, b);
  assert.deepEqual(h.halaman.map((x) => x.status),
    ['sama', 'berubah', 'sama', 'baru']);
  assert.deepEqual(h.ringkasan,
    { sama: 2, berubah: 1, baru: 1, hilang: 0, kataTambah: 3, kataHapus: 1 });
  const hilang = bandingkanHalaman(b, a);
  assert.equal(hilang.halaman[3].status, 'hilang');
  assert.equal(hilang.ringkasan.kataHapus, 3);
  // Scan tanpa teks dua sisi: sama secara teks, dinyatakan.
  const scan = bandingkanHalaman([''], ['']);
  assert.equal(scan.halaman[0].status, 'sama');
  assert.equal(scan.halaman[0].adaTeksA, false);

  const info = { namaA: 'lama.pdf', namaB: 'baru.pdf', halamanA: 3, halamanB: 4 };
  const ringkasan = ringkasanBanding(info, h);
  assert.match(ringkasan, /Berubah 1/);
  assert.match(ringkasan, /Halaman 4: baru/);
  const laporan = laporanBandingHtml(info, h, a, b);
  assert.match(laporan, /<!doctype html>/);
  assert.match(laporan, /<ins>enam<\/ins>/);
  assert.match(laporan, /<del>lima<\/del>/);
  assert.ok(!laporan.includes('http://') && !laporan.includes('https://'),
    'laporan tanpa aset eksternal');
  const jahat = laporanBandingHtml(
    { ...info, namaA: '<script>x</script>.pdf' }, h, a, b);
  assert.ok(!jahat.includes('<script>x'), 'nama berkas ter-escape di laporan');
});

// ---------- Engine pdf-lib ----------
async function fixturePdf(jumlah, { rotasiHalaman = 0 } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 1; i <= jumlah; i++) {
    const page = doc.addPage([419.53, 595.28]);
    page.drawText(`Halaman ${i}`, { x: 56, y: 500, size: 28, font });
    if (i === rotasiHalaman) page.setRotation(degrees(90));
  }
  const bytes = await doc.save();
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

test('engine booklet: lembar + ukuran kertas persis, rotasi sumber lolos', async () => {
  const src = await fixturePdf(8, { rotasiHalaman: 3 });
  const out = await susunBooklet(src, 'modul.pdf',
    { mode: 'booklet', kertas: 'A4', orientasi: 'lanskap', marginMm: 6 });
  assert.equal(out.lembar, 4);
  assert.equal(out.halaman, 8);
  const doc = await PDFDocument.load(out.buffer);
  assert.equal(doc.getPageCount(), 4);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(Math.abs(width - KERTAS.A4.h) < .01 && Math.abs(height - KERTAS.A4.w) < .01,
    `lembar A4 lanskap ${width}x${height}`);
  const f4 = await susunBooklet(await fixturePdf(5), 'modul.pdf',
    { mode: '4up', kertas: 'F4', orientasi: 'potret', marginMm: 0 });
  assert.equal(f4.lembar, 2);
  const docF4 = await PDFDocument.load(f4.buffer);
  assert.ok(Math.abs(docF4.getPage(0).getSize().height - KERTAS.F4.h) < .01);
  await assert.rejects(
    susunBooklet(new TextEncoder().encode('bukan pdf').buffer, 'x.pdf',
      { mode: '2up', kertas: 'A4', orientasi: 'potret', marginMm: 0 }),
    /bukan PDF yang valid/);
});

test('engine crop: CropBox persis + halaman lain utuh + rotasi', async () => {
  const src = await fixturePdf(3, { rotasiHalaman: 2 });
  const crop = { kiri: .1, atas: .2, kanan: .1, bawah: .2 };
  const out = await potongMarginPdf(src, 'dok.pdf', { crop, halaman: [1, 2] });
  assert.equal(out.dipotong, 2);
  const doc = await PDFDocument.load(out.buffer);
  const cb1 = doc.getPage(0).getCropBox();
  assert.ok(Math.abs(cb1.width - 419.53 * .8) < .1, `lebar crop ${cb1.width}`);
  assert.ok(Math.abs(cb1.height - 595.28 * .6) < .1);
  const cb2 = doc.getPage(1).getCropBox();
  // Halaman rotasi 90: fraksi tampil atas/bawah memotong sumbu x PDF.
  assert.ok(Math.abs(cb2.width - 419.53 * .6) < .1, `crop rotasi lebar ${cb2.width}`);
  assert.ok(Math.abs(cb2.height - 595.28 * .8) < .1);
  assert.equal(doc.getPage(1).getRotation().angle, 90, 'rotasi dipertahankan');
  const cb3 = doc.getPage(2).getCropBox();
  assert.ok(Math.abs(cb3.width - 419.53) < .1, 'halaman tak target utuh');
  await assert.rejects(
    potongMarginPdf(src, 'dok.pdf', { crop, halaman: [99] }),
    /Tidak ada halaman target/);
});

test('contoh fiktif ketiga tool valid + revisi contoh terdeteksi', async () => {
  const booklet = await PDFDocument.load(await contohBooklet());
  assert.equal(booklet.getPageCount(), 8);
  const crop = await PDFDocument.load(await contohCrop());
  assert.equal(crop.getPageCount(), 3);
  const c = await contohBanding();
  assert.equal((await PDFDocument.load(c.a)).getPageCount(), 4);
  assert.equal((await PDFDocument.load(c.b)).getPageCount(), 5);
});

// ---------- Komponen: pola wajib ----------
test('komponen TAM-2 memuat konsep + pembeda + tanpa fetch', () => {
  const harap = {
    PdfBookletTool: ['data-bk-lembar', 'data-bk-file', 'data-bk-mode',
      'data-bk-kertas', 'data-bk-orientasi', 'data-bk-margin', 'data-bk-duplex',
      'data-bk-unduh', 'data-bk-zoom-tambah', 'bk-garis-lipat', 'bk-balik',
      'creep', 'halaman kosong ditambahkan',
      '/tools/merge-pdf/', '/tools/rotate-reorder-pdf/', ':global'],
    PotongHalamanPdfTool: ['data-cp-bingkai', 'data-cp-handle', 'data-cp-preset',
      'data-cp-stepper', 'data-cp-scope', 'data-cp-rentang', 'data-cp-strip',
      'data-cp-peringatan', 'data-cp-unduh', 'bukan redaksi',
      'masih ada di dalam berkas', 'Margin otomatis tidak tersedia',
      '/tools/delete-pdf-pages/', '/tools/pdf-booklet/', ':global'],
    BandingkanPdfTool: ['data-bp-file-a', 'data-bp-file-b', 'data-bp-peta',
      'data-bp-ba', 'data-bp-ba-range', 'data-bp-diff-a', 'data-bp-diff-b',
      'data-bp-lompat', 'data-bp-unduh', 'data-bp-salin',
      'kebenaran utama', 'hanya diff visual', 'laporan-bandingkan-pdf.html',
      '/tools/diff-checker/', '/tools/pdf-extract-text/', ':global'],
  };
  for (const [nama, pola] of Object.entries(harap)) {
    const komp = readFileSync(join(root, `src/components/tools/${nama}.astro`), 'utf8');
    for (const p of pola) assert.ok(komp.includes(p), `${nama} memuat ${p}`);
    assert.ok(!komp.includes('fetch('), `${nama} tanpa fetch`);
    assert.ok(komp.includes('prefers-reduced-motion'), `${nama} reduced-motion`);
    assert.ok(komp.includes('50 * 1024 * 1024'), `${nama} cap berlabel`);
  }
  const kanvas = readFileSync(join(root, 'src/lib/pdf-pipeline/page-canvas.ts'), 'utf8');
  for (const p of ['renderHalaman', 'teksHalaman', 'teksSemuaHalaman',
    'convertToViewportPoint']) {
    assert.ok(kanvas.includes(p), `page-canvas memuat ${p}`);
  }
});

// ---------- Registry ----------
const HARAP = {
  'pdf-booklet': {
    seo: 'Booklet & N-up PDF — Susun Halaman Siap Cetak Jilid',
    kw: ['booklet pdf', 'n up pdf', 'cetak booklet', '2 halaman 1 lembar', 'susun halaman pdf'],
    faq: [/mencetak booklet bolak-balik/, /Kertas apa/, /diunggah/, /halaman kosong/, /imposition/],
  },
  'potong-halaman-pdf': {
    seo: 'Potong Margin PDF — Crop Halaman Tanpa Upload',
    kw: ['potong margin pdf', 'crop pdf online', 'buang margin pdf', 'potong halaman pdf', 'trim pdf'],
    faq: [/bedanya dengan menghapus halaman/, /semua halaman sekaligus/, /benar-benar hilang/, /diunggah/, /memotong teks/],
  },
  'bandingkan-pdf': {
    seo: 'Bandingkan Dua PDF — Lihat Perbedaan Teks & Halaman',
    kw: ['bandingkan pdf', 'compare pdf', 'perbedaan dua pdf', 'diff pdf', 'cek revisi pdf'],
    faq: [/kontrak saya diunggah/, /diff visual dan diff teks/, /jumlah halaman beda/, /hasil scan/, /dibagikan/],
  },
};
test('registry TAM-2: 246/18, Dokumen 18, keywords=tags, FAQ 5, meta', () => {
  for (const [slug, h] of Object.entries(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Dokumen & PDF', slug);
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
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}: ${meta}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Dokumen & PDF'), jumlahToolKategori('Dokumen & PDF'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Dokumen & PDF') >= 24,
    'kategori tidak menyusut dari 24 tool saat sprint ini');
  const catsTs = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  assert.match(catsTs, /'Dokumen & PDF': \[\s*\n\s*'\{n\} tool PDF/);
});

test('gradien D-11 + glyph + CROSS_LINKS dua arah TAM-2', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['pdf-booklet', '#fbbf24>#ea580c', '#ea580c>#fbbf24'],
    ['potong-halaman-pdf', '#f97316>#b45309', '#b45309>#f97316'],
    ['bandingkan-pdf', '#8b5cf6>#4338ca', '#4338ca>#8b5cf6'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of Object.keys(HARAP)) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  for (const [slug, komp] of [['pdf-booklet', 'PdfBookletTool'],
    ['potong-halaman-pdf', 'PotongHalamanPdfTool'],
    ['bandingkan-pdf', 'BandingkanPdfTool']]) {
    assert.ok(slugPage.includes(`'${slug}': '${komp}.astro'`), `map ${slug}`);
  }
  const tautan = (slug) => {
    const m = slugPage.match(new RegExp(`  '${slug}': \\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1]) : [];
  };
  const pasangan = [
    ['pdf-booklet', 'merge-pdf'], ['pdf-booklet', 'rotate-reorder-pdf'],
    ['pdf-booklet', 'potong-halaman-pdf'], ['pdf-booklet', 'images-to-pdf'],
    ['potong-halaman-pdf', 'delete-pdf-pages'],
    ['potong-halaman-pdf', 'compress-pdf'],
    ['potong-halaman-pdf', 'rotate-reorder-pdf'],
    ['bandingkan-pdf', 'diff-checker'], ['bandingkan-pdf', 'pdf-extract-text'],
    ['bandingkan-pdf', 'merge-pdf'], ['bandingkan-pdf', 'rotate-reorder-pdf'],
  ];
  for (const [a, b] of pasangan) {
    assert.ok(tautan(a).includes(b), `${a} -> ${b}`);
    assert.ok(tautan(b).includes(a), `${b} -> ${a} (tautan balik)`);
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
  ['booklet pdf', 'pdf-booklet'], ['cetak booklet', 'pdf-booklet'],
  ['2 halaman 1 lembar', 'pdf-booklet'], ['n up pdf', 'pdf-booklet'],
  ['potong margin pdf', 'potong-halaman-pdf'],
  // Frasa generik "crop pdf" milik tool khusus crop; pdf-atur-halaman-pro
  // (Wave B, crop/resize salah satu dari banyak operasi) memakai frasa
  // spesifik "crop resize halaman pdf" agar tidak seri skor palet lalu
  // menang tie-break alfabet atas tool khususnya.
  ['crop pdf', 'potong-halaman-pdf'],
  ['buang margin pdf', 'potong-halaman-pdf'],
  ['trim pdf', 'potong-halaman-pdf'],
  ['bandingkan pdf', 'bandingkan-pdf'], ['compare pdf', 'bandingkan-pdf'],
  ['perbedaan dua pdf', 'bandingkan-pdf'], ['diff pdf', 'bandingkan-pdf'],
];
test('pencarian palet TAM-2: posisi 0 kueri representatif', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm TAM-2: posisi 0 kueri representatif', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam2-${process.pid}.cjs`;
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

test('dist TAM-2: aritmetika 271 sitemap / 272 halaman, llms, kategori',
  { skip: !hasDist && 'dist TAM-2 belum dibangun' }, () => {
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
    const html = readFileSync(join(DIST, 'kategori/dokumen-pdf/index.html'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(html.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist TAM-2: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist TAM-2 belum dibangun' }, () => {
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
    }
    const pasangan = {
      'pdf-booklet': ['merge-pdf', 'rotate-reorder-pdf', 'potong-halaman-pdf'],
      'potong-halaman-pdf': ['delete-pdf-pages', 'pdf-booklet', 'compress-pdf'],
      'bandingkan-pdf': ['diff-checker', 'pdf-extract-text', 'merge-pdf'],
    };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['merge-pdf', 'pdf-booklet'],
      ['delete-pdf-pages', 'potong-halaman-pdf'],
      ['diff-checker', 'bandingkan-pdf'],
      ['rotate-reorder-pdf', 'bandingkan-pdf']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-2: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist TAM-2 belum dibangun' }, () => {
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
      'pdf-booklet': ['halaman kosong ditambahkan', 'bk-garis-lipat'],
      'potong-halaman-pdf': ['Margin otomatis tidak tersedia', 'cp-thumb-bingkai'],
      'bandingkan-pdf': ['laporan-bandingkan-pdf.html', 'bp-sel-berubah'],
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
      for (const halaman of ['index.html', 'kategori/dokumen-pdf/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("default-src 'self';"), 'CSP default-src utuh');
  });
