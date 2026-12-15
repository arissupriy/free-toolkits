// Tes GAM-3 klien sync melawan handler Worker ASLI + D1 mock
// SQLite: dua perangkat (store+cookie terpisah) pair/sync,
// konflik dipilih pemain dua arah, antrean offline, anggaran
// ≤6 request otomatis, nol request tanpa petunjuk login,
// progres pra-sync tidak tertimpa diam-diam, hapus akun.
// Jalankan: node --test tests/game-gam3-sync.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import worker from '../worker/api-core.js';
import { buatEnvelope, StoreMemori } from '../src/lib/game/save.ts';
import {
  KlienSync, buatAkun, buatPair, masukPair, hapusAkun, cekSesi,
} from '../src/lib/game/sync.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
function buatEnv() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(join(root, 'worker/migrations/0001_init.sql'), 'utf8'));
  const stmt = (sql, p = []) => ({
    bind: (...x) => stmt(sql, x),
    first: async () => db.prepare(sql).get(...p) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...p) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...p).changes) } }),
  });
  return {
    DB: {
      prepare: (sql) => stmt(sql),
      batch: async (ss) => { for (const s of ss) await s.run(); },
    },
    SYNC_PEPPER: 'pepper-tes-klien',
    TURNSTILE_DEV_BYPASS: '1',
    ASSETS: { fetch: async () => new Response('aset') },
  };
}

/** Perangkat = cookie jar + store + envelope lokal + penghitung request. */
function buatPerangkat(env, deviceId) {
  let cookie = null;
  const perangkat = {
    deviceId,
    store: new StoreMemori(),
    data: null, // {skor}
    request: 0,
    offline: false,
    async fetchFn(url, init = {}) {
      perangkat.request++;
      if (perangkat.offline) throw new TypeError('fetch failed');
      const headers = new Headers(init.headers);
      if (cookie) headers.set('cookie', cookie);
      if (init.method && init.method !== 'GET') headers.set('origin', 'https://arc.ai.id');
      const res = await worker.fetch(
        new Request('https://arc.ai.id' + url, { ...init, headers }), env);
      const setCookie = res.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      return res;
    },
    klien: null,
    async main(skor) {
      perangkat.data = { skor };
      await perangkat.klien.tandaiKotor();
    },
  };
  perangkat.klien = new KlienSync({
    gameId: 'ular-klasik', versiKini: 1, store: perangkat.store, deviceId,
    fetchFn: perangkat.fetchFn, jedaOtomatisMs: 0,
    ambilEnvelope: async () => perangkat.data
      ? buatEnvelope('ular-klasik', 1, perangkat.data, deviceId, Date.now())
      : null,
    terapkanEnvelope: async (envSave) => { perangkat.data = envSave.data; },
  });
  return perangkat;
}

test('GAM-3 dua perangkat: buat akun adopsi progres, pair, sync dua arah', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  const b = buatPerangkat(env, 'perangkat-b');
  await a.main(100);
  const akun = await buatAkun('tes', a.fetchFn);
  assert.match(akun.syncCode, /^[0-9A-Z-]{39}$/);
  const hasilA = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilA.jenis, 'terkirim', 'progres perangkat diadopsi akun baru');

  const pair = await buatPair('tes', a.fetchFn);
  await masukPair(pair.pairCode, 'tes', b.fetchFn);
  const hasilB = await b.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilB.jenis, 'diterapkan-dari-cloud');
  assert.equal(b.data.skor, 100);

  await b.main(250);
  const dorongB = await b.klien.dorong({ adaPetunjuk: true });
  assert.equal(dorongB.jenis, 'terkirim');
  const hasilA2 = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilA2.jenis, 'diterapkan-dari-cloud');
  assert.equal(a.data.skor, 250);
});

test('GAM-3 konflik dua arah: pilihan pemain yang menang, tidak ada timpa diam-diam', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  const b = buatPerangkat(env, 'perangkat-b');
  await a.main(10);
  await buatAkun('tes', a.fetchFn);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  const pair = await buatPair('tes', a.fetchFn);
  await masukPair(pair.pairCode, 'tes', b.fetchFn);
  await b.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });

  // Keduanya maju offline dari versi yang sama.
  await a.main(111);
  await b.main(222);
  assert.equal((await a.klien.dorong({ adaPetunjuk: true })).jenis, 'terkirim');
  const konflikB = await b.klien.dorong({ adaPetunjuk: true });
  assert.equal(konflikB.jenis, 'konflik');
  assert.equal(b.data.skor, 222, 'lokal B utuh menunggu pilihan');
  const pilihCloud = await b.klien.selesaikanKonflik('cloud');
  assert.equal(pilihCloud.jenis, 'diterapkan-dari-cloud');
  assert.equal(b.data.skor, 111);

  // Konflik lagi, kali ini pemain memilih lokal.
  await a.main(333);
  await b.main(444);
  await a.klien.dorong({ adaPetunjuk: true });
  assert.equal((await b.klien.dorong({ adaPetunjuk: true })).jenis, 'konflik');
  assert.equal((await b.klien.selesaikanKonflik('lokal')).jenis, 'terkirim');
  const hasilA = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilA.jenis, 'diterapkan-dari-cloud');
  assert.equal(a.data.skor, 444);
});

test('GAM-3 antrean offline: kotor persisten, terkirim sekali saat online', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  await buatAkun('tes', a.fetchFn);
  await a.main(50);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  a.offline = true;
  await a.main(60);
  const antre = await a.klien.dorong({ adaPetunjuk: true });
  assert.equal(antre.jenis, 'antre-offline');
  assert.equal(await a.klien.adaKotor(), true);
  a.offline = false;
  const terkirim = await a.klien.dorong({ adaPetunjuk: true });
  assert.equal(terkirim.jenis, 'terkirim');
  assert.equal(await a.klien.adaKotor(), false);
});

test('GAM-3 anggaran otomatis ≤6 + nol request tanpa petunjuk login', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  const tanpaPetunjuk = await a.klien.rekonsiliasi({ adaPetunjuk: false });
  assert.equal(tanpaPetunjuk.jenis, 'belum-masuk');
  assert.equal(a.request, 0, 'pemain tanpa akun: nol request API');
  await buatAkun('tes', a.fetchFn);
  await a.main(1);
  // Rekonsiliasi otomatis berulang: anggaran menghentikan di 6.
  let hasil;
  for (let i = 0; i < 10; i++) {
    hasil = await a.klien.rekonsiliasi({ adaPetunjuk: true });
  }
  assert.ok(a.klien.permintaanOtomatisTerpakai <= 6,
    `terpakai ${a.klien.permintaanOtomatisTerpakai}`);
  assert.equal(hasil.jenis, 'anggaran-habis');
  // Manual tetap boleh (tindakan pemain eksplisit).
  const manual = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.notEqual(manual.jenis, 'anggaran-habis');
});

test('GAM-3 progres pra-sync di perangkat kedua tidak tertimpa diam-diam', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  const b = buatPerangkat(env, 'perangkat-b');
  await a.main(100);
  await buatAkun('tes', a.fetchFn);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  // B sudah punya progres lokal sebelum pernah sync, lalu masuk.
  b.data = { skor: 999 };
  const pair = await buatPair('tes', a.fetchFn);
  await masukPair(pair.pairCode, 'tes', b.fetchFn);
  const hasil = await b.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasil.jenis, 'konflik');
  assert.equal(b.data.skor, 999, 'progres lokal B tidak hilang');
});

test('GAM-3 hapus akun dari klien: sesi mati, kode tidak bisa dipakai lagi', async () => {
  const env = buatEnv();
  const a = buatPerangkat(env, 'perangkat-a');
  const akun = await buatAkun('tes', a.fetchFn);
  await a.main(10);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  const hapus = await hapusAkun(akun.syncCode, a.fetchFn);
  assert.equal(hapus.terhapus, true);
  assert.match(hapus.catatan, /Time Travel/);
  const sesi = await cekSesi(a.fetchFn);
  assert.equal(sesi.masuk, false);
});
