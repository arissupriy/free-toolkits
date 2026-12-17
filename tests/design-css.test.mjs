import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skalaTipografi, cssSkalaTipografi, inspeksiSvg, bersihkanSvg, cssBlob, cssTextShadow, cssTombol, cssNoise, kolomGrid, rasioEmas } from '../src/lib/design-css.ts';

test('skala tipografi major third', () => {
  const s = skalaTipografi(16, 1.25);
  assert.equal(s.find((l) => l.nama === 'base').px, 16);
  assert.equal(s.find((l) => l.nama === 'lg').px, 20);
  assert.ok(cssSkalaTipografi(16, 1.25).includes('--text-base: 1rem'));
});
test('inspeksi + bersihkan SVG', () => {
  const svg = '<svg width="24" height="24" viewBox="0 0 24 24"><script>alert(1)</script><circle cx="12" cy="12" r="10" onclick="x()"/><path d="M0 0"/></svg>';
  const info = inspeksiSvg(svg);
  assert.equal(info.viewBox, '0 0 24 24');
  assert.equal(info.elemen.circle, 1);
  assert.equal(info.adaScript, true);
  const bersih = bersihkanSvg(svg);
  assert.ok(!bersih.includes('script') && !bersih.includes('onclick'));
});
test('blob/text-shadow/tombol/noise CSS', () => {
  assert.match(cssBlob(() => 0.5).css, /^border-radius: 50% 50% 50% 50% \/ 50% 50% 50% 50%;$/);
  assert.equal(cssTextShadow(2, 3, 4, '#000', 2), 'text-shadow: 2px 3px 4px #000, 4px 6px 4px #000;');
  assert.ok(cssTombol({ latar: '#2563eb', teks: '#fff', radius: 999, paddingY: 12, paddingX: 24, bayangan: true }).includes('border-radius: 999px'));
  assert.ok(cssNoise(0.08).includes('feTurbulence'));
});
test('grid + rasio emas', () => {
  assert.equal(kolomGrid(1200, 12, 24).lebarKolom, 78);
  assert.ok(Math.abs(rasioEmas(100).besar - 161.8) < 0.1);
  assert.ok(Math.abs(rasioEmas(161.8).kecil - 100) < 0.1);
});
