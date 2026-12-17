import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daftarHeading, buatToc, sisipkanToc, ekstrakTautan, formatMarkdown, diffBaris, htmlKeMarkdown, slugHeading } from '../src/lib/markdown-suite.ts';

const MD = '# Judul Besar\n\n## Awal Mula\n\nteks [situs](https://arc.ai.id) dan ![logo](/logo.png)\n\n```\n# bukan heading\n```\n\n## Awal Mula\n\n### Detail Kecil\n';
test('heading: abaikan blok kode, slug duplikat diberi nomor', () => {
  const h = daftarHeading(MD);
  assert.equal(h.length, 4);
  assert.equal(h[1].slug, 'awal-mula');
  assert.equal(h[2].slug, 'awal-mula-1');
  assert.equal(slugHeading('Halo, Dunia! 2026'), 'halo-dunia-2026');
});
test('TOC + sisip sesudah H1', () => {
  const toc = buatToc(MD);
  assert.ok(toc.includes('- [Awal Mula](#awal-mula)'));
  assert.ok(toc.includes('  - [Detail Kecil](#detail-kecil)'));
  const hasil = sisipkanToc(MD);
  assert.ok(hasil.indexOf('## Daftar Isi') > hasil.indexOf('# Judul Besar'));
  assert.ok(hasil.indexOf('## Daftar Isi') < hasil.indexOf('## Awal Mula'));
});
test('ekstrak tautan + gambar + autolink', () => {
  const t = ekstrakTautan(MD + '\n<https://contoh.id>\n');
  assert.equal(t.length, 3);
  assert.equal(t[1].gambar, true);
  assert.equal(t[2].url, 'https://contoh.id');
});
test('formatter: spasi heading, marker seragam, jeda blok', () => {
  const hasil = formatMarkdown('#Judul\nteks   \n* satu\n+ dua\n\n\n\n## Berikutnya\nisi');
  assert.ok(hasil.startsWith('# Judul\n'));
  assert.ok(hasil.includes('- satu\n- dua'));
  assert.ok(!hasil.includes('\n\n\n'));
  assert.ok(hasil.includes('\n\n## Berikutnya\n\nisi'));
});
test('diff baris LCS', () => {
  const d = diffBaris('a\nb\nc', 'a\nx\nc\nd');
  assert.deepEqual(d.map((x) => x.jenis), ['sama', 'hapus', 'tambah', 'sama', 'tambah']);
});
test('HTML ke Markdown dasar', () => {
  const md = htmlKeMarkdown('<h1>Halo</h1><p>Ini <strong>penting</strong> dan <a href="https://arc.ai.id">tautan</a>.</p><ul><li>satu</li><li>dua</li></ul><pre>kode()</pre>');
  assert.ok(md.includes('# Halo'));
  assert.ok(md.includes('**penting**'));
  assert.ok(md.includes('[tautan](https://arc.ai.id)'));
  assert.ok(md.includes('- satu'));
  assert.ok(md.includes('```\nkode()\n```'));
});
