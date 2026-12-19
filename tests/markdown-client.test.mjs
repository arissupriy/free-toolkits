import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdown, buildExportHtml } from '../src/lib/dev-pipeline/markdown-client.ts';

describe('markdown-client (#53, pure path)', () => {
  it('parseMarkdown GFM: heading + tabel + task list + code block', () => {
    const md = [
      '# Judul',
      '',
      '| A | B |',
      '|---|---|',
      '| 1 | 2 |',
      '',
      '- [x] selesai',
      '- [ ] belum',
      '',
      '```js',
      'const x = 1;',
      '```',
    ].join('\n');
    const html = parseMarkdown(md);
    assert.match(html, /<h1[^>]*>Judul<\/h1>/);
    assert.match(html, /<table>/);
    assert.match(html, /type="checkbox"/);
    assert.match(html, /<code class="language-js">/);
    assert.match(html, /const x = 1;/);
  });

  it('parseMarkdown tautan dan penekanan', () => {
    const html = parseMarkdown('Kunjungi [situs](https://example.com) dan **tebal**.');
    assert.match(html, /<a href="https:\/\/example\.com">situs<\/a>/);
    assert.match(html, /<strong>tebal<\/strong>/);
  });

  it('parseMarkdown kosong mengembalikan string kosong', () => {
    assert.equal(parseMarkdown('   '), '');
  });

  it('buildExportHtml membungkus HTML bersih dalam dokumen lengkap', () => {
    const doc = buildExportHtml('Catatan', '<h1>Halo</h1>');
    assert.match(doc, /^<!DOCTYPE html>/);
    assert.match(doc, /<title>Catatan<\/title>/);
    assert.match(doc, /<h1>Halo<\/h1>/);
    assert.match(doc, /<\/html>$/);
  });

  it('buildExportHtml meng-escape judul', () => {
    const doc = buildExportHtml('<script>alert(1)</script>', '<p>x</p>');
    assert.doesNotMatch(doc, /<script>alert/);
    assert.match(doc, /&lt;script&gt;/);
  });
});

import { blokirGambarRemote } from '../src/lib/dev-pipeline/markdown-client.ts';
describe('Wave F: gambar remote', () => {
  it('diblokir, lokal/data utuh', () => {
  const html = '<p><img src="https://tracker.example/pixel.gif" alt="p">'
    + '<img src="//cdn.example/a.png"><img src="/lokal.png">'
    + '<img src="data:image/png;base64,AAA"></p>';
  const { html: hasil, diblokir } = blokirGambarRemote(html);
  assert.equal(diblokir, 2);
  assert.doesNotMatch(hasil, /tracker\.example|cdn\.example/);
  assert.match(hasil, /gambar remote diblokir demi privasi/);
  assert.match(hasil, /\/lokal\.png/);
  assert.match(hasil, /data:image\/png/);
});
});
