// Tes Batch Rename & Duplicate Finder (Wave C2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pisahNama, namaBaru, tokenTakDikenal, selesaikanTabrakan,
  kelompokDuplikat, formatUkuran,
} from '../src/lib/batch-rename-duplicate.ts';

const opsi = (extra = {}) => ({
  pola: '', cari: '', ganti: '', kapital: 'tetap',
  prefix: '', suffix: '', mulaiNomor: 1, tanggal: '2026-12-17', ...extra,
});

test('pisahNama: ekstensi, dotfile, tanpa ekstensi', () => {
  assert.deepEqual(pisahNama('foto.liburan.JPG'), { dasar: 'foto.liburan', ext: 'JPG' });
  assert.deepEqual(pisahNama('.gitignore'), { dasar: '.gitignore', ext: '' });
  assert.deepEqual(pisahNama('README'), { dasar: 'README', ext: '' });
});

test('pola token nama/nomor/tanggal/ext', () => {
  const o = opsi({ pola: 'liburan-{nomor:3}-{tanggal}' });
  assert.equal(namaBaru('IMG_4021.JPG', 0, o), 'liburan-001-2026-12-17.JPG');
  assert.equal(namaBaru('IMG_4022.JPG', 9, o), 'liburan-010-2026-12-17.JPG');
  assert.equal(namaBaru('a.png', 0, opsi({ pola: '{nama}-salinan.{ext}' })), 'a-salinan.png');
  assert.equal(namaBaru('a.png', 4, opsi({ pola: 'foto-{nomor}', mulaiNomor: 100 })), 'foto-104.png');
  assert.deepEqual(tokenTakDikenal('{nama}-{ukuran}-{nomor:2}'), ['{ukuran}']);
});

test('cari-ganti, kapital, prefix-suffix, sanitasi', () => {
  assert.equal(namaBaru('Laporan Akhir.PDF', 0, opsi({ kapital: 'kebab' })), 'laporan-akhir.pdf');
  assert.equal(namaBaru('IMG_1.jpg', 0, opsi({ cari: 'IMG_', ganti: 'foto-' })), 'foto-1.jpg');
  assert.equal(namaBaru('data.csv', 0, opsi({ prefix: '2026-', suffix: '-final' })), '2026-data-final.csv');
  assert.equal(namaBaru('a/b:c.txt', 0, opsi()), 'a-b-c.txt');
  assert.equal(namaBaru('halo dunia.txt', 0, opsi({ kapital: 'judul' })), 'Halo Dunia.txt');
});

test('tabrakan nama diberi akhiran, tidak peka kapital', () => {
  const r = selesaikanTabrakan(['a.jpg', 'A.jpg', 'a.jpg', 'b.jpg', 'a (2).jpg']);
  assert.equal(r.tabrakan, 3); // termasuk nama asli "a (2).jpg" yang ikut bertabrakan
  assert.equal(new Set(r.final.map((n) => n.toLowerCase())).size, 5);
  assert.equal(r.final[3], 'b.jpg');
});

test('kelompok duplikat: simpan pertama, ruang terbuang', () => {
  const r = kelompokDuplikat([
    { nama: 'a.jpg', ukuran: 1000, hash: 'h1' },
    { nama: 'b.jpg', ukuran: 500, hash: 'h2' },
    { nama: 'a-salinan.jpg', ukuran: 1000, hash: 'h1' },
    { nama: 'a-lagi.jpg', ukuran: 1000, hash: 'h1' },
    { nama: 'c.jpg', ukuran: 500, hash: 'h2' },
    { nama: 'belum.jpg', ukuran: 10, hash: '' },
  ]);
  assert.equal(r.grup.length, 2);
  assert.equal(r.grup[0].berkas[0].nama, 'a.jpg');
  assert.equal(r.totalTerbuang, 2000 + 500);
  assert.equal(r.jumlahDuplikat, 3);
});

test('formatUkuran', () => {
  assert.equal(formatUkuran(512), '512 B');
  assert.equal(formatUkuran(1536), '1,5 KB');
  assert.equal(formatUkuran(5 * 1024 * 1024), '5 MB');
});
