// Tes Node untuk engine pdf-lib (src/lib/pdf-pipeline/pdflib-engine.ts).
// pdf-lib berjalan identik di Node — fixture dibuat terprogram dengan pdf-lib
// sendiri, lalu hasil merge/split/images diverifikasi jumlah halamannya.
// Jalankan: node tests/pdflib-engine.test.mjs  (Node >= 23 men-strip tipe TS)
import assert from 'node:assert';
import { PDFDocument } from 'pdf-lib';
import { mergePdfs, splitPdf, imagesToPdf, pdfPageCount, rotateReorderPdf, deletePdfPages, watermarkPdf, addPageNumbers, readPdfMetadata, writePdfMetadata } from '../src/lib/pdf-pipeline/pdflib-engine.ts';
import { PDFName, PDFRawStream, decodePDFRawStream } from 'pdf-lib';

// Teks mentah content stream satu halaman (untuk membuktikan teks yang
// digambar engine benar-benar ada di halaman yang dimaksud).
async function pageContentText(buffer, pageIdx) {
  const doc = await PDFDocument.load(buffer.slice(0));
  const page = doc.getPage(pageIdx);
  let contents = doc.context.lookup(page.node.get(PDFName.of('Contents')));
  if (contents?.asArray) contents = contents.asArray().map((r) => doc.context.lookup(r));
  const streams = Array.isArray(contents) ? contents : [contents];
  let text = '';
  for (const s of streams) {
    const raw = s instanceof PDFRawStream ? decodePDFRawStream(s).decode() : s?.getContents?.();
    if (raw) text += new TextDecoder('latin1').decode(raw);
  }
  // pdf-lib menulis teks gambar sebagai string hex (<5241...> Tj): dekode
  // semua string hex agar assertion bisa mencari teks aslinya.
  for (const m of text.matchAll(/<([0-9a-fA-F]{2,})>/g)) {
    const bytes = new Uint8Array(m[1].match(/../g).map((h) => parseInt(h, 16)));
    text += '\n' + new TextDecoder('latin1').decode(bytes);
  }
  return text;
}
import { zipStore } from '../src/lib/pdf-pipeline/zip.ts';

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log('  ok', name);
  } catch (e) {
    console.error('  FAIL', name, '-', e.message);
    process.exitCode = 1;
  }
}

async function makeDoc(pages, w = 200, h = 280) {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([w, h]);
  return (await doc.save()).buffer;
}

const PNG_1PX_RED = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
const PNG_1PX_CLEAR = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const ab = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

await test('merge 2 PDF -> PageCount 2', async () => {
  const a = { name: 'a.pdf', buffer: await makeDoc(1) };
  const b = { name: 'b.pdf', buffer: await makeDoc(1) };
  const res = await mergePdfs([a, b]);
  assert.equal(res.pages, 2);
  assert.equal(await pdfPageCount(res.buffer), 2);
  assert.equal(String.fromCharCode(...new Uint8Array(res.buffer).slice(0, 5)), '%PDF-');
});

await test('merge menolak file rusak sebagai INVALID_PDF', async () => {
  const a = { name: 'a.pdf', buffer: await makeDoc(1) };
  const bad = { name: 'x.pdf', buffer: new Uint8Array([1, 2, 3]).buffer };
  await assert.rejects(() => mergePdfs([a, bad]), (e) => e.code === 'INVALID_PDF');
});

await test('split 3 halaman span 1 -> 3 output valid', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  const res = await splitPdf(src, { mode: 'span', span: 1 });
  assert.equal(res.parts.length, 3);
  for (const p of res.parts) assert.equal(await pdfPageCount(p.buffer), 1);
});

await test('split rentang 1,3 -> 2 output; rentang liar ditolak', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  const res = await splitPdf(src, { mode: 'ranges', ranges: '1,3' });
  assert.equal(res.parts.length, 2);
  await assert.rejects(() => splitPdf(src, { mode: 'ranges', ranges: '2-9' }), (e) => e.code === 'PAGE_RANGE_INVALID');
});

await test('images-to-pdf 2 PNG -> PageCount 2 (fit + A4)', async () => {
  const imgs = [
    { name: 'a.png', buffer: ab(PNG_1PX_RED) },
    { name: 'b.png', buffer: ab(PNG_1PX_CLEAR) },
  ];
  const fit = await imagesToPdf(imgs, { pageSize: 'fit' });
  assert.equal(fit.pages, 2);
  assert.equal(await pdfPageCount(fit.buffer), 2);
  const a4 = await imagesToPdf(imgs, { pageSize: 'A4', orientation: 'auto' });
  assert.equal(await pdfPageCount(a4.buffer), 2);
});

await test('zipStore menghasilkan arsip yang bisa dibaca ulang', async () => {
  // Verifikasi struktural: tanda tangan PK + EOCD + nama entri (termasuk dedup).
  const zip = zipStore([
    { name: 'a.pdf', data: new TextEncoder().encode('%PDF-a') },
    { name: 'a.pdf', data: new TextEncoder().encode('%PDF-b') },
  ]);
  const text = new TextDecoder('latin1').decode(zip);
  assert.ok(text.startsWith('PK\x03\x04'));
  assert.ok(text.includes('a.pdf') && text.includes('a-2.pdf'));
  assert.ok(text.includes('PK\x05\x06'));
});

async function makeSizedDoc(sizes) {
  const doc = await PDFDocument.create();
  for (const [w, h] of sizes) doc.addPage([w, h]);
  return (await doc.save()).buffer;
}

async function pageWidths(buffer) {
  const doc = await PDFDocument.load(buffer.slice(0));
  return doc.getPages().map((p) => Math.round(p.getSize().width));
}

await test('rotate: rotasi 90 diterapkan pada halaman terpilih saja', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  const res = await rotateReorderPdf(src, { order: [1, 2, 3], rotations: { 2: 90 } });
  const doc = await PDFDocument.load(res.buffer.slice(0));
  const angles = doc.getPages().map((p) => p.getRotation().angle);
  assert.deepEqual(angles, [0, 90, 0]);
});

await test('rotate: delta menumpuk di atas rotasi bawaan halaman', async () => {
  const base = await PDFDocument.create();
  base.addPage([200, 280]).setRotation((await import('pdf-lib')).degrees(90));
  const srcBuf = (await base.save()).buffer;
  const res = await rotateReorderPdf({ name: 'r.pdf', buffer: srcBuf }, { order: [1], rotations: { 1: 90 } });
  const doc = await PDFDocument.load(res.buffer.slice(0));
  assert.equal(doc.getPage(0).getRotation().angle, 180);
});

await test('reorder [3,1,2]: urutan halaman mengikuti lebar khas tiap halaman', async () => {
  const src = { name: 'doc.pdf', buffer: await makeSizedDoc([[100, 200], [200, 200], [300, 200]]) };
  const res = await rotateReorderPdf(src, { order: [3, 1, 2] });
  assert.deepEqual(await pageWidths(res.buffer), [300, 100, 200]);
  assert.equal(res.pages, 3);
});

await test('delete: jumlah halaman turun dan halaman yang tersisa benar', async () => {
  const src = { name: 'doc.pdf', buffer: await makeSizedDoc([[100, 200], [200, 200], [300, 200]]) };
  const res = await deletePdfPages(src, [2]);
  assert.equal(res.pages, 2);
  assert.deepEqual(await pageWidths(res.buffer), [100, 300]);
});

await test('delete: semua halaman ditandai -> ALL_PAGES_DELETED', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  await assert.rejects(() => deletePdfPages(src, [1, 2, 3]), (e) => e.code === 'ALL_PAGES_DELETED');
  await assert.rejects(() => deletePdfPages(src, [9]), (e) => e.code === 'PAGE_RANGE_INVALID');
});

// --- Sprint PDF-3: watermark, page numbers, metadata (pdf-lib) ---

await test('watermark teks: teks tercetak di semua halaman (scope all)', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(2) };
  const res = await watermarkPdf(src, { kind: 'text', text: 'RAHASIA', fontSize: 48, colorHex: '#808080', rotationDeg: -45, opacity: 0.35, scope: 'all' });
  assert.equal(res.pages, 2);
  assert.ok((await pageContentText(res.buffer, 0)).includes('RAHASIA'), 'halaman 1 memuat teks watermark');
  assert.ok((await pageContentText(res.buffer, 1)).includes('RAHASIA'), 'halaman 2 memuat teks watermark');
});

await test('watermark teks: scope first hanya halaman pertama; teks kosong ditolak', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(2) };
  const res = await watermarkPdf(src, { kind: 'text', text: 'DRAF', opacity: 0.5, scope: 'first' });
  assert.ok((await pageContentText(res.buffer, 0)).includes('DRAF'));
  assert.ok(!(await pageContentText(res.buffer, 1)).includes('DRAF'), 'halaman 2 tidak boleh memuat watermark');
  await assert.rejects(
    () => watermarkPdf(src, { kind: 'text', text: '  ', opacity: 0.5, scope: 'all' }),
    (e) => e.code === 'PAGE_RANGE_INVALID',
  );
});

await test('watermark gambar: logo PNG tertanam sebagai XObject gambar', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(1) };
  const res = await watermarkPdf(src, { kind: 'image', image: { name: 'logo.png', buffer: ab(PNG_1PX_RED) }, scalePct: 40, opacity: 0.5, scope: 'all' });
  const content = await pageContentText(res.buffer, 0);
  assert.ok(/\/Image| Do/.test(content) || content.includes(' Do'), 'content stream memanggil operator Do untuk gambar');
  const raw = new TextDecoder('latin1').decode(new Uint8Array(res.buffer));
  assert.ok(raw.includes('/Subtype /Image') || raw.includes('/Image'), 'dokumen memuat objek gambar tertanam');
});

await test('page numbers: format "n / N" — halaman 2 dari 3 memuat "2 / 3"', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  const opts = { format: 'n-of-N', position: 'bc', fontSize: 10, margin: 36, startAt: 1, skipFirst: false };
  const res = await addPageNumbers(src, opts);
  assert.ok((await pageContentText(res.buffer, 0)).includes('1 / 3'), 'halaman 1 memuat "1 / 3"');
  assert.ok((await pageContentText(res.buffer, 1)).includes('2 / 3'), 'halaman 2 memuat "2 / 3"');
  assert.ok((await pageContentText(res.buffer, 2)).includes('3 / 3'), 'halaman 3 memuat "3 / 3"');
});

await test('page numbers: skipFirst — halaman 1 kosong, halaman 2 mulai dari angka awal', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(3) };
  const opts = { format: 'halaman', position: 'br', fontSize: 10, margin: 36, startAt: 1, skipFirst: true };
  const res = await addPageNumbers(src, opts);
  assert.ok(!(await pageContentText(res.buffer, 0)).includes('Halaman'), 'halaman 1 tidak diberi nomor');
  assert.ok((await pageContentText(res.buffer, 1)).includes('Halaman 1 dari 3'), 'halaman 2 memuat "Halaman 1 dari 3"');
  assert.ok((await pageContentText(res.buffer, 2)).includes('Halaman 2 dari 3'), 'halaman 3 memuat "Halaman 2 dari 3"');
});

await test('metadata: tulis judul/penulis lalu baca kembali identik', async () => {
  const src = { name: 'doc.pdf', buffer: await makeDoc(2) };
  const res = await writePdfMetadata(src, {
    title: 'Laporan Uji 2026',
    author: 'Aris',
    subject: 'Pengujian Sprint',
    keywords: 'pdf, metadata, uji',
    creator: 'fee-toolkits',
  });
  const meta = await readPdfMetadata(res.buffer);
  assert.equal(meta.title, 'Laporan Uji 2026');
  assert.equal(meta.author, 'Aris');
  assert.equal(meta.subject, 'Pengujian Sprint');
  assert.equal(meta.creator, 'fee-toolkits');
  assert.ok((meta.keywords ?? '').includes('metadata'), `keywords terbaca: ${meta.keywords}`);
  assert.equal(meta.pages, 2);
  assert.ok(meta.modificationDate, 'tanggal modifikasi terisi');
});

console.log(`\n${passed} passed`);
