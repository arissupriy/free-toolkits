// Tes mesin logis Arena AI kubus 3x3: node --test tests/arena-rubik.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOLVED_FACELETS, LEGAL_MOVES, parseMove, parseSequence, applyMove,
  applySequence, isSolved, solvedPercent, inspectionPenalty, finishPenalty,
  averageOf5, formatTime, sha256Hex, chainHash, verifyReplay, newSession,
  publicState, randomStateFacelets, cornerOrientationSum, edgeOrientationSum,
} from '../src/lib/arena-rubik.ts';

const result = (timeS, penalty = 'none') => ({
  solved: penalty !== 'DNF', penalty, timeS, movesHtm: 20, movesQtm: 24,
  illegalMoves: 0, inspectionS: 5, thinkS: 3, executeS: 2,
});

test('state solved dan notasi legal', () => {
  assert.equal(SOLVED_FACELETS.length, 54);
  assert.ok(isSolved(SOLVED_FACELETS));
  assert.equal(LEGAL_MOVES.length, 18);
  assert.equal(parseMove("R'").turns, 3);
  assert.equal(parseMove('R2').turns, 2);
  assert.equal(parseMove('X'), null);
  assert.equal(parseMove('R3'), null);
  assert.equal(parseMove(42), null);
  assert.equal(parseSequence('R U X'), null);
});

test('permutasi: sexy move enam kali kembali solved, invers scramble menyelesaikan', () => {
  const sexy = parseSequence("R U R' U'");
  let f = SOLVED_FACELETS;
  for (let i = 0; i < 6; i++) f = applySequence(f, sexy);
  assert.ok(isSolved(f));
  for (const notation of LEGAL_MOVES) {
    const moved = applyMove(SOLVED_FACELETS, parseMove(notation));
    assert.equal([...moved].sort().join(''), [...SOLVED_FACELETS].sort().join(''), notation);
  }
  const scramble = parseSequence("L2 F' U2 F D2 U2 R2 U2 B R2 U2 F L B L' D' F U B L");
  const scrambled = applySequence(SOLVED_FACELETS, scramble);
  assert.ok(!isSolved(scrambled));
  const inverse = [...scramble].reverse().map((m) =>
    parseMove(m.face + (m.turns === 2 ? '2' : m.turns === 1 ? "'" : '')));
  assert.ok(isSolved(applySequence(scrambled, inverse)));
  assert.equal(solvedPercent(SOLVED_FACELETS), 100);
});

test('penalti inspeksi dan finish gaya WCA', () => {
  assert.equal(inspectionPenalty(14.99), 'none');
  assert.equal(inspectionPenalty(15), '+2');
  assert.equal(inspectionPenalty(16.99), '+2');
  assert.equal(inspectionPenalty(17), 'DNF');
  assert.equal(finishPenalty(SOLVED_FACELETS), 'none');
  assert.equal(finishPenalty(applyMove(SOLVED_FACELETS, parseMove('R'))), '+2');
  assert.equal(finishPenalty(applySequence(SOLVED_FACELETS, parseSequence('R U'))), 'DNF');
});

test('ao5 dan format waktu', () => {
  assert.equal(averageOf5([1, 2, 3, 4].map((t) => result(t))), null);
  assert.equal(averageOf5([1, 2, 3, 4, 5].map((t) => result(t))), 3);
  assert.equal(averageOf5([result(1), result(2), result(3), result(4), result(null, 'DNF')]), 3);
  assert.equal(averageOf5([result(1), result(2), result(3), result(null, 'DNF'), result(null, 'DNF')]), 'DNF');
  assert.equal(formatTime(65.432, 'en'), '1:05.43');
  assert.equal(formatTime(9.876, 'id'), '9,87');
  assert.equal(formatTime(null), 'DNF');
});

test('replay ber-hash rantai terverifikasi dan tamper tertangkap', async () => {
  const seed = 'uji-replay-1';
  let facelets = randomStateFacelets(seed);
  const initialFacelets = facelets;
  const commitment = await sha256Hex(`arena-rubik-3x3|${seed}|${initialFacelets}`);
  const solution = parseSequence("U R U' R'");
  let prev = commitment;
  const moves = [];
  for (const [i, mv] of solution.entries()) {
    facelets = applyMove(facelets, mv);
    prev = await chainHash(prev, mv.notation, facelets);
    moves.push({ move: mv.notation, atMs: (i + 1) * 1000, hash: prev });
  }
  const replay = {
    version: 1, challenge: 'rubik-3x3', rules: 'arena-1', commitment,
    seed, initialFacelets, moves, result: result(null, 'DNF'), finalHash: prev,
  };
  assert.deepEqual(await verifyReplay(replay), { ok: true, reason: 'ok' });
  const tampered = structuredClone(replay);
  tampered.moves[0].move = 'D';
  assert.equal((await verifyReplay(tampered)).ok, false);
  const leaked = structuredClone(replay);
  leaked.seed = 'seed-lain';
  assert.equal((await verifyReplay(leaked)).ok, false);
});

test('state publik ringkas tanpa scramble', () => {
  const s = newSession(applySequence(SOLVED_FACELETS, parseSequence('R U')), 'abc');
  s.inspectionStartedAt = 1000;
  const pub = publicState(s, 3000);
  assert.equal(pub.facelets.length, 54);
  assert.equal(pub.inspection_left_s, 13);
  assert.ok(!JSON.stringify(pub).includes('scramble'));
  assert.ok(JSON.stringify(pub).length < 700);
});

test('scramble random-state ber-seed legal dan deterministik', () => {
  for (const seed of ['a', 'b', 'c', '12345', 'xyz', 'arena-2026']) {
    const s = randomStateFacelets(seed);
    assert.equal(s, randomStateFacelets(seed));
    assert.equal([...s].sort().join(''), [...SOLVED_FACELETS].sort().join(''));
    assert.equal(cornerOrientationSum(s), 0, seed);
    assert.equal(edgeOrientationSum(s), 0, seed);
    assert.ok(!isSolved(s), seed);
    assert.equal(finishPenalty(s), 'DNF', seed);
  }
  assert.notEqual(randomStateFacelets('a'), randomStateFacelets('b'));
});
