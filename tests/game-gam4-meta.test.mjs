// Tes GAM-4 sub-sprint 3: lapisan meta Warung Tycoon — validasi
// pembelian harga/upgrade/rekrut/lokasi/cabang (kas tidak pernah
// negatif), pratinjau elastisitas, balik modal jujur, progres 20
// target, sambutan offline cap ganda dinyatakan terbuka, filter
// nama kartu skor. Jalankan: node --test tests/game-gam4-meta.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  UPGRADE, KARYAWAN, TARGET_WARUNG, metaWarungBaru, hargaJual,
} from '../src/lib/game/warung-rules.ts';
import {
  aturHarga, pratinjauHarga, daftarHarga, infoUpgrade, beliUpgradeMeta,
  tambahanLabaHarianUpgrade, infoKaryawan, rekrutMeta, daftarTahap,
  pindahTahapMeta, beliCabangMeta, daftarTarget, sambutanOffline,
  formatDurasiPergi, namaUntukKartu, ringkasanKartu,
} from '../src/lib/game/warung-meta.ts';

test('GAM-4 meta harga: atur per menu, clamp, override ramping, menu terkunci ditolak', () => {
  const meta = metaWarungBaru(42);
  assert.equal(aturHarga(meta, 'telur-balado', 7500).ok, true);
  assert.equal(hargaJual(meta, 'telur-balado'), 7500);
  assert.equal(meta.harga['telur-balado'], 7500);
  // Di luar rentang 0,6–1,8× di-clamp langkah Rp500, bukan ditolak diam-diam.
  aturHarga(meta, 'telur-balado', 999999);
  assert.equal(hargaJual(meta, 'telur-balado'), 10500);
  aturHarga(meta, 'telur-balado', 1);
  assert.equal(hargaJual(meta, 'telur-balado'), 4000); // 0,6x6000=3600 -> langkah 500 ke atas
  // Kembali ke acuan menghapus override.
  aturHarga(meta, 'telur-balado', 6000);
  assert.equal('telur-balado' in meta.harga, false);
  // Menu belum terbuka + id asing ditolak beralasan.
  const terkunci = aturHarga(meta, 'rendang-sapi', 16000);
  assert.equal(terkunci.ok, false);
  assert.match(terkunci.pesan, /belum terbuka/);
  assert.equal(aturHarga(meta, 'tidak-ada', 1000).ok, false);
  assert.equal(aturHarga(meta, 'telur-balado', NaN).ok, false);
});

test('GAM-4 meta harga: pratinjau elastisitas + margin jujur', () => {
  const acuan = pratinjauHarga('ayam-goreng', 11000);
  assert.equal(acuan.faktorPermintaan, 1);
  assert.ok(Math.abs(acuan.margin - (11000 - 6500) / 11000) < 1e-9);
  const mahal = pratinjauHarga('ayam-goreng', 16500); // 1,5×
  assert.ok(mahal.faktorPermintaan < 0.65, `1,5x -> ${mahal.faktorPermintaan}`);
  assert.match(mahal.label, /turun curam/);
  const diskon = pratinjauHarga('ayam-goreng', 7000); // ~0,64×
  assert.ok(diskon.faktorPermintaan > 1 && diskon.faktorPermintaan <= 1.28);
  assert.match(diskon.label, /dibatasi antrean/);
  assert.equal(pratinjauHarga('tidak-ada', 1000), null);
  const meta = metaWarungBaru(1);
  assert.equal(daftarHarga(meta).length, meta.menuTerbuka.length);
});

test('GAM-4 meta upgrade: 5 jalur x3, kas tidak pernah negatif, alasan jelas', () => {
  assert.deepEqual(Object.keys(UPGRADE).sort(),
    ['dapur', 'etalase', 'kursi', 'logistik', 'promosi']);
  const meta = metaWarungBaru(7); // kas Rp750 rb
  // Kursi plastik Rp150 rb terjangkau hari pertama (spec §3.5).
  const beli = beliUpgradeMeta(meta, 'kursi');
  assert.equal(beli.ok, true);
  assert.equal(meta.kas, 600000);
  assert.equal(meta.upgrade.kursi, 1);
  // Tingkat berikutnya Rp700 rb > kas: ditolak, kas utuh.
  const tolak = beliUpgradeMeta(meta, 'kursi');
  assert.equal(tolak.ok, false);
  assert.match(tolak.pesan, /Kas tidak cukup/);
  assert.equal(meta.kas, 600000);
  assert.equal(meta.upgrade.kursi, 1);
  // Beli semua sampai maks dengan kas besar: berhenti di tingkat 3.
  meta.kas = 1_000_000_000;
  for (const jalur of Object.keys(UPGRADE)) {
    while ((meta.upgrade[jalur] ?? 0) < 3) assert.equal(beliUpgradeMeta(meta, jalur).ok, true, jalur);
    const info = infoUpgrade(meta, jalur);
    assert.equal(info.maks, true);
    assert.equal(info.berikut, null);
    assert.equal(beliUpgradeMeta(meta, jalur).ok, false);
  }
  assert.ok(meta.kas >= 0);
});

test('GAM-4 meta upgrade: balik modal hanya untuk efek terhitung, berlabel perkiraan', () => {
  const meta = metaWarungBaru(7);
  for (const jalur of ['promosi', 'logistik']) {
    const tambahan = tambahanLabaHarianUpgrade(meta, jalur);
    assert.ok(tambahan > 0, `${jalur} tambahan ${tambahan}`);
    assert.match(infoUpgrade(meta, jalur).balikModal, /Perkiraan kasar balik modal/);
    assert.match(infoUpgrade(meta, jalur).balikModal, /bukan janji/);
  }
  for (const jalur of ['dapur', 'etalase', 'kursi']) {
    assert.equal(tambahanLabaHarianUpgrade(meta, jalur), null, jalur);
    assert.match(infoUpgrade(meta, jalur).balikModal, /kapasitas/);
  }
});

test('GAM-4 meta rekrut: 5 peran, syarat tahap + maks ditegakkan', () => {
  assert.deepEqual(Object.keys(KARYAWAN).sort(),
    ['juru-masak', 'kasir', 'manajer', 'pelayan', 'pembantu']);
  const meta = metaWarungBaru(7);
  assert.equal(rekrutMeta(meta, 'pembantu').ok, true);
  assert.equal(rekrutMeta(meta, 'pembantu').ok, true);
  const penuh = rekrutMeta(meta, 'pembantu'); // maks 2
  assert.equal(penuh.ok, false);
  assert.match(penuh.pesan, /maksimum/);
  // Pelayan butuh tahap 2, juru masak/kasir tahap 3, manajer cabang.
  assert.match(rekrutMeta(meta, 'pelayan').pesan, /tahap 2/);
  assert.match(rekrutMeta(meta, 'juru-masak').pesan, /tahap 3/);
  assert.match(rekrutMeta(meta, 'kasir').pesan, /tahap 3/);
  assert.match(rekrutMeta(meta, 'manajer').pesan, /cabang/);
  assert.equal(infoKaryawan(meta, 'pembantu').jumlah, 2);
  meta.tahap = 3;
  assert.equal(rekrutMeta(meta, 'pelayan').ok, true);
  assert.equal(rekrutMeta(meta, 'juru-masak').ok, true);
  assert.equal(rekrutMeta(meta, 'juru-masak').ok, false); // maks 1
});

test('GAM-4 meta lokasi: 5 tahap gerobak->cabang, syarat + cabang tervalidasi', () => {
  const meta = metaWarungBaru(7);
  const daftar = daftarTahap(meta);
  assert.equal(daftar.length, 5);
  assert.equal(daftar[0].status, 'kini');
  assert.equal(daftar[1].status, 'berikut');
  assert.equal(daftar[4].status, 'cabang');
  assert.equal(daftar[1].bisaPindah, false); // kas Rp750 rb < Rp2,5 jt
  assert.equal(pindahTahapMeta(meta).ok, false);
  assert.equal(meta.tahap, 1);
  meta.kas = 2_500_000; meta.reputasi = 3.0;
  assert.equal(daftarTahap(meta)[1].bisaPindah, true);
  assert.equal(pindahTahapMeta(meta).ok, true);
  assert.equal(meta.tahap, 2);
  // Cabang: butuh tahap 4 + Rp200 jt, kas tidak negatif.
  assert.equal(beliCabangMeta(meta).ok, false);
  meta.tahap = 4; meta.kas = 199_000_000;
  assert.equal(beliCabangMeta(meta).ok, false);
  assert.equal(meta.kas, 199_000_000);
  meta.kas = 450_000_000;
  assert.equal(beliCabangMeta(meta).ok, true);
  assert.equal(meta.cabang, 1);
  assert.equal(meta.karyawan.manajer, 1);
  assert.equal(meta.kas, 250_000_000);
  assert.match(daftarTahap(meta)[4].alasan, /laba bersih pasif/);
});

test('GAM-4 meta target: 20 target dengan progres terbaca', () => {
  const meta = metaWarungBaru(7);
  meta.totalPelanggan = 25;
  const daftar = daftarTarget(meta);
  assert.equal(daftar.length, 20);
  assert.equal(TARGET_WARUNG.length, 20);
  assert.equal(daftar[0].persen, 50);
  assert.equal(daftar[0].selesai, false);
  assert.equal(daftar[0].teksKini, '25 / 50');
  meta.totalPelanggan = 5000;
  meta.targetSelesai = ['layani-50'];
  const sesudah = daftarTarget(meta);
  assert.equal(sesudah.find((t) => t.id === 'layani-5000').selesai, true);
  assert.ok(sesudah.every((t) => t.persen >= 0 && t.persen <= 100));
});

test('GAM-4 sambutan offline: cap ganda, cap pengikat dinyatakan, ambang tampil', () => {
  const meta = metaWarungBaru(7);
  meta.labaHarianTerakhir = [180000, 200000, 190000]; // rata Rp190 rb
  const t0 = 1_700_000_000_000;
  // Pergi 2 jam: hasil cap waktu jauh di atas cap 3x -> tiga-hari mengikat.
  const duaJam = sambutanOffline(meta, t0, t0 + 2 * 3600_000);
  assert.equal(duaJam.tampil, true);
  assert.equal(duaJam.hasil.hasil, 570000);
  assert.equal(duaJam.hasil.terpotongOleh, 'tiga-hari');
  assert.match(duaJam.teksCap, /cap ≤3× laba harian/);
  assert.equal(duaJam.teksPergi, '2 jam');
  // Pergi 10 menit: tetap terpotong tiga-hari pada rate spec (deviasi
  // sub-sprint 1), tetapi tampil karena >=5 menit dan hasil >0.
  const sepuluhMenit = sambutanOffline(meta, t0, t0 + 10 * 60_000);
  assert.equal(sepuluhMenit.tampil, true);
  assert.ok(sepuluhMenit.hasil.hasil > 0);
  // Pergi 2 menit: tidak mengganggu pemain dengan modal.
  assert.equal(sambutanOffline(meta, t0, t0 + 2 * 60_000).tampil, false);
  // Tanpa riwayat laba / jam mundur: hasil 0, tidak tampil, tanpa hukuman.
  const baru = metaWarungBaru(7);
  assert.equal(sambutanOffline(baru, t0, t0 + 8 * 3600_000).tampil, false);
  const mundur = sambutanOffline(meta, t0, t0 - 3600_000);
  assert.equal(mundur.hasil.hasil, 0);
  assert.equal(mundur.tampil, false);
  // Laba negatif tidak menghasilkan pendapatan offline.
  meta.labaHarianTerakhir = [-50000, -20000];
  assert.equal(sambutanOffline(meta, t0, t0 + 8 * 3600_000).hasil.hasil, 0);
  assert.equal(formatDurasiPergi(90 * 60_000), '1 jam 30 menit');
  assert.equal(formatDurasiPergi(50 * 3600_000), '2 hari 2 jam');
});

test('GAM-4 filter nama kartu: kasar tersensor, nama sah utuh, leet tertangkap', () => {
  assert.deepEqual(namaUntukKartu('Warung Bu Sari'),
    { nama: 'Warung Bu Sari', tersaring: false });
  assert.deepEqual(namaUntukKartu('Warung Taiwan Asli'),
    { nama: 'Warung Taiwan Asli', tersaring: false });
  assert.deepEqual(namaUntukKartu('Sate Madura Jaya'),
    { nama: 'Sate Madura Jaya', tersaring: false });
  const kasar = namaUntukKartu('Warung Anjing Enak');
  assert.equal(kasar.tersaring, true);
  assert.equal(kasar.nama, 'Warung ••• Enak');
  assert.equal(namaUntukKartu('B4NGS4T').tersaring, true);
  assert.equal(namaUntukKartu('warung jancok').tersaring, true);
  assert.equal(namaUntukKartu('Fuck Yeah').tersaring, true);
  assert.equal(namaUntukKartu('').nama, 'Warungku');
});

test('GAM-4 ringkasan kartu skor: nama tersaring + tahap/hari/pelanggan/reputasi', () => {
  const meta = metaWarungBaru(7);
  meta.hariKe = 12; meta.totalPelanggan = 1234; meta.reputasi = 3.8;
  meta.totalOmzet = 5_600_000;
  const kartu = ringkasanKartu(meta, 'Warung Anjing');
  assert.equal(kartu.judul, 'Warung •••');
  assert.equal(kartu.tersaring, true);
  assert.equal(kartu.skor, '★ 3,8');
  assert.match(kartu.subjudul, /Gerobak pinggir gang · hari ke-12/);
  assert.match(kartu.baris[0], /1\.234 pelanggan/);
  // Prestige-ready fields tidak disentuh lapisan meta.
  assert.equal(meta.bintangResep, 0);
  assert.equal(meta.jumlahPrestige, 0);
});

import {
  dataWarungBaru, dataUntukSync, gabungNamaLokal,
} from '../src/lib/game/warung-save.ts';

test('GAM-4 polish sync: nama warung ditanggalkan dari blob, nama lokal dipertahankan', () => {
  const data = dataWarungBaru(7, 'Warung Bu Sari Rahasia');
  const sync = dataUntukSync(data);
  assert.equal(sync.namaWarung, 'Warungku', 'teks bebas tidak dikirim ke server (spec §4.1)');
  assert.equal(data.namaWarung, 'Warung Bu Sari Rahasia', 'data lokal utuh');
  assert.equal(sync.kas, data.kas);
  // Menerapkan cloud hasil penanggalan mempertahankan nama lokal.
  assert.equal(gabungNamaLokal(sync, 'Warung Perangkat Ini').namaWarung,
    'Warung Perangkat Ini');
  // Nama non-baku dari kode cadangan lama tetap dihormati.
  assert.equal(gabungNamaLokal(data, 'Lain').namaWarung, 'Warung Bu Sari Rahasia');
});

test('GAM-4 polish meta jujur: peringatan gaji vs laba + caveat promosi antrean penuh', () => {
  const meta = metaWarungBaru(7);
  meta.labaHarianTerakhir = [180000, 200000, 190000];
  const info = infoKaryawan(meta, 'pembantu');
  assert.match(info.alasan, /Hati-hati: total gaji/);
  assert.match(info.alasan, /32% dari rata-rata laba/);
  meta.labaHarianTerakhir = [900000, 950000, 920000];
  assert.doesNotMatch(infoKaryawan(meta, 'pembantu').alasan, /Hati-hati/);
  assert.match(infoUpgrade(meta, 'promosi').balikModal, /antreanmu belum penuh/);
  assert.doesNotMatch(infoUpgrade(meta, 'logistik').balikModal, /antreanmu/);
});
