// Freeze dataset kendaraan + listrik Kategori 14 (Sprint GAJ-8):
// kerangka PKB/opsen UU HKPD + preset Perda terverifikasi (DKI
// 1/2024 via Bapenda DKI; Jawa Barat 9/2023 teks JDIH Jabar) +
// SWDKLLJ PMK 16/PMK.010/2017 (JDIH Kemenkeu/Setkab) + kode plat
// Perpol 7/2021 (lampiran; ringkasan lingkup ditranskripsi dan
// penyesuaian Papua PY/PS/PT dari Korlantas Polri resmi) + tarif
// PLN Permen ESDM 7/2024 lampiran rumah tangga, periode Triwulan
// IV 2026 tetap menurut PLN resmi (validUntil 2027-01-01) + PPJ
// preset DKI 2,4% Perda 1/2024 (Bapenda DKI). Transkripsi di
// scripts/data/id-kendaraan-listrik-source.json, diverifikasi live
// 2026-12-13. Kejujuran delta D-5: preset PKB hanya 2 provinsi,
// PPJ hanya DKI; provinsi/daerah lain = manual berlabel "isi dari
// Perda daerahmu". Plat B lintas provinsi (Jakarta/Depok/Bekasi/
// Tangerang) tidak otomatis memasang preset. PDF tariff adjustment
// PLN Okt–Des 2026 tidak ter-ekstrak teksnya saat freeze — nilai
// tarif dari lampiran Permen ESDM 7/2024 + penetapan "tetap"
// Triwulan IV 2026 di pln.co.id; dicatat UNVERIFIED di meta.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-kendaraan-listrik-source.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));
const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const roundIDR = (x) => Math.floor(x + 0.5);

// --- Kerangka PKB/opsen UU HKPD ---
const k = src.pkb.kerangka;
if (k.tarifPertamaMaksPersen !== 1.2 || k.tarifProgresifMaksPersen !== 6) fail('Batas tarif PKB bukan 1,2%/6% (UU 1/2022 Pasal 10 ayat 1)');
if (k.tarifKhususProvinsiPertamaMaksPersen !== 2 || k.tarifKhususProvinsiProgresifMaksPersen !== 10) fail('Batas tarif khusus provinsi bukan 2%/10% (Pasal 10 ayat 2)');
if (k.tarifUmumMaksPersen !== 0.5) fail('Tarif angkutan umum dll. maks bukan 0,5% (Pasal 10 ayat 3)');
if (k.opsenPersen !== 66 || k.opsenBerlaku !== '2025-01-05') fail('Opsen PKB bukan 66% sejak 5 Jan 2025 (Pasal 83/191)');
if (k.sanksiBungaPersenPerBulan !== 1 || k.sanksiBungaMaksBulan !== 24) fail('Sanksi bunga bukan 1%/bulan maks 24 bulan (PP 35/2023 Pasal 59 ayat 7)');

// --- Preset provinsi terverifikasi saja ---
if (src.pkb.preset.length !== 2) fail(`Preset PKB ${src.pkb.preset.length} != 2 provinsi terverifikasi GAJ-8`);
const dki = src.pkb.preset.find((p) => p.id === 'dki-jakarta');
const jabar = src.pkb.preset.find((p) => p.id === 'jawa-barat');
if (!dki || !jabar) fail('Preset DKI/Jabar hilang');
if (JSON.stringify(dki.tarifPersen) !== JSON.stringify([2, 3, 4, 5, 6]) || dki.opsenPersen !== 0) fail('DKI bukan 2-6% tanpa opsen terpisah (Perda 1/2024)');
if (JSON.stringify(jabar.tarifPersen) !== JSON.stringify([1.12, 1.62, 2.12, 2.62, 3.12]) || jabar.opsenPersen !== 66) fail('Jabar bukan 1,12-3,12% + opsen 66% (Perda 9/2023 Pasal 7)');
for (const p of src.pkb.preset) {
  if (p.tarifPersen.length !== 5) fail(`${p.nama} tangga progresif harus 5 tingkat`);
  for (let i = 1; i < 5; i++) if (!(p.tarifPersen[i] > p.tarifPersen[i - 1])) fail(`${p.nama} tarif progresif tidak naik monoton`);
  if (!p.sumber.every((u) => u.includes('.go.id'))) fail(`${p.nama} sumber preset harus domain resmi .go.id`);
}
// Fixture silang: NJKB dasar Rp20jt motor pertama.
const pkbJabar = roundIDR(20000000 * jabar.tarifPersen[0] / 100);
if (pkbJabar !== 224000 || roundIDR(pkbJabar * 0.66) !== 147840) fail('Fixture Jabar Rp20jt bukan PKB 224.000 + opsen 147.840');
if (roundIDR(20000000 * dki.tarifPersen[0] / 100) !== 400000) fail('Fixture DKI Rp20jt bukan PKB 400.000');

// --- SWDKLLJ PMK 16/2017 ---
const sw = src.pkb.swdkllj;
const iuran = Object.fromEntries(sw.jenis.map((j) => [j.id, j.iuran]));
if (iuran.motor !== 32000 || iuran['motor-besar'] !== 80000 || iuran.mobil !== 140000) fail('Iuran SWDKLLJ bukan 32/80/140 ribu (PMK 16/2017 Pasal 5)');
if (sw.kartuDana !== 3000) fail('Kartu dana bukan Rp3.000 (Pasal 6)');
if (JSON.stringify(sw.dendaTangga.map((d) => d.persen)) !== JSON.stringify([25, 50, 75, 100]) || sw.dendaMaks !== 100000) fail('Tangga denda SWDKLLJ bukan 25/50/75/100% maks Rp100.000');

// --- Kode plat Perpol 7/2021 ---
const kode = src.plat.kode;
if (kode.length !== 61) fail(`Kode plat ${kode.length} != 61 kode transkripsi GAJ-8`);
if (new Set(kode.map((x) => x.kode)).size !== kode.length) fail('Kode plat duplikat');
for (const wajib of ['B', 'D', 'F', 'DK', 'BL', 'BK', 'PA', 'PY', 'PS', 'PT', 'W', 'Z']) {
  if (!kode.some((x) => x.kode === wajib)) fail(`Kode plat ${wajib} hilang`);
}
const platB = kode.find((x) => x.kode === 'B');
if (platB.presetPkb !== 'lintas') fail('Plat B harus lintas provinsi (tidak auto-preset)');
for (const c of ['D', 'E', 'F', 'T', 'Z']) {
  if (kode.find((x) => x.kode === c).presetPkb !== 'jawa-barat') fail(`Plat ${c} harus preset Jawa Barat`);
}

// --- Tarif PLN + PPJ ---
const pln = src.pln;
if (pln.validUntil !== '2027-01-01') fail('validUntil PLN harus 2027-01-01 (akhir Triwulan IV 2026)');
const tarif = Object.fromEntries(pln.golongan.map((g) => [g.id, g.tarifPerKwh]));
const harapTarif = { 'r1-450-subsidi': 415, 'r1-900-subsidi': 605, 'r1-900-rtm': 1352, 'r1-1300': 1444.7, 'r1-2200': 1444.7, 'r2-3500': 1699.53, 'r3-6600': 1699.53 };
for (const [id, v] of Object.entries(harapTarif)) if (tarif[id] !== v) fail(`Tarif ${id} ${tarif[id]} != ${v} (Permen ESDM 7/2024 lampiran)`);
if (pln.ppj.kerangkaMaksPersen !== 10) fail('PPJ/PBJT tenaga listrik maks bukan 10% (UU HKPD Pasal 58)');
if (pln.ppj.preset.length !== 1 || pln.ppj.preset[0].persen !== 2.4) fail('Preset PPJ hanya DKI 2,4% terverifikasi (Perda 1/2024)');
if (!pln.ppj.preset[0].sumber.every((u) => u.includes('.go.id'))) fail('Sumber PPJ harus .go.id');
// Fixture silang token: Rp100.000, 1.300 VA, PPJ DKI 2,4% ->
// PPJ Rp2.400, energi Rp97.600, kWh 67,56 (2 desimal).
const ppjFixture = roundIDR(100000 * 2.4 / 100);
if (ppjFixture !== 2400 || Math.round(((100000 - ppjFixture) / 1444.7) * 100) / 100 !== 67.56) fail('Fixture token 100rb/1300VA/PPJ2,4% bukan 67,56 kWh');

console.log('Asersi freeze lolos: kerangka PKB UU HKPD (1,2/6%, khusus 2/10%, opsen 66% sejak 2025-01-05, bunga 1%/bln maks 24), preset DKI 2-6% + Jabar 1,12-3,12% terverifikasi resmi, SWDKLLJ PMK 16/2017 32/80/140rb + kartu dana 3rb + tangga denda, 61 kode plat Perpol 7/2021 (+PY/PS/PT Korlantas), tarif PLN 7 golongan Permen ESDM 7/2024 Triwulan IV 2026, PPJ preset DKI 2,4% saja.');

const sha = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sourceSha256 = createHash('sha256').update(srcBuf).digest('hex');
const tulis = (file, meta, payload) => writeFileSync(
  path.join(root, 'src', 'data', file),
  JSON.stringify({ meta: { ...meta, frozenAt: src.dicekPada, sha256: sha(payload), sourceSha256 }, ...payload }, null, 2) + '\n',
);

tulis('id-pkb.json', {
  dataset: 'id-pkb',
  sumberResmi: [...dki.sumber, ...jabar.sumber, ...sw.sumber],
  nomorAturan: [
    'UU 1/2022 (UU HKPD) Pasal 9-10 PKB: dasar = NJKB x bobot; tarif pertama paling tinggi 1,2%, progresif paling tinggi 6% (daerah setingkat provinsi tanpa kabupaten/kota otonom: 2% dan 10%); angkutan umum/ambulans/pemadam/sosial/pemerintah paling tinggi 0,5%; tarif ditetapkan Perda',
    'UU 1/2022 (UU HKPD) Pasal 81-83 opsen: opsen PKB 66% dari PKB terutang untuk kabupaten/kota, dipungut bersamaan, berlaku sejak 5 Januari 2025',
    'PP 35/2023 Pasal 59 ayat (7): sanksi administratif bunga 1% per bulan dari pajak terutang, paling lama 24 bulan, bagian bulan dihitung penuh 1 bulan',
    'Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024: tarif PKB orang pribadi 2% / 3% / 4% / 5% / 6% (kepemilikan ke-1 s.d. ke-5+)',
    'Perda Provinsi Jawa Barat Nomor 9 Tahun 2023 Pasal 7: tarif PKB 1,12% / 1,62% / 2,12% / 2,62% / 3,12% + opsen 66%',
    'PMK Nomor 16/PMK.010/2017 Pasal 5-7 SWDKLLJ: motor >50-250 cc Rp32.000, motor >250 cc Rp80.000, mobil penumpang bukan angkutan umum s.d. 2.400 cc Rp140.000, kartu dana Rp3.000; denda 25/50/75/100% tangga hari maks Rp100.000',
  ],
  tanggalBerlaku: '2025-01-05',
  validUntil: '2027-12-13',
  unverified: [
    'UNVERIFIED: tarif PKB/progresif provinsi selain DKI Jakarta dan Jawa Barat — mode manual berlabel isi dari Perda daerahmu, tidak dipreset dari blog/incumbent (delta D-5); Banten tidak dipreset karena teks Perda resminya tidak terverifikasi langsung saat freeze',
    'UNVERIFIED: bobot kendaraan per jenis (koefisien kerusakan jalan) diatur peraturan gubernur/Permendagri dasar pengenaan — input manual berlabel, contoh awal 1,00 bukan janji semua jenis',
    'UNVERIFIED: keringanan/pemutihan/diskon PKB berkala (mis. Kepgub DKI akhir 2026) tidak dimodelkan sebagai keadaan berlaku — saklar pemutihan hanya bila pengguna menyatakan daerahnya sedang pemutihan',
    'Sanksi bunga dihitung atas PKB + opsen sebagai estimasi; penerapan teknis mengikuti Perda/SKPD daerah masing-masing',
  ],
}, { dicekPada: src.dicekPada, kerangka: k, preset: src.pkb.preset, swdkllj: sw });

tulis('id-plat.json', {
  dataset: 'id-plat',
  sumberResmi: src.plat.sumber,
  nomorAturan: [
    'Peraturan Kepolisian Negara Republik Indonesia Nomor 7 Tahun 2021 tentang Registrasi dan Identifikasi Kendaraan Bermotor, lampiran penentuan kode wilayah berdasarkan wilayah Regident Ranmor',
    'Penyesuaian kode Papua 2024 menurut Korlantas Polri: Papua Barat Daya PY (sebelumnya PB), Papua Selatan PS, Papua Tengah PT (sebelumnya PA); PB tetap Papua Barat, PA tetap Papua',
  ],
  tanggalBerlaku: '2021-05-05',
  validUntil: '2027-12-13',
  unverified: [
    'UNVERIFIED: teks lampiran Perpol 7/2021 tidak ter-fetch langsung dari domain Polri saat freeze; daftar 61 kode + lingkup ringkas ditranskripsi dari ringkasan yang mengutip lampiran tersebut dan disilangkan dengan pengumuman Korlantas Polri untuk Papua — detail kabupaten/kota per kode tetap merujuk lampiran resmi',
    'UNVERIFIED: kode PG Papua Pegunungan dicatat sebagai penyesuaian Regident; pengumuman resmi Korlantas yang terverifikasi langsung saat freeze hanya menyebut PY/PS/PT',
    'Seri huruf belakang tidak diuraikan per kabupaten/kota: alokasinya ditetapkan Kapolda setempat dan tidak seragam nasional',
  ],
}, { dicekPada: src.dicekPada, aturan: src.plat.aturan, kode });

tulis('id-pln.json', {
  dataset: 'id-pln',
  sumberResmi: [...pln.sumber, ...pln.ppj.preset[0].sumber],
  nomorAturan: [
    'Permen ESDM Nomor 7 Tahun 2024 tentang Tarif Tenaga Listrik yang Disediakan oleh PT PLN (Persero), lampiran rumah tangga: R-1/TR 450 VA subsidi prabayar Rp415/kWh, 900 VA subsidi prabayar Rp605/kWh, 900 VA-RTM Rp1.352/kWh, 1.300 VA dan 2.200 VA Rp1.444,70/kWh, R-2/TR 3.500-5.500 VA dan R-3 6.600 VA ke atas Rp1.699,53/kWh',
    'Penetapan tarif Triwulan IV 2026 (Oktober-Desember 2026) tetap/tidak naik untuk 13 golongan nonsubsidi dan golongan bersubsidi, diumumkan PLN resmi; penyesuaian tarif dievaluasi tiap triwulan',
    'UU 1/2022 (UU HKPD) Pasal 50-58 PBJT atas tenaga listrik (dahulu PPJ): tarif ditetapkan Perda paling tinggi 10%',
    'Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024: PBJT tenaga listrik konsumsi dari sumber lain selain industri/pertambangan migas 2,4%',
  ],
  tanggalBerlaku: '2026-10-01',
  validUntil: pln.validUntil,
  unverified: [
    'UNVERIFIED: berkas PDF tariff adjustment PLN Oktober-Desember 2026 di pln.co.id tidak ter-ekstrak teksnya saat freeze; nilai tarif diambil dari lampiran Permen ESDM 7/2024 dan status tetap Triwulan IV 2026 dari halaman resmi PLN — banner basi menyala mulai 1 Januari 2027',
    'UNVERIFIED: PPJ/PBJT tenaga listrik daerah selain DKI Jakarta — input manual berlabel isi dari Perda daerahmu (kerangka UU paling tinggi 10%)',
    'UNVERIFIED: biaya admin kanal pembelian token dan materai berbeda per kanal/ketentuan dan tidak dipreset — input manual berlabel, contoh awal Rp0',
    'Tarif pascabayar bersubsidi berjenjang (blok) dan rekening minimum tidak dimodelkan rinci; estimasi tagihan memakai tarif prabayar per kWh yang sama berlabel',
  ],
}, { dicekPada: src.dicekPada, periode: pln.periode, golongan: pln.golongan, ppj: pln.ppj });

console.log('Dataset tertulis: src/data/id-pkb.json, src/data/id-plat.json, src/data/id-pln.json');
