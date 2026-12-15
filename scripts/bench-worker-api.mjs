// Benchmark CPU lokal Worker API GAM-3 per endpoint (harness
// in-process + D1 mock SQLite): mengukur eksekusi kode handler
// saja — menunggu D1 di Worker nyata tidak dihitung CPU
// (spike GAM-0), tetapi overhead isolate/cold-start Cloudflare
// tetap UNVERIFIED sampai uji Worker free sungguhan di milestone.
// Jalankan: node scripts/bench-worker-api.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/api-core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(join(root, 'worker/migrations/0001_init.sql'), 'utf8'));
const stmt = (sql, p = []) => ({
  bind: (...x) => stmt(sql, x),
  first: async () => db.prepare(sql).get(...p) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...p) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...p).changes) } }),
  _sql: sql, _p: p,
});
const env = {
  DB: {
    prepare: (sql) => stmt(sql),
    batch: async (ss) => { for (const s of ss) await s.run(); },
  },
  SYNC_PEPPER: 'pepper-benchmark-lokal',
  TURNSTILE_DEV_BYPASS: '1',
  ASSETS: { fetch: async () => new Response('aset') },
};
const ASAL = 'https://arc.ai.id';
let ipBench=0;
async function panggil(method, path, body, cookie) {
  const res = await worker.fetch(new Request(ASAL + path, {
    method,
    headers: {
      'x-gn-client': '1', 'cf-connecting-ip': `10.0.${(ipBench>>8)&255}.${ipBench++&255}`,
      ...(method !== 'GET' ? { 'content-type': 'application/json', origin: ASAL } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  }), env);
  const data = await res.json().catch(() => null);
  return { res, data, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
async function ukur(nama, n, fn) {
  await fn(0); // pemanasan JIT
  const waktu = [];
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    await fn(i);
    waktu.push(performance.now() - t);
  }
  waktu.sort((a, b) => a - b);
  const ambil = (q) => waktu[Math.min(n - 1, Math.floor(q * n))].toFixed(3);
  console.log(`${nama.padEnd(34)} n=${n} avg=${(waktu.reduce((a, b) => a + b, 0) / n).toFixed(3)}ms p50=${ambil(0.5)} p95=${ambil(0.95)} p99=${ambil(0.99)} maks=${waktu.at(-1).toFixed(3)}`);
}

const akun = await panggil('POST', '/api/auth/create', { turnstileToken: 'x' });
const cookie = akun.cookie;
const blob64 = 'A'.repeat(Math.ceil((64 * 1024 * 8) / 6));
let versi = 0;
await ukur('GET /api/health', 2000, () => panggil('GET', '/api/health'));
await ukur('GET /api/auth/session (login)', 1000, () => panggil('GET', '/api/auth/session', null, cookie));
await ukur('POST /api/auth/redeem (salah)', 200, () =>
  panggil('POST', '/api/auth/redeem', { code: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA', turnstileToken: 'x' }));
await ukur('PUT save 64 KB', 300, async () => {
  const r = await panggil('PUT', '/api/saves/ular-klasik', {
    blob: blob64, saveVersion: 1, clientSavedAtMs: 1000,
    deviceId: 'bench', baseVersion: versi,
  }, cookie);
  if (r.res.status === 200) versi = r.data.serverVersion;
});
await ukur('GET save 64 KB', 500, () => panggil('GET', '/api/saves/ular-klasik', null, cookie));
await ukur('GET /api/saves (daftar)', 1000, () => panggil('GET', '/api/saves', null, cookie));
console.log('Catatan: in-process Node + SQLite lokal; CPU isolate Worker nyata UNVERIFIED (milestone).');
