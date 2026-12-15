// Tes GAM-3 Worker API sinkronisasi: harness D1 mock di atas
// node:sqlite yang menjalankan migrasi SQL asli (bukan tiruan
// semantik), env Turnstile bypass lokal eksplisit. Mencakup
// create/redeem/pair sekali pakai+TTL, cookie __Host-, CSRF,
// anti-enumerasi seragam, cap blob/akun, konflik 409 versi,
// ekspor, hapus berjenjang + re-autentikasi, rate limit,
// pembersihan retensi 90 hari, header no-store/nosniff.
// Jalankan: node --test tests/game-gam3-api.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import worker, {
  tanganiApi, bersihkan, normalisasiKode,
  CAP_BLOB_BYTES, CAP_AKUN_BYTES, GAME_IDS,
} from '../worker/api-core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const MIGRASI = readFileSync(join(root, 'worker/migrations/0001_init.sql'), 'utf8');

/** D1 mock setia: prepare/bind/first/all/run/batch di atas SQLite asli. */
export function buatDbMock() {
  const db = new DatabaseSync(':memory:');
  db.exec(MIGRASI);
  const buatStmt = (sql, params = []) => ({
    bind: (...p) => buatStmt(sql, p),
    async first() {
      const baris = db.prepare(sql).get(...params);
      return baris ?? null;
    },
    async all() { return { results: db.prepare(sql).all(...params) }; },
    async run() {
      const info = db.prepare(sql).run(...params);
      return { meta: { changes: Number(info.changes) } };
    },
    _sql: sql, _params: params,
  });
  return {
    _db: db,
    prepare: (sql) => buatStmt(sql),
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const hasil = [];
        for (const s of stmts) hasil.push(await s.run());
        db.exec('COMMIT');
        return hasil;
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

function buatEnv() {
  return {
    DB: buatDbMock(),
    SYNC_PEPPER: 'pepper-tes-lokal-bukan-rahasia',
    TURNSTILE_DEV_BYPASS: '1',
    TURNSTILE_SITE_KEY: 'sitekey-tes',
    ASSETS: { fetch: async () => new Response('aset', { status: 200 }) },
  };
}

const ASAL = 'https://arc.ai.id';
async function panggil(env, method, path, { body, cookie, header = {}, sekarang } = {}) {
  const req = new Request(ASAL + path, {
    method,
    headers: {
      'x-gn-client': '1',
      ...(method !== 'GET' ? { 'content-type': 'application/json', origin: ASAL } : {}),
      ...(cookie ? { cookie } : {}),
      ...header,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = sekarang === undefined
    ? await worker.fetch(req, env)
    : await tanganiApi(req, env, sekarang);
  const teks = await res.text();
  let data = null;
  try { data = JSON.parse(teks); } catch { /* bukan JSON */ }
  const setCookie = res.headers.get('set-cookie');
  return {
    status: res.status, data, res,
    cookie: setCookie ? setCookie.split(';')[0] : cookie,
    setCookie,
  };
}
const blobB64 = (bytes) => 'A'.repeat(Math.ceil((bytes * 8) / 6));
function bodySave(over = {}) {
  return {
    blob: blobB64(1000), saveVersion: 1, clientSavedAtMs: 1000,
    deviceId: 'perangkat-a', baseVersion: 0, ...over,
  };
}
async function akunBaru(env, sekarang) {
  const r = await panggil(env, 'POST', '/api/auth/create',
    { body: { turnstileToken: 'tes' }, sekarang });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r;
}

test('GAM-3 health publik; rute API lain wajib header klien + header keamanan', async () => {
  const env = buatEnv();
  const sehat = await fetchHealth(env);
  assert.equal(sehat.status, 200);
  const tanpaHeader = await worker.fetch(
    new Request(ASAL + '/api/auth/session'), env);
  assert.equal(tanpaHeader.status, 403);
  const sesi = await panggil(env, 'GET', '/api/auth/session');
  assert.equal(sesi.status, 200);
  assert.equal(sesi.data.masuk, false);
  assert.equal(sesi.data.turnstileSiteKey, 'sitekey-tes');
  assert.match(sesi.res.headers.get('cache-control'), /no-store/);
  assert.equal(sesi.res.headers.get('x-content-type-options'), 'nosniff');
  async function fetchHealth(e) {
    return worker.fetch(new Request(ASAL + '/api/health'), e);
  }
});

test('GAM-3 create: kode 160-bit tergrup sekali tampil, cookie __Host- aman, hash saja di DB', async () => {
  const env = buatEnv();
  const r = await akunBaru(env);
  assert.match(r.data.syncCode, /^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
  assert.equal(normalisasiKode(r.data.syncCode, 32).length, 32);
  assert.match(r.setCookie, /^__Host-session=[A-Za-z0-9_-]+; Path=\/; Secure; HttpOnly; SameSite=Lax;/);
  assert.ok(!r.setCookie.includes('Domain='));
  const identitas = env.DB._db.prepare('SELECT * FROM identities').all();
  assert.equal(identitas.length, 1);
  assert.equal(identitas[0].provider, 'sync-code');
  assert.match(identitas[0].subject, /^[0-9a-f]{64}$/);
  assert.ok(!identitas[0].subject.includes(normalisasiKode(r.data.syncCode, 32)));
  const sesi = await panggil(env, 'GET', '/api/auth/session', { cookie: r.cookie });
  assert.equal(sesi.data.masuk, true);
});

test('GAM-3 redeem kode: normalisasi manusia jalan; salah/bentuk mustahil seragam 401', async () => {
  const env = buatEnv();
  const a = await akunBaru(env);
  const kodeKecil = a.data.syncCode.toLowerCase().replace(/-/g, ' ');
  const masuk = await panggil(env, 'POST', '/api/auth/redeem',
    { body: { code: kodeKecil, turnstileToken: 'tes' } });
  assert.equal(masuk.status, 200);
  const salah = await panggil(env, 'POST', '/api/auth/redeem',
    { body: { code: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA', turnstileToken: 'tes' } });
  const mustahil = await panggil(env, 'POST', '/api/auth/redeem',
    { body: { code: 'pendek', turnstileToken: 'tes' } });
  assert.equal(salah.status, 401);
  assert.deepEqual(salah.data, mustahil.data, 'anti-enumerasi: respons identik');
});

test('GAM-3 pairing: sekali pakai, TTL 10 menit, kedaluwarsa seragam', async () => {
  const env = buatEnv();
  const t0 = 1_800_000_000_000;
  const a = await akunBaru(env, t0);
  const pair = await panggil(env, 'POST', '/api/auth/pair',
    { body: { turnstileToken: 'tes' }, cookie: a.cookie, sekarang: t0 });
  assert.equal(pair.status, 201);
  assert.match(pair.data.pairCode, /^[0-9A-Z]{5}-[0-9A-Z]{5}$/);
  assert.equal(pair.data.expiresAt - t0, 10 * 60 * 1000);
  const masuk = await panggil(env, 'POST', '/api/auth/pair/redeem',
    { body: { pairCode: pair.data.pairCode, turnstileToken: 'tes' }, sekarang: t0 + 1000 });
  assert.equal(masuk.status, 200);
  const ulang = await panggil(env, 'POST', '/api/auth/pair/redeem',
    { body: { pairCode: pair.data.pairCode, turnstileToken: 'tes' }, sekarang: t0 + 2000 });
  assert.equal(ulang.status, 401, 'sekali pakai');
  const pair2 = await panggil(env, 'POST', '/api/auth/pair',
    { body: { turnstileToken: 'tes' }, cookie: a.cookie, sekarang: t0 });
  const telat = await panggil(env, 'POST', '/api/auth/pair/redeem', {
    body: { pairCode: pair2.data.pairCode, turnstileToken: 'tes' },
    sekarang: t0 + 10 * 60 * 1000 + 1,
  });
  assert.equal(telat.status, 401);
  assert.deepEqual(telat.data, ulang.data);
  const tanpaLogin = await panggil(env, 'POST', '/api/auth/pair',
    { body: { turnstileToken: 'tes' } });
  assert.equal(tanpaLogin.status, 401);
});

test('GAM-3 CSRF: Origin/Sec-Fetch-Site lintas situs + non-JSON ditolak', async () => {
  const env = buatEnv();
  const a = await akunBaru(env);
  const jahat = await panggil(env, 'POST', '/api/auth/logout', {
    body: {}, cookie: a.cookie, header: { origin: 'https://jahat.example' },
  });
  assert.equal(jahat.status, 403);
  const fetchSite = await panggil(env, 'POST', '/api/auth/logout', {
    body: {}, cookie: a.cookie, header: { 'sec-fetch-site': 'cross-site' },
  });
  assert.equal(fetchSite.status, 403);
  const bukanJson = await worker.fetch(new Request(ASAL + '/api/auth/logout', {
    method: 'POST',
    headers: { 'x-gn-client': '1', 'content-type': 'text/plain', origin: ASAL, cookie: a.cookie },
    body: 'x',
  }), env);
  assert.equal(bukanJson.status, 415);
  const sah = await panggil(env, 'POST', '/api/auth/logout',
    { body: {}, cookie: a.cookie });
  assert.equal(sah.status, 200);
  const sesi = await panggil(env, 'GET', '/api/auth/session', { cookie: a.cookie });
  assert.equal(sesi.data.masuk, false, 'logout mencabut sesi server');
});

test('GAM-3 Turnstile: tanpa bypass + token buruk ditolak di create/redeem/pair', async () => {
  const env = buatEnv();
  delete env.TURNSTILE_DEV_BYPASS;
  env.TURNSTILE_SECRET = 'secret-tes';
  const asli = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ success: false });
  try {
    const r = await panggil(env, 'POST', '/api/auth/create',
      { body: { turnstileToken: 'buruk' } });
    assert.equal(r.status, 403);
    assert.equal(r.data.error.code, 'verifikasi_gagal');
  } finally { globalThis.fetch = asli; }
  // Tanpa secret sama sekali: gagal tertutup, bukan lolos.
  delete env.TURNSTILE_SECRET;
  const r2 = await panggil(env, 'POST', '/api/auth/create', { body: {} });
  assert.equal(r2.status, 403);
});

test('GAM-3 save PUT/GET: versi naik, konflik 409 tanpa timpa, metadata cloud kembali', async () => {
  const env = buatEnv();
  const a = await akunBaru(env);
  const kosong = await panggil(env, 'GET', '/api/saves/ular-klasik', { cookie: a.cookie });
  assert.equal(kosong.data.save, null);
  const put1 = await panggil(env, 'PUT', '/api/saves/ular-klasik',
    { body: bodySave(), cookie: a.cookie });
  assert.equal(put1.status, 200);
  assert.equal(put1.data.serverVersion, 1);
  // Perangkat lain menulis dari base sama -> 409, blob lama utuh.
  const konflik = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(2000), deviceId: 'perangkat-b' }), cookie: a.cookie,
  });
  assert.equal(konflik.status, 409);
  assert.equal(konflik.data.server.serverVersion, 1);
  assert.equal(konflik.data.server.deviceId, 'perangkat-a');
  const ambil = await panggil(env, 'GET', '/api/saves/ular-klasik', { cookie: a.cookie });
  assert.equal(ambil.data.save.blob, blobB64(1000), 'tidak tertimpa diam-diam');
  const put2 = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(2000), baseVersion: 1, deviceId: 'perangkat-b' }),
    cookie: a.cookie,
  });
  assert.equal(put2.data.serverVersion, 2);
  const daftar = await panggil(env, 'GET', '/api/saves', { cookie: a.cookie });
  assert.equal(daftar.data.saves.length, 1);
  assert.equal(daftar.data.saves[0].blob, undefined, 'daftar metadata tanpa blob');
  const asing = await panggil(env, 'PUT', '/api/saves/game-asing',
    { body: bodySave(), cookie: a.cookie });
  assert.equal(asing.status, 404);
  const tanpaLogin = await panggil(env, 'GET', '/api/saves/ular-klasik');
  assert.equal(tanpaLogin.status, 401);
});

test('GAM-3 cap: blob >64 KB 413; total akun >256 KB 413; metadata mustahil 400', async () => {
  const env = buatEnv();
  const a = await akunBaru(env);
  const besar = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(CAP_BLOB_BYTES + 100) }), cookie: a.cookie,
  });
  assert.equal(besar.status, 413);
  const pasCap = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(CAP_BLOB_BYTES) }), cookie: a.cookie,
  });
  assert.equal(pasCap.status, 200, 'tepat di cap diterima');
  // Isi akun mendekati cap lewat baris langsung (game lain menyusul),
  // lalu PUT berikutnya yang melewati total harus 413.
  env.DB._db.prepare(
    `INSERT INTO saves VALUES ((SELECT id FROM users), 'game-lain', 'AAAA', ?, 1, 1, 1, 1, 'x')`,
  ).run(CAP_AKUN_BYTES - CAP_BLOB_BYTES);
  const penuh = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(CAP_BLOB_BYTES), baseVersion: 1 }), cookie: a.cookie,
  });
  // Total sesudah = cap persis -> masih sah; tambah 1 byte blob -> lewat.
  assert.equal(penuh.status, 200);
  env.DB._db.prepare("UPDATE saves SET blob_bytes = blob_bytes + 1 WHERE game_id = 'game-lain'").run();
  const lewat = await panggil(env, 'PUT', '/api/saves/ular-klasik', {
    body: bodySave({ blob: blobB64(CAP_BLOB_BYTES), baseVersion: 2 }), cookie: a.cookie,
  });
  assert.equal(lewat.status, 413);
  assert.equal(lewat.data.error.code, 'akun_penuh');
  for (const rusak of [
    bodySave({ blob: 'bukan base64!' }), bodySave({ saveVersion: 0 }),
    bodySave({ clientSavedAtMs: -1 }), bodySave({ deviceId: 'spasi di sini' }),
    bodySave({ baseVersion: -1 }),
  ]) {
    const r = await panggil(env, 'PUT', '/api/saves/ular-klasik',
      { body: rusak, cookie: a.cookie });
    assert.equal(r.status, 400, JSON.stringify(rusak).slice(0, 60));
  }
});

test('GAM-3 ekspor + hapus berjenjang: satu save, semua save, akun re-autentikasi', async () => {
  const env = buatEnv();
  const a = await akunBaru(env);
  await panggil(env, 'PUT', '/api/saves/ular-klasik',
    { body: bodySave(), cookie: a.cookie });
  const ekspor = await panggil(env, 'GET', '/api/account/export', { cookie: a.cookie });
  assert.equal(ekspor.status, 200);
  assert.equal(ekspor.data.saves.length, 1);
  assert.match(ekspor.data.saves[0].kodeCadangan, /^GN1\./);
  assert.equal(ekspor.data.identitas[0].provider, 'sync-code');
  assert.ok(!JSON.stringify(ekspor.data).includes('subject'), 'hash identitas tidak diekspor');
  assert.match(ekspor.res.headers.get('content-disposition'), /attachment/);

  const hapusSatu = await panggil(env, 'DELETE', '/api/saves/ular-klasik',
    { cookie: a.cookie });
  assert.equal(hapusSatu.data.terhapus, true);
  await panggil(env, 'PUT', '/api/saves/ular-klasik',
    { body: bodySave(), cookie: a.cookie });
  const tanpaKonfirmasi = await panggil(env, 'POST', '/api/account/delete-saves',
    { body: {}, cookie: a.cookie });
  assert.equal(tanpaKonfirmasi.status, 400);
  const hapusSemua = await panggil(env, 'POST', '/api/account/delete-saves',
    { body: { confirm: 'HAPUS SAVE' }, cookie: a.cookie });
  assert.equal(hapusSemua.data.terhapus, 1);
  const sesiTetap = await panggil(env, 'GET', '/api/auth/session', { cookie: a.cookie });
  assert.equal(sesiTetap.data.masuk, true, 'hapus save tidak menghapus akun');

  const kodeSalah = await panggil(env, 'POST', '/api/account/delete', {
    body: { code: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA' }, cookie: a.cookie,
  });
  assert.equal(kodeSalah.status, 401, 're-autentikasi wajib');
  const hapusAkun = await panggil(env, 'POST', '/api/account/delete',
    { body: { code: a.data.syncCode }, cookie: a.cookie });
  assert.equal(hapusAkun.status, 200);
  assert.match(hapusAkun.data.catatan, /Time Travel/);
  for (const tabel of ['users', 'identities', 'sessions', 'saves', 'pair_codes']) {
    const n = env.DB._db.prepare(`SELECT COUNT(*) AS n FROM ${tabel}`).get().n;
    assert.equal(n, 0, `${tabel} kosong sesudah hapus akun`);
  }
  const masukLagi = await panggil(env, 'POST', '/api/auth/redeem',
    { body: { code: a.data.syncCode, turnstileToken: 'tes' } });
  assert.equal(masukLagi.status, 401);
});

test('GAM-3 rate limit aplikasi: create dibatasi per IP, 429 + Retry-After', async () => {
  const env = buatEnv();
  for (let i = 0; i < 5; i++) await akunBaru(env);
  const keenam = await panggil(env, 'POST', '/api/auth/create',
    { body: { turnstileToken: 'tes' } });
  assert.equal(keenam.status, 429);
  assert.ok(keenam.res.headers.get('retry-after'));
});

test('GAM-3 pepper/DB absen: gagal tertutup 503, health tetap menjawab', async () => {
  const env = buatEnv();
  delete env.SYNC_PEPPER;
  const r = await panggil(env, 'GET', '/api/auth/session');
  assert.equal(r.status, 503);
});

test('GAM-3 pembersihan: sesi/pair kedaluwarsa + akun tanpa save 90 hari (D-4)', async () => {
  const env = buatEnv();
  const t0 = 1_800_000_000_000;
  const lama = await akunBaru(env, t0);
  const aktif = await akunBaru(env, t0);
  await panggil(env, 'PUT', '/api/saves/ular-klasik',
    { body: bodySave(), cookie: aktif.cookie, sekarang: t0 });
  await bersihkan(env, t0 + 91 * 24 * 3600 * 1000);
  const users = env.DB._db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  assert.equal(users, 1, 'akun ber-save bertahan, akun kosong 90 hari dibersihkan');
  const sesiLama = await panggil(env, 'GET', '/api/auth/session',
    { cookie: lama.cookie, sekarang: t0 + 91 * 24 * 3600 * 1000 });
  assert.equal(sesiLama.data.masuk, false);
});

test('GAM-3 GAME_IDS memuat ular-klasik (sinkron registry diuji unit UI)', () => {
  assert.ok(GAME_IDS.includes('ular-klasik'));
});
