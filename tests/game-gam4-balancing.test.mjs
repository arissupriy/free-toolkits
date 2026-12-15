// Tes GAM-4 sub-sprint 4: playtest balancing skrip seeded
// (spec §6.4 diperluas): 4 kebijakan pemain (kasual, optimizer,
// harga-mahal, idle-berat) × 3 seed × 45 hari game + lari
// panjang prestige. Mengukur pacing tahap, laba per tahap vs
// target spec (§3.3 tahap 1 ±Rp195rb, §3.8 pacing), payback
// memanjang, kontribusi offline, dan ETA prestige. Angka
// terukur dicatat di komentar tiap asersi; rentang asersi
// longgar terhadap varians seed tetapi ketat terhadap regresi
// ekonomi (harga mahal dominan, tahap 4 negatif, waste prep).
// Jalankan: node --test tests/game-gam4-balancing.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MENU_BY_ID, UPGRADE, KARYAWAN, STOK_AWAL, DETIK_PER_HARI, TICK_DETIK,
  metaWarungBaru, buatHari, langkahHari, tutupHari, saranMasakPagi,
  syaratPindahTahap, pindahTahap, beliUpgrade, rekrut, hargaSah,
  terapkanSettleOffline, efekDari, perkiraanLabaHarian, paybackHari,
  bintangDariOmzet, layaniPesananBesar, CABANG, labaBersihCabangPerHari,
} from '../src/lib/game/warung-rules.ts';

function menuHariIni(meta) {
  const slot = efekDari(meta.tahap, meta.upgrade, meta.karyawan, meta.bintangResep).slotEtalase;
  return meta.menuTerbuka
    .filter((id) => ['lauk', 'sayur'].includes(MENU_BY_ID[id].kategori))
    .sort((a, b) => MENU_BY_ID[b].harga * MENU_BY_ID[b].bobot
      - MENU_BY_ID[a].harga * MENU_BY_ID[a].bobot)
    .slice(0, slot);
}

/**
 * Kebijakan pemain skrip. Semua kebijakan memakai saran prep
 * pagi + restock ½ batch + menu etalase sama; yang berbeda:
 * rasio harga, kecepatan sajikan manual, belanja upgrade,
 * rekrut, dan cadence settle offline (sesi kembali 8 jam).
 */
function main(seed, hariN, pol) {
  const meta = metaWarungBaru(seed);
  const lap = [];
  const tahapHari = { 1: 1 };
  let offlineTotal = 0;
  let hariPrestigeSiap = null;
  for (let d = 0; d < hariN; d++) {
    while (meta.tahap < 4 && syaratPindahTahap(meta).bisa) {
      pindahTahap(meta);
      tahapHari[meta.tahap] = meta.hariKe;
    }
    if (hariPrestigeSiap === null && meta.tahap >= 4
      && bintangDariOmzet(meta.omzetSeumurHidup) >= 1) {
      hariPrestigeSiap = meta.hariKe;
    }
    for (const id of meta.menuTerbuka) {
      const h = hargaSah(MENU_BY_ID[id], MENU_BY_ID[id].harga * pol.hargaRasio);
      if (h !== MENU_BY_ID[id].harga) meta.harga[id] = h;
      else delete meta.harga[id];
    }
    const menu = menuHariIni(meta);
    const saran = saranMasakPagi(meta, menu);
    if (meta.hariKe === 1 && meta.totalOmzet === 0) {
      for (const id of Object.keys(saran)) {
        const ada = Math.floor((STOK_AWAL[id] || 0) / MENU_BY_ID[id].batch);
        saran[id] = Math.max(0, saran[id] - ada);
        if (!saran[id]) delete saran[id];
      }
    }
    if (pol.prepSkala !== 1) {
      for (const id of Object.keys(saran)) saran[id] *= pol.prepSkala;
    }
    const state = buatHari(meta, {
      menuHariIni: menu, masakPagi: saran, obralMalam: pol.obral,
    });
    for (let tick = 0; tick < DETIK_PER_HARI / TICK_DETIK; tick++) {
      const aksi = {};
      if (state.batch.length < state.efek.tungku && state.detik < pol.restockSampai) {
        const kurang = state.antrean[0]?.pesanan.find((id) => (state.stok[id] || 0) <= 0
          && !state.batch.some((b) => b.menuId === id) && id !== state.menuLangka);
        const rendah = [...state.menuHariIni, 'nasi-putih', 'es-teh-manis'].find(
          (id) => (state.stok[id] || 0) < pol.restockAmbang
            && !state.batch.some((b) => b.menuId === id) && id !== state.menuLangka);
        if (kurang) aksi.masak = kurang;
        else if (rendah) aksi.masak = rendah;
        if (aksi.masak) aksi.masakSetengah = pol.setengah;
      }
      if (state.antrean.length && state.cooldownSajiDetik <= 0
        && tick % pol.serveEvery === 0) aksi.sajikan = true;
      langkahHari(state, aksi);
      if (state.pesananBesarTersedia) layaniPesananBesar(state);
    }
    lap.push({ ...tutupHari(state, meta), tahapSaat: state.tahap });
    assert.ok(meta.kas >= 0, 'kas tidak pernah negatif');
    assert.ok(meta.reputasi >= 1 && meta.reputasi <= 5);
    if (pol.offlineTiap && (d + 1) % pol.offlineTiap === 0) {
      offlineTotal += terapkanSettleOffline(meta, 0, 8 * 3600_000).hasil;
    }
    let lagi = true;
    while (lagi) {
      lagi = false;
      const kandidat = Object.entries(UPGRADE)
        .map(([jalur, u]) => ({
          jalur, biaya: u.tingkat[meta.upgrade[jalur] || 0]?.biaya,
        }))
        .filter((x) => x.biaya && meta.kas > x.biaya + pol.cadangan)
        .sort((a, b) => a.biaya - b.biaya)[0];
      if (kandidat) { beliUpgrade(meta, kandidat.jalur); lagi = true; }
    }
    if (pol.rekrut) {
      const rata = meta.labaHarianTerakhir.slice(-3);
      const rataLaba = rata.length
        ? rata.reduce((s, n) => s + n, 0) / rata.length : 0;
      for (const peran of ['pembantu', 'pelayan', 'juru-masak', 'kasir']) {
        const def = KARYAWAN[peran];
        const kini = meta.karyawan[peran] || 0;
        const gajiKini = Object.entries(meta.karyawan)
          .reduce((s, [p, n]) => s + (p === 'manajer' ? 0 : n * KARYAWAN[p].gajiPerHari), 0);
        if (meta.tahap >= def.tahapMin && kini < def.maks
          && gajiKini + def.gajiPerHari < rataLaba * 0.4 && meta.kas > 500_000) {
          rekrut(meta, peran);
        }
      }
    }
  }
  return { meta, lap, tahapHari, offlineTotal, hariPrestigeSiap };
}

const POL = {
  // Harga acuan, beli upgrade termurah, rekrut wajar, kembali
  // tiap 3 hari game (sesi offline penuh cap).
  kasual: {
    hargaRasio: 1.0, serveEvery: 3, restockAmbang: 2, restockSampai: 150,
    setengah: true, prepSkala: 1.0, obral: false, cadangan: 400_000,
    rekrut: true, offlineTiap: 3,
  },
  // Harga +20%, sajikan secepat cooldown, belanja agresif.
  optimizer: {
    hargaRasio: 1.2, serveEvery: 1, restockAmbang: 4, restockSampai: 185,
    setengah: true, prepSkala: 1.05, obral: true, cadangan: 150_000,
    rekrut: true, offlineTiap: 2,
  },
  // Harga maksimum 1,8×: tidak boleh dominan (spec §3.2).
  'harga-mahal': {
    hargaRasio: 1.8, serveEvery: 1, restockAmbang: 2, restockSampai: 150,
    setengah: true, prepSkala: 0.7, obral: false, cadangan: 400_000,
    rekrut: false, offlineTiap: 3,
  },
  // Jarang melayani manual, settle offline tiap hari game.
  'idle-berat': {
    hargaRasio: 1.05, serveEvery: 8, restockAmbang: 1, restockSampai: 120,
    setengah: false, prepSkala: 0.85, obral: true, cadangan: 400_000,
    rekrut: true, offlineTiap: 1,
  },
};
const SEEDS = [42, 7, 123];
const median = (a) => {
  const s = a.filter((x) => x != null).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};
const labaTahap = (runs, t) => {
  const semua = runs.flatMap((r) => r.lap
    .filter((l) => l.tahapSaat === t && !l.libur).map((l) => l.labaBersih));
  return semua.length ? semua.reduce((s, n) => s + n, 0) / semua.length : null;
};

// Lari sekali, dipakai semua asersi (deterministik seeded).
const RUNS = Object.fromEntries(
  Object.entries(POL).map(([nama, pol]) => [nama, SEEDS.map((s) => main(s, 45, pol))]),
);

test('GAM-4 balancing hari-1 & laba tahap 1 vs target spec ±Rp195rb', () => {
  // Terukur: hari-1 kasual Rp181–249rb (5 seed), laba tahap 1
  // berkelanjutan ±Rp145rb (termasuk gaji pembantu + event;
  // tanpa pembantu ±Rp217rb). Analitik profil Rp193rb.
  for (const r of RUNS.kasual) {
    assert.ok(r.lap[0].labaBersih >= 60_000 && r.lap[0].labaBersih <= 320_000,
      `hari1 ${r.lap[0].labaBersih}`);
    assert.ok(r.lap[0].terlayani >= 25);
  }
  const t1 = labaTahap(RUNS.kasual, 1);
  assert.ok(t1 > 90_000 && t1 < 260_000, `laba t1 kasual ${Math.round(t1)}`);
  const analitik = perkiraanLabaHarian(1).labaBersih;
  assert.ok(analitik > 150_000 && analitik < 250_000, `analitik t1 ${Math.round(analitik)}`);
  // Laba naik per tahap: terealisasi kasual t2 > t1; analitik
  // profil tipikal naik di semua tahap (193<381<561<865 rb).
  assert.ok(labaTahap(RUNS.kasual, 2) > t1, 'laba t2 > t1');
  const analitikSemua = [1, 2, 3, 4].map((t) => perkiraanLabaHarian(t).labaBersih);
  for (let i = 1; i < 4; i++) assert.ok(analitikSemua[i] > analitikSemua[i - 1]);
});

test('GAM-4 balancing pacing tahap & payback memanjang', () => {
  // Terukur 60 hari/5 seed: kasual beli-semua+rekrut tahap 2
  // hari 25–29; idle-berat hari 13–19 (offline harian);
  // kebijakan terarah tingkat-1 tanpa rekrut hari 10–13
  // (target spec hari 10–14 / ±1 jam). Payback analitik
  // 13,0 < 39,3 < 133,8 < 231,3 hari; cabang ±174 hari.
  const t2Kasual = median(RUNS.kasual.map((r) => r.tahapHari[2]));
  const t2Idle = median(RUNS['idle-berat'].map((r) => r.tahapHari[2]));
  assert.ok(t2Kasual >= 15 && t2Kasual <= 40, `tahap2 kasual hari ${t2Kasual}`);
  assert.ok(t2Idle < t2Kasual, `idle tahap2 ${t2Idle} < kasual ${t2Kasual}`);
  const payback = [1, 2, 3, 4].map(paybackHari);
  for (let i = 1; i < 4; i++) assert.ok(payback[i] > payback[i - 1]);
  const paybackCabang = CABANG.biayaPerCabang / labaBersihCabangPerHari();
  assert.ok(paybackCabang > 120 && paybackCabang < 220,
    `payback cabang ${Math.round(paybackCabang)} hari`);
});

test('GAM-4 balancing harga: mahal tidak dominan, optimizer tidak meledak', () => {
  // Sebelum tuning harga 1,8× adalah strategi terbaik (kas 60
  // hari Rp60jt vs kasual Rp6jt). Sesudah tuning: harga-mahal
  // reputasi runtuh ±1,8, tahap 2 tidak tercapai 60 hari;
  // optimizer 1,2× hanya sedikit di atas kasual.
  const kasKasual = median(RUNS.kasual.map((r) => r.meta.kas));
  const kasMahal = median(RUNS['harga-mahal'].map((r) => r.meta.kas));
  const kasOptimizer = median(RUNS.optimizer.map((r) => r.meta.kas));
  assert.ok(kasMahal < kasKasual, `mahal ${kasMahal} < kasual ${kasKasual}`);
  assert.ok(median(RUNS['harga-mahal'].map((r) => r.meta.reputasi)) < 3,
    'reputasi harga-mahal runtuh');
  assert.ok(kasOptimizer < kasKasual * 2.5,
    `optimizer ${kasOptimizer} tidak dominan atas kasual ${kasKasual}`);
});

test('GAM-4 balancing offline: kontribusi terukur per cadence sesi', () => {
  // Cap ≤3× laba harian per sesi: kembali tiap 3 hari game =
  // ±50% total pemasukan; tiap hari = ±74% (idle memang
  // ditopang offline, dinyatakan terbuka di sambutan).
  const share = (runs) => median(runs.map((r) => {
    const laba = r.lap.reduce((s, l) => s + l.labaBersih, 0);
    return r.offlineTotal / Math.max(1, laba + r.offlineTotal);
  }));
  const shareKasual = share(RUNS.kasual);
  const shareIdle = share(RUNS['idle-berat']);
  assert.ok(shareKasual > 0.3 && shareKasual < 0.7, `share kasual ${shareKasual}`);
  assert.ok(shareIdle > shareKasual, `share idle ${shareIdle} > kasual`);
});

test('GAM-4 balancing tahap 4 sehat: laba positif, waste prep terkendali', () => {
  // Profil maks tahap 4 (semua upgrade/karyawan, reputasi 5):
  // sebelum tuning laba −Rp246rb/hari + waste ±304 porsi;
  // sesudah tuning laba ±Rp1,47jt/hari, waste ±80 porsi.
  const laps = [];
  for (let d = 0; d < 7; d++) {
    const meta = metaWarungBaru(42 + d * 131);
    meta.tahap = 4; meta.reputasi = 5; meta.hariKe = 100 + d;
    meta.kas = 90_000_000;
    meta.menuTerbuka = Object.keys(MENU_BY_ID);
    meta.upgrade = { dapur: 3, etalase: 3, kursi: 3, promosi: 3, logistik: 3 };
    meta.karyawan = { pembantu: 2, pelayan: 3, 'juru-masak': 1, kasir: 1 };
    const menu = menuHariIni(meta);
    const state = buatHari(meta, { menuHariIni: menu, masakPagi: saranMasakPagi(meta, menu) });
    for (let tick = 0; tick < DETIK_PER_HARI / TICK_DETIK; tick++) {
      langkahHari(state, state.antrean.length && state.cooldownSajiDetik <= 0
        ? { sajikan: true } : {});
    }
    laps.push(tutupHari(state, meta));
  }
  const rata = (k) => laps.reduce((s, l) => s + l[k], 0) / laps.length;
  assert.ok(rata('labaBersih') > 300_000, `laba t4 ${Math.round(rata('labaBersih'))}`);
  assert.ok(rata('terbuangPorsi') < 160, `waste t4 ${Math.round(rata('terbuangPorsi'))} porsi`);
  assert.ok(rata('terlayani') / rata('datang') > 0.7, 'tingkat terlayani t4');
});

test('GAM-4 balancing prestige ETA: hari ±160 kasual, ×2 membuka target spec', () => {
  // Terukur seed 42/7: tahap 4 hari ±100, prestige siap
  // (tahap 4 + omzet ≥Rp500jt) hari ±160 = 10,7 jam @×1,
  // 5,4 jam @×2 sejak hari ke-3. Target spec 6–10 jam
  // tercapai pada campuran ×1 awal + ×2 progresi.
  const r = main(42, 175, POL.kasual);
  assert.ok(r.tahapHari[4] >= 70 && r.tahapHari[4] <= 140,
    `tahap4 hari ${r.tahapHari[4]}`);
  assert.ok(r.hariPrestigeSiap >= 120 && r.hariPrestigeSiap <= 210,
    `prestige siap hari ${r.hariPrestigeSiap}`);
  const jam1x = (r.hariPrestigeSiap * DETIK_PER_HARI) / 3600;
  const jam2x = ((2 * DETIK_PER_HARI
    + Math.max(0, r.hariPrestigeSiap - 2) * DETIK_PER_HARI / 2) / 3600);
  assert.ok(jam1x > 8 && jam1x < 14, `prestige ${jam1x.toFixed(1)} jam @x1`);
  assert.ok(jam2x > 4 && jam2x < 8, `prestige ${jam2x.toFixed(1)} jam @x2`);
});
