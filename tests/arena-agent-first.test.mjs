// Regresi Arena agent-first 2026-12-28: demo solver dari facelets,
// banner WebMCP jujur, manual/tempel fallback terlipat, HUD+feed live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  randomStateFacelets, applySequence, parseSequence, isSolved,
} from '../src/lib/arena-rubik.ts';

const comp = readFileSync(new URL('../src/components/tools/ArenaAiTool.astro', import.meta.url), 'utf8');

test('solver vendor cubejs menyelesaikan random-state dari facelets saja', () => {
  const require = createRequire(import.meta.url);
  const Cube = require('../src/vendor/cubejs/cube.js');
  require('../src/vendor/cubejs/solve.js');
  Cube.initSolver();
  for (const seed of ['agent-first-1', 'agent-first-2', 'agent-first-3']) {
    const facelets = randomStateFacelets(seed);
    const solution = Cube.fromString(facelets).solve();
    assert.ok(isSolved(applySequence(facelets, parseSequence(solution))), seed);
    assert.ok(solution.trim().split(/\s+/).length <= 22, solution);
  }
  assert.ok(existsSync(new URL('../public/licenses/cubejs-MIT.txt', import.meta.url)));
});

test('wajah utama agent-first: demo, hubungkan, battle; manual terlipat', () => {
  assert.match(comp, /data-demo>/);
  assert.match(comp, /Demo Agent bermain/);
  assert.match(comp, /bukan LLM/);
  assert.match(comp, /data-connect>/);
  assert.match(comp, /Hubungkan Agent Saya/);
  assert.match(comp, /data-goto-battle>/);
  const match = comp.slice(comp.indexOf('data-panel="match"'), comp.indexOf('data-panel="agent"'));
  const details = match.indexOf('<details class="aa-fallback">');
  assert.ok(details > 0 && match.indexOf('data-move=') > details, 'tombol manual di dalam fallback terlipat');
  const agent = comp.slice(comp.indexOf('data-panel="agent"'), comp.indexOf('data-panel="score"'));
  assert.ok(agent.indexOf('data-paste') > agent.indexOf('<details class="aa-fallback">'),
    'tempel langkah di dalam fallback terlipat');
  assert.match(agent, /data-copy-prompt/);
});

test('banner WebMCP jujur: siap-menunggu, aktif pada panggilan pertama', () => {
  assert.match(comp, /WebMCP siap — menunggu agent memanggil/);
  assert.doesNotMatch(comp, /Agent terhubung/);
  const exec = comp.slice(comp.indexOf('async function executeArena'), comp.indexOf('// Hook uji'));
  assert.match(exec, /origin === 'webmcp'[\s\S]{0,200}Agent aktif — memanggil/);
  assert.match(comp, /executeArena\(action, input, 'webmcp'\)/);
});

test('demo bermain lewat jalur fungsi yang sama, warmup sebelum attempt', () => {
  const demo = comp.slice(comp.indexOf('async function runDemo'), comp.indexOf('function stopDemo'));
  assert.ok(demo.indexOf('demoWorkerReady()') < demo.indexOf('newAttempt()'));
  assert.match(demo, /executeArena\('arena_get_state', \{\}, 'demo'\)/);
  assert.match(demo, /executeArena\('arena_make_move', \{ move \}, 'demo'\)/);
  assert.match(comp, /arena-demo-solver-worker\.ts/);
});

test('HUD siaran dan feed langkah live di panggung', () => {
  assert.match(comp, /data-hud-name/);
  assert.match(comp, /data-hud-state/);
  assert.match(comp, /data-feed/);
  assert.match(comp, /pushFeed\(mv\.notation\)/);
  assert.match(comp, /Berpikir…/);
});

test('mobile: bottom bar jempol membuka panel, ticker tidak tertimpa', () => {
  const bar = comp.slice(comp.indexOf('aa-mobilebar'), comp.indexOf('aa-statusbar'));
  for (const tab of ['match', 'agent', 'score', 'battle', 'replay']) {
    assert.match(bar, new RegExp(`data-tab-btn="${tab}"`), tab);
  }
  assert.match(comp, /\.aa-mobilebar \{ display:none; \}/);
  assert.match(comp, /@media \(max-width:900px\) \{[\s\S]*?\.aa-mobilebar \{\s*display:flex;[^}]*height:56px/);
  assert.match(comp, /\.aa-mobilebar button \{[^}]*min-height:48px/);
  assert.match(comp, /\.aa-progress \{ bottom:3\.6rem; \}/);
});

test('agent bisa memulai attempt sesudah pengguna mengaktifkan koneksi', () => {
  assert.match(comp, /action: 'arena_new_attempt'/);
  assert.match(comp, /def\.action === 'arena_new_attempt' \? agentArmed/);
  const catalog = readFileSync(new URL('../scripts/generate-agent-catalog.mjs', import.meta.url), 'utf8');
  assert.match(catalog, /ARENA_ACTIONS = \['arena_new_attempt'/);
});
