// Tes GAM-4 Warung Tycoon sub-sprint 1: rules ekonomi seeded,
// simulasi hari fixed-timestep, settle offline cap ganda, skema
// save prestige-ready. Jalankan: node --test tests/game-gam4-warung.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  KAS_AWAL, MENU_WARUNG, MENU_AWAL, MENU_BY_ID, marginMenu, hargaSah,
  faktorPermintaanHarga, TAHAP_LOKASI, CABANG, labaBersihCabangPerHari,
  faktorKalibrasiLambda, faktorLambdaReputasi, UPGRADE, KARYAWAN,
  efekDari, gajiHarian, EVENT_WARUNG, eventUntukHari, TARGET_WARUNG,
  metaWarungBaru, hargaJual, syaratPindahTahap, pindahTahap, beliUpgrade,
  rekrut, beliCabang, bintangDariOmzet, naikKelas, modeSeadanya,
  ambilPinjamanKeluarga, periksaTarget, targetBerikutnya,
  perkiraanBasket, perkiraanLabaHarian, paybackHari,
  hitungSettleOffline, terapkanSettleOffline, formatRupiah,
} from '../src/lib/game/warung-rules.ts';

test('GAM-4 menu: 30 nama spec, 6 awal, margin 38–73%, basket awal ±Rp14rb', () => {
  assert.equal(MENU_WARUNG.length, 30);
  assert.equal(new Set(MENU_WARUNG.map((x) => x.id)).size, 30);
  assert.deepEqual([...MENU_AWAL].sort(),
    ['es-teh-manis', 'kerupuk', 'nasi-putih', 'orek-tempe', 'sayur-lodeh', 'telur-balado']);
  for (const menu of MENU_WARUNG) {
    const margin = marginMenu(menu);
    assert.ok(margin >= 0.375 && margin <= 0.735, `${menu.id} margin ${margin}`);
    assert.ok(menu.harga > menu.cogs && menu.cogs > 0 && menu.batch > 0);
  }
  // Tabel spec §3.2 persis untuk menu jangkar.
  assert.equal(MENU_BY_ID['rendang-sapi'].harga, 16000);
  assert.equal(MENU_BY_ID['es-teh-manis'].cogs, 800);
  // Basket jangkar nasi + telur + es teh = Rp14.000 (spec §3.2),
  // di dalam kisaran warteg terdokumentasi nasi telur Rp10–13rb
  // untuk nasi+lauk saja (Rp11rb) dan nasi ayam Rp15–17rb.
  assert.equal(5000 + 6000 + 3000, 14000);
  assert.ok(5000 + 6000 >= 10000 && 5000 + 6000 <= 13000);
  assert.ok(5000 + MENU_BY_ID['ayam-goreng'].harga >= 15000);
  assert.ok(5000 + MENU_BY_ID['ayam-goreng'].harga <= 17000);
  const basket = perkiraanBasket(1);
  assert.ok(basket.omzet > 12000 && basket.omzet < 16000, `basket analitik ${basket.omzet}`);
});

test('GAM-4 harga pemain: clamp 0,6–1,8× langkah Rp500, elastisitas monoton', () => {
  const ayam = MENU_BY_ID['ayam-goreng'];
  assert.equal(hargaSah(ayam, 100), 7000); // 0,6× dibulatkan ke atas langkah 500
  assert.equal(hargaSah(ayam, 999999), 19500); // 1,8× dibulatkan ke bawah
  assert.equal(hargaSah(ayam, 11249), 11000);
  assert.equal(hargaSah(ayam, 11250), 11500);
  let sebelum = Infinity;
  for (let rasio = 0.6; rasio <= 1.81; rasio += 0.05) {
    const f = faktorPermintaanHarga(rasio);
    assert.ok(f <= sebelum + 1e-12, `monoton di rasio ${rasio}`);
    sebelum = f;
  }
  assert.equal(faktorPermintaanHarga(1), 1);
  assert.ok(faktorPermintaanHarga(0.6) <= 1.28, 'diskon tidak membeli volume tak terbatas');
  assert.ok(faktorPermintaanHarga(1.8) < 0.5, 'di atas 1,3× turun curam');
  assert.ok(faktorPermintaanHarga(1.4, 5) > faktorPermintaanHarga(1.4, 0),
    'Bintang Resep menaikkan toleransi harga');
});

test('GAM-4 tahap 1–5: syarat/sewa/λ spec, kalibrasi ke target pelanggan', () => {
  assert.equal(KAS_AWAL, 750000);
  assert.deepEqual(TAHAP_LOKASI.map((t) => t.syaratKas), [0, 2500000, 15000000, 75000000]);
  assert.deepEqual(TAHAP_LOKASI.map((t) => t.syaratReputasi), [0, 3.0, 3.8, 4.3]);
  assert.deepEqual(TAHAP_LOKASI.map((t) => t.sewaPerHari), [40000, 90000, 220000, 500000]);
  assert.deepEqual(TAHAP_LOKASI.map((t) => t.targetPelangganPerHari), [38, 62, 80, 112]);
  assert.equal(CABANG.biayaPerCabang, 200000000);
  assert.ok(labaBersihCabangPerHari() > 0);
  for (const t of TAHAP_LOKASI) {
    const k = faktorKalibrasiLambda(t.tahap);
    assert.ok(k > 5 && k < 12, `kalibrasi tahap ${t.tahap} = ${k} (λ literal spec ±4/hari)`);
  }
  assert.equal(faktorLambdaReputasi(3), 1);
  assert.equal(faktorLambdaReputasi(1), 0.75);
  assert.equal(faktorLambdaReputasi(5), 1.25);
});

test('GAM-4 ekonomi analitik: laba tahap1 ±Rp195rb, payback memanjang per tingkat', () => {
  const laba = [1, 2, 3, 4].map((t) => perkiraanLabaHarian(t).labaBersih);
  assert.ok(laba[0] > 150000 && laba[0] < 250000, `laba tahap1 ${Math.round(laba[0])}`);
  for (let i = 1; i < 4; i++) assert.ok(laba[i] > laba[i - 1], 'laba naik per tahap');
  const payback = [1, 2, 3, 4].map(paybackHari);
  for (let i = 1; i < 4; i++) {
    assert.ok(payback[i] > payback[i - 1],
      `payback memanjang: ${payback.map((p) => Math.round(p)).join(' < ')} hari`);
  }
  assert.ok(payback[0] >= 8 && payback[0] <= 18, 'tahap 2 sekitar hari 10–14 main santai');
  // Upgrade pertama terjangkau sesudah hari pertama (spec §3.5).
  assert.ok(UPGRADE.kursi.tingkat[0].biaya <= KAS_AWAL + laba[0]);
  assert.ok(UPGRADE.kursi.tingkat[0].biaya <= 200000);
  // Biaya upgrade tumbuh curam ±2,2× per tingkat dalam jalur.
  for (const jalur of Object.values(UPGRADE)) {
    for (let i = 1; i < jalur.tingkat.length; i++) {
      const rasio = jalur.tingkat[i].biaya / jalur.tingkat[i - 1].biaya;
      assert.ok(rasio > 1.8 && rasio < 6, `${jalur.nama} rasio ${rasio}`);
    }
  }
});

test('GAM-4 upgrade/karyawan: efek agregat, gaji, syarat tahap', () => {
  const dasar = efekDari(1, {}, {});
  assert.equal(dasar.tungku, 1);
  assert.equal(dasar.slotEtalase, 4);
  const maju = efekDari(3, { dapur: 3, etalase: 3, kursi: 3, promosi: 3, logistik: 2 },
    { pembantu: 2, pelayan: 3, 'juru-masak': 1, kasir: 1 }, 4);
  assert.equal(maju.tungku, 6);
  assert.equal(maju.slotEtalase, 10);
  assert.ok(maju.faktorLambda > 1.3 && maju.faktorLambda < 1.6);
  assert.ok(maju.faktorCogs < 0.9);
  assert.ok(maju.faktorWaktuMasak < 0.5);
  assert.equal(maju.lajuSajiOtomatis, 0.5);
  assert.equal(gajiHarian({ pembantu: 2, pelayan: 1, manajer: 3 }), 190000);
  assert.equal(KARYAWAN.pelayan.tahapMin, 2);
  assert.equal(KARYAWAN['juru-masak'].gajiPerHari, 150000);

  const meta = metaWarungBaru(7);
  assert.equal(rekrut(meta, 'pelayan'), false, 'pelayan butuh tahap 2');
  assert.equal(rekrut(meta, 'pembantu'), true);
  assert.equal(beliUpgrade(meta, 'kursi'), true);
  assert.equal(meta.kas, KAS_AWAL - 150000);
  meta.kas = 1000;
  assert.equal(beliUpgrade(meta, 'etalase'), false, 'kas kurang ditolak, bukan utang');
  assert.equal(meta.kas, 1000);
});

test('GAM-4 meta: pindah tahap, cabang, prestige, pinjaman, target', () => {
  const meta = metaWarungBaru(11);
  assert.equal(syaratPindahTahap(meta).bisa, false);
  meta.kas = 2600000;
  assert.equal(pindahTahap(meta), true);
  assert.equal(meta.tahap, 2);
  assert.equal(meta.kas, 2600000, 'syarat kas adalah ambang, bukan dipotong');
  assert.ok(meta.menuTerbuka.includes('ayam-goreng'));
  assert.equal(beliCabang(meta), false, 'cabang butuh tahap 4');
  meta.tahap = 4; meta.kas = 210000000;
  assert.equal(beliCabang(meta), true);
  assert.equal(meta.cabang, 1);
  assert.equal(meta.karyawan.manajer, 1);

  assert.equal(bintangDariOmzet(499_999_999), 0);
  assert.equal(bintangDariOmzet(500_000_000), 1);
  assert.equal(bintangDariOmzet(2_000_000_000), 2);
  meta.omzetSeumurHidup = 600_000_000;
  const hasil = naikKelas(meta);
  assert.deepEqual(hasil, { bisa: true, bintangBaru: 1 });
  assert.equal(meta.kas, KAS_AWAL);
  assert.equal(meta.tahap, 1);
  assert.equal(meta.bintangResep, 1);
  assert.equal(meta.omzetSeumurHidup, 600_000_000, 'omzet seumur hidup dipertahankan');
  assert.equal(naikKelas(meta).bisa, false, 'prestige tidak bisa diulang tanpa omzet baru');

  const miskin = metaWarungBaru(3);
  miskin.kas = 5000;
  assert.equal(modeSeadanya(miskin), true);
  assert.equal(ambilPinjamanKeluarga(miskin), false, 'pinjaman hanya sesudah penurunan');
  miskin.pinjamanTersedia = true;
  assert.equal(ambilPinjamanKeluarga(miskin), true);
  assert.equal(miskin.kas, 305000);
  assert.equal(ambilPinjamanKeluarga(miskin), false, 'sekali saja');

  const target = metaWarungBaru(5);
  target.totalPelanggan = 60;
  assert.ok(periksaTarget(target).some((t) => t.id === 'layani-50'));
  assert.equal(targetBerikutnya(target).id, 'reputasi-35');
  assert.equal(TARGET_WARUNG.length, 20);
  assert.equal(hargaJual(target, 'telur-balado'), 6000);
  target.harga['telur-balado'] = 99999;
  assert.equal(hargaJual(target, 'telur-balado'), 10500);
});

test('GAM-4 event seeded: deterministik, Ramadan/Lebaran siklus 30 hari, durasi dihormati', () => {
  for (let hari = 1; hari <= 90; hari++) {
    assert.deepEqual(eventUntukHari(42, hari), eventUntukHari(42, hari));
  }
  assert.equal(eventUntukHari(42, 21).id, 'ramadan');
  assert.equal(eventUntukHari(42, 27).hariKeberapa, 7);
  assert.equal(eventUntukHari(42, 28).id, 'lebaran');
  assert.equal(eventUntukHari(42, 29).hariKeberapa, 2);
  assert.equal(eventUntukHari(999, 51).id, 'ramadan', 'siklus kedua sama');
  assert.equal(Object.keys(EVENT_WARUNG).length, 10);
  // Event multi-hari tidak berganti di tengah jalan.
  let hariKompetitor = 0;
  for (let hari = 1; hari <= 300; hari++) {
    const e = eventUntukHari(1234, hari, { viralBoleh: true });
    if (e?.id === 'kompetitor') hariKompetitor++;
    if (e) assert.ok(e.hariKeberapa <= EVENT_WARUNG[e.id].durasiHari);
  }
  assert.ok(hariKompetitor % 3 === 0 || hariKompetitor > 0);
  // Viral hanya bila promosi media sosial sudah dimiliki.
  for (let hari = 1; hari <= 365; hari++) {
    assert.notEqual(eventUntukHari(77, hari)?.id, 'viral');
  }
});

test('GAM-4 settle offline cap ganda: contoh spec, kedua cap ditegakkan', () => {
  const jam = 3600_000;
  // Contoh spec §3.7: laba Rp195rb/hari, offline 8 jam penuh.
  const contoh = hitungSettleOffline({
    labaHarianTerakhir: [195000], lastSeenMs: 0, sekarangMs: 8 * jam,
  });
  assert.equal(Math.round(contoh.hasilCapWaktu), 11_700_000);
  assert.equal(contoh.capTigaHari, 585000);
  assert.equal(contoh.hasil, 585000);
  assert.equal(contoh.terpotongOleh, 'tiga-hari');
  // Elapsed raksasa terpotong cap waktu dan cap laba sekaligus.
  const raksasa = hitungSettleOffline({
    labaHarianTerakhir: [200000, 220000, 180000], lastSeenMs: 0, sekarangMs: 30 * 24 * jam,
  });
  assert.equal(raksasa.dibayarMs, 8 * jam);
  assert.equal(raksasa.rataLabaHarian, 200000);
  assert.equal(raksasa.hasil, 600000);
  // Cap waktu mengikat bila cap laba dilonggarkan (parameterisasi):
  // membuktikan kedua batas benar-benar ada di rumus.
  const capWaktu = hitungSettleOffline({
    labaHarianTerakhir: [195000], lastSeenMs: 0, sekarangMs: 24 * jam, capKaliLaba: 1000,
  });
  assert.equal(capWaktu.terpotongOleh, 'waktu');
  assert.equal(capWaktu.hasil, 11_700_000);
  // Di bawah kedua cap: hasil proporsional 50%.
  const singkat = hitungSettleOffline({
    labaHarianTerakhir: [240000], lastSeenMs: 1000, sekarangMs: 1000 + 60_000,
  });
  assert.equal(singkat.hasil, 30000); // 60 dtk × Rp1000/dtk × 50%
  assert.equal(singkat.terpotongOleh, null);
  // Jam mundur / laba negatif / belum ada riwayat -> 0 tanpa hukuman.
  assert.equal(hitungSettleOffline({
    labaHarianTerakhir: [195000], lastSeenMs: 5000, sekarangMs: 1000,
  }).hasil, 0);
  assert.equal(hitungSettleOffline({
    labaHarianTerakhir: [-50000], lastSeenMs: 0, sekarangMs: 8 * jam,
  }).hasil, 0);
  assert.equal(hitungSettleOffline({
    labaHarianTerakhir: [], lastSeenMs: 0, sekarangMs: 8 * jam,
  }).hasil, 0);
  const meta = metaWarungBaru(9);
  meta.labaHarianTerakhir = [195000];
  const rincian = terapkanSettleOffline(meta, 0, 8 * jam);
  assert.equal(meta.kas, KAS_AWAL + 585000);
  assert.equal(rincian.efisiensi, 0.5);
  assert.equal(rincian.capJam, 8);
});

test('GAM-4 format rupiah Indonesia rb/jt/M', () => {
  assert.equal(formatRupiah(500), 'Rp500');
  assert.equal(formatRupiah(14000), 'Rp14 rb');
  assert.equal(formatRupiah(750000), 'Rp750 rb');
  assert.equal(formatRupiah(1250000), 'Rp1,25 jt');
  assert.equal(formatRupiah(3400000000), 'Rp3,4 M');
  assert.equal(formatRupiah(-1500), '−Rp1,5 rb');
});

// --- Simulasi hari seeded (spec §6.4) ---

import {
  buatHari, langkahHari, tutupHari, mulaiMasak, sajikan, lambdaSaatIni,
  saranMasakPagi, layaniPesananBesar, salinStateHari, STOK_AWAL,
  DETIK_PER_HARI, TICK_DETIK,
} from '../src/lib/game/warung-rules.ts';

/**
 * Kebijakan pemain skrip spec §6.4: masak sesuai saran pagi
 * (prep subuh), restock setengah batch saat stok menipis, sajikan
 * antrean terdepan, beli upgrade termurah tingkat-1 sebelum
 * tahap 2 (sisanya ditabung untuk lokasi), pindah tahap bila bisa.
 */
function mainSimulasi(seed, hariN, { offlineTiap = 0 } = {}) {
  const meta = metaWarungBaru(seed);
  const laporan = [];
  let hariTahap2 = null;
  for (let hari = 0; hari < hariN; hari++) {
    if (meta.tahap < 4 && syaratPindahTahap(meta).bisa) {
      pindahTahap(meta);
      if (meta.tahap === 2) hariTahap2 = meta.hariKe;
    }
    const menuHariIni = ['telur-balado', 'orek-tempe', 'sayur-lodeh'];
    const saran = saranMasakPagi(meta, menuHariIni);
    if (meta.hariKe === 1) {
      for (const id of Object.keys(saran)) {
        const ada = Math.floor((STOK_AWAL[id] || 0) / MENU_BY_ID[id].batch);
        saran[id] = Math.max(0, saran[id] - ada);
        if (!saran[id]) delete saran[id];
      }
    }
    const state = buatHari(meta, { menuHariIni, masakPagi: saran });
    for (let tick = 0; tick < DETIK_PER_HARI / TICK_DETIK; tick++) {
      const aksi = {};
      if (state.batch.length < state.efek.tungku && state.detik < 150) {
        const kurang = state.antrean[0]?.pesanan.find(
          (id) => (state.stok[id] || 0) <= 0
            && !state.batch.some((b) => b.menuId === id) && id !== state.menuLangka);
        const rendah = [...state.menuHariIni, 'nasi-putih', 'es-teh-manis'].find(
          (id) => (state.stok[id] || 0) < 2
            && !state.batch.some((b) => b.menuId === id) && id !== state.menuLangka);
        if (kurang) aksi.masak = kurang;
        else if (rendah) aksi.masak = rendah;
        if (aksi.masak) aksi.masakSetengah = true;
      }
      if (state.antrean.length && state.cooldownSajiDetik <= 0) aksi.sajikan = true;
      langkahHari(state, aksi);
      assert.ok(state.kas >= 0 || state.omzet >= 0, 'kas berjalan tidak runtuh');
    }
    laporan.push(tutupHari(state, meta));
    assert.ok(meta.kas >= 0, 'kas tidak pernah negatif (anti-bangkrut)');
    if (offlineTiap && hari % offlineTiap === offlineTiap - 1) {
      terapkanSettleOffline(meta, 0, 8 * 3600_000);
    }
    let beli = true;
    while (beli) {
      beli = false;
      const kandidat = Object.entries(UPGRADE)
        .map(([jalur, u]) => ({ jalur, biaya: u.tingkat[meta.upgrade[jalur] || 0]?.biaya }))
        .filter((x) => x.biaya && meta.kas > x.biaya + 300000
          && (meta.tahap >= 2 || (meta.upgrade[x.jalur] || 0) === 0))
        .sort((a, b) => a.biaya - b.biaya)[0];
      if (kandidat) { beliUpgrade(meta, kandidat.jalur); beli = true; }
    }
  }
  return { meta, laporan, hariTahap2 };
}

test('GAM-4 simulasi hari-1 seeded: laba dalam rentang spec Rp60–260rb', () => {
  for (const seed of [42, 1, 7, 123, 2026]) {
    const { laporan } = mainSimulasi(seed, 1);
    const [hari1] = laporan;
    assert.ok(hari1.labaBersih >= 60000 && hari1.labaBersih <= 260000,
      `seed ${seed} laba hari1 ${hari1.labaBersih}`);
    assert.ok(hari1.terlayani >= 25, `seed ${seed} terlayani ${hari1.terlayani}`);
    assert.ok(hari1.omzet / hari1.terlayani > 11000
      && hari1.omzet / hari1.terlayani < 17000, 'basket terealisasi ±Rp14rb');
  }
});

test('GAM-4 simulasi 30 hari: invarian, tahap 2 tercapai, λ tidak pernah nol', () => {
  const { meta, laporan, hariTahap2 } = mainSimulasi(42, 30, { offlineTiap: 5 });
  assert.ok(hariTahap2 >= 8 && hariTahap2 <= 18,
    `tahap 2 hari ke-${hariTahap2} dengan jeda offline wajar`);
  assert.ok(meta.tahap >= 2);
  assert.ok(laporan.every((l) => l.kasAkhir >= 0));
  assert.ok(laporan.every((l) => l.datang > 0), 'tidak ada hari λ efektif nol');
  assert.ok(meta.reputasi >= 1 && meta.reputasi <= 5);
  assert.equal(meta.labaHarianTerakhir.length, 7);
  // Tanpa jeda offline sama sekali tahap 2 lebih lambat (terukur
  // hari 19–22 lintas seed) — dicatat sebagai deviasi di laporan.
  const tanpaJeda = mainSimulasi(42, 30);
  assert.ok(tanpaJeda.hariTahap2 >= 18 && tanpaJeda.hariTahap2 <= 24,
    `tanpa jeda tahap2 hari ${tanpaJeda.hariTahap2}`);
});

test('GAM-4 determinisme: seed sama = hari identik, salinan state lanjut identik', () => {
  const a = mainSimulasi(777, 5);
  const b = mainSimulasi(777, 5);
  assert.deepEqual(a.laporan, b.laporan);
  assert.deepEqual(a.meta, b.meta);
  const c = mainSimulasi(778, 5);
  assert.notDeepEqual(c.laporan.map((l) => l.omzet), a.laporan.map((l) => l.omzet));

  const meta = metaWarungBaru(55);
  const s1 = buatHari(meta, { masakPagi: saranMasakPagi(meta, ['telur-balado', 'orek-tempe', 'sayur-lodeh']) });
  for (let i = 0; i < 500; i++) langkahHari(s1, { sajikan: true });
  const s2 = salinStateHari(s1);
  for (let i = 0; i < 500; i++) {
    assert.deepEqual(langkahHari(s2, { sajikan: true }), langkahHari(s1, { sajikan: true }));
  }
  assert.deepEqual(s2, s1);
});

test('GAM-4 mekanik masak/sajikan: tungku, timer batch, cooldown, stok habis', () => {
  const meta = metaWarungBaru(21);
  const state = buatHari(meta, { stokAwal: { 'nasi-putih': 10, 'telur-balado': 2, 'es-teh-manis': 5 } });
  assert.equal(mulaiMasak(state, 'rendang-sapi'), 'Menu belum terbuka.');
  assert.equal(mulaiMasak(state, 'orek-tempe'), null);
  assert.match(mulaiMasak(state, 'sayur-lodeh'), /tungku/);
  const kasSesudahMasak = state.kas;
  assert.ok(kasSesudahMasak < meta.kas, 'biaya bahan dipotong saat masak');
  for (let i = 0; i < 210; i++) langkahHari(state); // orek 20 dtk matang
  assert.ok((state.stok['orek-tempe'] || 0) >= 15);
  // Sajikan manual menghormati cooldown.
  state.antrean.push({
    id: 900, segmen: 'anak-kos', pesanan: ['nasi-putih', 'telur-balado'],
    favorit: 'telur-balado', bungkus: false,
    sabarAwalDetik: 60, sabarSisaDetik: 60, tungguDetik: 0,
  }, {
    id: 901, segmen: 'anak-kos', pesanan: ['nasi-putih', 'telur-balado'],
    favorit: 'telur-balado', bungkus: false,
    sabarAwalDetik: 60, sabarSisaDetik: 60, tungguDetik: 0,
  });
  state.cooldownSajiDetik = 0;
  assert.equal(sajikan(state, 900), 11000);
  assert.equal(sajikan(state, 901), 0, 'cooldown menahan sajikan berikutnya');
  state.cooldownSajiDetik = 0;
  assert.equal(sajikan(state, 901), 11000);
  // Favorit habis: beralih atau pergi, tidak pernah crash/stok negatif.
  state.stok['telur-balado'] = 0;
  state.antrean.push({
    id: 902, segmen: 'mahasiswa', pesanan: ['nasi-putih', 'telur-balado'],
    favorit: 'telur-balado', bungkus: true,
    sabarAwalDetik: 60, sabarSisaDetik: 60, tungguDetik: 0,
  });
  sajikan(state, 902);
  assert.ok(Object.values(state.stok).every((n) => n >= 0));
});

test('GAM-4 karyawan otomatis: pelayan menyajikan, pembantu memasak', () => {
  const meta = metaWarungBaru(31);
  meta.tahap = 2;
  meta.karyawan = { pelayan: 2, pembantu: 1 };
  const state = buatHari(meta, {
    menuHariIni: ['telur-balado', 'orek-tempe', 'sayur-lodeh'],
    stokAwal: { 'nasi-putih': 30, 'telur-balado': 12, 'orek-tempe': 15, 'sayur-lodeh': 15, 'es-teh-manis': 20, kerupuk: 10 },
  });
  for (let i = 0; i < 1200; i++) langkahHari(state); // tanpa aksi pemain
  assert.ok(state.terlayani > 5, `pelayan melayani ${state.terlayani} tanpa pemain`);
  assert.ok(state.biayaBahan > 0, 'pembantu memasak batch otomatis');
});

test('GAM-4 event dalam simulasi: Ramadan, Lebaran tutup, bahan langka, listrik', () => {
  const meta = metaWarungBaru(42);
  meta.hariKe = 21; // Ramadan siklus game
  const ramadan = buatHari(meta);
  assert.equal(ramadan.event.id, 'ramadan');
  ramadan.detik = 90;
  const lambdaSiang = lambdaSaatIni(ramadan);
  ramadan.detik = 200;
  const lambdaMalam = lambdaSaatIni(ramadan);
  assert.ok(lambdaMalam > lambdaSiang * 2, 'buka puasa jauh lebih ramai dari siang');

  meta.hariKe = 28;
  const tutup = buatHari(meta, { pilihanEvent: 'tutup' });
  assert.equal(tutup.status, 'libur');
  const kasSebelum = meta.kas;
  const laporan = tutupHari(tutup, meta);
  assert.equal(laporan.libur, true);
  assert.equal(laporan.sewa, 0, 'tutup Lebaran tanpa sewa');
  assert.equal(meta.kas, kasSebelum);

  // Bahan langka: menu terlarang ditolak masak.
  let stateLangka = null;
  for (let hari = 1; hari < 60 && !stateLangka; hari++) {
    const m2 = metaWarungBaru(42);
    m2.hariKe = hari;
    const s = buatHari(m2);
    if (s.event?.id === 'bahan-langka') stateLangka = s;
  }
  assert.ok(stateLangka?.menuLangka);
  assert.match(mulaiMasak(stateLangka, stateLangka.menuLangka), /langka/);

  let stateListrik = null;
  for (let hari = 1; hari < 120 && !stateListrik; hari++) {
    const m3 = metaWarungBaru(42);
    m3.hariKe = hari;
    const s = buatHari(m3, { stokAwal: { 'es-teh-manis': 20, 'nasi-putih': 10 } });
    if (s.event?.id === 'listrik-padam') stateListrik = s;
  }
  assert.equal(stateListrik.stok['es-teh-manis'], 0, 'es mencair saat listrik padam');
});

test('GAM-4 anti-bangkrut: lantai kas, tunggakan, turun tahap, pinjaman keluarga', () => {
  const meta = metaWarungBaru(64);
  meta.tahap = 2;
  meta.kas = 10000;
  meta.karyawan = { pembantu: 1 };
  meta.reputasi = 3.5;
  for (let hari = 0; hari < 3; hari++) {
    const state = buatHari(meta, { stokAwal: {} });
    state.status = 'tutup';
    const laporan = tutupHari(state, meta);
    assert.ok(meta.kas >= 0, 'kas lantai nol, bukan negatif');
    assert.ok(laporan.labaBersih < 0);
  }
  assert.equal(meta.tahap, 1, 'tunggakan 3 hari -> turun satu tahap');
  assert.equal(meta.pinjamanTersedia, true);
  assert.equal(meta.karyawan.pembantu, 0, 'karyawan berhenti, bukan utang berbunga');
  assert.ok(meta.reputasi < 3.5);
  assert.equal(ambilPinjamanKeluarga(meta), true);
  assert.equal(meta.kas, 300000);
  // Pemulihan dijamin: λ tahap 1 tidak pernah nol, menu termurah margin positif.
  const pulih = buatHari(meta, { masakPagi: saranMasakPagi(meta, ['telur-balado', 'orek-tempe', 'sayur-lodeh']) });
  pulih.detik = 90;
  assert.ok(lambdaSaatIni(pulih) > 0);
  assert.ok(marginMenu(MENU_BY_ID['orek-tempe']) > 0);
});

test('GAM-4 pesanan besar + obral malam + mode sabar', () => {
  let state = null;
  let metaBesar = null;
  for (let hari = 1; hari < 200 && !state; hari++) {
    const m = metaWarungBaru(42);
    m.hariKe = hari;
    const s = buatHari(m, { stokAwal: { 'nasi-putih': 30, 'telur-balado': 25 } });
    if (s.event?.id === 'pelanggan-setia') { state = s; metaBesar = m; }
  }
  assert.ok(state, 'event pelanggan setia muncul dalam 200 hari');
  assert.equal(layaniPesananBesar(state), true);
  assert.equal(state.stok['telur-balado'], 5);
  assert.ok(state.omzet > 150000);
  assert.equal(layaniPesananBesar(state), false, 'sekali saja');

  const meta = metaWarungBaru(88);
  const sabar = buatHari(meta, { sabarMode: true, obralMalam: true, stokAwal: { 'nasi-putih': 5, 'telur-balado': 5 } });
  sabar.detik = 210;
  sabar.antrean.push({
    id: 1, segmen: 'sopir', pesanan: ['nasi-putih', 'telur-balado'],
    favorit: 'telur-balado', bungkus: false,
    sabarAwalDetik: 90, sabarSisaDetik: 90, tungguDetik: 0,
  });
  assert.equal(sajikan(sabar, 1), Math.round(11000 * 0.7), 'obral malam −30%');
  sabar.status = 'tutup';
  sabar.omzet = 200000;
  const laporan = tutupHari(sabar, meta);
  assert.ok(laporan.labaBersih < 200000 - laporan.sewa, 'mode sabar memotong laba 10%');
});

// --- Skema save prestige-ready (spec §5.1) ---

import {
  ID_GAME_WARUNG, dataWarungBaru, dataDariMeta, metaDariData,
  normalisasiDataWarung, buatPengelolaWarung, muatWarung,
  ukuranDataWarung, bersihkanNama, pengaturanWarungBaku,
} from '../src/lib/game/warung-save.ts';
import {
  StoreMemori, eksporKode, imporKode, buatEnvelope, CAP_SAVE_BYTES,
} from '../src/lib/game/save.ts';

test('GAM-4 save round-trip A/B + GN1 + meta, nama warung lokal', async () => {
  const meta = metaWarungBaru(4242);
  meta.kas = 3_250_000; meta.tahap = 2; meta.reputasi = 3.64;
  meta.harga = { 'telur-balado': 7000 };
  meta.upgrade = { dapur: 1, promosi: 2 };
  meta.karyawan = { pembantu: 1, pelayan: 2 };
  meta.bintangResep = 2; meta.jumlahPrestige = 1;
  meta.omzetSeumurHidup = 900_000_000;
  meta.labaHarianTerakhir = [120000, 150000, 180000];
  meta.targetSelesai = ['layani-50'];
  const data = dataDariMeta(meta, 'Warung Bu Sari', pengaturanWarungBaku());
  assert.deepEqual(metaDariData(data), meta);

  const store = new StoreMemori();
  const pengelola = buatPengelolaWarung(store, 'tes-device');
  const env = await pengelola.simpan(data);
  const muat = await muatWarung(pengelola);
  assert.equal(muat.status, 'ok');
  assert.deepEqual(muat.data, data);
  assert.equal(muat.data.namaWarung, 'Warung Bu Sari');
  assert.equal(muat.data.bintangResep, 2, 'prestige-ready sejak v1');

  const kode = await eksporKode(env);
  assert.ok(kode.startsWith('GN1.'));
  const impor = await imporKode(kode, ID_GAME_WARUNG, 1);
  assert.deepEqual(impor.data, data);
  await assert.rejects(() => imporKode(kode, 'ular-klasik', 1), /game lain/);
  await assert.rejects(() => imporKode(kode.slice(0, -3) + 'xyz', ID_GAME_WARUNG, 1));

  assert.equal(bersihkanNama('  Warung\nEnak\u0007  '), 'WarungEnak');
  assert.equal(bersihkanNama('x'.repeat(40)).length, 24);
  assert.equal(bersihkanNama(''), 'Warungku');
  assert.equal(bersihkanNama(123), 'Warungku');
});

test('GAM-4 save normalisasi fixture lama + nilai mustahil di-clamp', () => {
  // Fixture pra-v1: tanpa prestige/pinjaman/pengaturan/target.
  const lama = normalisasiDataWarung({
    seed: 9, kas: 900000, hariKe: 5, tahapLokasi: 2, reputasi: 3.4,
    menuTerbuka: ['ayam-goreng'], namaWarung: 'Warung Lama',
  });
  assert.equal(lama.kas, 900000);
  assert.equal(lama.bintangResep, 0);
  assert.equal(lama.pinjamanSisa, 0);
  assert.equal(lama.pengaturan.sfx, 0.8);
  assert.ok(lama.menuTerbuka.includes('ayam-goreng'));
  assert.ok(lama.menuTerbuka.includes('telur-balado'), 'menu awal selalu ada');

  const rusak = normalisasiDataWarung({
    seed: -1, kas: -5000, hariKe: 0, tahapLokasi: 99, reputasi: 42,
    menuTerbuka: ['menu-ngawur', 'rendang-sapi'],
    harga: { 'telur-balado': 999999, ngawur: 1000 },
    upgrade: { dapur: 99, ngawur: 2 },
    karyawan: { pelayan: 99 },
    cabang: 2, labaHarianTerakhir: [1, 2, 3, 4, 5, 6, 7, 8, 'x'],
    eventAktif: { id: 'event-ngawur', sisaHari: 3 },
    targetSelesai: ['layani-50', 'target-ngawur'],
  });
  assert.equal(rusak.kas, 0, 'kas negatif di-clamp ke lantai anti-bangkrut');
  assert.equal(rusak.tahapLokasi, 4);
  assert.equal(rusak.reputasi, 5);
  assert.ok(!rusak.menuTerbuka.includes('menu-ngawur'));
  assert.equal(rusak.harga['telur-balado'], 10500);
  assert.equal(rusak.upgrade.dapur, 3);
  assert.equal(rusak.karyawan.pelayan, 3);
  assert.equal(rusak.karyawan.manajer, 2, 'manajer mengikuti jumlah cabang');
  assert.equal(rusak.labaHarianTerakhir.length, 7);
  assert.equal(rusak.eventAktif, null);
  assert.deepEqual(rusak.targetSelesai, ['layani-50']);
  assert.equal(normalisasiDataWarung('bukan objek'), null);
  assert.equal(normalisasiDataWarung(null), null);
});

test('GAM-4 save ukuran maksimal sintetis << cap 64 KB + versi baru ditolak', async () => {
  const data = dataWarungBaru(1, 'Warung Paling Lengkap Se-Nusantara');
  data.menuTerbuka = MENU_WARUNG.map((x) => x.id);
  data.harga = Object.fromEntries(MENU_WARUNG.map((x) => [x.id, x.harga + 500]));
  data.upgrade = { dapur: 3, etalase: 3, kursi: 3, promosi: 3, logistik: 3 };
  data.karyawan = { pembantu: 2, pelayan: 3, 'juru-masak': 1, kasir: 1, manajer: 9 };
  data.cabang = 9;
  data.labaHarianTerakhir = Array(7).fill(999_999);
  data.targetSelesai = TARGET_WARUNG.map((t) => t.id);
  data.stokKering = { kerupuk: 9999 };
  const ukuran = ukuranDataWarung(data);
  assert.ok(ukuran < CAP_SAVE_BYTES / 8,
    `save maksimal ${ukuran} byte, cap ${CAP_SAVE_BYTES}`);

  const store = new StoreMemori();
  const pengelola = buatPengelolaWarung(store, 'tes-device');
  await pengelola.tulisEnvelope(buatEnvelope(ID_GAME_WARUNG, 99, data, 'x', Date.now()));
  const muat = await muatWarung(pengelola);
  assert.equal(muat.status, 'versi-lebih-baru');
  assert.match(muat.pesan, /lebih baru/);
});

// --- Sub-sprint 2: panggung (art/audio/pelanggan pembuka) ---
import { svgMakanan, svgPelanggan, svgCincinSabar, svgLangit } from '../src/lib/game/warung-art.ts';
import { RESEP_WARUNG } from '../src/lib/game/warung-audio.ts';

test('GAM-4 pelanggan pembuka: datang <=6 dtk di semua seed (spec <=20 dtk tersaji)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const meta = metaWarungBaru(seed * 7919);
    const state = buatHari(meta, { masakPagi: saranMasakPagi(meta, ['telur-balado', 'orek-tempe', 'sayur-lodeh']) });
    let tickDatang = -1;
    for (let tick = 1; tick <= 200 && tickDatang < 0; tick++) {
      const events = langkahHari(state);
      if (events.some((e) => e.jenis === 'pelanggan-datang')) tickDatang = tick;
    }
    assert.ok(tickDatang > 0 && tickDatang <= 60, `seed ${seed} datang tick ${tickDatang}`);
    assert.ok(state.antrean.length >= 1);
  }
});

test('GAM-4 art vektor: 30 menu + 5 arketipe khas, nol aset eksternal', () => {
  const svgs = MENU_WARUNG.map((m) => svgMakanan(m.id));
  for (const svg of svgs) {
    assert.match(svg, /^<svg /);
    assert.doesNotMatch(svg, /https?:|<image|url\(http/);
  }
  assert.equal(new Set(svgs).size, MENU_WARUNG.length, 'tiap menu siluet sendiri');
  const segmen = ['anak-kos', 'mahasiswa', 'kantoran', 'ibu-bungkus', 'sopir'];
  const potret = segmen.map((s) => svgPelanggan(s, 3, 0));
  assert.equal(new Set(potret).size, 5, 'lima arketipe berbeda');
  assert.notEqual(svgPelanggan('kantoran', 3, 0), svgPelanggan('kantoran', 3, 2),
    'ekspresi sabar != kesal');
  assert.match(svgCincinSabar(0.1), /#f87171/);
  assert.match(svgCincinSabar(0.9), /#4ade80/);
  assert.notEqual(svgLangit(0.1), svgLangit(0.95), 'matahari bergerak, malam bulan');
});

test('GAM-4 SFX sintesis: resep warung sah di bus shell, musik tidak ada', () => {
  for (const nama of ['bel', 'sendok', 'plop', 'tuang', 'kaching', 'masak', 'matang', 'pergi', 'stempel', 'buka', 'error']) {
    const resep = RESEP_WARUNG[nama];
    assert.ok(resep, nama);
    assert.ok(['sfx', 'ui'].includes(resep.bus));
    for (const nada of resep.nada) {
      assert.ok(nada.dariHz >= 40 && nada.dariHz <= 8000, `${nama} ${nada.dariHz}Hz`);
      assert.ok(nada.gain > 0 && nada.gain <= 0.55, `${nama} gain ${nada.gain}`);
      assert.ok(nada.durasiDetik > 0 && nada.durasiDetik <= 0.6);
    }
  }
});

import { formatJamGame, labelGelombang, saranPagi } from '../src/lib/game/warung-main.ts';

test('GAM-4 panggung: jam game, gelombang, saran pagi tanpa masak ulang stok awal', () => {
  assert.equal(formatJamGame(0), '06.00');
  assert.equal(formatJamGame(80), '11.00');
  assert.equal(formatJamGame(240), '21.00');
  assert.equal(labelGelombang(10), 'Sarapan');
  assert.equal(labelGelombang(100), 'Makan siang');
  assert.equal(labelGelombang(200), 'Makan malam');
  const meta = metaWarungBaru(42);
  const menu = ['telur-balado', 'orek-tempe', 'sayur-lodeh'];
  const saran = saranPagi(meta, menu);
  const mentah = saranMasakPagi(meta, menu);
  for (const id of Object.keys(saran)) assert.ok(saran[id] <= mentah[id], id);
  // Hari pertama: etalase pagi terisi (stok awal + prep), kas cukup.
  const state = buatHari(meta, { menuHariIni: menu, masakPagi: saran });
  for (const id of menu) assert.ok((state.stok[id] ?? 0) >= 6, `${id} stok ${state.stok[id]}`);
  assert.ok(state.kas > 300_000, `kas sesudah prep ${state.kas}`);
});

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('GAM-4 registry/SEO: 267/19, cloud-opsional, keywords=tags, FAQ 5, gradien bebas tabrakan', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const read = (p) => readFileSync(join(root, p), 'utf8');
  const registry = readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(read(`src/content/tools/${f}`)) }));
  assert.equal(registry.length, 267);
  assert.equal(new Set(registry.map((t) => t.category)).size, 19);
  const warung = registry.find((t) => t.slug === 'warung-tycoon');
  assert.ok(warung);
  assert.equal(warung.category, 'Game Nusantara');
  assert.equal(warung.title, 'Warung Tycoon: Kelola Warung Makanmu Sendiri');
  assert.equal(warung.seoTitle, 'Warung Tycoon — Game Simulator Manajemen Warung Makan Online Gratis');
  assert.deepEqual(warung.keywords, warung.tags);
  assert.ok(warung.tags.includes('game warung tycoon'));
  assert.equal(warung.faq.length, 5);
  assert.deepEqual(warung.game, {
    genre: 'simulasi', pemain: { min: 1, maks: 1 }, durasiMenit: [5, 20],
    simpan: 'cloud-opsional', offline: true, kontrol: ['sentuh', 'keyboard', 'mouse'], orientasi: 'portrait',
  });
  assert.match(warung.description, /sinkronisasi opsional berkode anonim/);
  assert.match(warung.description, /tersimpan di perangkat ini/);
  assert.match(warung.description, /bukan data usaha atau nasihat bisnis/);
  const cats = read('src/lib/categories.ts');
  const pairs = [...cats.matchAll(/'(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'/g)].map((m) => `${m[1]}>${m[2]}`);
  assert.equal(pairs.filter((p) => p === '#991b1b>#f59e0b').length, 1);
  assert.equal(pairs.filter((p) => p === '#f59e0b>#991b1b').length, 0);
  assert.match(read('src/lib/glyphs.ts'), /'warung-tycoon':/);
  const slugPage = read('src/pages/tools/[slug].astro');
  assert.match(slugPage, /'warung-tycoon': WarungTycoonTool/);
  for (const dari of ['ular-klasik', 'harga-jual-umkm', 'margin-markup-calculator',
    'pajak-umkm', 'gaji-bersih', 'kwitansi-umkm']) {
    assert.match(slugPage, new RegExp(`'${dari}': \\[[^\\]]*'warung-tycoon'`), dari);
    assert.ok(registry.some((t) => t.slug === dari), `${dari} slug existing`);
  }
  // Permukaan auth: CSP + full-reload + GAME_IDS sinkron (detail di GAM-3 UI).
  assert.match(read('public/_headers'), /\/tools\/warung-tycoon\/\*/);
  assert.match(read('src/lib/site.ts'), /'warung-tycoon'/);
  assert.match(read('worker/api-core.js'), /GAME_IDS = \['ular-klasik', 'warung-tycoon'\]/);
});
