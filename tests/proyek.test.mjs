// Tes logika murni proyek tersimpan eksplisit (Gelombang G chunk 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalisasiNamaProyek, namaDuplikatProyek, perkirakanUkuran,
  formatUkuranProyek, urutProyek, metaProyekValid, MAKS_NAMA_PROYEK,
} from '../src/lib/proyek.ts';

test('nama proyek: rapikan spasi, kosong ditolak, dipotong 80', () => {
  assert.equal(normalisasiNamaProyek('  Poster   promo  '), 'Poster promo');
  assert.equal(normalisasiNamaProyek('   '), null);
  assert.equal(normalisasiNamaProyek(42), null);
  assert.equal(normalisasiNamaProyek('x'.repeat(200)).length, MAKS_NAMA_PROYEK);
});

test('nama duplikat bebas tabrakan, tidak peka huruf besar', () => {
  assert.equal(namaDuplikatProyek('Poster', []), 'Poster (salinan)');
  assert.equal(namaDuplikatProyek('Poster', ['poster (salinan)']), 'Poster (salinan 2)');
  assert.equal(
    namaDuplikatProyek('Poster', ['Poster (salinan)', 'Poster (salinan 2)']),
    'Poster (salinan 3)');
});

test('perkiraan ukuran: string UTF-8, buffer, blob, objek bersarang, siklus', () => {
  assert.equal(perkirakanUkuran('abc'), 3);
  assert.equal(perkirakanUkuran('é'), 2);
  assert.equal(perkirakanUkuran(new ArrayBuffer(10)), 10);
  assert.equal(perkirakanUkuran(new Uint8Array(7)), 7);
  assert.equal(perkirakanUkuran(new Blob(['12345'])), 5);
  assert.ok(perkirakanUkuran({ a: 'xy', b: [new ArrayBuffer(4)] }) >= 8);
  const siklus = { nama: 'x' };
  siklus.diri = siklus;
  assert.ok(Number.isFinite(perkirakanUkuran(siklus)));
  assert.equal(perkirakanUkuran(null), 0);
});

test('format ukuran Indonesia', () => {
  assert.equal(formatUkuranProyek(512), '512 B');
  assert.equal(formatUkuranProyek(1536), '1,5 KB');
  assert.equal(formatUkuranProyek(2 * 1048576), '2,00 MB');
  assert.equal(formatUkuranProyek(-1), '—');
});

test('urutan proyek: terbaru diubah dulu', () => {
  const a = { id: '1', slug: 's', nama: 'A', dibuat: 1, diubah: 5, ukuran: 1 };
  const b = { id: '2', slug: 's', nama: 'B', dibuat: 1, diubah: 9, ukuran: 1 };
  assert.deepEqual(urutProyek([a, b]).map((p) => p.id), ['2', '1']);
});

test('validasi meta proyek menolak bentuk rusak', () => {
  assert.ok(metaProyekValid({ id: 'x', slug: 's', nama: 'N', dibuat: 1, diubah: 2, ukuran: 3 }));
  assert.ok(!metaProyekValid({ id: 'x', slug: 's' }));
  assert.ok(!metaProyekValid(null));
});

// --- Fase 10 Studio 3D: versioning lokal bercabang ---------------------------
import {
  MAKS_VERSI, MAKS_TOTAL_VERSI_BYTES, namaVersiBawaan, cekBatasVersi,
  urutVersiPohon, metaVersiValid,
} from '../src/lib/proyek.ts';

const metaVersi = (id, nama, dibuat, indukId = null, indukNama = null, ukuran = 100) =>
  ({ id, slug: 'studio-3d', nama, dibuat, ukuran, indukId, indukNama });

test('versi: nama bawaan bebas tabrakan ID+EN', () => {
  assert.equal(namaVersiBawaan([]), 'Versi 1');
  assert.equal(namaVersiBawaan(['Versi 1', 'Versi 2']), 'Versi 3');
  assert.equal(namaVersiBawaan(['Versi 1', 'Versi 3']), 'Versi 2');
  assert.equal(namaVersiBawaan(['Version 1'], 'en'), 'Version 2');
});

test('versi: batas jumlah + ukuran jujur, tidak diam-diam membuang', () => {
  assert.equal(cekBatasVersi([], 100).ok, true);
  const penuh = Array.from({ length: MAKS_VERSI }, (_, i) => metaVersi(`v${i}`, `Versi ${i}`, i));
  const tolakJumlah = cekBatasVersi(penuh, 100);
  assert.equal(tolakJumlah.ok, false);
  assert.equal(tolakJumlah.alasan, 'jumlah');
  const besar = [metaVersi('v1', 'Versi 1', 1, null, null, MAKS_TOTAL_VERSI_BYTES - 10)];
  const tolakUkuran = cekBatasVersi(besar, 100);
  assert.equal(tolakUkuran.ok, false);
  assert.equal(tolakUkuran.alasan, 'ukuran');
  assert.equal(cekBatasVersi(besar, 10).ok, true);
});

test('versi: pohon cabang DFS kronologis, yatim jadi akar berlabel induk', () => {
  const v1 = metaVersi('1', 'Awal', 1);
  const v2 = metaVersi('2', 'Lanjut', 2, '1', 'Awal');
  const v3 = metaVersi('3', 'Cabang dari awal', 3, '1', 'Awal');
  const v4 = metaVersi('4', 'Dari lanjut', 4, '2', 'Lanjut');
  const yatim = metaVersi('5', 'Induk dihapus', 5, 'hilang', 'Sudah hilang');
  const pohon = urutVersiPohon([v4, yatim, v3, v1, v2]);
  assert.deepEqual(pohon.map((x) => x.meta.id), ['1', '2', '4', '3', '5']);
  assert.deepEqual(pohon.map((x) => x.kedalaman), [0, 1, 2, 1, 0]);
  assert.equal(pohon[4].meta.indukNama, 'Sudah hilang');
  // Siklus rusak tidak berputar selamanya.
  const siklik = urutVersiPohon([
    metaVersi('a', 'A', 1, 'b', 'B'), metaVersi('b', 'B', 2, 'a', 'A')]);
  assert.equal(siklik.length, 2);
});

test('versi: validasi meta menolak bentuk rusak', () => {
  assert.ok(metaVersiValid(metaVersi('1', 'Awal', 1)));
  assert.ok(metaVersiValid(metaVersi('2', 'Cabang', 2, '1', 'Awal')));
  assert.ok(!metaVersiValid({ id: '1', slug: 's' }));
  assert.ok(!metaVersiValid(null));
});
