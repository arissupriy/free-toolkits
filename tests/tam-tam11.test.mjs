// Tes Sprint TAM-11 (Fase 6): pdf-ke-excel §5.2.4 +
// edit-pdf §5.2.1 (258/18/277/278, census 834).
// Unit: deteksi kisi tabel heuristik fixture bergaris/
// tanpa garis/sel gabungan/sensitivitas/prosa dua
// kolom, pengetikan sel angka Indonesia + kode nol/
// tanggal/persen tetap teks, CSV anti formula-injection,
// transformasi rotasi 0/90/180/270 melawan viewport
// pdf.js. BUKTI: contoh tabel -> item+garis pdf.js ->
// deteksi -> XLSX multi-sheet tulisXlsxSheets dibaca
// ulang read-excel-file angka utuh + formula tetap
// teks; contoh formulir AcroForm teks/centang/radio/
// pilihan terbaca + diisi + elemen overlay teks/bentuk/
// gambar di halaman normal & rotasi 90 terekstrak pada
// posisi fraksi yang benar, metadata dipertahankan,
// ratakan menghilangkan field, scan 0 tabel/0 field.
// Registry keywords=tags FAQ 5 gradien D-11/glyph;
// pencarian dua jalur posisi 0; dist aritmetika/
// FAQ=schema/silang dua arah/nol tautan mati/engine
// lazy/CSP. Smoke: tam-tam11-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  deteksiTabel, garisDariOperatorList, karakterTakDidukung,
  labelElemen, namaSheetTabel, nilaiSelExcel, tabelKeCsv,
  titikTampilDariUser, titikUserDariTampil,
} from '../src/lib/tambahan-pipeline/pdf-tam11.ts';
import {
  bacaFormulirPdf, contohPdfFormulir, contohPdfTabel,
  terapkanEditPdf,
} from '../src/lib/tambahan-pipeline/pdf-tam11-engine.ts';
import { contohPdfScan } from '../src/lib/tambahan-pipeline/office-engine.ts';
import { tulisXlsxSheets } from '../src/lib/tambahan-pipeline/excel-engine.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const item = (teks, x, y, lebar = teks.length * 5.5, tinggi = 11) =>
  ({ teks, x, y, lebar, tinggi, font: '' });

async function halamanPdfjs(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes).slice(), useSystemFonts: false,
  }).promise;
  const perHalaman = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = tc.items
      .filter((i) => i.str && i.str.trim())
      .map((i) => {
        const tr = i.transform;
        const normX = Math.hypot(tr[0], tr[1]) || 1;
        const normY = Math.hypot(tr[2], tr[3]) || 1;
        const dx = [tr[0] / normX * i.width, tr[1] / normX * i.width];
        const dy = [tr[2] / normY * (i.height || 10),
          tr[3] / normY * (i.height || 10)];
        const sudut = [
          [tr[4], tr[5]], [tr[4] + dx[0], tr[5] + dx[1]],
          [tr[4] + dy[0], tr[5] + dy[1]],
          [tr[4] + dx[0] + dy[0], tr[5] + dx[1] + dy[1]],
        ].map(([x, y]) => vp.convertToViewportPoint(x, y));
        const xs = sudut.map((s) => s[0]);
        const ys = sudut.map((s) => s[1]);
        return {
          teks: i.str, x: Math.min(...xs), y: Math.min(...ys),
          lebar: Math.max(...xs) - Math.min(...xs),
          tinggi: Math.max(...ys) - Math.min(...ys), font: '',
        };
      });
    const ops = await page.getOperatorList();
    const garis = garisDariOperatorList(
      ops.fnArray, ops.argsArray, pdfjs.OPS,
      (x, y) => vp.convertToViewportPoint(x, y));
    perHalaman.push({
      items, garis, lebarPt: vp.width, tinggiPt: vp.height,
      rotasi: page.rotate,
    });
  }
  return perHalaman;
}

test('deteksi bergaris: batas mengikuti garis, sel gabungan ditandai', () => {
  const items = [
    item('Produk', 60, 100), item('Qty', 246, 100),
    item('Harga', 326, 100), item('Total', 446, 100),
    item('Kopi Arabika 1kg', 60, 124, 95), item('12', 246, 124, 14),
    item('185.000', 326, 124, 45), item('2.220.000', 446, 124, 55),
    item('Teh Melati 500g', 60, 148, 88), item('30', 246, 148, 14),
    item('42.000', 326, 148, 40), item('1.260.000', 446, 148, 55),
    item('Total penjualan bulan ini seluruh kanal', 60, 172, 230),
    item('3.480.000', 446, 172, 55),
  ];
  const garis = [];
  for (const y of [92, 116, 140, 164, 188]) {
    garis.push({ x: 56, y, lebar: 464, tinggi: 0 });
  }
  for (const x of [56, 240, 320, 440, 520]) {
    garis.push({ x, y: 92, lebar: 0, tinggi: 96 });
  }
  const [tabel] = deteksiTabel(items, 55, garis);
  assert.ok(tabel, 'tabel bergaris terdeteksi');
  assert.equal(tabel.bergaris, true);
  assert.deepEqual(tabel.batasKolom, [56, 240, 320, 440, 520]);
  assert.deepEqual(tabel.baris[1],
    ['Kopi Arabika 1kg', '12', '185.000', '2.220.000']);
  assert.equal(tabel.baris[3][0],
    'Total penjualan bulan ini seluruh kanal');
  assert.equal(tabel.baris[3][3], '3.480.000');
  assert.ok(tabel.selGabungan >= 1, 'sel gabungan terdeteksi');
  assert.ok(tabel.keyakinan >= 75, `keyakinan ${tabel.keyakinan}`);
  assert.equal(tabel.labelKeyakinan, 'Tinggi');
});

test('deteksi tanpa garis + sensitivitas mengubah pemisahan kolom', () => {
  const items = [
    item('Kode', 56, 100), item('Barang', 150, 100),
    item('Stok kg', 330, 100), item('Harga', 450, 100),
    item('00123', 56, 124), item('Gula aren', 150, 124, 55),
    item('3,5', 355, 124, 20), item('38.000', 475, 124, 40),
    item('00456', 56, 148), item('Kakao bubuk', 150, 148, 66),
    item('12,25', 345, 148, 30), item('67.000', 475, 148, 40),
    item('00789', 56, 172), item('Kopi robusta', 150, 172, 70),
    item('120', 350, 172, 25), item('1.250.000', 450, 172, 65),
  ];
  const [tabel] = deteksiTabel(items, 55);
  assert.equal(tabel.bergaris, false);
  assert.equal(tabel.baris.length, 4);
  assert.equal(tabel.baris[0].length, 4);
  assert.deepEqual(tabel.baris[3], ['00789', 'Kopi robusta', '120', '1.250.000']);
  assert.match(tabel.catatan.join(' '), /Tanpa garis/);

  const rapat = [
    item('Nama', 56, 100), item('Kota', 180, 100), item('Nilai', 260, 100),
    item('Budi Santoso', 56, 124, 75), item('Jakarta', 180, 124, 42),
    item('85,5', 260, 124, 28),
    item('Sari Dewi', 56, 148, 55), item('Bandung', 180, 148, 45),
    item('90,0', 260, 148, 28),
  ];
  assert.equal(deteksiTabel(rapat, 0)[0].baris[0].length, 2,
    'sensitivitas rendah: kolom rapat menyatu');
  assert.equal(deteksiTabel(rapat, 55)[0].baris[0].length, 3,
    'sensitivitas sedang: tiga kolom terpisah');

  // Prosa dua kolom bukan tabel meyakinkan.
  const prosa = [];
  for (let r = 0; r < 5; r++) {
    prosa.push(item('Baris kiri paragraf yang cukup panjang sekali', 56, 100 + r * 16, 210));
    prosa.push(item('Baris kanan paragraf yang cukup panjang juga', 320, 100 + r * 16, 210));
  }
  const [prosaTabel] = deteksiTabel(prosa, 55);
  assert.ok(!prosaTabel || prosaTabel.keyakinan < 50,
    'prosa dua kolom keyakinan rendah');
  if (prosaTabel) assert.match(prosaTabel.catatan.join(' '), /dua kolom/);
  // Paragraf satu kolom: tidak ada tabel.
  assert.equal(deteksiTabel([
    item('Satu baris paragraf biasa saja.', 56, 100, 220),
    item('Baris berikutnya juga paragraf.', 56, 116, 210),
  ], 55).length, 0);
});

test('nilai sel: angka Indonesia jadi angka, sisanya tetap teks', () => {
  assert.equal(nilaiSelExcel('1.250.000'), 1250000);
  assert.equal(nilaiSelExcel('3,5'), 3.5);
  assert.equal(nilaiSelExcel('1.250.000,50'), 1250000.5);
  assert.equal(nilaiSelExcel('Rp 185.000'), 185000);
  assert.equal(nilaiSelExcel('(2.500)'), -2500);
  assert.equal(nilaiSelExcel('1.250.000,-'), 1250000);
  assert.equal(nilaiSelExcel('-500'), -500);
  assert.equal(nilaiSelExcel('00123'), '00123', 'kode nol tetap teks');
  assert.equal(nilaiSelExcel('14/12/2026'), '14/12/2026', 'tanggal tetap teks');
  assert.equal(nilaiSelExcel('12,5%'), '12,5%', 'persen tetap teks');
  assert.equal(nilaiSelExcel('=2+2'), '=2+2');
  assert.equal(nilaiSelExcel('+62'), '+62');
  assert.equal(nilaiSelExcel(''), null);
  const csv = tabelKeCsv([
    ['Nama', 'Nilai'],
    ['=SUM(A1:A2)', '1.250.000,50'],
    ['@jahat', '3,5'],
    ['Budi; Jr', '00123'],
  ]);
  assert.match(csv, /'=SUM\(A1:A2\);1250000,5/);
  assert.match(csv, /'@jahat;3,5/);
  assert.match(csv, /"Budi; Jr";00123/);
  const dipakai = new Set();
  assert.equal(namaSheetTabel(1, 1, dipakai), 'Hal 1 Tabel 1');
  assert.equal(namaSheetTabel(1, 1, dipakai), 'Hal 1 Tabel 1 (2)');
});

test('transformasi rotasi cocok viewport pdf.js 0/90/180/270', async () => {
  const { PDFDocument, degrees } = await import('pdf-lib');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const rotasi of [0, 90, 180, 270]) {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    page.setCropBox(20, 30, 540, 760);
    page.setRotation(degrees(rotasi));
    const bytes = await doc.save();
    const d = await pdfjs.getDocument({
      data: bytes.slice(), useSystemFonts: false,
    }).promise;
    const p = await d.getPage(1);
    const vp = p.getViewport({ scale: 1 });
    const crop = { x: 20, y: 30, lebar: 540, tinggi: 760 };
    for (const [ux, uy] of [[20, 30], [560, 790], [200, 400]]) {
      const [dx, dy] = vp.convertToViewportPoint(ux, uy);
      const tampil = titikTampilDariUser(ux, uy, crop, rotasi);
      assert.ok(Math.abs(tampil.x - dx) < 0.01
        && Math.abs(tampil.y - dy) < 0.01,
        `rotasi ${rotasi} user->tampil (${ux},${uy})`);
      const balik = titikUserDariTampil(dx, dy, crop, rotasi);
      assert.ok(Math.abs(balik.x - ux) < 0.01
        && Math.abs(balik.y - uy) < 0.01,
        `rotasi ${rotasi} tampil->user`);
    }
  }
  assert.deepEqual(karakterTakDidukung('Halo ékonomi — “bagus”'), []);
  assert.ok(karakterTakDidukung('Halo 世界').length >= 2);
  assert.match(labelElemen({
    id: 1, jenis: 'teks', halaman: 2,
    kotak: { kiri: 0, atas: 0, lebar: 0.3, tinggi: 0.03 },
    teks: 'Disetujui', ukuranPt: 14, warna: '#111827', font: 'helvetica',
  }), /Teks hal\. 2/);
});

test('BUKTI pdf->excel: contoh tabel -> deteksi -> XLSX terbaca ulang', async () => {
  const perHalaman = await halamanPdfjs(await contohPdfTabel());
  assert.equal(perHalaman.length, 2);
  const tabelPerHalaman = perHalaman.map((h) =>
    deteksiTabel(h.items, 55, h.garis));
  assert.equal(tabelPerHalaman[0].length, 1, 'hal.1 satu tabel bergaris');
  assert.equal(tabelPerHalaman[0][0].bergaris, true);
  assert.deepEqual(tabelPerHalaman[0][0].baris[0],
    ['Produk', 'Qty', 'Harga satuan', 'Total']);
  assert.equal(tabelPerHalaman[1].length, 1, 'hal.2 satu tabel tanpa garis');
  assert.equal(tabelPerHalaman[1][0].bergaris, false);
  assert.deepEqual(tabelPerHalaman[1][0].baris[1],
    ['00123', 'Gula aren', '3,5', '38.000']);
  const dipakai = new Set();
  const sheets = [];
  tabelPerHalaman.forEach((daftar, hi) => {
    daftar.forEach((tabel, ti) => {
      sheets.push({
        sheet: namaSheetTabel(hi + 1, ti + 1, dipakai),
        data: tabel.baris.map((r) => r.map((sel) => nilaiSelExcel(sel))),
      });
    });
  });
  // Sel formula jahat ikut sebagai teks, bukan formula.
  sheets[0].data.push(['=SUM(A1:A2)', 1, 2, 3]);
  const blob = await tulisXlsxSheets(sheets);
  assert.ok(blob.size > 2000, `XLSX ${blob.size}B`);
  const tmp = `/tmp/tam11-fixture-${process.pid}.xlsx`;
  writeFileSync(tmp, Buffer.from(await blob.arrayBuffer()));
  const readXlsxFile = (await import('read-excel-file/node')).default;
  const ulang = await readXlsxFile(tmp);
  assert.deepEqual(ulang.map((s) => s.sheet),
    ['Hal 1 Tabel 1', 'Hal 2 Tabel 1']);
  assert.equal(ulang[0].data[1][3], 2220000, 'total jadi angka');
  assert.equal(ulang[0].data[4][3], 3784000);
  assert.equal(ulang[0].data[5][0], '=SUM(A1:A2)', 'formula tetap teks');
  assert.equal(ulang[1].data[1][0], '00123', 'kode nol tetap teks');
  assert.equal(ulang[1].data[1][2], 3.5, 'desimal koma jadi angka');
  assert.equal(ulang[1].data[3][3], 1250000, 'ribuan titik jadi angka');
  console.log(`bukti pdf->excel: 2 tabel -> XLSX ${blob.size}B, `
    + 'terbaca ulang angka Indonesia utuh');
});

test('BUKTI edit-pdf: AcroForm + overlay rotasi + metadata utuh', async () => {
  const form = await contohPdfFormulir();
  const fields = await bacaFormulirPdf(form);
  assert.deepEqual(fields.map((f) => [f.nama, f.jenis]), [
    ['nama', 'teks'], ['email', 'teks'], ['kota', 'pilihan'],
    ['jenis-kelamin', 'radio'], ['setuju', 'centang'],
  ]);
  assert.deepEqual(fields[2].opsi,
    ['Jakarta', 'Bandung', 'Surabaya', 'Yogyakarta']);
  assert.equal(fields[3].widget.length, 2, 'radio dua widget');
  assert.ok(fields.every((f) => f.widget.length >= 1
    && f.widget[0].halaman === 1));
  // PNG 1x1 transparan untuk elemen gambar/tanda tangan.
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
    'base64');
  const elemen = [
    { id: 1, jenis: 'teks', halaman: 1,
      kotak: { kiri: 0.1, atas: 0.55, lebar: 0.4, tinggi: 0.03 },
      teks: 'Disetujui ékonomi', ukuranPt: 14, warna: '#1d4ed8',
      font: 'helvetica-bold' },
    { id: 2, jenis: 'teks', halaman: 2,
      kotak: { kiri: 0.1, atas: 0.2, lebar: 0.4, tinggi: 0.04 },
      teks: 'Paraf rotasi', ukuranPt: 14, warna: '#be123c',
      font: 'helvetica' },
    { id: 3, jenis: 'bentuk', halaman: 1,
      kotak: { kiri: 0.08, atas: 0.62, lebar: 0.3, tinggi: 0.08 },
      bentuk: 'kotak', warna: '#047857', tebalPt: 2, isi: false },
    { id: 4, jenis: 'gambar', halaman: 1,
      kotak: { kiri: 0.1, atas: 0.68, lebar: 0.3, tinggi: 0.06 },
      sumber: 'tanda-tangan' },
    { id: 5, jenis: 'coret', halaman: 2,
      kotak: { kiri: 0.1, atas: 0.3, lebar: 0.2, tinggi: 0.05 },
      titik: [{ x: 0.1, y: 0.35 }, { x: 0.2, y: 0.3 }, { x: 0.3, y: 0.35 }],
      warna: '#111827', tebalPt: 2.5 },
  ];
  const hasil = await terapkanEditPdf(form, 'form.pdf', elemen,
    new Map([[4, new Uint8Array(png)]]), {
      nama: 'Budi Santoso', email: 'budi@contoh.id', kota: 'Bandung',
      'jenis-kelamin': 'Perempuan', setuju: true,
    });
  assert.equal(hasil.halaman, 2);
  assert.equal(hasil.elemen, 5);
  assert.equal(hasil.fieldDiisi, 5);
  const ulang = await bacaFormulirPdf(hasil.buffer);
  assert.deepEqual(ulang.map((f) => f.nilai),
    ['Budi Santoso', 'budi@contoh.id', 'Bandung', 'Perempuan', true],
    'formulir terisi dan tetap interaktif');
  const perHalaman = await halamanPdfjs(hasil.buffer);
  const cari = (hal, teks) => perHalaman[hal - 1].items
    .find((i) => i.teks.includes(teks));
  const t1 = cari(1, 'Disetujui');
  assert.ok(t1, 'teks overlay hal.1 terekstrak');
  assert.ok(Math.abs(t1.x / perHalaman[0].lebarPt - 0.1) < 0.01
    && Math.abs(t1.y / perHalaman[0].tinggiPt - 0.55) < 0.015,
    `posisi hal.1 ${t1.x},${t1.y}`);
  const t2 = cari(2, 'Paraf rotasi');
  assert.ok(t2, 'teks overlay halaman rotasi terekstrak');
  assert.equal(perHalaman[1].rotasi, 90);
  assert.ok(Math.abs(t2.x / perHalaman[1].lebarPt - 0.1) < 0.01
    && Math.abs(t2.y / perHalaman[1].tinggiPt - 0.2) < 0.02,
    `posisi rotasi ${t2.x},${t2.y} dari ${perHalaman[1].lebarPt}x${perHalaman[1].tinggiPt}`);
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.load(hasil.buffer.slice(0));
  assert.equal(doc.getTitle(), 'Formulir Pendaftaran Contoh',
    'metadata judul dipertahankan');
  assert.equal(doc.getAuthor(), 'free-toolkits contoh');
  // Ratakan: field hilang, nilai jadi isi statis.
  const rata = await terapkanEditPdf(form, 'form.pdf', [], new Map(),
    { nama: 'Sari' }, true);
  assert.equal((await bacaFormulirPdf(rata.buffer)).length, 0,
    'ratakan menghilangkan field');
  console.log(`bukti edit-pdf: 5 field + 5 elemen -> ${hasil.buffer.byteLength}B, `
    + 'posisi rotasi tepat, metadata utuh');
});

test('PDF scan: 0 tabel, 0 field (diarahkan OCR, anotasi tetap bisa)', async () => {
  const scan = await contohPdfScan();
  const perHalaman = await halamanPdfjs(scan);
  assert.equal(perHalaman[0].items.length, 0);
  assert.equal(deteksiTabel(perHalaman[0].items, 55, perHalaman[0].garis).length, 0);
  assert.equal((await bacaFormulirPdf(scan)).length, 0);
});

test('registry TAM-11: 258/18, Dokumen 24, keywords=tags, FAQ 5, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(registry.filter((t) => t.category === 'Dokumen & PDF').length, jumlahToolKategori('Dokumen & PDF'), 'jumlah tool kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of ['pdf-ke-excel', 'edit-pdf']) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Dokumen & PDF');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'pdf-ke-excel': ['#22c55e', '#047857']"));
  assert.ok(cats.includes("'edit-pdf': ['#6366f1', '#1d4ed8']"));
  assert.ok(cats.includes('{n} tool PDF'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['write-excel-file'], '4.1.13');
  const px = readFileSync(join(root, 'src/components/tools/PdfKeExcelTool.astro'), 'utf8');
  const ep = readFileSync(join(root, 'src/components/tools/EditPdfTool.astro'), 'utf8');
  assert.ok(px.includes('/licenses/write-excel-file-MIT.txt'));
  assert.ok(px.includes('/tools/ocr-pdf/'), 'scan diarahkan ocr-pdf');
  assert.ok(px.includes('heuristik'), 'kejujuran heuristik tampil');
  assert.ok(ep.includes('lapisan overlay'), 'overlay dinyatakan');
  assert.ok(ep.includes('bukan TTE tersertifikasi PSrE'));
  assert.ok(ep.includes('/tools/redaksi-pdf/'));
  assert.ok(ep.includes('/tools/tanda-tangan/'));
  assert.ok(!/console\.(log|info|debug)/.test(px + ep));
  const engine = readFileSync(
    join(root, 'src/lib/tambahan-pipeline/pdf-tam11-engine.ts'), 'utf8');
  assert.ok(!/https?:\/\//.test(engine), 'engine tanpa URL eksternal');
  const pw = readFileSync(join(root, 'src/components/tools/PdfKeWordTool.astro'), 'utf8');
  assert.ok(pw.includes('/tools/edit-pdf/'),
    'teks polos edit-pdf TAM-10 kini tautan');
});

function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry.map((t) => { const title = t.title.toLowerCase(); let s = 0;
      if (title.startsWith(q)) s = 3; else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title }; })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
const QUERIES = [
  ['pdf ke excel', 'pdf-ke-excel'], ['pdf to excel', 'pdf-ke-excel'],
  ['tabel pdf ke excel', 'pdf-ke-excel'], ['convert pdf xlsx', 'pdf-ke-excel'],
  ['ekstrak tabel pdf', 'pdf-ke-excel'],
  ['edit pdf online', 'edit-pdf'], ['tanda tangan di pdf', 'edit-pdf'],
  ['isi formulir pdf', 'edit-pdf'], ['anotasi pdf', 'edit-pdf'],
  ['tambah teks di pdf', 'edit-pdf'],
];
test('pencarian palet TAM-11: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-11: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam11-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    readFileSync(join(root, 'public/wasm', manifest.search)), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++)
    await new Promise((r) => setTimeout(r, 10));
  const search = (q) => { const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error); return JSON.parse(dec.decode(res.data)).hits; };
  for (const [q, e] of QUERIES)
    assert.equal(search(q)[0]?.id, e, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = ['pdf-ke-excel', 'edit-pdf']
  .every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-11: aritmetika 277/278, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-11 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of ['pdf-ke-excel', 'edit-pdf']) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace(/&/g, '&amp;')} | free-toolkits</title>`), `title ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd && faqLd.mainEntity.length === 5, `FAQPage ${slug}`);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)));
      });
      assert.ok(html.includes('Engine &amp; lisensi'), `lisensi ${slug}`);
    }
    const pasangan = {
      'pdf-ke-excel': ['excel-ke-json', 'pdf-ke-word', 'ocr-pdf', 'csv-viewer'],
      'edit-pdf': ['tanda-tangan', 'merge-pdf', 'protect-pdf', 'redaksi-pdf', 'pdf-ke-word'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['excel-ke-json', 'pdf-ke-excel'],
      ['pdf-ke-word', 'pdf-ke-excel'], ['ocr-pdf', 'pdf-ke-excel'],
      ['csv-viewer', 'pdf-ke-excel'], ['tanda-tangan', 'edit-pdf'],
      ['merge-pdf', 'edit-pdf'], ['protect-pdf', 'edit-pdf'],
      ['redaksi-pdf', 'edit-pdf'], ['pdf-ke-word', 'edit-pdf'],
      ['bandingkan-pdf', 'edit-pdf']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-11: nol tautan mati, engine lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-11 belum dibangun' }, () => {
    const files = walkFiles(DIST, '.html');
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1).replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#?]*)"/g)) {
      const url = m[1];
      if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
      if (!ada.has(url.endsWith('/') ? url : url + '/')) mati.push(`${f} -> ${url}`);
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');
    for (const halaman of ['index.html', 'kategori/dokumen-pdf/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/pdf-tam11|write-excel/.test(h), `${halaman} tanpa chunk TAM-11`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
  });
