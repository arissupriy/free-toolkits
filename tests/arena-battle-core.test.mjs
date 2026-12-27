// Tes mesin battle AI vs AI: node --test tests/arena-battle-core.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BattleMatch, BattleError, compareResults, verifyBattleReplay,
} from '../src/lib/arena-battle-core.ts';

const T0 = 1_700_000_000_000;
async function startedMatch(opts = {}) {
  const m = new BattleMatch(T0, {
    bestOf: 1, category: 'sequence', seedGen: () => 'seed-uji',
    testScrambleMoves: ['R', 'U'], ...opts,
  });
  m.claim('A', 'Model Alpha');
  m.claim('B', 'Model Beta');
  await m.setReady('A', true, undefined, T0);
  await m.setReady('B', true, undefined, T0);
  assert.equal(m.phase, 'lobby', 'belum mulai sebelum tuan rumah');
  await m.hostStart(T0 + 1000);
  assert.equal(m.phase, 'inspect');
  return m;
}

test('battle penuh: scramble sama, A menang langkah lebih sedikit, replay terverifikasi', async () => {
  const m = await startedMatch();
  assert.equal(m.players.A.facelets, m.players.B.facelets, 'scramble sama persis');
  assert.match(m.commitment, /^[0-9a-f]{64}$/);
  // A menyelesaikan invers R U -> U' R' (2 langkah), B memutar-mutar dulu (4 langkah).
  await m.applyMoves('A', ["U'", "R'"], T0 + 6000);
  assert.equal(m.players.A.result.solved, true);
  assert.equal(m.phase, 'solve', 'menunggu B selesai');
  await m.applyMoves('B', ['F', "F'", "U'", "R'"], T0 + 4000);
  assert.equal(m.phase, 'match-done');
  assert.equal(m.winner, 'A', 'keberhasilan sama, langkah A lebih sedikit walau B lebih cepat');
  assert.deepEqual(m.wins, { A: 1, B: 0 });
  assert.equal(await m.verifyAttemptReplays(), true);
  const replay = m.replayFor('A');
  assert.equal((await verifyBattleReplay(replay)).ok, true);
  const tampered = structuredClone(replay);
  tampered.moves[0].move = 'D';
  assert.equal((await verifyBattleReplay(tampered)).ok, false);
});

test('pemain hanya melihat kubusnya sendiri', async () => {
  const m = await startedMatch();
  await m.applyMoves('B', ['F'], T0 + 3000);
  const viewA = m.view('A', T0 + 3000);
  assert.equal(viewA.you.facelets.length, 54);
  assert.equal(viewA.opponent.facelets, undefined);
  assert.equal(viewA.opponent.last_move, undefined);
  assert.equal(viewA.opponent.moves_used, 1);
  const state = m.webMcpState('A', T0 + 3000);
  assert.equal(state.slot, 'A');
  assert.ok(!JSON.stringify(state).includes('Beta'));
  const spec = m.view('spectator', T0 + 3000);
  assert.equal(spec.players.B.facelets.length, 54);
});

test('kategori step menolak urutan, langkah ilegal dihitung', async () => {
  const m = await startedMatch({ category: 'step' });
  await assert.rejects(m.applyMoves('A', ['U', 'R'], T0 + 2000),
    (e) => e instanceof BattleError && e.code === 'step-category');
  await assert.rejects(m.applyMoves('A', ['X'], T0 + 2000),
    (e) => e.code === 'illegal-move');
  assert.equal(m.players.A.illegalMoves, 1);
});

test('inspeksi lewat 17 detik DNF lewat tick, lawan tetap bisa menang', async () => {
  const m = await startedMatch();
  assert.equal(m.nextDeadline(), T0 + 1000 + 17_000);
  await m.tick(T0 + 1000 + 17_500);
  assert.equal(m.players.A.result.penalty, 'DNF');
  assert.equal(m.players.B.result.penalty, 'DNF');
  assert.equal(m.phase, 'match-done');
  assert.equal(m.winner, 'draw');
});

test('penalti +2 inspeksi 15-17 detik', async () => {
  const m = await startedMatch();
  await m.applyMoves('A', ["U'", "R'"], T0 + 1000 + 16_000);
  assert.equal(m.players.A.result.penalty, '+2');
  assert.ok(m.players.A.result.timeS >= 2);
  m.finish('B', T0 + 1000 + 16_500);
  assert.equal(m.winner, 'A');
});

test('best-of-3 berhenti saat clinch, serialize/restore utuh', async () => {
  const m = await startedMatch({ bestOf: 3 });
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = T0 + 10_000 * (attempt + 1);
    if (attempt > 0) {
      await m.setReady('A', true, undefined, t);
      await m.setReady('B', true, undefined, t);
      await m.hostStart(t);
    }
    await m.applyMoves('A', ["U'", "R'"], t + 2000);
    m.finish('B', t + 3000);
  }
  assert.equal(m.phase, 'match-done');
  assert.equal(m.attempts.length, 2);
  assert.deepEqual(m.wins, { A: 2, B: 0 });
  const restored = BattleMatch.restore(m.serialize());
  assert.equal(restored.winner, 'A');
  assert.equal(await restored.verifyAttemptReplays(1), true);
});

test('compareResults: keberhasilan > langkah > waktu', () => {
  const r = (solved, movesHtm, timeS, penalty = 'none') => ({
    solved, movesHtm, timeS, penalty, movesQtm: movesHtm,
    illegalMoves: 0, inspectionS: 1, thinkS: 1, executeS: 1,
  });
  assert.equal(compareResults(r(true, 90, 99), r(false, 2, null, 'DNF')), 'A');
  assert.equal(compareResults(r(true, 20, 99), r(true, 30, 5)), 'A');
  assert.equal(compareResults(r(true, 20, 9), r(true, 20, 5)), 'B');
  assert.equal(compareResults(r(false, 0, null, 'DNF'), r(false, 0, null, 'DNF')), 'draw');
});

test('scramble produksi random-state ber-seed tanpa urutan bocor', async () => {
  const m = await startedMatch({ testScrambleMoves: null, seedGen: () => 'produksi-1' });
  assert.equal(m.scrambleMoves, null);
  assert.equal(m.players.A.facelets, m.players.B.facelets);
  m.finish('A', T0 + 5000);
  m.finish('B', T0 + 5000);
  const replay = m.replayFor('A');
  assert.equal(replay.scrambleMoves, undefined);
  assert.equal((await verifyBattleReplay(replay)).ok, true);
});
