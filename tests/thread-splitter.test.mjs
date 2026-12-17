// Tes Thread Splitter + Caption Formatter.
// Jalankan: node --test tests/thread-splitter.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { potongUtas, formatCaption, camelHashtag, hitungPanjang } from '../src/lib/thread-splitter.ts';

const PANJANG = 'Pagi ini kami membuka warung lebih awal dari biasanya. ' +
  'Antrean kopi sudah mengular sebelum matahari terbit di ufuk timur. ' +
  'Banyak pelanggan lama datang membawa cerita baru tentang kota ini. ' +
  'Kami mendengarkan sambil menyeduh, dan rasanya seperti pulang.';

test('teks pendek = 1 bagian bernomor 1/1', () => {
  const r = potongUtas('Halo dunia', { batas: 280 });
  assert.equal(r.length, 1);
  assert.equal(r[0].teks, 'Halo dunia\n1/1');
});

test('teks kosong = []', () => {
  assert.deepEqual(potongUtas('   ', { batas: 280 }), []);
});

test('semua bagian <= batas termasuk nomor', () => {
  for (const batas of [280, 120, 60]) {
    const r = potongUtas(PANJANG.repeat(3), { batas });
    assert.ok(r.length > 1);
    for (const b of r) assert.ok(b.panjang <= batas, `${b.panjang} > ${batas}: ${b.teks}`);
    assert.equal(r[0].total, r.length);
  }
});

test('potongan menghormati kalimat: tidak memotong tengah kata', () => {
  const r = potongUtas(PANJANG, { batas: 90 });
  const gabung = r.map((b) => b.isi).join(' ');
  assert.equal(gabung.replace(/\s+/g, ' '), PANJANG);
});

test('kata tunggal super panjang dipotong keras', () => {
  const r = potongUtas('a'.repeat(200), { batas: 50 });
  assert.ok(r.length >= 4);
  for (const b of r) assert.ok(b.panjang <= 50);
});

test('gaya nomor titik di depan, kurung, tanpa', () => {
  assert.match(potongUtas('Halo', { batas: 280, gayaNomor: 'titik' })[0].teks, /^1\. Halo/);
  assert.match(potongUtas('Halo', { batas: 280, gayaNomor: 'kurung' })[0].teks, /\(1\/1\)$/);
  assert.equal(potongUtas('Halo', { batas: 280, gayaNomor: 'tanpa' })[0].teks, 'Halo');
});

test('URL dihitung 23 pada mode X', () => {
  const url = 'https://contoh.example/artikel/yang/sangat/panjang/sekali/ini';
  assert.equal(hitungPanjang(`cek ${url}`, true), 4 + 23);
  assert.ok(hitungPanjang(`cek ${url}`, false) > 27);
});

test('paragraf dipertahankan bila muat', () => {
  const r = potongUtas('Paragraf satu di sini.\n\nParagraf dua menyusul.', { batas: 280 });
  assert.equal(r.length, 1);
  assert.ok(r[0].isi.includes('\n\n'));
});

test('camelHashtag: underscore jadi CamelCase, satu kata kapital awal', () => {
  assert.equal(camelHashtag('#kuliner_jakarta'), '#KulinerJakarta');
  assert.equal(camelHashtag('#kopi'), '#Kopi');
  assert.equal(camelHashtag('#KopiSenja'), '#KopiSenja');
});

test('caption: hashtag unik, dipisah ke komentar pertama', () => {
  const r = formatCaption('Sarapan enak hari ini! #kuliner_jakarta #Kopi #kopi #kuliner_jakarta');
  assert.deepEqual(r.hashtags, ['#KulinerJakarta', '#Kopi']);
  assert.equal(r.komentarPertama, '#KulinerJakarta #Kopi');
  assert.ok(!r.caption.includes('#'));
  assert.equal(r.caption, 'Sarapan enak hari ini!');
});

test('caption: line-break aman mode titik dan braille', () => {
  const teks = 'Baris satu.\n\nBaris dua.';
  assert.equal(formatCaption(teks, { modeBaris: 'titik' }).caption, 'Baris satu.\n.\nBaris dua.');
  assert.equal(formatCaption(teks, { modeBaris: 'braille' }).caption, 'Baris satu.\n⠀\nBaris dua.');
  assert.equal(formatCaption(teks, { modeBaris: 'rapat' }).caption, 'Baris satu.\nBaris dua.');
});

test('caption: hashtag tetap di caption bila tidak dipisah, duplikat dibuang', () => {
  const r = formatCaption('Halo #kopi_senja #kopi_senja dunia', { pisahHashtag: false });
  assert.equal(r.caption, 'Halo #KopiSenja  dunia'.replace('  ', ' '));
  assert.equal(r.komentarPertama, '');
});
