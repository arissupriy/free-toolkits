import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringkasFolder, daftarTar, bandingByte, kategoriDari, ekstensi } from '../src/lib/folder-archive.ts';

test('ringkasan folder per kategori/ekstensi/terbesar/duplikat ukuran', () => {
  const r = ringkasFolder([
    { path: 'foto/a.jpg', ukuran: 3000 },
    { path: 'foto/b.jpg', ukuran: 3000 },
    { path: 'dok/laporan.pdf', ukuran: 10000 },
    { path: 'dok/catatan.txt', ukuran: 0 },
    { path: 'video/klip.mp4', ukuran: 50000 },
  ]);
  assert.equal(r.totalBerkas, 5);
  assert.equal(r.totalFolder, 3);
  assert.equal(r.perKategori[0].kategori, 'Video');
  assert.equal(r.terbesar[0].path, 'video/klip.mp4');
  assert.equal(r.kosong, 1);
  assert.equal(r.calonDuplikat.length, 1);
  assert.equal(r.calonDuplikat[0].path.length, 2);
  assert.equal(kategoriDari('x/y.PNG'), 'Gambar');
  assert.equal(ekstensi('README'), '(tanpa ekstensi)');
});
test('daftar TAR tanpa ekstrak', () => {
  const buatEntri = (nama, isi) => {
    const blok = new Uint8Array(512);
    blok.set(new TextEncoder().encode(nama), 0);
    blok.set(new TextEncoder().encode(isi.length.toString(8).padStart(11, '0') + ' '), 124);
    blok[156] = 48; // '0'
    const data = new Uint8Array(512 + Math.ceil(isi.length / 512) * 512);
    data.set(blok); data.set(new TextEncoder().encode(isi), 512);
    return data;
  };
  const tar = new Uint8Array([...buatEntri('folder/satu.txt', 'halo'), ...buatEntri('dua.json', '{"a":1}'), ...new Uint8Array(1024)]);
  assert.deepEqual(daftarTar(tar), [
    { path: 'folder/satu.txt', ukuran: 4 },
    { path: 'dua.json', ukuran: 7 },
  ]);
});
test('banding byte', () => {
  const a = new Uint8Array([1, 2, 3, 4]);
  assert.equal(bandingByte(a, a).sama, true);
  const b = bandingByte(a, new Uint8Array([1, 2, 9, 4, 5]));
  assert.equal(b.sama, false); assert.equal(b.bedaPertama, 2);
  assert.equal(b.byteSama, 3);
});
