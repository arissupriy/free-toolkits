import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lib from 'pdf-lib';
import {
  rectPdf, quadPoints, hexKeRgb, escapePdfText, appearanceAnotasi,
  tulisAnotasiSejati, ratakanAnotasi, kotakTitik,
} from '../src/lib/pdf-annotator.ts';

const daftar = [
  { id: '1', jenis: 'sorot', halaman: 1, x: 0.1, y: 0.1, w: 0.4, h: 0.03, warna: '#ffd60a', isi: 'penting é' },
  { id: '2', jenis: 'garis-bawah', halaman: 1, x: 0.1, y: 0.2, w: 0.4, h: 0.03, warna: '#e11d48', isi: '' },
  { id: '3', jenis: 'catatan', halaman: 1, x: 0.8, y: 0.1, w: 0.04, h: 0.03, warna: '#facc15', isi: 'periksa angka (Q3) \\ ini' },
  { id: '4', jenis: 'teks', halaman: 1, x: 0.1, y: 0.3, w: 0.4, h: 0.06, warna: '#2563eb', isi: 'Catatan bebas\nbaris kedua', ukuranFont: 14 },
  { id: '5', jenis: 'tinta', halaman: 1, x: 0.1, y: 0.5, w: 0.4, h: 0.08, warna: '#1d4ed8', isi: 'coretan', titik: [{ x: 0.1, y: 0.54 }, { x: 0.3, y: 0.5 }, { x: 0.5, y: 0.58 }] },
];

async function dokumenContoh() {
  const doc = await lib.PDFDocument.create();
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  const p = doc.addPage([595, 842]);
  p.drawText('Dokumen uji anotasi sejati', { x: 56, y: 760, size: 18, font });
  return doc;
}

test('geometri: fraksi kiri-atas ke Rect/QuadPoints PDF', () => {
  assert.deepEqual(rectPdf({ x: 0, y: 0, w: 1, h: 1 }, 595, 842), [0, 0, 595, 842]);
  assert.deepEqual(rectPdf({ x: 0.1, y: 0.1, w: 0.4, h: 0.03 }, 1000, 1000), [100, 870, 500, 900]);
  assert.deepEqual(quadPoints([100, 870, 500, 900]), [100, 900, 500, 900, 100, 870, 500, 870]);
  assert.deepEqual(hexKeRgb('#ffd60a'), [1, 214 / 255, 10 / 255]);
  assert.equal(escapePdfText('a(b)c\\dé'), 'a\\(b\\)c\\\\d?');
  const k = kotakTitik([{ x: 0.2, y: 0.3 }, { x: 0.5, y: 0.6 }]);
  assert.ok(k.x < 0.2 && k.w > 0.3 && k.h > 0.3);
});

test('appearance stream per jenis berisi operator yang benar', () => {
  assert.match(appearanceAnotasi(daftar[0], 595, 842).isi, /\/GS0 gs .* re f/);
  assert.equal(appearanceAnotasi(daftar[0], 595, 842).sumberDaya.ExtGState.GS0.BM, 'Multiply');
  assert.match(appearanceAnotasi(daftar[1], 595, 842).isi, / m .* l S/);
  assert.match(appearanceAnotasi(daftar[3], 595, 842, 'ref').isi, /BT \/F1 14 Tf .*\(Catatan bebas\) Tj/);
  assert.match(appearanceAnotasi(daftar[4], 595, 842).isi, /1 J 1 j .* m .* l .* l S/);
});

test('tulis 5 anotasi sejati, baca balik pdf.js 5/5', async () => {
  const doc = await dokumenContoh();
  assert.equal(await tulisAnotasiSejati(lib, doc, daftar, 'Penguji'), 5);
  const bytes = await doc.save();
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjs.getDocument({ data: bytes.slice() });
  const pdf = await task.promise;
  const page = await pdf.getPage(1);
  const ann = await page.getAnnotations();
  assert.deepEqual(ann.map((a) => a.subtype), ['Highlight', 'Underline', 'Text', 'FreeText', 'Ink']);
  assert.equal(ann[0].contentsObj.str, 'penting é');
  assert.equal(ann[2].contentsObj.str, 'periksa angka (Q3) \\ ini');
  assert.equal(ann[3].contentsObj.str, 'Catatan bebas\nbaris kedua');
  assert.ok(ann.every((a) => a.hasAppearance));
  await task.destroy();
});

test('flatten membakar ke isi tanpa objek anotasi baru', async () => {
  const doc = await dokumenContoh();
  assert.equal(await ratakanAnotasi(lib, doc, daftar), 5);
  const bytes = await doc.save();
  const lagi = await lib.PDFDocument.load(bytes);
  const annots = lagi.getPage(0).node.lookup(lib.PDFName.of('Annots'));
  assert.ok(!annots || annots.size() === 0, 'flatten tidak menambah objek anotasi');
  assert.ok(bytes.length > 1000);
});
