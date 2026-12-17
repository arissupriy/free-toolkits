import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringkasStruktur, labelUkuranHalaman, hitungKata, infoFont } from '../src/lib/pdf-inspector.ts';
const obj = (extra) => ({ tipe: '', subtipe: '', filter: '', ruangWarna: '', byteStream: 0, fontDasar: '', lebar: 0, tinggi: 0, ...extra });

test('ringkas struktur: font unik, gambar, filter, warna', () => {
  const r = ringkasStruktur([
    obj({ tipe: 'Font', subtipe: 'Type1', fontDasar: 'Helvetica' }),
    obj({ tipe: 'Font', subtipe: 'Type1', fontDasar: 'Helvetica' }),
    obj({ tipe: 'Font', subtipe: 'TrueType', fontDasar: 'ABCDEF+Inter' }),
    obj({ tipe: 'XObject', subtipe: 'Image', filter: 'DCTDecode', ruangWarna: 'DeviceRGB', byteStream: 50000, lebar: 800, tinggi: 600 }),
    obj({ tipe: 'XObject', subtipe: 'Image', filter: 'FlateDecode', ruangWarna: 'DeviceCMYK', byteStream: 9000, lebar: 100, tinggi: 100 }),
    obj({ filter: 'FlateDecode', byteStream: 2000 }),
  ]);
  assert.equal(r.totalObjek, 6);
  assert.equal(r.font.length, 2);
  assert.equal(r.gambar.length, 2);
  assert.equal(r.gambar[0].filter, 'DCTDecode');
  assert.deepEqual(r.ruangWarna, ['DeviceCMYK', 'DeviceRGB']);
  assert.equal(r.perFilter[0].filter, 'DCTDecode');
  assert.equal(r.byteStreamTotal, 61000);
});
test('label ukuran halaman', () => {
  assert.equal(labelUkuranHalaman(595, 842), 'A4 portrait');
  assert.equal(labelUkuranHalaman(842, 595), 'A4 landscape');
  assert.equal(labelUkuranHalaman(612, 792), 'Letter portrait');
  assert.equal(labelUkuranHalaman(500, 500), '500×500 pt');
});
test('hitung kata dan info font subset', () => {
  assert.equal(hitungKata('  satu dua\ntiga  '), 3);
  assert.equal(hitungKata(''), 0);
  assert.deepEqual(infoFont('ABCDEF+Inter-Bold'), { tampil: 'Inter-Bold', subset: true });
  assert.deepEqual(infoFont('Helvetica'), { tampil: 'Helvetica', subset: false });
});
