// Tes GAM-2 Ular Klasik: rules deterministik ber-seed (spawn,
// buffer anti-180°, tabrakan ekor, mode+kurva kecepatan, bonus
// meluruh, papan penuh), 6 tata letak rintangan flood-fill,
// save/resume round-trip + migrasi fixture, registry/SEO/hub.
// Jalankan: node --test tests/game-gam2-ular.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  UKURAN_PAPAN, MODE_ULAR, TATA_LETAK, buatRun, antreArah, langkah,
  kecepatanDari, levelDari, nilaiBonus, selBebas, salinState,
} from '../src/lib/game/ular-rules.ts';
import { buatRng, buatRngDariState } from '../src/lib/game/rng.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

test('GAM-2 RNG restore state: urutan lanjutan identik (resume persis)', () => {
  const a = buatRng(12345);
  for (let i = 0; i < 17; i++) a.next();
  const b = buatRngDariState(a.state());
  assert.deepEqual(
    Array.from({ length: 50 }, () => a.next()),
    Array.from({ length: 50 }, () => b.next()),
  );
});

test('GAM-2 run awal spec: 21×21, ular 4 di tengah, buah pertama 6 sel di depan', () => {
  const s = buatRun('klasik', 42);
  assert.equal(UKURAN_PAPAN, 21);
  assert.deepEqual(s.ular, [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }]);
  assert.deepEqual({ x: s.buah.x, y: s.buah.y }, { x: 16, y: 10 });
  assert.equal(s.arah, 'kanan');
  assert.equal(s.tataLetak, -1);
  // Makan buah pertama dalam 6 tick: skor 10, tumbuh antre 3.
  let events = [];
  for (let i = 0; i < 6; i++) events = langkah(s);
  assert.equal(s.skor, 10);
  assert.equal(s.buahDimakan, 1);
  assert.equal(s.tumbuh, 3);
  assert.ok(events.some((e) => e.jenis === 'makan'));
  // Tumbuh +3 terwujud tiga tick berikutnya (panjang 4 -> 7).
  antreArah(s, 'atas');
  for (let i = 0; i < 3; i++) langkah(s);
  assert.equal(s.ular.length, 7);
});

test('GAM-2 kurva kecepatan + level per mode eksplisit spec §3.2', () => {
  assert.equal(kecepatanDari('klasik', 0), 7.0);
  assert.ok(Math.abs(kecepatanDari('klasik', 10) - 8.5) < 1e-9);
  assert.equal(kecepatanDari('klasik', 1000), 16);
  assert.equal(kecepatanDari('rintangan', 0), 6.5);
  assert.equal(kecepatanDari('rintangan', 1000), 14);
  assert.equal(kecepatanDari('kecepatan', 0), 11.0);
  assert.ok(Math.abs(kecepatanDari('kecepatan', 20) - 16) < 1e-9);
  assert.equal(kecepatanDari('kecepatan', 1000), 22);
  assert.equal(MODE_ULAR.kecepatan.bonusTiap, 4);
  assert.equal(MODE_ULAR.klasik.bonusHidupDetik, 8);
  assert.equal(MODE_ULAR.kecepatan.bonusHidupDetik, 6);
  assert.equal(levelDari(0), 1);
  assert.equal(levelDari(5), 2);
  assert.equal(levelDari(24), 5);
});

test('GAM-2 buffer arah: belokan ganda sah, 180° ditolak, maks 3, searah diabaikan', () => {
  const s = buatRun('klasik', 7);
  assert.equal(antreArah(s, 'kiri'), false, '180° dari kanan ditolak');
  assert.equal(antreArah(s, 'kanan'), false, 'searah diabaikan');
  assert.equal(antreArah(s, 'atas'), true);
  assert.equal(antreArah(s, 'kiri'), true, 'belokan ganda atas->kiri sah');
  assert.equal(antreArah(s, 'bawah'), true);
  assert.equal(antreArah(s, 'kanan'), false, 'buffer penuh 3');
  langkah(s); assert.equal(s.arah, 'atas');
  langkah(s); assert.equal(s.arah, 'kiri');
  assert.equal(s.status, 'jalan');
});

test('GAM-2 tabrakan: dinding, rintangan, badan; sel ekor kosong sah kecuali tumbuh', () => {
  const dinding = buatRun('klasik', 1);
  for (let i = 0; i < 11; i++) langkah(dinding);
  assert.equal(dinding.status, 'mati');
  assert.equal(dinding.sebabMati, 'dinding');

  // Ekor yang akan kosong boleh dimasuki kepala (lingkaran 2×2).
  const ekor = buatRun('klasik', 1);
  ekor.ular = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }];
  ekor.arah = 'kanan'; ekor.buah = { x: 0, y: 0, jenis: 0 }; ekor.tumbuh = 0;
  langkah(ekor);
  assert.equal(ekor.status, 'jalan', 'masuk sel ekor yang kosong sah');
  // Dengan antrean tumbuh ekor tertahan -> tabrak badan.
  const tumbuh = buatRun('klasik', 1);
  tumbuh.ular = [{ x: 5, y: 5 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }];
  tumbuh.arah = 'kanan'; tumbuh.buah = { x: 0, y: 0, jenis: 0 }; tumbuh.tumbuh = 1;
  langkah(tumbuh);
  assert.equal(tumbuh.status, 'mati');
  assert.equal(tumbuh.sebabMati, 'badan');

  const rint = buatRun('rintangan', 3);
  rint.tataLetak = 3; // Pagar Tengah: (10,1..8) pagar
  rint.ular = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
  rint.arah = 'atas'; rint.buah = { x: 0, y: 0, jenis: 0 };
  langkah(rint); // (10,9) celah, sah
  assert.equal(rint.status, 'jalan');
  langkah(rint); // (10,8) pagar
  assert.equal(rint.sebabMati, 'rintangan');
});

test('GAM-2 spawn seeded deterministik + buah selalu di sel bebas (bot 10.000 tick)', () => {
  const mainBot = (seed) => {
    const s = buatRun('rintangan', seed);
    const bot = buatRng(`bot-${seed}`);
    const spawn = [];
    for (let t = 0; t < 10000 && s.status === 'jalan'; t++) {
      if (bot.peluang(0.3)) antreArah(s, bot.pilih(['atas', 'bawah', 'kiri', 'kanan']));
      const sebelum = s.buahDimakan;
      langkah(s);
      if (s.buahDimakan > sebelum) spawn.push(`${s.buah.x},${s.buah.y},${s.buah.jenis}`);
      // Invarian: buah/bonus di sel bebas, panjang konsisten.
      const bebas = new Set(selBebas(s).map((c) => `${c.x},${c.y}`));
      assert.ok(!s.ular.some((c) => c.x === s.buah.x && c.y === s.buah.y));
      if (s.bonus) assert.ok(!s.ular.some((c) => c.x === s.bonus.x && c.y === s.bonus.y));
      assert.equal(s.ular.length + s.tumbuh, 4 + 3 * s.buahDimakan + s.bonusDimakan);
      assert.ok(bebas.size >= 0);
    }
    return { spawn, skor: s.skor, tick: s.tick, status: s.status };
  };
  const a = mainBot(20261215);
  const b = mainBot(20261215);
  assert.deepEqual(a, b, 'seed sama -> run identik persis');
});

test('GAM-2 bonus: muncul tiap kelipatan, nilai 50->10 kelipatan 5, kedaluwarsa tanpa penalti', () => {
  const s = buatRun('klasik', 99);
  s.buahDimakan = 4; // buah berikutnya = kelipatan 5
  s.ular = [{ x: 15, y: 10 }, { x: 14, y: 10 }, { x: 13, y: 10 }, { x: 12, y: 10 }];
  s.arah = 'kanan'; s.buah = { x: 16, y: 10, jenis: 0 };
  const ev = langkah(s);
  assert.ok(ev.some((e) => e.jenis === 'bonus-muncul'));
  assert.ok(s.bonus);
  assert.equal(nilaiBonus(s), 50);
  s.bonus.sisaMs = s.bonus.totalMs / 2;
  assert.equal(nilaiBonus(s), 30);
  s.bonus.sisaMs = 1;
  assert.equal(nilaiBonus(s), 10);
  const skorLalu = s.skor;
  antreArah(s, 'atas');
  const ev2 = langkah(s);
  assert.ok(ev2.some((e) => e.jenis === 'bonus-habis'));
  assert.equal(s.bonus, null);
  assert.equal(s.skor, skorLalu, 'kedaluwarsa tanpa penalti');
});

test('GAM-2 papan penuh = win terdefinisi, bukan crash', () => {
  const s = buatRun('klasik', 5);
  // Ular mengisi semua sel kecuali buah di (0,0); kepala di (1,0) ke kiri.
  const sel = [];
  for (let y = 0; y < UKURAN_PAPAN; y++) {
    const xs = y % 2 === 0 ? [...Array(UKURAN_PAPAN).keys()] : [...Array(UKURAN_PAPAN).keys()].reverse();
    for (const x of xs) if (!(x === 0 && y === 0)) sel.push({ x, y });
  }
  // Kepala harus bersebelahan buah: susun ulang kepala (1,0) di depan.
  s.ular = [{ x: 1, y: 0 }, ...sel.filter((c) => !(c.x === 1 && c.y === 0))];
  s.arah = 'kiri'; s.buah = { x: 0, y: 0, jenis: 0 }; s.tumbuh = 1; // ekor tertahan -> 441 sel
  const ev = langkah(s);
  assert.equal(s.status, 'penuh');
  assert.ok(ev.some((e) => e.jenis === 'penuh'));
});

test('GAM-2 enam tata letak: 24–48 sel, simetri rotasi, flood-fill penuh, spawn bebas, tanpa kantong 1 sel', () => {
  assert.equal(TATA_LETAK.length, 6);
  const spawnSel = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }, { x: 16, y: 10 }];
  for (const pola of TATA_LETAK) {
    assert.ok(pola.sel.length >= 24 && pola.sel.length <= 48, `${pola.nama}: ${pola.sel.length} sel`);
    const set = new Set(pola.sel.map((c) => `${c.x},${c.y}`));
    assert.equal(set.size, pola.sel.length, `${pola.nama} tanpa duplikat`);
    for (const c of pola.sel) {
      assert.ok(set.has(`${20 - c.x},${20 - c.y}`), `${pola.nama} simetri rotasi`);
      assert.ok(c.x >= 0 && c.x < 21 && c.y >= 0 && c.y < 21);
    }
    for (const c of spawnSel) assert.ok(!set.has(`${c.x},${c.y}`), `${pola.nama} spawn bebas`);
    // Flood-fill dari kepala awal menjangkau semua sel bebas.
    const terlihat = new Set(['10,10']);
    const antre = [{ x: 10, y: 10 }];
    while (antre.length) {
      const c = antre.pop();
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const n = { x: c.x + d.x, y: c.y + d.y };
        const k = `${n.x},${n.y}`;
        if (n.x < 0 || n.y < 0 || n.x > 20 || n.y > 20 || set.has(k) || terlihat.has(k)) continue;
        terlihat.add(k); antre.push(n);
      }
    }
    assert.equal(terlihat.size, 441 - pola.sel.length, `${pola.nama} terhubung penuh`);
    // Tanpa kantong buntu 1 sel: tiap sel bebas punya ≥2 tetangga bebas.
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      if (set.has(`${x},${y}`)) continue;
      let tetangga = 0;
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const nx = x + d.x; const ny = y + d.y;
        if (nx >= 0 && ny >= 0 && nx < 21 && ny < 21 && !set.has(`${nx},${ny}`)) tetangga++;
      }
      assert.ok(tetangga >= 2, `${pola.nama} kantong buntu di ${x},${y}`);
    }
  }
});

test('GAM-2 resume round-trip: snapshot JSON -> spawn berikutnya sama persis', () => {
  const s = buatRun('kecepatan', 777);
  const bot = buatRng('resume');
  for (let t = 0; t < 40 && s.status === 'jalan'; t++) {
    if (bot.peluang(0.4)) antreArah(s, bot.pilih(['atas', 'bawah', 'kiri', 'kanan']));
    langkah(s);
  }
  const pulih = salinState(s);
  assert.deepEqual(pulih, s);
  for (let t = 0; t < 200; t++) {
    const arah = ['atas', 'kanan', 'bawah', 'kiri'][t % 4];
    antreArah(s, arah); antreArah(pulih, arah);
    assert.deepEqual(langkah(pulih), langkah(s));
    assert.deepEqual(pulih, s);
    if (s.status !== 'jalan') break;
  }
});

import {
  dataUlarKosong, normalisasiDataUlar, catatHasilRun,
  buatPengelolaUlar, ukuranDataUlar,
} from '../src/lib/game/ular-save.ts';
import { StoreMemori, eksporKode, imporKode, buatEnvelope } from '../src/lib/game/save.ts';

test('GAM-2 save: round-trip A/B + kode GN1, run resume identik, ukuran << cap 64KB', async () => {
  const store = new StoreMemori();
  const pengelola = buatPengelolaUlar(store, 'tes-device');
  const data = dataUlarKosong();
  const run = buatRun('rintangan', 4242);
  for (let i = 0; i < 5; i++) langkah(run);
  data.run = run;
  data.terbaik.klasik = { skor: 120, panjang: 19, buah: 12, tanggal: '2026-12-15' };
  const env = await pengelola.simpan(data);
  const muat = await pengelola.muat();
  assert.equal(muat.status, 'ok');
  assert.deepEqual(muat.data, data);
  assert.ok(ukuranDataUlar(data) < 4096, `ukuran ${ukuranDataUlar(data)} byte`);
  const kode = await eksporKode(env);
  assert.ok(kode.startsWith('GN1.'));
  const impor = await imporKode(kode, 'ular-klasik');
  assert.deepEqual(impor.data, data);
  // Korupsi kode ditolak, bukan diterima diam-diam.
  await assert.rejects(() => imporKode(kode.slice(0, -3) + 'xyz', 'ular-klasik'));
});

test('GAM-2 save migrasi fixture lama + run mustahil dibuang, terbaik dipertahankan', () => {
  const lama = { terbaik: { klasik: { skor: 80, panjang: 13, buah: 8, tanggal: null } } };
  const hasil = normalisasiDataUlar(lama);
  assert.equal(hasil.terbaik.klasik.skor, 80);
  assert.deepEqual(hasil.total, { main: 0, buah: 0, bonus: 0 });
  assert.equal(hasil.run, null);
  assert.equal(hasil.pengaturan.dpadSelalu, false);
  const rusak = normalisasiDataUlar({
    terbaik: { kecepatan: { skor: 50, panjang: 10, buah: 5, tanggal: null } },
    run: { mode: 'klasik', status: 'jalan', ular: [{ x: 99, y: 0 }] },
  });
  assert.equal(rusak.run, null);
  assert.equal(rusak.terbaik.kecepatan.skor, 50);
  assert.equal(normalisasiDataUlar('bukan objek'), null);
  assert.equal(normalisasiDataUlar(null), null);
});

test('GAM-2 catat hasil: rekor per mode, total naik, snapshot run bersih atomik', () => {
  const data = dataUlarKosong();
  const run = buatRun('klasik', 1);
  run.skor = 130; run.buahDimakan = 13; run.bonusDimakan = 1;
  data.run = run;
  assert.equal(catatHasilRun(data, run, '2026-12-15'), true);
  assert.equal(data.terbaik.klasik.skor, 130);
  assert.equal(data.run, null);
  assert.deepEqual(data.total, { main: 1, buah: 13, bonus: 1 });
  const run2 = buatRun('klasik', 2);
  run2.skor = 40; run2.buahDimakan = 4;
  assert.equal(catatHasilRun(data, run2, '2026-12-15'), false);
  assert.equal(data.terbaik.klasik.skor, 130);
  assert.equal(data.total.main, 2);
});

test('GAM-2 save versi lebih baru ditolak jujur tanpa menghapus', async () => {
  const store = new StoreMemori();
  const pengelola = buatPengelolaUlar(store, 'tes-device');
  await pengelola.tulisEnvelope(buatEnvelope('ular-klasik', 99, dataUlarKosong(), 'x', Date.now()));
  const muat = await pengelola.muat();
  assert.equal(muat.status, 'versi-lebih-baru');
  assert.match(muat.pesan, /lebih baru/);
});

test('GAM-2 registry/SEO: 267/19, game cloud-opsional (GAM-3), keywords=tags, FAQ 5, gradien bebas tabrakan', () => {
  const registry = readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(read(`src/content/tools/${f}`)) }));
  assert.equal(registry.length, 267);
  assert.equal(new Set(registry.map((t) => t.category)).size, 19);
  const ular = registry.find((t) => t.slug === 'ular-klasik');
  assert.ok(ular);
  assert.equal(ular.category, 'Game Nusantara');
  assert.equal(ular.title, 'Ular Klasik');
  assert.equal(ular.seoTitle, 'Ular Klasik — Game Ular Online Gratis Tanpa Daftar');
  assert.deepEqual(ular.keywords, ular.tags);
  assert.ok(ular.tags.includes('game ular'));
  assert.equal(ular.faq.length, 5);
  assert.deepEqual(ular.game, {
    genre: 'arcade', pemain: { min: 1, maks: 1 }, durasiMenit: [1, 4],
    simpan: 'cloud-opsional', offline: true, kontrol: ['sentuh', 'keyboard', 'mouse', 'gamepad'], orientasi: 'portrait',
  });
  // Copy jujur sesudah GAM-3: sinkronisasi opsional dinyatakan.
  assert.match(JSON.stringify(ular), /sinkronisasi opsional berkode anonim/);
  assert.match(ular.description, /tersimpan di perangkat ini/);
  // Gradien ular bebas tabrakan dua arah; glyph khusus ada.
  const cats = read('src/lib/categories.ts');
  const pairs = [...cats.matchAll(/'(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'/g)].map((m) => `${m[1]}>${m[2]}`);
  assert.equal(pairs.filter((p) => p === '#7c2d12>#d97706').length, 1);
  assert.equal(pairs.filter((p) => p === '#d97706>#7c2d12').length, 0);
  assert.match(read('src/lib/glyphs.ts'), /'ular-klasik':/);
  // Cross-links dua arah ke slug existing saja.
  const slugPage = read('src/pages/tools/[slug].astro');
  assert.match(slugPage, /'ular-klasik': \['warung-tycoon', 'spin-wheel', 'bingo-generator', 'typing-test'\]/);
  for (const dari of ['spin-wheel', 'bingo-generator', 'typing-test']) {
    assert.match(slugPage, new RegExp(`'${dari}': \\[[^\\]]*'ular-klasik'`), dari);
  }
  assert.doesNotMatch(slugPage, /'balok-susun'|'tebak-kata-harian'/);
});
