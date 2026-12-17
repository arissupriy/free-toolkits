import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teksKeBlok, teksSlidePptx, slideKeBlok, blokKeHtml } from '../src/lib/dokumen-pdf.ts';

test('teks ke blok: heading, daftar, paragraf', () => {
  const blok = teksKeBlok('# Judul\n\nParagraf satu\nmasih sama.\n\n- apel\n- jeruk\n\n1. pertama\n2. kedua');
  assert.deepEqual(blok.map((b) => b.jenis), ['judul', 'paragraf', 'daftar', 'daftar']);
  assert.equal(blok[2].items.length, 2);
  assert.equal(blok[3].terurut, true);
});
test('XML slide PPTX: paragraf a:p, entitas terdecode', () => {
  const xml = '<p:sld><a:p><a:r><a:t>Judul &amp; Sub</a:t></a:r></a:p><a:p><a:r><a:t>Butir </a:t></a:r><a:r><a:t>satu</a:t></a:r></a:p><a:p></a:p></p:sld>';
  assert.deepEqual(teksSlidePptx(xml), ['Judul & Sub', 'Butir satu']);
  const blok = slideKeBlok([['Judul', 'a', 'b'], []]);
  assert.equal(blok[0].jenis, 'judul');
  assert.equal(blok[1].items.length, 2);
  assert.equal(blok[2].runs[0].teks, 'Slide 2');
});
test('blok ke HTML semantik ter-escape', () => {
  const html = blokKeHtml([
    { jenis: 'paragraf', runs: [{ teks: '<script>x</script>', bold: true }] },
    { jenis: 'tabel', header: true, baris: [[[{ teks: 'Nama' }]], [[{ teks: 'Aris' }]]] },
  ], 'Dokumen <Uji>');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('<th>Nama</th>'));
  assert.ok(html.includes('<title>Dokumen &lt;Uji&gt;</title>'));
});
