import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statistikJson, urutKunci, diffJson, cariPath, tipeNilai } from '../src/lib/json-studio.ts';

test('statistik pohon', () => {
  const s = statistikJson({ a: [1, 2, { b: 'x' }], c: null, d: true });
  assert.equal(s.objek, 2); assert.equal(s.array, 1);
  assert.equal(s.angka, 2); assert.equal(s.string, 1);
  assert.equal(s.nul, 1); assert.equal(s.boolean, 1);
  assert.equal(s.kunciUnik, 4); assert.equal(s.panjangArrayMaks, 3);
  assert.equal(s.kedalamanMaks, 4);
});
test('urut kunci rekursif termasuk dalam array', () => {
  assert.equal(JSON.stringify(urutKunci({ b: 1, a: [{ d: 4, c: 3 }] })), '{"a":[{"c":3,"d":4}],"b":1}');
});
test('diff struktural tambah/hapus/ubah per path', () => {
  const d = diffJson(
    { nama: 'A', harga: 100, lama: true, items: [1, 2] },
    { nama: 'A', harga: 120, baru: 'x', items: [1, 3, 4] },
  );
  const per = Object.fromEntries(d.map(x => [x.path, x.jenis]));
  assert.deepEqual(per, { '$.harga': 'ubah', '$.lama': 'hapus', '$.baru': 'tambah', '$.items[1]': 'ubah', '$.items[2]': 'tambah' });
  assert.deepEqual(diffJson({ a: 1 }, { a: 1 }), []);
});
test('cari path kunci dan nilai', () => {
  const hasil = cariPath({ produk: [{ nama: 'Kopi Arabika' }, { nama: 'Teh' }] }, 'kopi');
  assert.ok(hasil.some(h => h.includes('$.produk[0].nama')));
  assert.ok(cariPath({ harga: 1 }, 'harga').includes('$.harga'));
  assert.equal(tipeNilai([1, 2]), 'array[2]');
});
