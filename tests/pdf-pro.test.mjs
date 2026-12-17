// Tes PDF Atur Halaman Pro: rencana murni + operasi pdf-lib nyata.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { nupGrid, nupSheetCount, interleaveOrder, batesLabel, stampText, cropBoxFromMargins, nUpPdf, interleavePdfs, cropResizePdf, stampPdf, flattenPdf } from '../src/lib/pdf-pro.ts';

async function buatPdf(halaman, teks = 'Halaman') {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= halaman; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`${teks} ${i}`, { x: 50, y: 780, size: 18, font });
  }
  const u8 = await doc.save();
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
}
const jumlahHalaman = async (buf) => (await PDFDocument.load(buf)).getPageCount();

test('grid N-up + jumlah lembar', () => {
  assert.deepEqual(nupGrid(2), { cols: 2, rows: 1 });
  assert.deepEqual(nupGrid(9), { cols: 3, rows: 3 });
  assert.equal(nupSheetCount(10, 4), 3);
  assert.throws(() => nupGrid(3), /2, 4, 6, atau 9/);
});

test('interleave: belakang terbalik + sisa di akhir', () => {
  assert.deepEqual(interleaveOrder(3, 3, true).map((s) => `${s.source[0]}${s.index}`),
    ['d0', 'b2', 'd1', 'b1', 'd2', 'b0']);
  assert.deepEqual(interleaveOrder(2, 1, false).map((s) => `${s.source[0]}${s.index}`), ['d0', 'b0', 'd1']);
});

test('Bates + templat stamp + crop box', () => {
  assert.equal(batesLabel('ABC-', 1, 6, 0), 'ABC-000001');
  assert.equal(batesLabel('', 98, 3, 5), '103');
  assert.equal(stampText('Hal {page}/{pages} · {file}', 2, 9, '', 'a.pdf'), 'Hal 2/9 · a.pdf');
  const box = cropBoxFromMargins(595, 842, 25.4);
  assert.ok(Math.abs(box.x - 72) < 0.01 && Math.abs(box.width - 451) < 0.01);
});

test('N-up nyata: 10 halaman 4-up = 3 lembar', async () => {
  const r = await nUpPdf(await buatPdf(10), 4);
  assert.equal(r.pages, 3);
  assert.equal(await jumlahHalaman(r.buffer), 3);
});

test('interleave nyata: 3+3 = 6, selisih dicatat', async () => {
  const r = await interleavePdfs(await buatPdf(3, 'Depan'), await buatPdf(2, 'Belakang'));
  assert.equal(r.pages, 5);
  assert.match(r.note, /berbeda/);
});

test('crop saja + resize A5', async () => {
  const src = await buatPdf(2);
  const crop = await cropResizePdf(src, { marginMm: 10 });
  const doc = await PDFDocument.load(crop.buffer);
  assert.ok(doc.getPage(0).getSize().width < 595);
  assert.match(crop.note, /tidak dihapus permanen/);
  const resize = await cropResizePdf(src, { marginMm: 10, paper: 'A5' });
  const doc2 = await PDFDocument.load(resize.buffer);
  assert.ok(Math.abs(doc2.getPage(0).getSize().width - 419.53) < 1);
});

test('stamp header/nomor/Bates tidak mengubah jumlah halaman', async () => {
  const r = await stampPdf(await buatPdf(3), { header: 'Rahasia {page}', pageNumbers: true, batesPrefix: 'BTS-', batesStart: 10 });
  assert.equal(r.pages, 3);
  assert.equal(await jumlahHalaman(r.buffer), 3);
});

test('flatten: tanpa form jujur, dengan form ter-flatten', async () => {
  const polos = await flattenPdf(await buatPdf(1));
  assert.match(polos.note, /tidak memiliki field form/);
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const field = doc.getForm().createTextField('nama');
  field.setText('Aris');
  field.addToPage(page, { x: 50, y: 700, width: 200, height: 24 });
  const u8 = await doc.save();
  const r = await flattenPdf(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
  assert.match(r.note, /1 field form di-flatten/);
  const hasil = await PDFDocument.load(r.buffer);
  assert.equal(hasil.getForm().getFields().length, 0);
});

test('PDF rusak ditolak berkode', async () => {
  await assert.rejects(() => nUpPdf(new Uint8Array([1, 2, 3]).buffer, 4), /bukan PDF yang valid/);
});
