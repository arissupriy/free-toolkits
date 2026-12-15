// Tes layar masuk game (splash + fullscreen + orientasi,
// aturan Aris 2026-12-15): logika orientasi murni, registry
// game.orientasi terdeklarasi, rangka splash shell.
// Fullscreen/kunci orientasi sungguhan tidak bisa dibuktikan
// headless — UNVERIFIED di perangkat Aris, dinyatakan jujur.
// Jalankan: node --test tests/game-masuk.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  orientasiCocok, kunciOrientasi, perluLayarPutar,
} from '../src/lib/game/masuk.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(read(`src/content/tools/${f}`)) }));

test('orientasiCocok: portrait/landscape/bebas', () => {
  assert.equal(orientasiCocok('portrait', 390, 844), true);
  assert.equal(orientasiCocok('portrait', 844, 390), false);
  assert.equal(orientasiCocok('landscape', 844, 390), true);
  assert.equal(orientasiCocok('landscape', 390, 844), false);
  assert.equal(orientasiCocok('bebas', 390, 844), true);
  assert.equal(orientasiCocok('bebas', 844, 390), true);
  assert.equal(orientasiCocok('portrait', 500, 500), true);
});

test('kunciOrientasi: bebas tanpa kunci', () => {
  assert.equal(kunciOrientasi('portrait'), 'portrait');
  assert.equal(kunciOrientasi('landscape'), 'landscape');
  assert.equal(kunciOrientasi('bebas'), null);
});

test('perluLayarPutar: hanya sentuh + tidak cocok', () => {
  assert.equal(perluLayarPutar('landscape', 390, 844, true), true);
  assert.equal(perluLayarPutar('landscape', 844, 390, true), false);
  assert.equal(perluLayarPutar('landscape', 390, 844, false), false);
  assert.equal(perluLayarPutar('portrait', 844, 390, true), true);
  assert.equal(perluLayarPutar('bebas', 390, 844, true), false);
});

test('registry: tiap game mendeklarasikan orientasi, aritmetika utuh', () => {
  assert.equal(registry.length, 267);
  const game = registry.filter((t) => t.game);
  assert.equal(game.length, 2);
  for (const g of game) {
    assert.ok(['portrait', 'landscape', 'bebas'].includes(g.game.orientasi),
      `${g.slug} orientasi terdeklarasi`);
  }
  const cfg = read('src/content.config.ts');
  assert.match(cfg, /orientasi: z\.enum\(\['portrait', 'landscape', 'bebas'\]\)/);
});

test('rangka masuk: gestur, fallback, keluar aman, reduced-motion', () => {
  const src = read('src/lib/game/masuk.ts');
  assert.match(src, /requestFullscreen/);
  assert.match(src, /orientation.*lock|lock\?\./s);
  assert.match(src, /gn-penuh/, 'fallback penuh-jendela');
  assert.match(src, /Tetap main begini/, 'jalan keluar layar putar');
  assert.match(src, /Main di jendela/, 'mode jendela tersedia');
  assert.match(src, /onKeluarPenuh/, 'keluar menjeda aman');
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /safe-area-inset/);
  assert.match(src, /min-height:60px/, 'primer splash >=52');
  assert.match(src, /min-height:56px/, 'keluar fullscreen >=56');
});
