// Tes Sprint GAM-1 (shell + save lokal Game Nusantara, tanpa cloud,
// tanpa game): registry objek game + kategori ke-19 siap tanpa
// halaman kosong (aritmetika tetap 265/18), klaim privasi
// kondisional per game.simpan, loop fixed-timestep + interpolasi,
// RNG ber-seed deterministik, input aksi bernama + buffer/deadzone,
// juice trauma/hit-stop/reduced-motion, audio bus gesture-gated +
// resep SFX, save IndexedDB A/B + migrasi + ekspor/impor GN1.,
// kartu skor terparameterkan, SW kecualikan /api/*.
// Jalankan: node --test tests/game-gam1.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { klaimPrivasi } from '../src/lib/game/privasi.ts';
import { categorySlug, categoryGradient } from '../src/lib/categories.ts';
import { metaDescription } from '../src/lib/site.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(read(`src/content/tools/${f}`)) }));

test('GAM-1 aritmetika: kategori game siap, hub lahir bersama game pertama (GAM-2: 266/19, GAM-4: 267/19)', () => {
  assert.equal(registry.length, 267);
  assert.equal(new Set(registry.map((t) => t.category)).size, 19);
  assert.equal(registry.filter((t) => t.game).length, 2, 'Ular Klasik GAM-2 + Warung Tycoon GAM-4');
  assert.equal(categorySlug('Game Nusantara'), 'game-nusantara');
  assert.deepEqual(categoryGradient('Game Nusantara'), ['#991b1b', '#b45309']);
  // Gradien bebas tabrakan dua arah terhadap semua pasangan existing.
  const src = read('src/lib/categories.ts');
  const pairs = [...src.matchAll(/'(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'/g)].map((m) => `${m[1]}>${m[2]}`);
  assert.equal(pairs.filter((p) => p === '#991b1b>#b45309').length, 1);
  assert.equal(pairs.filter((p) => p === '#b45309>#991b1b').length, 0);
});

test('GAM-1 registry objek game opsional sesuai fondasi §8.2', () => {
  const cfg = read('src/content.config.ts');
  for (const s of ["genre: z.enum(['simulasi', 'tradisional', 'papan', 'kata', 'arcade', 'refleks', 'puzzle'])",
    "simpan: z.enum(['tanpa', 'lokal', 'cloud-opsional'])",
    'durasiMenit: z.tuple', 'offline: z.boolean().default(true)',
    "kontrol: z.array(z.enum(['sentuh', 'keyboard', 'mouse', 'gamepad']))"]) {
    assert.ok(cfg.includes(s), s);
  }
});

test('GAM-1 klaim privasi kondisional: tool zero-upload, game jujur, tanpa klaim sync', () => {
  assert.equal(klaimPrivasi().pendek, '0 KB diunggah');
  assert.equal(klaimPrivasi(null).pendek, '0 KB diunggah');
  assert.equal(klaimPrivasi('lokal').pendek, 'Progres di perangkat ini');
  assert.match(klaimPrivasi('lokal').badge, /Progres tersimpan di perangkat ini/);
  assert.doesNotMatch(klaimPrivasi('lokal').badge, /sinkron/i);
  assert.equal(klaimPrivasi('tanpa').pendek, 'Tanpa simpan');
  assert.match(klaimPrivasi('cloud-opsional').pendek, /sinkronisasi opsional/);
  // Sufiks meta: cloud tidak mewarisi "tanpa unggah".
  const pendek = 'Game warung seru.';
  assert.match(metaDescription(pendek.repeat(4)), /tanpa unggah/);
  assert.doesNotMatch(metaDescription(pendek.repeat(4), { tanpaUnggah: false }), /tanpa unggah/);
  // Copy global dilunakkan tepat sejauh fakta D-2.
  assert.doesNotMatch(read('src/components/ui/SiteFooter.astro'), /Tanpa server, tanpa akun/);
  assert.match(read('scripts/generate-sitemap.mjs'), /game local-first/);
  assert.match(read('AGENTS.md'), /amendemen terbatas D-2/);
});

import { buatRng, hashSeed, lerp } from '../src/lib/game/rng.ts';
import { LoopTetap, StatistikFrame, capDpr, JamEvent } from '../src/lib/game/loop.ts';
import { InputAksi, deadzoneRadial, arahDominan } from '../src/lib/game/input.ts';
import { Guncangan, HitStop, PembatasFlash, kebijakanGerak, easing, Tween } from '../src/lib/game/juice.ts';

test('GAM-1 RNG ber-seed deterministik lintas instance + fork terpisah', () => {
  const a = buatRng('ular-2026-12-15'); const b = buatRng('ular-2026-12-15');
  const urutA = Array.from({ length: 100 }, () => a.next());
  assert.deepEqual(urutA, Array.from({ length: 100 }, () => b.next()));
  assert.notDeepEqual(urutA, Array.from({ length: 100 }, () => buatRng('lain').next()));
  const r = buatRng(42);
  for (let i = 0; i < 1000; i++) { const v = r.int(1, 6); assert.ok(v >= 1 && v <= 6); }
  assert.deepEqual(buatRng(7).kocok([1, 2, 3, 4, 5]), buatRng(7).kocok([1, 2, 3, 4, 5]));
  assert.equal(hashSeed('abc'), hashSeed('abc'));
  assert.equal(lerp(0, 10, 0.25), 2.5);
});

test('GAM-1 loop fixed-timestep: langkah tetap, alpha interpolasi, clamp, pause', () => {
  const loop = new LoopTetap({ langkahMs: 10 });
  assert.deepEqual(loop.maju(0), { langkah: 0, alpha: 0, dibuangMs: 0 });
  let h = loop.maju(25); // 2 tick + alpha 0,5
  assert.equal(h.langkah, 2); assert.equal(h.alpha, 0.5);
  h = loop.maju(30);
  assert.equal(h.langkah, 1); assert.equal(h.alpha, 0);
  // Frame raksasa (tab tersembunyi): delta ter-clamp + spiral guard.
  h = loop.maju(10030);
  assert.ok(h.langkah <= 5 && h.dibuangMs > 9000);
  // Pause: tidak ada tick, resume tidak melompat.
  loop.jeda(); assert.equal(loop.maju(20000).langkah, 0);
  loop.lanjut(); assert.equal(loop.maju(20016).langkah, 0);
  assert.equal(loop.maju(20026).langkah, 1);
  // Time-scale hit-stop memperlambat akumulator.
  loop.skalaWaktu = 0.5; assert.equal(loop.maju(20046).langkah, 1);
  assert.equal(capDpr(3), 2); assert.equal(capDpr(3, true), 1.5); assert.equal(capDpr(1), 1);
  const st = new StatistikFrame(10);
  for (let i = 1; i <= 10; i++) st.catat(i);
  assert.equal(st.ringkasan().maks, 10); assert.ok(st.ringkasan().p95 >= 9);
});

test('GAM-1 jam event real-time: jatuh tempo berurutan, settle sekaligus', () => {
  const jam = new JamEvent();
  jam.jadwalkan(5000, 'sewa'); jam.jadwalkan(1000, 'panen'); jam.jadwalkan(3000, 'event');
  assert.equal(jam.berikutnyaMs, 1000);
  assert.deepEqual(jam.jatuhTempo(3000).map((e) => e.data), ['panen', 'event']);
  assert.deepEqual(jam.jatuhTempo(99999).map((e) => e.data), ['sewa']);
  assert.equal(jam.jumlah, 0);
});

test('GAM-1 input aksi: edge vs held, buffer, gamepad, deadzone radial', () => {
  const inp = new InputAksi(undefined, 150);
  assert.equal(inp.tekanKode('ArrowLeft', 1000), true);
  assert.equal(inp.ditahan('geser-kiri'), true);
  assert.equal(inp.konsumsi('geser-kiri', 1100), true); // dalam buffer
  assert.equal(inp.konsumsi('geser-kiri', 1101), false); // edge sekali
  inp.lepasKode('ArrowLeft'); assert.equal(inp.ditahan('geser-kiri'), false);
  // Tekanan basi di luar buffer tidak dikonsumsi.
  inp.tekan('konfirmasi', 'sentuh', 2000, 'sentuh');
  assert.equal(inp.konsumsi('konfirmasi', 2200), false);
  // Dua penahan: lepas satu tetap ditahan, tanpa edge baru.
  inp.tekan('jeda', 'sentuh', 3000, 'sentuh'); inp.tekanKode('KeyP', 3010);
  inp.lepas('jeda', 'sentuh'); assert.equal(inp.ditahan('jeda'), true);
  inp.lepasSemua(); assert.equal(inp.ditahan('jeda'), false);
  inp.pollGamepad([14], 4000); assert.equal(inp.ditahan('geser-kiri'), true);
  assert.equal(inp.perangkatTerakhir, 'gamepad');
  inp.pollGamepad([], 4010); assert.equal(inp.ditahan('geser-kiri'), false);
  assert.deepEqual(deadzoneRadial(0.1, 0), { x: 0, y: 0, magnitudo: 0 });
  const dz = deadzoneRadial(1, 0); assert.ok(Math.abs(dz.x - 1) < 1e-9 && dz.magnitudo === 1);
  assert.equal(arahDominan(0.9, 0.1), 'geser-kanan');
  assert.equal(arahDominan(0.1, -0.9), 'geser-atas');
  assert.equal(arahDominan(0.1, 0.1), null);
});

test('GAM-1 juice: trauma kuadrat luruh ke nol, hit-stop terbatas, flash ≤3/detik', () => {
  const g = new Guncangan(10, 2);
  g.tambah('besar'); assert.ok(g.trauma > 0.6);
  const off = g.langkah(0, 1.23); assert.ok(Math.abs(off.x) <= 10);
  for (let i = 0; i < 60; i++) g.langkah(1 / 60, i / 60);
  assert.deepEqual(g.langkah(0, 5), { x: 0, y: 0, rotasi: 0 });
  g.tambah(1); assert.deepEqual(g.langkah(0, 5, true), { x: 0, y: 0, rotasi: 0 }); // reduced
  const hs = new HitStop(); hs.minta(500);
  assert.equal(hs.skala(100), 0.05); assert.equal(hs.skala(100), 1); // total ≤140ms
  const fl = new PembatasFlash();
  assert.deepEqual([0, 100, 200, 300].map((t) => fl.boleh(t)), [true, true, true, false]);
  assert.equal(fl.boleh(1100), true);
  assert.deepEqual(kebijakanGerak(true), { kurangiGerak: true, kurangiGuncangan: true, kurangiFlash: true });
  assert.equal(kebijakanGerak(false, { kurangiFlash: true }).kurangiGerak, false);
  for (const e of Object.values(easing)) { assert.equal(e(0), 0); assert.equal(e(1), 1); }
  const tw = new Tween(0, 100, 200);
  assert.equal(tw.nilai(1000).nilai, 0); assert.deepEqual(tw.nilai(1200), { nilai: 100, selesai: true });
});

import { BusAudio, RESEP_SFX, gainSlider, normalisasiSettingAudio } from '../src/lib/game/audio.ts';

test('GAM-1 audio gesture-gated: konstruktor/setting tanpa AudioContext', () => {
  const simpan = new Map();
  const storage = { getItem: (k) => simpan.get(k) ?? null, setItem: (k, v) => simpan.set(k, v) };
  const bus = new BusAudio(storage);
  assert.equal(bus.konteksLahir, false);
  assert.equal(bus.keadaanKonteks, 'belum-lahir');
  assert.equal(bus.mainkan('klik'), false); // diam jujur sebelum gesture
  bus.ubahSetting({ bisu: true, master: 0.5 });
  assert.equal(bus.konteksLahir, false);
  const bus2 = new BusAudio(storage); // persisten
  assert.equal(bus2.setting.bisu, true); assert.equal(bus2.setting.master, 0.5);
  assert.equal(gainSlider(0), 0); assert.equal(gainSlider(1), 1); assert.equal(gainSlider(0.5), 0.25);
  assert.deepEqual(normalisasiSettingAudio({ master: 9, sfx: -1, bisu: 'ya' }),
    { master: 1, musik: 0.7, sfx: 0, bisu: false });
  for (const [nama, resep] of Object.entries(RESEP_SFX)) {
    assert.ok(resep.nada.length >= 1, nama);
    for (const nd of resep.nada) {
      assert.ok(nd.dariHz >= 20 && nd.keHz >= 20 && nd.durasiDetik > 0 && nd.gain > 0 && nd.gain <= 0.6, nama);
    }
  }
});

import {
  PengelolaSave, StoreMemori, buatEnvelope, eksporKode, imporKode,
  SaveTerlaluBesar, CAP_SAVE_BYTES, Autosave, hitungOffline, idPerangkat,
  tulisPenandaDarurat, bacaPenandaDarurat,
} from '../src/lib/game/save.ts';

test('GAM-1 save A/B: tulis bergantian, korupsi slot aktif pulih dari cadangan', async () => {
  const store = new StoreMemori();
  let jam = 1000;
  const save = new PengelolaSave('ular-klasik', store,
    { versiKini: 1, deviceId: 'dev-1', sekarang: () => jam });
  assert.equal((await save.muat()).status, 'kosong');
  await save.simpan({ skor: 10 });
  jam = 2000; await save.simpan({ skor: 20 });
  let hasil = await save.muat();
  assert.equal(hasil.status, 'ok'); assert.deepEqual(hasil.data, { skor: 20 });
  // Korupsi slot aktif (checksum gagal) -> pulih skor 10 + pesan.
  const meta = JSON.parse(store.peta.get('save:ular-klasik:meta'));
  const kunciAktif = `save:ular-klasik:${meta.aktif}`;
  store.peta.set(kunciAktif, store.peta.get(kunciAktif).replace('20', '99'));
  hasil = await save.muat();
  assert.equal(hasil.status, 'pulih-dari-cadangan');
  assert.deepEqual(hasil.data, { skor: 10 });
  assert.match(hasil.pesan, /dipulihkan dari cadangan/);
  // Kedua slot rusak -> status rusak berpesan, bukan crash.
  for (const k of [...store.peta.keys()]) if (k.endsWith(':a') || k.endsWith(':b')) store.peta.set(k, '{rusak');
  assert.equal((await save.muat()).status, 'rusak');
});

test('GAM-1 save migrasi berantai + fixture versi lama + tolak versi lebih baru', async () => {
  const store = new StoreMemori();
  const migrasi = {
    1: (d) => ({ skor: d.skor, mode: 'klasik' }),
    2: (d) => ({ ...d, terbaik: { [d.mode]: d.skor } }),
  };
  const save = new PengelolaSave('ular-klasik', store,
    { versiKini: 3, migrasi, deviceId: 'dev-1', sekarang: () => 5000,
      validasi: (d) => typeof d.skor === 'number' && d.skor >= 0 });
  // Fixture save v1 asli.
  await save.tulisEnvelope(buatEnvelope('ular-klasik', 1, { skor: 77 }, 'dev-lama', 4000));
  const hasil = await save.muat();
  assert.equal(hasil.status, 'ok');
  assert.deepEqual(hasil.data, { skor: 77, mode: 'klasik', terbaik: { klasik: 77 } });
  // Versi lebih baru ditolak jujur, tidak half-load.
  await save.tulisEnvelope(buatEnvelope('ular-klasik', 99, { skor: 1 }, 'dev', 6000));
  const baru = await save.muat();
  assert.equal(baru.status, 'versi-lebih-baru'); assert.equal(baru.data, null);
  // Validasi gagal -> tidak diterapkan.
  const store2 = new StoreMemori();
  const save2 = new PengelolaSave('ular-klasik', store2,
    { versiKini: 3, migrasi, deviceId: 'd', validasi: (d) => d.skor >= 0 });
  await save2.tulisEnvelope(buatEnvelope('ular-klasik', 3, { skor: -5 }, 'd', 1));
  assert.equal((await save2.muat()).status, 'rusak');
});

test('GAM-1 cap 64KB ditegakkan + ekspor/impor GN1 round-trip + korupsi', async () => {
  const store = new StoreMemori();
  const save = new PengelolaSave('warung-tycoon', store, { versiKini: 1, deviceId: 'd' });
  await assert.rejects(() => save.simpan({ blob: 'x'.repeat(CAP_SAVE_BYTES) }), SaveTerlaluBesar);
  const env = buatEnvelope('warung-tycoon', 1, { uang: 123456, nama: 'Warung Bu Sari' }, 'd', 42);
  const kode = await eksporKode(env);
  assert.ok(kode.startsWith('GN1.'));
  assert.deepEqual(await imporKode(kode, 'warung-tycoon', 1), env);
  await assert.rejects(() => imporKode(kode, 'ular-klasik', 1), /game lain/);
  await assert.rejects(() => imporKode('GN1.' + kode.slice(4, -6), 'warung-tycoon', 1), /rusak/);
  await assert.rejects(() => imporKode('halo', 'warung-tycoon', 1), /diawali GN1/);
});

test('GAM-1 autosave throttle, penanda darurat, id perangkat, settle offline', async () => {
  let jam = 0; let tulis = 0;
  const auto = new Autosave(async () => { tulis++; }, 5000, () => jam);
  auto.minta(); assert.equal(await auto.batasAman(), true);
  jam = 1000; auto.minta(); assert.equal(await auto.batasAman(), false); // throttle
  assert.equal(await auto.batasAman(true), true); // pagehide paksa
  assert.equal(tulis, 2);
  const m = new Map();
  const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  tulisPenandaDarurat(storage, 'warung-tycoon', 12345);
  assert.equal(bacaPenandaDarurat(storage, 'warung-tycoon'), 12345);
  assert.equal(idPerangkat(storage, () => 'abc'), 'abc');
  assert.equal(idPerangkat(storage, () => 'xyz'), 'abc'); // stabil
  const off = hitungOffline({ lastSeenMs: 0, sekarangMs: 4 * 3600_000, ratePerJam: 100 });
  assert.equal(off.hasil, 200); assert.equal(off.terpotongCap, false); // 4j x 100 x 50%
  const cap = hitungOffline({ lastSeenMs: 0, sekarangMs: 100 * 3600_000, ratePerJam: 100 });
  assert.equal(cap.hasil, 400); assert.equal(cap.terpotongCap, true); // cap 8 jam
  assert.equal(hitungOffline({ lastSeenMs: 5000, sekarangMs: 1000, ratePerJam: 100 }).hasil, 0);
});

import vm from 'node:vm';

test('GAM-1 service worker: /api/* + auth tidak pernah di-cache, CACHE_VERSION naik', async () => {
  const src = read('public/sw.js');
  assert.match(src, /CACHE_VERSION = 'v3'/);
  const handlers = {};
  const cachePuts = [];
  const sandbox = {
    self: {
      addEventListener: (nama, fn) => { handlers[nama] = fn; },
      location: { origin: 'https://arc.ai.id' },
      skipWaiting: async () => {}, clients: { claim: async () => {} },
    },
    caches: {
      open: async () => ({
        put: async (req) => { cachePuts.push(req.url); },
        match: async () => undefined, add: async () => {},
      }),
      keys: async () => [], delete: async () => true,
    },
    fetch: async () => ({ ok: true, clone() { return this; } }),
    URL, console,
  };
  sandbox.self.caches = sandbox.caches;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  const tembak = async (url, mode = 'cors') => {
    let responded = false;
    handlers.fetch({
      request: { method: 'GET', url, mode },
      respondWith: (p) => { responded = true; return p; },
    });
    await new Promise((r) => setTimeout(r, 10));
    return responded;
  };
  // API/auth: handler melewatkan total (browser fetch langsung).
  assert.equal(await tembak('https://arc.ai.id/api/save/ular-klasik'), false);
  assert.equal(await tembak('https://arc.ai.id/api/auth/google?code=rahasia', 'navigate'), false);
  assert.equal(await tembak('https://arc.ai.id/akun/'), false);
  assert.equal(await tembak('https://arc.ai.id/auth/callback?code=x', 'navigate'), false);
  // Halaman/aset biasa tetap dilayani SW (offline sesudah kunjungan pertama).
  assert.equal(await tembak('https://arc.ai.id/tools/ular-klasik/', 'navigate'), true);
  assert.equal(await tembak('https://arc.ai.id/_astro/game.abc.js'), true);
  assert.ok(cachePuts.every((u) => !u.includes('/api/') && !u.includes('code=')),
    'tidak ada respons API/auth masuk cache: ' + cachePuts.join(','));
});
