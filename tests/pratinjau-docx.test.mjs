// Tes Node Pratinjau DOCX: validasi isi, hitung kata, dan DOCX contoh
// fiktif yang benar-benar bisa di-zip (JSZip) dan dibaca balik.
// Jalankan: node --test tests/pratinjau-docx.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { isDocxEntries, countWords, escapeXml, sampleDocxParts } from '../src/lib/pratinjau-docx.ts';

test('isDocxEntries: wajib document.xml + content types', () => {
  assert.equal(isDocxEntries(['[Content_Types].xml', 'word/document.xml']), true);
  assert.equal(isDocxEntries(['word/document.xml']), false);
  assert.equal(isDocxEntries(['xl/workbook.xml', '[Content_Types].xml']), false);
  assert.equal(isDocxEntries([]), false);
});

test('countWords + escapeXml', () => {
  assert.equal(countWords('  halo   dunia\nbaru '), 3);
  assert.equal(countWords(''), 0);
  assert.equal(escapeXml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
});

test('sampleDocxParts: lengkap, XML dokumen berisi judul + tabel + header/footer', async () => {
  const parts = sampleDocxParts();
  assert.equal(isDocxEntries(Object.keys(parts)), true);
  assert.match(parts['word/document.xml'], /Surat Penawaran Harga/);
  assert.match(parts['word/document.xml'], /<w:tbl>/);
  assert.match(parts['word/document.xml'], /headerReference/);
  assert.match(parts['word/header1.xml'], /fiktif/);
  // Zip nyata dengan JSZip lalu baca balik — jalur yang sama dengan UI.
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const [path, xml] of Object.entries(parts)) zip.file(path, xml);
  const blob = await zip.generateAsync({ type: 'uint8array' });
  assert.equal(blob[0], 0x50); // P
  assert.equal(blob[1], 0x4b); // K
  const back = await JSZip.loadAsync(blob);
  assert.equal(isDocxEntries(Object.keys(back.files)), true);
  const doc = await back.file('word/document.xml').async('string');
  assert.match(doc, /PT Arunika Nusantara/);
});
