// Integrasi Worker arena-battle lokal via Miniflare (tanpa kredensial,
// tanpa deploy): dua pemain + tuan rumah + penonton menyelesaikan
// pertandingan penuh, replay terverifikasi, ranking hanya dari attempt
// terverifikasi non-uji. node --test tests/arena-battle-worker.test.mjs
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { verifyBattleReplay } from '../src/lib/arena-battle-core.ts';

let mf;
const BASE = 'http://arena.local';

before(async () => {
  const out = join(process.cwd(), 'workers/arena-battle/.tmp-worker-bundle.mjs');
  execFileSync(join(process.cwd(), 'node_modules/.bin/esbuild'), [
    'workers/arena-battle/src/index.ts', '--bundle', '--format=esm',
    '--platform=neutral', '--external:cloudflare:workers', `--outfile=${out}`,
  ], { stdio: 'pipe' });
  mf = new Miniflare(convertV4MiniflareOptions({
    scriptPath: out,
    modules: true,
    compatibilityDate: '2026-12-01',
    durableObjects: {
      BATTLE_ROOM: { className: 'BattleRoom', useSQLite: true },
      RANKING: { className: 'RankingBoard', useSQLite: true },
    },
    ratelimits: {
      CREATE_LIMIT: { namespace_id: '1001', simple: { limit: 5, period: 60 } },
      JOIN_LIMIT: { namespace_id: '1002', simple: { limit: 30, period: 60 } },
    },
    bindings: { ARENA_BATTLE_ENABLED: '1', ARENA_BATTLE_TEST_MODE: '1', ARENA_TOKEN_PEPPER: 'uji-lokal' },
  }));
  await mf.ready;
});
after(async () => { await mf?.dispose(); rmSync(join(process.cwd(), 'workers/arena-battle/.tmp-worker-bundle.mjs'), { force: true }); });

async function createRoom(body = {}) {
  const res = await mf.dispatchFetch(`${BASE}/api/arena/rooms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' },
    body: JSON.stringify(body),
  });
  assert.equal(res.status, 201, await res.clone().text());
  return res.json();
}

function connect(code) {
  return mf.dispatchFetch(`${BASE}/api/arena/rooms/${code}/ws`, {
    headers: { upgrade: 'websocket', 'cf-connecting-ip': '203.0.113.7' },
  }).then((res) => {
    assert.equal(res.status, 101);
    const ws = res.webSocket;
    ws.accept();
    const queue = [];
    const waiters = [];
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      const idx = waiters.findIndex((w) => w.pred(msg));
      if (idx >= 0) waiters.splice(idx, 1)[0].resolve(msg);
      else queue.push(msg);
    });
    return {
      ws,
      send: (obj) => ws.send(JSON.stringify(obj)),
      waitFor(pred, timeoutMs = 8000) {
        const idx = queue.findIndex(pred);
        if (idx >= 0) return Promise.resolve(queue.splice(idx, 1)[0]);
        return new Promise((resolve, reject) => {
          const waiter = { pred, resolve };
          waiters.push(waiter);
          setTimeout(() => reject(new Error('timeout menunggu pesan WS')), timeoutMs);
        });
      },
      close: () => ws.close(),
    };
  });
}

async function auth(client, role, token, name) {
  client.send({ type: 'auth', role, token, name });
  return client.waitFor((m) => m.type === 'auth-ok' || m.type === 'error');
}

test('pertandingan penuh dua pemain + penonton sampai pemenang, replay terverifikasi', async () => {
  const room = await createRoom({ bestOf: 1, category: 'sequence', testScrambleMoves: ['R', 'U'] });
  assert.match(room.code, /^[A-Z2-9]{6}$/);
  const host = await connect(room.code);
  const a = await connect(room.code);
  const b = await connect(room.code);
  const spec = await connect(room.code);
  const bad = await connect(room.code);
  const badAuth = await auth(bad, 'A', 'token-salah');
  assert.equal(badAuth.code, 'bad-token');
  bad.close();

  const hostOk = await auth(host, 'host', room.tokens.host);
  assert.equal(hostOk.role, 'host');
  assert.ok(hostOk.token && hostOk.token !== room.tokens.host, 'token tuan rumah dirotasi');
  const aOk = await auth(a, 'A', room.tokens.A, 'Model Alpha');
  const bOk = await auth(b, 'B', room.tokens.B, 'Model Beta');
  const specOk = await auth(spec, 'spectator', room.tokens.spectator);
  assert.equal(aOk.view.opponent.facelets, undefined, 'A tidak melihat kubus B');
  assert.equal(specOk.view.players.A.facelets.length, 54, 'penonton melihat kedua kubus');

  a.send({ type: 'ready', name: 'Model Alpha' });
  b.send({ type: 'ready', name: 'Model Beta' });
  await spec.waitFor((m) => m.type === 'view' && m.view.players.A.ready && m.view.players.B.ready);
  host.send({ type: 'start' });
  const started = await spec.waitFor((m) => m.type === 'view' && m.view.phase === 'inspect');
  assert.match(started.view.commitment, /^[0-9a-f]{64}$/);
  assert.equal(started.view.players.A.facelets, started.view.players.B.facelets, 'scramble sama');
  const aStart = await a.waitFor((m) => m.type === 'view' && m.view.phase === 'inspect');
  assert.equal(aStart.view.you.facelets, started.view.players.A.facelets);

  // B bergerak dulu: penonton dapat delta, A hanya progres ringkas.
  b.send({ type: 'move', id: 1, moves: ['F'] });
  const bAck = await b.waitFor((m) => m.type === 'ack' && m.id === 1);
  assert.equal(bAck.state.moves_used, 1);
  const delta = await spec.waitFor((m) => m.type === 'delta' && m.slot === 'B');
  assert.equal(delta.facelets.length, 54);
  const progress = await a.waitFor((m) => m.type === 'opponent-progress');
  assert.equal(progress.facelets, undefined);

  // A menyelesaikan (invers R U), B menyelesaikan dengan langkah lebih banyak.
  a.send({ type: 'move', id: 2, moves: ["U'", "R'"] });
  const aAck = await a.waitFor((m) => m.type === 'ack' && m.id === 2);
  assert.equal(aAck.result.solved, true);
  b.send({ type: 'move', id: 3, moves: ["F'", "U'", "R'"] });
  const bAck2 = await b.waitFor((m) => m.type === 'ack' && m.id === 3);
  assert.equal(bAck2.result.solved, true);

  const final = await spec.waitFor((m) => m.type === 'view' && m.view.phase === 'match-done');
  assert.equal(final.view.winner, 'A', 'langkah lebih sedikit menang');
  assert.deepEqual(final.view.wins, { A: 1, B: 0 });
  const replays = await spec.waitFor((m) => m.type === 'replays');
  assert.equal((await verifyBattleReplay(replays.replays.A)).ok, true);
  assert.equal((await verifyBattleReplay(replays.replays.B)).ok, true);
  const aReplay = await a.waitFor((m) => m.type === 'replay');
  assert.equal(aReplay.replay.slot, 'A');

  // Mode uji tidak masuk ranking.
  const ranking = await (await mf.dispatchFetch(`${BASE}/api/arena/ranking`)).json();
  assert.equal(ranking.models.length, 0);
  assert.equal(ranking.disclaimer, 'self-reported-model-names-not-official-leaderboard');
  host.close(); a.close(); b.close(); spec.close();
});

test('ranking hanya dari attempt battle terverifikasi server (bukan mode uji)', async () => {
  const room = await createRoom({ bestOf: 1, category: 'step', publishRanking: true });
  const host = await connect(room.code);
  const a = await connect(room.code);
  const b = await connect(room.code);
  await auth(host, 'host', room.tokens.host);
  await auth(a, 'A', room.tokens.A, 'Model Gamma');
  await auth(b, 'B', room.tokens.B, 'Model Delta');
  a.send({ type: 'ready' });
  b.send({ type: 'ready' });
  await host.waitFor((m) => m.type === 'view' && m.view.players.A.ready && m.view.players.B.ready);
  host.send({ type: 'start' });
  await host.waitFor((m) => m.type === 'view' && m.view.phase === 'inspect');
  a.send({ type: 'move', id: 1, move: 'R' });
  await a.waitFor((m) => m.type === 'ack' && m.id === 1);
  a.send({ type: 'finish', id: 2 });
  b.send({ type: 'finish', id: 3 });
  const final = await host.waitFor((m) => m.type === 'view' && m.view.phase === 'match-done');
  assert.ok(final.view.winner);
  const ranking = await (await mf.dispatchFetch(`${BASE}/api/arena/ranking`)).json();
  const names = ranking.models.map((m) => m.name).sort();
  assert.deepEqual(names, ['Model Delta', 'Model Gamma']);
  const gamma = ranking.models.find((m) => m.name === 'Model Gamma');
  assert.equal(gamma.attempts, 1);
  assert.equal(gamma.category, 'step');
  assert.equal(ranking.matches.length, 1);
  assert.equal(ranking.matches[0].attempts.length, 1);
  host.close(); a.close(); b.close();
});

test('ruang tidak dikenal dan kill switch bentuk respons', async () => {
  const res = await mf.dispatchFetch(`${BASE}/api/arena/rooms/ZZZZZZ/ws`, {
    headers: { upgrade: 'websocket' },
  });
  assert.equal(res.status, 404);
  const health = await (await mf.dispatchFetch(`${BASE}/api/arena/health`)).json();
  assert.equal(health.ok, true);
});
