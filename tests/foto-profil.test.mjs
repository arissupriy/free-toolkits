import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET_PROFIL, radiusBentuk, gambarCover, ukuranEkspor, lebarBingkai, bungkusCaption } from '../src/lib/foto-profil.ts';

test('preset unik dan masuk akal', () => {
  assert.equal(new Set(PRESET_PROFIL.map((p) => p.id)).size, PRESET_PROFIL.length);
  assert.ok(PRESET_PROFIL.every((p) => p.ukuran >= 400 && p.ukuran <= 1080));
});

test('cover selalu menutup kotak, geser ter-clamp', () => {
  for (const [iw, ih] of [[4000, 3000], [3000, 4000], [1000, 1000], [800, 2000]]) {
    for (const zoom of [1, 1.5, 3]) {
      for (const g of [-2, -0.5, 0, 0.5, 2]) {
        const r = gambarCover(720, iw, ih, zoom, g, -g);
        assert.ok(r.x <= 0.001 && r.y <= 0.001, JSON.stringify(r));
        assert.ok(r.x + r.w >= 719.999 && r.y + r.h >= 719.999, JSON.stringify(r));
      }
    }
  }
  const tengah = gambarCover(100, 200, 100, 1, 0, 0);
  assert.deepEqual([tengah.w, tengah.h, tengah.x, tengah.y], [200, 100, -50, 0]);
});

test('bentuk, ekspor polaroid, lebar bingkai', () => {
  assert.equal(radiusBentuk('lingkaran', 720), 360);
  assert.equal(radiusBentuk('kotak', 720), 0);
  assert.deepEqual(ukuranEkspor(720, 'cincin'), { w: 720, h: 720, stripCaption: 0, padding: 0 });
  const pol = ukuranEkspor(1000, 'polaroid');
  assert.ok(pol.h > pol.w && pol.stripCaption === 200 && pol.padding === 45);
  assert.equal(lebarBingkai('tanpa', 4, 720), 0);
  assert.equal(lebarBingkai('cincin', 5, 1000), 50);
});

test('bungkus caption per kata + tanda potong', () => {
  const ukur = (s) => s.length * 10;
  assert.deepEqual(bungkusCaption('halo dunia profil', 110, ukur), ['halo dunia', 'profil']);
  assert.deepEqual(bungkusCaption('', 110, ukur), []);
  const potong = bungkusCaption('satu dua tiga empat lima enam', 90, ukur, 2);
  assert.equal(potong.length, 2);
  assert.ok(potong[1].endsWith('…'));
});
