import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buatSvgPlaceholder, warnaTeksKontras, ukuranFont, PRESET_UKURAN } from '../src/lib/placeholder-image.ts';

test('SVG placeholder: ukuran, label default, escape, pola', () => {
  const s = buatSvgPlaceholder({ w: 1200, h: 630, latar: '#e5e7eb', teksWarna: '#111827', teks: '', pola: 'solid' });
  assert.match(s, /width="1200" height="630"/);
  assert.match(s, /1200 × 630/);
  const x = buatSvgPlaceholder({ w: 400, h: 300, latar: '#000000', teksWarna: '#ffffff', teks: '<b>&"', pola: 'grid' });
  assert.match(x, /&lt;b&gt;&amp;&quot;/);
  assert.match(x, /<pattern/);
  assert.match(buatSvgPlaceholder({ w: 100, h: 100, latar: '#123456', teksWarna: '#ffffff', teks: 'A', pola: 'gradien' }), /linearGradient/);
  assert.ok(PRESET_UKURAN.length >= 8);
});

test('warna teks kontras + ukuran font', () => {
  assert.equal(warnaTeksKontras('#ffffff'), '#111827');
  assert.equal(warnaTeksKontras('#000000'), '#ffffff');
  assert.equal(warnaTeksKontras('#facc15'), '#111827');
  assert.ok(ukuranFont(1200, 630) > ukuranFont(320, 240));
});
