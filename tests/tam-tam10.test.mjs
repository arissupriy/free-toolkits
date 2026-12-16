// Tes Sprint TAM-10 (Fase 6): word-ke-pdf §5.2.5 +
// pdf-ke-word §5.2.3 (256/18/275/276, census 828).
// Unit: HTML semantik mammoth -> blok (judul/daftar/
// tabel/gambar data-URI, gambar eksternal tidak dimuat),
// layout halaman kertas/orientasi/margin, klasifikasi
// blok PDF (judul/paragraf gabung vs jeda/tabel kasar/
// dua kolom), rentang halaman, sheet Excel -> blok,
// peringatan entri DOCX, deteksi .doc lama. BUKTI DUA
// ARAH: contoh DOCX -> mammoth -> blok -> PDF vektor
// terekstrak pdf.js; PDF laporan contoh -> item pdf.js
// -> blok -> DOCX (docx 9.16.2) -> dibaca ulang mammoth
// judul/tabel utuh; PDF scan contoh 0 blok (diarahkan
// OCR). Registry keywords=tags FAQ 5 gradien D-11/glyph;
// pencarian dua jalur posisi 0; dist aritmetika/
// FAQ=schema/silang dua arah/nol tautan mati/chunk
// mammoth+docx hanya halaman pemakai/CSP. Smoke:
// tam-tam10-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KERTAS, MARGIN_PT, blokDariItemPdf, deteksiFormatOffice,
  htmlKeBlok, layoutBlok, parseRentang,
  peringatanDariEntriDocx, sheetKeBlok, statistikBlok, teksRun,
} from '../src/lib/tambahan-pipeline/office.ts';
import {
  bacaDocx, buatDocxDariHalaman, contohDocx, contohPdfLaporan,
  contohPdfScan, renderPdfDariBlok,
} from '../src/lib/tambahan-pipeline/office-engine.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();

async function itemPdfjs(bytes) {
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
        const [x, y] = vp.convertToViewportPoint(i.transform[4], i.transform[5]);
        const tinggi = i.height || Math.abs(i.transform[3]) || 10;
        return { teks: i.str, x, y: y - tinggi, lebar: i.width, tinggi, font: '' };
      });
    perHalaman.push({ items, lebarPt: vp.width, tinggiPt: vp.height });
  }
  return perHalaman;
}

test('html mammoth -> blok: judul/daftar/tabel/gambar, eksternal tak dimuat', () => {
  const html = '<h1>Judul &amp; Utama</h1>'
    + '<p>Halo <strong>dunia</strong> <em>miring</em> '
    + '<a href="https://contoh.invalid/x">tautan</a></p>'
    + '<ul><li>Satu</li><li>Dua<ul><li>Dua A</li></ul></li></ul>'
    + '<table><tr><th>A</th><th>B</th></tr>'
    + '<tr><td><p>1</p></td><td>2</td></tr></table>'
    + '<p><img src="data:image/png;base64,iVBORw0KGgo=" alt="logo"></p>'
    + '<p><img src="https://contoh.invalid/jahat.png" alt="eksternal"></p>'
    + '<blockquote>Kutipan bijak</blockquote><hr>';
  const { blocks, peringatan } = htmlKeBlok(html);
  assert.deepEqual(blocks.map((b) => b.jenis),
    ['judul', 'paragraf', 'daftar', 'tabel', 'gambar', 'gambar', 'kutipan', 'garis']);
  assert.equal(teksRun(blocks[0].runs), 'Judul & Utama');
  assert.equal(blocks[1].runs.find((r) => r.teks.includes('dunia')).bold, true);
  assert.equal(blocks[2].items.length, 3);
  assert.equal(blocks[2].items[2].level, 1);
  assert.equal(blocks[3].header, true);
  assert.equal(teksRun(blocks[3].baris[1][0]), '1');
  assert.ok(blocks[4].dataUri.startsWith('data:image/png'));
  assert.equal(blocks[5].dataUri, undefined, 'gambar eksternal tanpa src yang dimuat');
  assert.ok(peringatan.some((p) => p.includes('gambar eksternal')));
  assert.ok(peringatan.some((p) => p.includes('tautan')));
});

test('layout: kertas/orientasi/margin mengubah halaman, tabel terpotong rapi', () => {
  const blocks = [
    { jenis: 'judul', level: 1, runs: [{ teks: 'Judul Panjang Sekali' }] },
    ...Array.from({ length: 60 }, (_, i) => ({
      jenis: 'paragraf',
      runs: [{ teks: `Paragraf nomor ${i + 1} dengan isi yang cukup panjang untuk membungkus beberapa baris pada kertas A4 tegak maupun mendatar.` }],
    })),
    { jenis: 'tabel', header: true, baris: [
      [[{ teks: 'Kolom' }], [{ teks: 'Nilai' }]],
      ...Array.from({ length: 80 }, (_, i) => [
        [{ teks: `Baris ${i + 1}` }], [{ teks: String(i * 1000) }],
      ]),
    ] },
  ];
  const a4 = layoutBlok(blocks,
    { kertas: KERTAS.a4, landscape: false, margin: MARGIN_PT.normal });
  assert.ok(a4.halaman.length > 2, `A4 ${a4.halaman.length} halaman`);
  assert.ok(Math.abs(a4.halaman[0].lebar - 595.28) < 0.1);
  const land = layoutBlok(blocks,
    { kertas: KERTAS.a4, landscape: true, margin: MARGIN_PT.normal });
  assert.ok(land.halaman[0].lebar > land.halaman[0].tinggi);
  const f4 = layoutBlok(blocks,
    { kertas: KERTAS.f4, landscape: false, margin: MARGIN_PT.sempit });
  assert.ok(f4.halaman.length <= a4.halaman.length,
    'F4 margin sempit tidak lebih banyak halaman dari A4 normal');
  for (const h of a4.halaman) {
    for (const op of h.ops) {
      if (op.jenis === 'teks') assert.ok(op.y <= h.tinggi, 'teks di dalam halaman');
    }
  }
});

test('klasifikasi blok PDF: judul, gabung vs jeda, tabel, dua kolom', () => {
  const item = (teks, x, y, tinggi = 11, lebar = teks.length * 5.5, font = '') =>
    ({ teks, x, y, lebar, tinggi, font });
  const items = [
    item('Judul Besar', 56, 40, 20, 130),
    item('Baris pertama paragraf yang panjang', 56, 90),
    item('melanjutkan baris kedua paragraf', 56, 106),
    item('dan baris ketiga penutup.', 56, 122),
    item('Kategori', 56, 170), item('Unit', 250, 170), item('Omzet', 380, 170),
    item('Elektronik', 56, 192), item('1.240', 250, 192), item('Rp 310 jt', 380, 192),
    item('Pakaian', 56, 214), item('2.860', 250, 214), item('Rp 214 jt', 380, 214),
  ];
  const gabung = blokDariItemPdf(items, 595, true);
  assert.deepEqual(gabung.blocks.map((b) => b.jenisLabel),
    ['judul', 'paragraf', 'tabel']);
  assert.match(teksRun(gabung.blocks[1].blok.runs), /pertama.*kedua.*ketiga/);
  assert.equal(gabung.blocks[2].blok.baris.length, 3);
  assert.equal(teksRun(gabung.blocks[2].blok.baris[1][0]), 'Elektronik');
  const jeda = blokDariItemPdf(items, 595, false);
  assert.equal(jeda.blocks.filter((b) => b.jenisLabel === 'paragraf').length, 3,
    'jeda baris dipertahankan: 3 paragraf terpisah');

  // Dua kolom koran: selokan di x=320.
  const kolomItems = [item('Judul Kolom', 56, 40, 18, 120)];
  for (let r = 0; r < 5; r++) {
    kolomItems.push(item(`Kiri baris ${r + 1} isi kolom`, 56, 90 + r * 16, 11, 150));
    kolomItems.push(item(`Kanan baris ${r + 1} isi kolom`, 320, 90 + r * 16, 11, 150));
  }
  const dua = blokDariItemPdf(kolomItems, 595, true);
  assert.equal(dua.kolom, 2, 'dua kolom terdeteksi');
  const teksSemua = dua.blocks.map((b) => teksRun(b.blok.runs ?? [])).join(' ');
  assert.ok(teksSemua.indexOf('Kiri baris 5') < teksSemua.indexOf('Kanan baris 1'),
    'urutan baca kolom kiri selesai dulu, baru kanan');
});

test('rentang, sheet Excel, entri DOCX, deteksi format', () => {
  assert.deepEqual(parseRentang('1-3, 5', 6).halaman, [1, 2, 3, 5]);
  assert.deepEqual(parseRentang('2,2,1', 6).halaman, [1, 2]);
  assert.ok(parseRentang('7', 6).error);
  assert.ok(parseRentang('3-1', 6).error);
  assert.ok(parseRentang('abc', 6).error);
  const sheet = sheetKeBlok('Data', [
    ['Nama', 'Tanggal', 'Aktif'],
    ['Budi', new Date(2026, 11, 14), true],
    [null, null, null],
  ]);
  assert.equal(sheet.blocks[1].jenis, 'tabel');
  assert.equal(teksRun(sheet.blocks[1].baris[1][1]), '14/12/2026');
  const peringatan = peringatanDariEntriDocx([
    'word/document.xml', 'word/header1.xml', 'word/footer1.xml',
    'word/footnotes.xml', 'word/comments.xml', 'word/charts/chart1.xml',
    'word/embeddings/oleObject1.bin', 'word/fonts/font1.odttf',
  ]);
  assert.equal(peringatan.length, 6);
  assert.ok(peringatan[0].includes('2 header/footer'));
  assert.equal(deteksiFormatOffice(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])),
    'doc-lama');
  assert.equal(deteksiFormatOffice(new Uint8Array([0x50, 0x4b, 0x03, 0x04])),
    'zip-office');
  assert.equal(deteksiFormatOffice(new TextEncoder().encode('%PDF-')), 'pdf');
});

test('BUKTI word->pdf: contoh DOCX mammoth -> blok -> PDF terekstrak', async () => {
  const hasil = await bacaDocx(contohDocx());
  assert.deepEqual(hasil.blocks.map((b) => b.jenis),
    ['judul', 'paragraf', 'paragraf', 'judul', 'paragraf', 'tabel',
     'judul', 'daftar', 'paragraf', 'paragraf', 'paragraf']);
  const stat = statistikBlok(hasil.blocks);
  assert.equal(stat.tabel, 1);
  assert.equal(stat.barisTabel, 4);
  const pdf = await renderPdfDariBlok(hasil.blocks,
    { kertas: KERTAS.a4, landscape: false, margin: MARGIN_PT.normal },
    'contoh-surat');
  assert.equal(pdf.halaman, 1);
  assert.ok(pdf.buffer.byteLength > 3000);
  const perHalaman = await itemPdfjs(new Uint8Array(pdf.buffer));
  const teks = perHalaman[0].items.map((i) => i.teks).join(' ');
  assert.match(teks, /Surat Keterangan Contoh/);
  assert.match(teks, /Gaji pokok/);
  assert.match(teks, /6\.500\.000/);
  console.log(`bukti word->pdf: ${hasil.blocks.length} blok -> `
    + `${pdf.halaman} halaman ${pdf.buffer.byteLength}B, teks terekstrak`);
  // Bukan DOCX: zip tanpa document.xml ditolak berpesan.
  await assert.rejects(() => bacaDocx(new ArrayBuffer(10)), /bukan DOCX/);
});

test('BUKTI pdf->word: laporan -> blok -> DOCX terbaca ulang mammoth', async () => {
  const perHalaman = await itemPdfjs(new Uint8Array(await contohPdfLaporan()));
  assert.equal(perHalaman.length, 2);
  const halamanBlok = perHalaman.map((h) =>
    blokDariItemPdf(h.items, h.lebarPt, true).blocks);
  assert.deepEqual(halamanBlok[0].map((b) => b.jenisLabel),
    ['judul', 'paragraf', 'judul', 'paragraf', 'tabel', 'judul', 'paragraf']);
  assert.equal(halamanBlok[0][4].blok.baris.length, 5, 'tabel 5 baris terdeteksi');
  const blob = await buatDocxDariHalaman(
    halamanBlok.map((bs) => bs.map((b) => b.blok)));
  assert.ok(blob.size > 5000, `DOCX ${blob.size}B`);
  const ulang = await bacaDocx(await blob.arrayBuffer());
  const jenis = ulang.blocks.map((b) => b.jenis);
  assert.ok(jenis.includes('judul') && jenis.includes('tabel'),
    `DOCX hasil terbaca ulang: ${jenis.join(',')}`);
  const tabel = ulang.blocks.find((b) => b.jenis === 'tabel');
  assert.equal(teksRun(tabel.baris[1][0]), 'Elektronik');
  assert.match(ulang.blocks.map((b) =>
    b.runs ? teksRun(b.runs) : '').join(' '), /Laporan Penjualan Contoh/);
  console.log(`bukti pdf->word: 2 halaman -> DOCX ${blob.size}B, `
    + 'terbaca ulang mammoth judul+tabel utuh');
});

test('PDF scan contoh: 0 blok teks (diarahkan OCR, bukan DOCX kosong)', async () => {
  const perHalaman = await itemPdfjs(new Uint8Array(await contohPdfScan()));
  const hasil = blokDariItemPdf(perHalaman[0].items, perHalaman[0].lebarPt, true);
  assert.equal(perHalaman[0].items.length, 0);
  assert.equal(hasil.blocks.length, 0);
});

test('registry TAM-10: 256/18, Dokumen 22, keywords=tags, FAQ 5, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(registry.filter((t) => t.category === 'Dokumen & PDF').length, jumlahToolKategori('Dokumen & PDF'), 'jumlah tool kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of ['word-ke-pdf', 'pdf-ke-word']) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Dokumen & PDF');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'word-ke-pdf': ['#3b82f6', '#4338ca']"));
  assert.ok(cats.includes("'pdf-ke-word': ['#3b82f6', '#0369a1']"));
  assert.ok(cats.includes('{n} tool PDF'));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies.mammoth, '1.13.1', 'pin eksak mammoth');
  assert.equal(pkg.dependencies.docx, '9.16.2', 'pin eksak docx');
  const wk = readFileSync(join(root, 'src/components/tools/WordKePdfTool.astro'), 'utf8');
  const pw = readFileSync(join(root, 'src/components/tools/PdfKeWordTool.astro'), 'utf8');
  assert.ok(wk.includes('/licenses/mammoth-BSD-2-Clause.txt'));
  assert.ok(pw.includes('/licenses/docx-MIT.txt'));
  assert.ok(existsSync(join(root, 'public/licenses/mammoth-BSD-2-Clause.txt')));
  assert.ok(existsSync(join(root, 'public/licenses/docx-MIT.txt')));
  assert.ok(wk.includes('PowerPoint (.pptx) belum didukung'));
  assert.ok(pw.includes('/tools/ocr-pdf/'), 'scan diarahkan ocr-pdf');
  assert.ok(!/console\.(log|info|debug)/.test(wk + pw));
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(
    readFileSync(join(root, 'src/lib/tambahan-pipeline/office-engine.ts'), 'utf8')
      .replace(/https?:\/\/schemas\.(openxmlformats\.org|microsoft\.com)[^\s"']*/g, '')),
    'engine tanpa URL eksternal selain namespace OOXML');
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
  ['word ke pdf', 'word-ke-pdf'], ['docx to pdf', 'word-ke-pdf'],
  ['convert word pdf', 'word-ke-pdf'], ['excel ke pdf', 'word-ke-pdf'],
  ['ubah docx jadi pdf', 'word-ke-pdf'],
  ['pdf ke word', 'pdf-ke-word'], ['pdf to word', 'pdf-ke-word'],
  ['convert pdf docx', 'pdf-ke-word'], ['ubah pdf jadi word', 'pdf-ke-word'],
  ['pdf ke docx online', 'pdf-ke-word'],
];
test('pencarian palet TAM-10: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-10: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam10-${process.pid}.cjs`;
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
const hasDist = ['word-ke-pdf', 'pdf-ke-word']
  .every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-10: aritmetika 275/276, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-10 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of ['word-ke-pdf', 'pdf-ke-word']) {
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
      'word-ke-pdf': ['pdf-ke-word', 'markdown-to-pdf', 'merge-pdf', 'excel-ke-json'],
      'pdf-ke-word': ['word-ke-pdf', 'ocr-pdf', 'pdf-extract-text', 'redaksi-pdf'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['markdown-to-pdf', 'word-ke-pdf'],
      ['merge-pdf', 'word-ke-pdf'], ['excel-ke-json', 'word-ke-pdf'],
      ['ocr-pdf', 'pdf-ke-word'], ['pdf-extract-text', 'pdf-ke-word'],
      ['redaksi-pdf', 'pdf-ke-word']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-10: nol tautan mati, chunk mammoth/docx lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-10 belum dibangun' }, () => {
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
      assert.ok(!/mammoth|office-engine/.test(h), `${halaman} tanpa chunk TAM-10`);
    }
    // Chunk engine hanya dirujuk halaman pemakai: cari
    // berkas JS berisi penanda mammoth/docx di dist.
    const jsFiles = walkFiles(join(DIST, '_astro'), '.js');
    const chunkMammoth = jsFiles.filter((f) =>
      /convertToHtml|mammoth/i.test(readFileSync(f, 'utf8')));
    assert.ok(chunkMammoth.length >= 1, 'chunk mammoth ada di dist');
    for (const f of chunkMammoth) {
      assert.ok(readFileSync(f).length < 25 * 1024 * 1024,
        'chunk mammoth < 25 MiB');
      console.log(`chunk mammoth: ${f.split('/').pop()} `
        + `${readFileSync(f).length}B`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
  });
