// Tes GAM-4 sub-sprint 4: integrasi sinkronisasi Warung Tycoon
// melawan handler Worker ASLI + D1 mock SQLite (pola GAM-3):
// blob save warung sungguhan (termasuk save maksimal sintetis)
// sync dua perangkat, konflik dipilih pemain dua arah, antrean
// offline, ukuran blob terukur << cap 64 KB, dan nama warung
// teks bebas TIDAK ikut blob (spec §4.1). Turnstile bypass dev
// hanya di mock lokal; widget manusia tetap UNVERIFIED.
// Jalankan: node --test tests/game-gam4-sync.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import worker from '../worker/api-core.js';
import {
  buatEnvelope, eksporKode, StoreMemori, CAP_SAVE_BYTES,
} from '../src/lib/game/save.ts';
import {
  KlienSync, buatAkun, buatPair, masukPair, daftarSaveCloud,
} from '../src/lib/game/sync.ts';
import { MENU_WARUNG, TARGET_WARUNG } from '../src/lib/game/warung-rules.ts';
import {
  ID_GAME_WARUNG, VERSI_SAVE_WARUNG, dataWarungBaru,
  normalisasiDataWarung, dataUntukSync, gabungNamaLokal,
  ukuranDataWarung,
} from '../src/lib/game/warung-save.ts';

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
    db,
    env: {
      DB: {
        prepare: (sql) => stmt(sql),
        batch: async (ss) => { for (const s of ss) await s.run(); },
      },
      SYNC_PEPPER: 'pepper-tes-warung',
      TURNSTILE_DEV_BYPASS: '1',
      ASSETS: { fetch: async () => new Response('aset') },
    },
  };
}

/** Data warung maju (tahap 3) dengan nama lokal khas perangkat. */
function dataMaju(nama, kas) {
  const data = dataWarungBaru(424242, nama);
  data.kas = kas;
  data.hariKe = 57;
  data.tahapLokasi = 3;
  data.reputasi = 4.21;
  data.menuTerbuka = MENU_WARUNG.filter((m) => m.bukaTahap <= 3).map((m) => m.id);
  data.harga = { 'telur-balado': 7000, 'ayam-goreng': 12500 };
  data.upgrade = { dapur: 2, etalase: 2, kursi: 1, promosi: 2, logistik: 1 };
  data.karyawan = { pembantu: 1, pelayan: 2, 'juru-masak': 1 };
  data.totalOmzet = 88_000_000;
  data.omzetSeumurHidup = 88_000_000;
  data.totalPelanggan = 4321;
  data.labaHarianTerakhir = [410000, 455000, 398000];
  data.targetSelesai = ['layani-50', 'reputasi-35'];
  return data;
}

/** Perangkat = cookie jar + store + data warung + klien sync. */
function buatPerangkat(env, deviceId, namaLokal) {
  let cookie = null;
  const perangkat = {
    deviceId,
    store: new StoreMemori(),
    data: null,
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
    async main(data) {
      perangkat.data = data;
      await perangkat.klien.tandaiKotor();
    },
  };
  perangkat.klien = new KlienSync({
    gameId: ID_GAME_WARUNG, versiKini: VERSI_SAVE_WARUNG,
    store: perangkat.store, deviceId,
    fetchFn: perangkat.fetchFn, jedaOtomatisMs: 0,
    // Cermin warung-main: blob menanggalkan nama warung.
    ambilEnvelope: async () => perangkat.data
      ? buatEnvelope(ID_GAME_WARUNG, VERSI_SAVE_WARUNG,
        dataUntukSync(perangkat.data), deviceId, Date.now())
      : null,
    terapkanEnvelope: async (envSave) => {
      const hasil = normalisasiDataWarung(envSave.data);
      assert.ok(hasil, 'save cloud warung dikenali');
      perangkat.data = gabungNamaLokal(hasil, namaLokal);
    },
  });
  return perangkat;
}

test('GAM-4 sync dua perangkat: adopsi, pair, tarik, dorong, nama tidak terkirim', async () => {
  const { env, db } = buatEnv();
  const a = buatPerangkat(env, 'hp-aris', 'Warung Bu Sari Rahasia');
  const b = buatPerangkat(env, 'laptop-aris', 'Warung Laptop');
  await a.main(dataMaju('Warung Bu Sari Rahasia', 9_500_000));
  await buatAkun('tes', a.fetchFn);
  const hasilA = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilA.jenis, 'terkirim', 'progres warung diadopsi akun baru');

  // Blob di server: terukur, jauh di bawah cap, tanpa nama lokal.
  const baris = db.prepare(
    'SELECT blob, length(blob) AS bytes FROM saves WHERE game_id = ?',
  ).get(ID_GAME_WARUNG);
  assert.ok(baris.bytes < CAP_SAVE_BYTES / 8,
    `blob warung maju ${baris.bytes} byte, cap ${CAP_SAVE_BYTES}`);
  assert.ok(!baris.blob.includes('Sari'), 'nama warung tidak ada di blob server');
  const daftar = await daftarSaveCloud(a.fetchFn);
  assert.equal(daftar.saves[0].gameId, ID_GAME_WARUNG);
  // blobBytes server = byte ter-decode; kolom blob = base64url
  // (terukur 693 byte / 924 karakter untuk save tahap 3 ini).
  assert.ok(daftar.saves[0].blobBytes > 0
    && daftar.saves[0].blobBytes <= baris.bytes);
  assert.ok(daftar.saves[0].blobBytes < CAP_SAVE_BYTES / 8);

  const pair = await buatPair('tes', a.fetchFn);
  await masukPair(pair.pairCode, 'tes', b.fetchFn);
  const hasilB = await b.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilB.jenis, 'diterapkan-dari-cloud');
  assert.equal(b.data.kas, 9_500_000);
  assert.equal(b.data.hariKe, 57);
  assert.equal(b.data.namaWarung, 'Warung Laptop',
    'nama lokal perangkat B dipertahankan, bukan nama A');

  // B maju, A menarik versi baru.
  await b.main({ ...b.data, kas: 11_000_000, hariKe: 60 });
  assert.equal((await b.klien.dorong({ adaPetunjuk: true })).jenis, 'terkirim');
  const hasilA2 = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(hasilA2.jenis, 'diterapkan-dari-cloud');
  assert.equal(a.data.kas, 11_000_000);
  assert.equal(a.data.namaWarung, 'Warung Bu Sari Rahasia');
});

test('GAM-4 sync konflik warung: pilihan pemain menang dua arah, tanpa timpa diam-diam', async () => {
  const { env } = buatEnv();
  const a = buatPerangkat(env, 'hp-a', 'Warung A');
  const b = buatPerangkat(env, 'hp-b', 'Warung B');
  await a.main(dataMaju('Warung A', 5_000_000));
  await buatAkun('tes', a.fetchFn);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  const pair = await buatPair('tes', a.fetchFn);
  await masukPair(pair.pairCode, 'tes', b.fetchFn);
  await b.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });

  // Keduanya maju dari versi sama: B konflik, lokal B utuh.
  await a.main({ ...a.data, kas: 6_000_000 });
  await b.main({ ...b.data, kas: 7_000_000 });
  assert.equal((await a.klien.dorong({ adaPetunjuk: true })).jenis, 'terkirim');
  const konflikB = await b.klien.dorong({ adaPetunjuk: true });
  assert.equal(konflikB.jenis, 'konflik');
  assert.equal(b.data.kas, 7_000_000, 'lokal menunggu pilihan pemain');
  // Pilihan lokal B menang.
  const pilihLokal = await b.klien.selesaikanKonflik('lokal');
  assert.equal(pilihLokal.jenis, 'terkirim');
  const tarikA = await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });
  assert.equal(tarikA.jenis, 'diterapkan-dari-cloud');
  assert.equal(a.data.kas, 7_000_000);

  // Konflik kedua: pilihan cloud menang.
  await a.main({ ...a.data, kas: 8_000_000 });
  await b.main({ ...b.data, kas: 9_000_000 });
  assert.equal((await a.klien.dorong({ adaPetunjuk: true })).jenis, 'terkirim');
  assert.equal((await b.klien.dorong({ adaPetunjuk: true })).jenis, 'konflik');
  const pilihCloud = await b.klien.selesaikanKonflik('cloud');
  assert.equal(pilihCloud.jenis, 'diterapkan-dari-cloud');
  assert.equal(b.data.kas, 8_000_000);
  assert.equal(b.data.namaWarung, 'Warung B', 'nama lokal tetap milik perangkat');
});

test('GAM-4 sync antrean offline + ukuran blob save maksimal warung', async () => {
  const { env } = buatEnv();
  const a = buatPerangkat(env, 'hp-offline', 'Warung Offline');
  await a.main(dataMaju('Warung Offline', 3_000_000));
  await buatAkun('tes', a.fetchFn);
  await a.klien.rekonsiliasi({ manual: true, adaPetunjuk: true });

  a.offline = true;
  await a.main({ ...a.data, kas: 3_400_000 });
  const antre = await a.klien.dorong({ adaPetunjuk: true });
  assert.equal(antre.jenis, 'antre-offline');
  assert.equal(await a.klien.adaKotor(), true, 'tanda kotor persisten saat offline');
  a.offline = false;
  const kirim = await a.klien.dorong({ adaPetunjuk: true });
  assert.equal(kirim.jenis, 'terkirim', 'antrean terkirim sekali saat online');
  assert.equal(await a.klien.adaKotor(), false);

  // Save maksimal sintetis: semua menu/harga/upgrade/target.
  const maks = dataWarungBaru(1, 'Warung Paling Lengkap Se-Nusantara');
  maks.menuTerbuka = MENU_WARUNG.map((m) => m.id);
  maks.harga = Object.fromEntries(MENU_WARUNG.map((m) => [m.id, m.harga + 500]));
  maks.upgrade = { dapur: 3, etalase: 3, kursi: 3, promosi: 3, logistik: 3 };
  maks.karyawan = { pembantu: 2, pelayan: 3, 'juru-masak': 1, kasir: 1, manajer: 9 };
  maks.cabang = 9;
  maks.labaHarianTerakhir = Array(7).fill(999_999);
  maks.targetSelesai = TARGET_WARUNG.map((t) => t.id);
  maks.stokKering = { kerupuk: 9999 };
  const jsonBytes = ukuranDataWarung(maks);
  const blob = (await eksporKode(buatEnvelope(
    ID_GAME_WARUNG, VERSI_SAVE_WARUNG, dataUntukSync(maks), 'tes', Date.now(),
  ))).slice('GN1.'.length);
  assert.ok(jsonBytes < CAP_SAVE_BYTES / 8, `JSON maksimal ${jsonBytes} byte`);
  assert.ok(blob.length < CAP_SAVE_BYTES / 8,
    `blob sync maksimal ${blob.length} byte, cap ${CAP_SAVE_BYTES}`);
  assert.ok(!blob.includes('Lengkap'), 'nama maksimal pun tidak ikut blob');
});
