// Freeze dataset pesangon Indonesia (Sprint GAJ-5, Kategori 14).
//
// Sumber: transkripsi teks resmi di scripts/data/id-pesangon-source.json,
// diverifikasi live 2026-12-13 dari teks resmi bernama di meta:
// PP 35/2021 Pasal 40-59 (Lembaran Negara No.45/2021 di
// peraturan.go.id), PP 36/2021 Pasal 66-67 (salinan resmi DPR),
// PP 68/2009 Pasal 1-7 (Lembaran Negara No.169/2009 di
// peraturan.go.id) + PMK 16/PMK.03/2010 Pasal 1-3 (pajak.go.id/DJP).
// Tidak ada angka dari incumbent/kalkulator/snippet pencarian;
// peraturan tidak memuat contoh perhitungan rupiah resmi di batang
// tubuhnya, jadi fixture adalah hitungan rumus resmi itu sendiri
// (dinyatakan jujur di meta.unverified).
//
// Gerbang freeze (gagal = exit 1, dataset TIDAK ditulis):
//  - tangga UP Pasal 40 ayat (2): 9 tingkat 1..9 bulan upah,
//    ambang tahun berurutan tanpa celah;
//  - tangga UPMK Pasal 40 ayat (3): 8 tingkat 2,3,4,5,6,7,8,10
//    (lompatan 8->10 di 24 tahun adalah bunyi peraturan);
//  - UPH Pasal 40 ayat (4): tepat 3 komponen;
//  - 23 alasan PHK Pasal 41-57 dengan faktor persis teks resmi
//    (termasuk 0 = tanpa UP/UPMK + uang pisah PK/PP/PKB);
//  - lapisan PPh final PP 68/2009 Pasal 4: 0/5/15/25% atas
//    50/100/500 juta, berurutan tanpa celah;
//  - sampel silang fixture rumus dihitung ulang dan cocok persis.
// Build TIDAK menjalankan skrip ini dan tidak pernah fetch (pola repo).
// Update aturan = perbarui transkripsi, jalankan ulang, commit dataset
// (swap dataset, bukan edit kode tool) — delta D-4.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-pesangon-source.json');
const outPath = path.join(root, 'src', 'data', 'id-pesangon.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));
const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const roundIDR = (x) => Math.floor(x + 0.5);

// --- Tangga UP (PP 35/2021 Pasal 40 ayat 2) ---
const UP_EXPECTED = [[0, 1, 1], [1, 2, 2], [2, 3, 3], [3, 4, 4], [4, 5, 5],
  [5, 6, 6], [6, 7, 7], [7, 8, 8], [8, null, 9]];
if (src.up.length !== UP_EXPECTED.length) fail(`UP: ${src.up.length} tingkat != 9`);
src.up.forEach((t, i) => {
  const [dari, sampai, bulan] = UP_EXPECTED[i];
  if (t.masaTahunDari !== dari || t.masaTahunSampai !== sampai || t.bulanUpah !== bulan) {
    fail(`UP[${i}]: ${t.masaTahunDari}-${t.masaTahunSampai} ${t.bulanUpah} != Pasal 40 ayat (2) ${dari}-${sampai} ${bulan}`);
  }
});

// --- Tangga UPMK (PP 35/2021 Pasal 40 ayat 3) ---
const UPMK_EXPECTED = [[3, 6, 2], [6, 9, 3], [9, 12, 4], [12, 15, 5],
  [15, 18, 6], [18, 21, 7], [21, 24, 8], [24, null, 10]];
if (src.upmk.length !== UPMK_EXPECTED.length) fail(`UPMK: ${src.upmk.length} tingkat != 8`);
src.upmk.forEach((t, i) => {
  const [dari, sampai, bulan] = UPMK_EXPECTED[i];
  if (t.masaTahunDari !== dari || t.masaTahunSampai !== sampai || t.bulanUpah !== bulan) {
    fail(`UPMK[${i}]: ${t.masaTahunDari}-${t.masaTahunSampai} ${t.bulanUpah} != Pasal 40 ayat (3) ${dari}-${sampai} ${bulan}`);
  }
  if (i > 0 && t.bulanUpah <= src.upmk[i - 1].bulanUpah) fail('UPMK: bulan upah tidak naik');
});

// --- UPH (Pasal 40 ayat 4): tepat 3 komponen ---
if (src.uphKomponen.length !== 3) fail('UPH: komponen harus 3 (Pasal 40 ayat 4)');

// --- Alasan PHK + faktor (Pasal 41-57) ---
const FAKTOR_EXPECTED = {
  penggabungan: [1, 1, false], pengambilalihan: [1, 1, false],
  'pengambilalihan-ubah-syarat': [0.5, 1, false], 'efisiensi-rugi': [0.5, 1, false],
  'efisiensi-cegah-rugi': [1, 1, false], 'tutup-rugi': [0.5, 1, false],
  'tutup-bukan-rugi': [1, 1, false], 'force-majeure-tutup': [0.5, 1, false],
  'force-majeure-tidak-tutup': [0.75, 1, false], 'pkpu-rugi': [0.5, 1, false],
  'pkpu-bukan-rugi': [1, 1, false], pailit: [0.5, 1, false],
  'permohonan-pekerja': [1, 1, false], 'putusan-phi-tidak-terbukti': [0, 0, true],
  'mengundurkan-diri': [0, 0, true], mangkir: [0, 0, true],
  'pelanggaran-sp': [0.5, 1, false], 'pelanggaran-mendesak': [0, 0, true],
  'ditahan-merugikan': [0, 0, true], 'ditahan-tidak-merugikan': [0, 1, false],
  'sakit-cacat': [2, 1, false], pensiun: [1.75, 1, false],
  'meninggal-dunia': [2, 1, false],
};
if (src.alasan.length !== Object.keys(FAKTOR_EXPECTED).length) {
  fail(`Alasan PHK: ${src.alasan.length} != ${Object.keys(FAKTOR_EXPECTED).length}`);
}
for (const a of src.alasan) {
  const exp = FAKTOR_EXPECTED[a.id];
  if (!exp) fail(`Alasan tak dikenal ${a.id}`);
  if (a.faktorUp !== exp[0] || a.faktorUpmk !== exp[1] || a.uangPisah !== exp[2]) {
    fail(`Alasan ${a.id}: faktor ${a.faktorUp}/${a.faktorUpmk} pisah=${a.uangPisah} != teks resmi ${exp[0]}/${exp[1]} pisah=${exp[2]}`);
  }
  if (!a.pasal.startsWith('Pasal ')) fail(`Alasan ${a.id}: tanpa rujukan pasal`);
  // Alasan tanpa UP dan tanpa UPMK wajib ber-uang-pisah (Pasal 49-52, 54).
  if (a.faktorUp === 0 && a.faktorUpmk === 0 && !a.uangPisah) fail(`Alasan ${a.id}: 0/0 tanpa uang pisah`);
}

// --- Komponen upah dasar (PP 36/2021 Pasal 66-67) ---
if (src.komponenUpahDasar.length !== 3) fail('Komponen upah dasar harus 3 (Pasal 66 ayat 1-3)');
if (src.upahSebulanKhusus.harianKali !== 30) fail('Upah harian: sebulan bukan 30x sehari (Pasal 67 ayat 1 huruf a)');
if (src.upahSebulanKhusus.satuanHasilRataRataBulan !== 12) fail('Satuan hasil: rata-rata bukan 12 bulan (Pasal 67 ayat 1 huruf b)');

// --- PPh final pesangon (PP 68/2009 Pasal 4) ---
const PPH_EXPECTED = [[0, 50000000, 0], [50000000, 100000000, 5],
  [100000000, 500000000, 15], [500000000, null, 25]];
if (src.pphFinal.lapisan.length !== PPH_EXPECTED.length) fail('PPh final: lapisan != 4');
src.pphFinal.lapisan.forEach((l, i) => {
  const [dari, sampai, tarif] = PPH_EXPECTED[i];
  if (l.dari !== dari || l.sampai !== sampai || l.tarifPersen !== tarif) {
    fail(`PPh final[${i}]: ${l.dari}-${l.sampai} ${l.tarifPersen}% != PP 68/2009 Pasal 4 ${dari}-${sampai} ${tarif}%`);
  }
});
if (src.pphFinal.dianggapSekaligusTahunKalender !== 2) fail('PPh final: dianggap sekaligus bukan 2 tahun kalender (Pasal 2 ayat 2)');
if (src.pphFinal.termasukUpmkUph !== true) fail('PPh final: definisi uang pesangon harus termasuk UPMK+UPH (Pasal 1 angka 4)');

const bulanUpah = (tangga, masaBulan) => {
  const tahun = masaBulan / 12;
  let hasil = 0;
  for (const t of tangga) if (tahun >= t.masaTahunDari) hasil = t.bulanUpah;
  return hasil;
};
const pphFinal = (kotor) => src.pphFinal.lapisan.reduce((s, l) => {
  const atas = l.sampai === null ? kotor : Math.min(kotor, l.sampai);
  return s + roundIDR(Math.max(0, atas - l.dari) * l.tarifPersen / 100);
}, 0);

// --- Sampel silang fixture rumus resmi ---
for (const key of ['efisiensiCegahRugi10Tahun', 'pensiun10Tahun', 'efisiensiRugi3Tahun']) {
  const c = src.fixture[key];
  const a = src.alasan.find((x) => x.id === c.alasan);
  const up = roundIDR(bulanUpah(src.up, c.masaKerjaBulan) * a.faktorUp * c.upahSebulan);
  const upmk = roundIDR(bulanUpah(src.upmk, c.masaKerjaBulan) * a.faktorUpmk * c.upahSebulan);
  if (up !== c.up || upmk !== c.upmk) fail(`Fixture ${key}: UP/UPMK ${up}/${upmk} != ${c.up}/${c.upmk}`);
  if (up + upmk !== c.kotor) fail(`Fixture ${key}: kotor ${up + upmk} != ${c.kotor}`);
  if (pphFinal(c.kotor) !== c.pph) fail(`Fixture ${key}: PPh ${pphFinal(c.kotor)} != ${c.pph}`);
  if (c.kotor - c.pph !== c.bersih) fail(`Fixture ${key}: bersih tidak menutup`);
}
for (const key of ['pph175Juta', 'pph600Juta']) {
  const c = src.fixture[key];
  if (pphFinal(c.kotor) !== c.pph) fail(`Fixture ${key}: PPh ${pphFinal(c.kotor)} != ${c.pph}`);
}
console.log('Asersi freeze lolos: UP 9 tingkat + UPMK 8 tingkat Pasal 40, UPH 3 komponen, 23 alasan Pasal 41-57, PPh final 0/5/15/25 PP 68/2009, fixture rumus cocok persis.');

const payload = {
  up: src.up, upmk: src.upmk, uphKomponen: src.uphKomponen, alasan: src.alasan,
  komponenUpahDasar: src.komponenUpahDasar, upahSebulanKhusus: src.upahSebulanKhusus,
  pphFinal: src.pphFinal,
};
const out = {
  meta: {
    dataset: 'id-pesangon',
    sumberResmi: [
      'https://peraturan.go.id/files/pp35-2021bt.pdf',
      'https://berkas.dpr.go.id/jdih/document/pp/4638.pdf',
      'https://peraturan.go.id/files/pp68-2009bt.pdf',
      'https://pajak.go.id/id/peraturan/bJ38oRelWY-16-pmk-03-2010',
    ],
    nomorAturan: [
      'PP 35/2021 tentang PKWT, Alih Daya, Waktu Kerja dan Waktu Istirahat, dan PHK (Pasal 39 bipartit/PHI, Pasal 40 UP/UPMK/UPH, Pasal 41-57 faktor per alasan PHK, Pasal 58 program pensiun, Pasal 59 usaha mikro/kecil kesepakatan)',
      'PP 36/2021 tentang Pengupahan (Pasal 66 komponen upah dasar pesangon/UPMK, Pasal 67 upah sebulan harian 30x / satuan hasil rata-rata 12 bulan)',
      'PP 68/2009 tentang Tarif PPh Pasal 21 atas Uang Pesangon yang Dibayarkan Sekaligus (Pasal 1 angka 4 definisi termasuk UPMK+UPH, Pasal 2 final + dianggap sekaligus 2 tahun kalender, Pasal 4 lapisan 0/5/15/25%, Pasal 6 tahun ketiga tarif Pasal 17, Pasal 7 bukti potong wajib walau 0%)',
      'PMK 16/PMK.03/2010 tentang Tata Cara Pemotongan PPh Pasal 21 atas Uang Pesangon (Pasal 3 lapisan yang sama atas jumlah kumulatif 2 tahun kalender; DJP pajak.go.id)',
    ],
    tanggalBerlaku: '2021-02-02',
    // Bukan tanggal perubahan aturan: umur maksimum snapshot 12 bulan
    // (spec §2.5) — melewatinya menyalakan banner basi sampai dataset
    // dicek ulang ke teks resmi.
    validUntil: '2027-12-13',
    frozenAt: '2026-12-13',
    sourceFile: 'scripts/data/id-pesangon-source.json',
    sourceSha256: createHash('sha256').update(srcBuf).digest('hex'),
    sha256: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
    unverified: [
      'UU Pelindungan Ketenagakerjaan 2026 (U2; disebut UU 27/2026 di sumber sekunder): naskah resmi tidak berhasil diverifikasi langsung dari JDIH/peraturan.go.id dalam sprint ini (sama seperti GAJ-4), jadi tidak mengubah angka dataset. PP 35/2021 + PP 36/2021 adalah teks resmi terakhir yang terverifikasi langsung; validUntil adalah umur maksimum snapshot 12 bulan, bukan klaim tanggal berlaku UU baru.',
      'Peraturan pesangon/PPh final tidak memuat contoh perhitungan rupiah resmi di batang tubuhnya (PP 35/2021 Pasal 40-57, PP 68/2009 Pasal 4, PMK 16/PMK.03/2010 Pasal 3 dibaca lengkap); fixture adalah hitungan rumus resmi itu sendiri, bukan contoh dari peraturan.',
      'Nilai uang pisah (Pasal 49, 50, 51, 52 ayat 2, 54 ayat 1) besarannya diatur PK/PP/PKB masing-masing perusahaan — tidak ada angka nasional di peraturan; tool menerimanya sebagai input manual berlabel, default Rp0.',
      'Nilai per hari sisa cuti untuk UPH: peraturan menyebut komponennya (Pasal 40 ayat 4 huruf a) tanpa rumus nilai per hari; tool memakai nilai per hari yang dapat diedit berlabel konvensi, bukan bunyi peraturan.',
      'Usaha mikro dan usaha kecil (Pasal 59): besaran UP/UPMK/UPH/uang pisah ditentukan berdasarkan kesepakatan pengusaha-pekerja, bukan tangga Pasal 40 — dinyatakan di UI; tool tidak menentukan status usaha pengguna.',
      'Program pensiun (Pasal 58): iuran pengusaha dapat diperhitungkan sebagai bagian pemenuhan UP/UPMK/uang pisah; selisihnya dibayar pengusaha. Tool tidak memodelkan manfaat program pensiun pengguna.',
    ],
    verification: 'PP 35/2021 dibaca dari Lembaran Negara No.45/2021 di peraturan.go.id: Pasal 39 ayat (2)-(3) bipartit lalu mekanisme penyelesaian perselisihan hubungan industrial; Pasal 40 ayat (2) tangga UP 1-9 bulan upah (ambang <1 s.d. >=8 tahun), ayat (3) tangga UPMK 2/3/4/5/6/7/8/10 (ambang 3 s.d. >=24 tahun, lompatan 8->10), ayat (4) UPH tiga komponen; Pasal 41-57 faktor per alasan dibaca satu per satu termasuk 0,75 force majeure tidak tutup (45 ayat 2), 1,75 pensiun (56), 2 sakit/cacat (55) dan meninggal dunia (57), tanpa-UP/UPMK + uang pisah (49, 50, 51, 52 ayat 2, 54 ayat 1), UPMK-saja ditahan tidak merugikan (54 ayat 2); Pasal 58 program pensiun; Pasal 59 usaha mikro/kecil kesepakatan. PP 36/2021 Pasal 66-67 dari salinan resmi DPR (komponen dasar + harian 30x + satuan hasil rata-rata 12 bulan + lantai upah minimum satuan hasil). PP 68/2009 dari Lembaran Negara No.169/2009 di peraturan.go.id Pasal 1 angka 4, Pasal 2, Pasal 4, Pasal 6, Pasal 7; dikuatkan PMK 16/PMK.03/2010 Pasal 1-3 di pajak.go.id (DJP).',
  },
  ...payload,
};
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log('Ditulis:', path.relative(root, outPath), 'sha256 payload:', out.meta.sha256);
