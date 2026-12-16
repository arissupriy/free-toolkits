// Tes Sprint TAM-9 (Fase 6): ocr-pdf §5.2.6 +
// redaksi-pdf §5.2.2 (254/18/273/274, census 822).
// Unit: cari kemunculan persis+rapat, hitung verifikasi,
// pemetaan kata OCR->PDF, saring WinAnsi; BUKTI REDAKSI:
// fixture rahasia di teks + anotasi + metadata, sesudah
// redaksi rahasia absen dari bytes mentah, seluruh objek
// indirek, stream terdekode, dan ekstraksi pdf.js;
// halaman lain tetap vektor; metadata bersih. BUKTI
// SEARCHABLE: PDF gambar-saja + lapisan mode render 3
// terekstrak pdf.js pada posisi kotak kata. Registry
// keywords=tags FAQ 5 gradien D-11/glyph; pencarian dua
// jalur posisi 0; dist aritmetika/FAQ=schema/silang dua
// arah/nol tautan mati/engine lazy/CSP. Smoke:
// tam-tam9-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts,
  decodePDFRawStream,
} from 'pdf-lib';
import {
  cariKemunculan, hitungKemunculan, jepitKotak, kataKePdf, saringWinAnsi,
} from '../src/lib/tambahan-pipeline/pdf-tam9.ts';
import {
  contohRedaksi, pdfDariGambarHalaman, redaksiPdf, tambahLapisanOcr,
} from '../src/lib/tambahan-pipeline/pdf-tam9-engine.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const HARAP = { 'ocr-pdf': {}, 'redaksi-pdf': {} };
const RAHASIA = '3201010101900001';

async function ekstrakPdfjs(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes).slice(), useSystemFonts: false,
  }).promise;
  const perHalaman = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const tc = await page.getTextContent();
    perHalaman.push(tc.items.map((i) => i.str ?? '').join(' '));
  }
  const meta = await doc.getMetadata().catch(() => null);
  return { perHalaman, teks: perHalaman.join('\n'), info: meta?.info ?? {} };
}

/** Seluruh teks yang bisa dibaca dari berkas: bytes mentah
 * + string dict semua objek indirek + stream terdekode. */
async function semuaTeksBerkas(bytes) {
  const bagian = [Buffer.from(bytes).toString('latin1')];
  const doc = await PDFDocument.load(new Uint8Array(bytes).slice());
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    bagian.push(obj.toString());
    if (obj instanceof PDFRawStream) {
      try {
        bagian.push(Buffer.from(decodePDFRawStream(obj).decode()).toString('latin1'));
      } catch { /* stream gambar JPEG tidak terdekode flate */ }
    }
  }
  return bagian.join('\n');
}

test('cari kemunculan: persis, rapat pemisah, sub-kotak sebanding', () => {
  const items = [
    { teks: 'NIK: 3201 0101 0190 0001', kiri: 0.1, atas: 0.2, kanan: 0.3, bawah: 0.75 },
    { teks: 'rekening 1234567890 dan 1234567890', kiri: 0.1, atas: 0.3, kanan: 0.2, bawah: 0.65 },
    { teks: 'Gaji Rp 8.500.000', kiri: 0.1, atas: 0.4, kanan: 0.5, bawah: 0.55 },
  ];
  const rapat = cariKemunculan(items, RAHASIA);
  assert.equal(rapat.length, 1, 'NIK tanpa pemisah ketemu pada item berpemisah');
  assert.ok(rapat[0].kiri > 0.15 && rapat[0].lebar > 0.3);
  assert.equal(cariKemunculan(items, '3201').length, 1);
  assert.equal(cariKemunculan(items, '1234567890').length, 2, 'dua kemunculan satu item');
  assert.equal(cariKemunculan(items, '8500000').length, 1, 'gaji tanpa titik ketemu');
  assert.equal(cariKemunculan(items, 'tidakada').length, 0);
  assert.equal(cariKemunculan(items, '  ').length, 0);
  assert.equal(hitungKemunculan('NIK 3201 0101 0190 0001 dan 3201010101900001', RAHASIA), 2);
  assert.equal(hitungKemunculan('halo dunia', RAHASIA), 0);
  assert.deepEqual(jepitKotak({ kiri: -1, atas: 2, lebar: 5, tinggi: 0 }),
    { kiri: 0, atas: 0.996, lebar: 1, tinggi: 0.004 });
});

test('kata OCR ke PDF + saring WinAnsi', () => {
  const k = kataKePdf(
    { teks: 'Keterangan', bbox: { x0: 278, y0: 278, x1: 834, y1: 389 } },
    2.78, 841.89);
  assert.ok(Math.abs(k.x - 100) < 0.1, `x ${k.x}`);
  assert.ok(Math.abs(k.ukuran - 39.9) < 0.5, `ukuran ${k.ukuran}`);
  assert.ok(k.y > 690 && k.y < 720, `y baseline ${k.y}`);
  assert.equal(saringWinAnsi('Halo — “dunia” • ½'), 'Halo — “dunia” • ½');
  assert.equal(saringWinAnsi('emoji 😀 hilang'), 'emoji  hilang');
});

test('BUKTI REDAKSI: rahasia teks+anotasi+metadata absen total sesudahnya', async () => {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText(`NIK rahasia ${RAHASIA} gaji 8500000`, { x: 56, y: 750, size: 14, font });
  p1.drawText('Baris biasa halaman satu', { x: 56, y: 720, size: 14, font });
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText('Halaman dua tetap vektor halo dunia', { x: 56, y: 750, size: 14, font });
  for (const p of [p1, p2]) {
    const annot = doc.context.obj({
      Type: 'Annot', Subtype: 'Text', Rect: [400, 700, 420, 720],
      Contents: PDFString.of(`catatan tersembunyi ${RAHASIA}`),
    });
    p.node.set(PDFName.of('Annots'), doc.context.obj([doc.context.register(annot)]));
  }
  doc.setTitle(`Slip ${RAHASIA}`);
  doc.setAuthor(RAHASIA);
  doc.setSubject(`gaji 8500000 ${RAHASIA}`);
  const sumber = await doc.save();
  const sebelum = await ekstrakPdfjs(sumber);
  assert.ok(hitungKemunculan(sebelum.teks, RAHASIA) >= 1, 'fixture memang memuat rahasia');
  assert.ok((await semuaTeksBerkas(sumber)).includes(RAHASIA),
    'fixture: rahasia ada di objek berkas sumber');

  const jpeg = new Uint8Array(readFileSync(join(root, 'tests/fixtures/plain.jpg')));
  const out = await redaksiPdf(
    sumber.buffer.slice(sumber.byteOffset, sumber.byteOffset + sumber.byteLength),
    'uji.pdf',
    [{ halaman: 1, jpeg, lebarPt: 595.28, tinggiPt: 841.89 }]);
  assert.equal(out.halaman, 2);
  assert.equal(out.diraster, 1);
  assert.ok(out.objekYatimDibuang > 0, 'objek yatim anotasi/salinan dibuang');

  const hasilBytes = new Uint8Array(out.buffer);
  assert.ok(!Buffer.from(hasilBytes).toString('latin1').includes(RAHASIA),
    'bytes mentah hasil tanpa rahasia');
  const semua = await semuaTeksBerkas(hasilBytes);
  assert.ok(!semua.includes(RAHASIA),
    'seluruh objek + stream terdekode hasil tanpa rahasia');
  assert.ok(!semua.includes('8500000'), 'gaji halaman teredaksi ikut hilang');
  assert.ok(!/\/Annot\b/.test(semua), 'tidak ada objek anotasi di hasil');
  const hexAscii = Buffer.from(RAHASIA, 'ascii').toString('hex');
  const hexUtf16 = Buffer.from(RAHASIA, 'utf16le').swap16().toString('hex');
  assert.ok(!semua.toLowerCase().includes(hexAscii),
    'rahasia absen juga sebagai hex-string ASCII');
  assert.ok(!semua.toLowerCase().includes(hexUtf16),
    'rahasia absen juga sebagai hex-string UTF-16BE');

  const sesudah = await ekstrakPdfjs(hasilBytes);
  assert.equal(hitungKemunculan(sesudah.teks, RAHASIA), 0,
    'ekstraksi hasil: rahasia 0 kemunculan');
  assert.equal(sesudah.perHalaman[0].trim(), '', 'halaman raster tanpa lapisan teks');
  assert.match(sesudah.perHalaman[1], /halo dunia/, 'halaman lain tetap bisa dicari');
  assert.equal(sesudah.info.Title, 'Dokumen teredaksi');
  assert.ok(!sesudah.info.Author, 'author metadata dibersihkan');
  console.log(`bukti redaksi: ${sumber.length}B -> ${hasilBytes.length}B, `
    + `objek yatim dibuang ${out.objekYatimDibuang}, ekstraksi rahasia 0`);
});

test('contoh redaksi: cari 3201 ketemu, sesudah redaksi bersih, H3 vektor', async () => {
  const contoh = await contohRedaksi();
  const sebelum = await ekstrakPdfjs(new Uint8Array(contoh));
  assert.ok(hitungKemunculan(sebelum.teks, '3201') >= 2);
  assert.match(String(sebelum.info.Title), /3201010101900001/,
    'metadata contoh sengaja memuat NIK');
  const jpeg = new Uint8Array(readFileSync(join(root, 'tests/fixtures/plain.jpg')));
  const out = await redaksiPdf(contoh, 'contoh-slip-gaji.pdf', [
    { halaman: 1, jpeg, lebarPt: 595.28, tinggiPt: 841.89 },
    { halaman: 2, jpeg, lebarPt: 595.28, tinggiPt: 841.89 },
  ]);
  const sesudah = await ekstrakPdfjs(new Uint8Array(out.buffer));
  assert.equal(hitungKemunculan(sesudah.teks, '3201'), 0);
  assert.equal(hitungKemunculan(sesudah.teks, '8500000'), 0);
  assert.equal(hitungKemunculan(sesudah.teks, '1234567890'), 0);
  assert.match(sesudah.perHalaman[2], /Ketentuan Umum/);
  assert.equal(sesudah.info.Title, 'Dokumen teredaksi');
});

test('BUKTI SEARCHABLE: lapisan mode render 3 terekstrak pada posisi kata', async () => {
  const jpeg = new Uint8Array(readFileSync(join(root, 'tests/fixtures/plain.jpg')));
  const scan = await pdfDariGambarHalaman(
    [{ jpeg, lebarPt: 595.28, tinggiPt: 841.89 }], 'scan contoh');
  const sebelum = await ekstrakPdfjs(new Uint8Array(scan));
  assert.equal(sebelum.teks.trim(), '', 'scan gambar-saja tanpa teks');
  const skala = 200 / 72;
  const kata = new Map([[1, [
    kataKePdf({ teks: 'Keterangan', bbox: { x0: 278, y0: 278, x1: 834, y1: 389 } }, skala, 841.89),
    kataKePdf({ teks: 'Budi', bbox: { x0: 278, y0: 445, x1: 500, y1: 556 } }, skala, 841.89),
    kataKePdf({ teks: 'Santoso', bbox: { x0: 556, y0: 445, x1: 834, y1: 556 } }, skala, 841.89),
  ]]]);
  const out = await tambahLapisanOcr(scan, 'scan.pdf', kata);
  assert.equal(out.kata, 3);
  const sesudah = await ekstrakPdfjs(new Uint8Array(out.buffer));
  assert.match(sesudah.teks, /Keterangan/);
  assert.match(sesudah.teks, /Budi/);
  assert.match(sesudah.teks, /Santoso/);
  const semua = await semuaTeksBerkas(new Uint8Array(out.buffer));
  assert.ok(semua.includes('3 Tr'), 'mode render 3 (tak terlihat) di content stream');
  console.log(`bukti searchable: ekstraksi "${sesudah.teks.trim()}" dari PDF gambar-saja`);
});

test('registry TAM-9: 254/18, Dokumen 20, keywords=tags, FAQ 5, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(registry.filter((t) => t.category === 'Dokumen & PDF').length, jumlahToolKategori('Dokumen & PDF'), 'jumlah tool kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of Object.keys(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Dokumen & PDF');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(cats.includes(`'${slug}':`), `gradien ${slug}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'ocr-pdf': ['#06b6d4', '#0369a1']"));
  assert.ok(cats.includes("'redaksi-pdf': ['#ef4444', '#334155']"));
  assert.ok(cats.includes('{n} tool PDF'));
  const ocr = readFileSync(join(root, 'src/components/tools/OcrPdfTool.astro'), 'utf8');
  assert.ok(ocr.includes('/licenses/tesseract-Apache-2.0.txt'));
  assert.ok(ocr.includes("cacheMethod: 'none'"));
  assert.ok(!/cdn\.jsdelivr|unpkg\.com|tessdata\.projectnaptha/.test(ocr), 'tanpa CDN');
  const red = readFileSync(join(root, 'src/components/tools/RedaksiPdfTool.astro'), 'utf8');
  assert.ok(red.includes('Verifikasi: ekstraksi teks sebelum vs sesudah'));
  assert.ok(!/console\.(log|info|debug)/.test(red + ocr));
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
  ['ocr pdf', 'ocr-pdf'], ['pdf scan jadi teks', 'ocr-pdf'],
  ['searchable pdf', 'ocr-pdf'], ['pdf bisa dicari', 'ocr-pdf'],
  ['ekstrak teks pdf scan', 'ocr-pdf'],
  ['redaksi pdf', 'redaksi-pdf'], ['hitamkan teks pdf', 'redaksi-pdf'],
  ['sensor pdf', 'redaksi-pdf'], ['hapus teks pdf permanen', 'redaksi-pdf'],
  ['redact pdf', 'redaksi-pdf'],
];
test('pencarian palet TAM-9: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-9: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam9-${process.pid}.cjs`;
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
const hasDist = Object.keys(HARAP).every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-9: aritmetika 273/274, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-9 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of Object.keys(HARAP)) {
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
      'ocr-pdf': ['ocr-gambar', 'pdf-extract-text', 'compress-pdf', 'redaksi-pdf'],
      'redaksi-pdf': ['pii-redact', 'pdf-extract-text', 'protect-pdf', 'potong-halaman-pdf', 'ocr-pdf'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['ocr-gambar', 'ocr-pdf'],
      ['pdf-extract-text', 'ocr-pdf'], ['pdf-extract-text', 'redaksi-pdf'],
      ['compress-pdf', 'ocr-pdf'], ['pii-redact', 'redaksi-pdf'],
      ['protect-pdf', 'redaksi-pdf'], ['potong-halaman-pdf', 'redaksi-pdf']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-9: nol tautan mati, engine lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-9 belum dibangun' }, () => {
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
      assert.ok(!/tesseract|traineddata/.test(h), `${halaman} tanpa chunk TAM-9`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
  });
