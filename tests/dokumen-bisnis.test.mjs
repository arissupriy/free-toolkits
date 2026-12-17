// Tes Dokumen Bisnis UMKM: hitungan, nomor, HTML escape, draft.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JENIS_DOKUMEN, dokumenContoh, hitungDokumen, nomorDokumen, buildDokumenBodyHtml, buildDokumenDocument, serializeDraft, parseDraft } from '../src/lib/dokumen-bisnis.ts';

test('5 jenis dokumen, prefix unik', () => {
  assert.equal(JENIS_DOKUMEN.length, 5);
  assert.equal(new Set(JENIS_DOKUMEN.map((j) => j.prefix)).size, 5);
  assert.equal(dokumenContoh('surat-jalan').tampilkanHarga, false);
  assert.equal(dokumenContoh('penawaran').ppnPersen, 11);
});

test('hitungan: diskon baris, diskon global, PPN dari DPP, ongkir sesudah PPN', () => {
  const d = { ...dokumenContoh('penawaran'), diskonPersen: 10, ppnPersen: 11, ongkir: 20000,
    baris: [{ deskripsi: 'A', qty: 2, satuan: 'pcs', harga: 100000, diskonPersen: 10 }, { deskripsi: 'B', qty: 1, satuan: '', harga: 50000 }] };
  const t = hitungDokumen(d);
  assert.equal(t.baris[0].jumlah, 180000);
  assert.equal(t.subtotal, 230000);
  assert.equal(t.diskon, 23000);
  assert.equal(t.dpp, 207000);
  assert.equal(t.ppn, 22770);
  assert.equal(t.total, 207000 + 22770 + 20000);
  assert.match(t.terbilangTotal, /dua ratus empat puluh sembilan ribu tujuh ratus tujuh puluh/);
});

test('clamp: qty/harga negatif dan persen >100 tidak meledak', () => {
  const d = { ...dokumenContoh(), diskonPersen: 500, ppnPersen: -5, ongkir: -1,
    baris: [{ deskripsi: 'X', qty: -2, satuan: '', harga: -100 }] };
  const t = hitungDokumen(d);
  assert.equal(t.total, 0);
});

test('nomor dokumen per jenis', () => {
  assert.equal(nomorDokumen('purchase-order', '2026-12-17', 7), 'PO/2026/12/007');
  assert.equal(nomorDokumen('credit-note', '2027-01-02', 123), 'CN/2027/01/123');
});

test('HTML: escape pengguna, surat jalan tanpa harga, bukan faktur pajak', () => {
  const d = { ...dokumenContoh('surat-jalan', '2026-12-17'), dariNama: '<script>alert(1)</script>' };
  const html = buildDokumenBodyHtml(d);
  assert.ok(!html.includes('<script>alert'));
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /harga sengaja tidak ditampilkan/);
  assert.ok(!html.includes('Harga satuan'));
  assert.match(html, /bukan faktur pajak/);
  assert.match(buildDokumenDocument(d), /@page \{ size: A4/);
});

test('credit note: label total kredit + referensi', () => {
  const d = { ...dokumenContoh('credit-note'), referensi: 'INV/2026/001' };
  const html = buildDokumenBodyHtml(d);
  assert.match(html, /Total kredit/);
  assert.match(html, /INV\/2026\/001/);
});

test('draft round-trip + rusak = null', () => {
  const d = dokumenContoh('expense', '2026-12-17');
  assert.deepEqual(parseDraft(serializeDraft(d)).jenis, 'expense');
  assert.equal(parseDraft('{rusak'), null);
  assert.equal(parseDraft(null), null);
  assert.equal(parseDraft(JSON.stringify({ jenis: 'ngawur', baris: [] })), null);
});
