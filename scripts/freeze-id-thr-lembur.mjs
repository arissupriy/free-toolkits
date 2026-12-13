// Freeze dataset THR + lembur Indonesia (Sprint GAJ-4, Kategori 14).
//
// Sumber: transkripsi teks resmi di scripts/data/id-thr-lembur-source.json,
// diverifikasi live 2026-12-13 dari teks resmi bernama di meta:
// Permenaker 6/2016 (teks lengkap di portal Pemprov Sumbar + ringkasan
// resmi Setkab/Ekon), PP 36/2021 Pasal 8/9/62 (salinan resmi DPR),
// PP 35/2021 Pasal 26-33 (Lembaran Negara di peraturan.go.id).
// Tidak ada angka dari incumbent/kalkulator/snippet pencarian;
// contoh fixture adalah hitungan rumus resmi itu sendiri (peraturan
// THR/lembur tidak memuat contoh perhitungan rupiah resmi).
//
// Gerbang freeze (gagal = exit 1, dataset TIDAK ditulis):
//  - ambang THR 1/12 bulan, tenggat H-7, denda 5%, 5 hari raya;
//  - pembagi lembur 173, batas 4 jam/hari + 18 jam/minggu;
//  - tangga pengali persis PP 35/2021 Pasal 31 (hari kerja 1,5 lalu 2;
//    libur pola 6: 2 s.d. jam 7, 3 jam 8, 4 jam 9-11; terpendek pola 6:
//    2 s.d. jam 5, 3 jam 6, 4 jam 7-9; pola 5: 2 s.d. jam 8, 3 jam 9,
//    4 jam 10-12), rentang jam berurutan tanpa celah/tumpang tindih;
//  - dasar 100%/75% + pengali harian 25/21 (Pasal 32-33);
//  - sampel silang fixture rumus dihitung ulang dan cocok persis.
// Build TIDAK menjalankan skrip ini dan tidak pernah fetch (pola repo).
// Update aturan = perbarui transkripsi, jalankan ulang, commit dataset
// (swap dataset, bukan edit kode tool) — delta D-4.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-thr-lembur-source.json');
const outPath = path.join(root, 'src', 'data', 'id-thr-lembur.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));
const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const roundIDR = (x) => Math.floor(x + 0.5);

// --- THR (Permenaker 6/2016 Pasal 1-5, 10; PP 36/2021 Pasal 8/9/62) ---
const t = src.thr;
if (t.masaKerjaMinBulan !== 1) fail('THR: masa kerja minimum bukan 1 bulan (Pasal 2 ayat 1)');
if (t.masaKerjaPenuhBulan !== 12 || t.pembagiProporsional !== 12) fail('THR: ambang penuh/pembagi bukan 12 (Pasal 3 ayat 1)');
if (t.tenggatHariSebelumHariRaya !== 7) fail('THR: tenggat bukan H-7 (Pasal 5 ayat 4)');
if (t.dendaTerlambatPersen !== 5) fail('THR: denda terlambat bukan 5% (Pasal 10 ayat 1)');
if (t.hariRaya.length !== 5) fail('THR: hari raya harus 5 (Pasal 1 angka 2)');
if (t.komponenUpahSebulan.length !== 2) fail('THR: komponen upah sebulan harus 2 pilihan (Pasal 3 ayat 2)');

// --- Lembur (PP 35/2021 Pasal 26, 31, 32, 33) ---
const l = src.lembur;
if (l.pembagiUpahSejam !== 173) fail('Lembur: pembagi upah sejam bukan 173 (Pasal 32 ayat 2)');
if (l.batasJamPerHari !== 4 || l.batasJamPerMinggu !== 18) fail('Lembur: batas bukan 4/hari + 18/minggu (Pasal 26 ayat 1)');
if (l.dasarPokokTunjanganTetapPersen !== 100) fail('Lembur: dasar pokok+tunjangan tetap bukan 100% (Pasal 32 ayat 3)');
if (l.dasarMinimumPersenKeseluruhan !== 75) fail('Lembur: dasar minimum bukan 75% keseluruhan (Pasal 32 ayat 4)');
if (l.pengaliHarianKeSebulan.pola6 !== 25 || l.pengaliHarianKeSebulan.pola5 !== 21) fail('Lembur: pengali harian bukan 25/21 (Pasal 33 ayat 1)');

const EXPECTED = {
  hariKerja: [[1, 1, 1.5], [2, null, 2]],
  liburPola6: [[1, 7, 2], [8, 8, 3], [9, 11, 4]],
  liburPola6Terpendek: [[1, 5, 2], [6, 6, 3], [7, 9, 4]],
  liburPola5: [[1, 8, 2], [9, 9, 3], [10, 12, 4]],
};
for (const [nama, tiers] of Object.entries(l.pengali)) {
  const exp = EXPECTED[nama];
  if (!exp) fail(`Lembur: tangga tak dikenal ${nama}`);
  if (tiers.length !== exp.length) fail(`Lembur ${nama}: ${tiers.length} tingkat != ${exp.length}`);
  tiers.forEach((tier, i) => {
    const [dari, sampai, kali] = exp[i];
    if (tier.jamDari !== dari || tier.jamSampai !== sampai || tier.kali !== kali) {
      fail(`Lembur ${nama}[${i}]: ${tier.jamDari}-${tier.jamSampai} x${tier.kali} != PP35 ${dari}-${sampai} x${kali}`);
    }
    if (i > 0 && tier.jamDari !== tiers[i - 1].jamSampai + 1) fail(`Lembur ${nama}: rentang jam tidak berurutan`);
    if (i > 0 && tier.kali <= tiers[i - 1].kali) fail(`Lembur ${nama}: pengali tidak naik`);
  });
}
const kaliJam = (tiers, jamKe) => {
  for (const tier of tiers) if (tier.jamSampai === null || jamKe <= tier.jamSampai) return tier.kali;
  return tiers.at(-1).kali; // di luar tangga resmi: pengali terakhir (dinyatakan di UI)
};
const totalKali = (tiers, jam) => Array.from({ length: jam }, (_, i) => kaliJam(tiers, i + 1)).reduce((a, b) => a + b, 0);

// --- Sampel silang fixture rumus resmi ---
const f = src.fixture;
for (const key of ['thrProporsional8Bulan', 'thrPenuh', 'thrSatuBulan']) {
  const c = f[key];
  const hitung = roundIDR((c.upahSebulan * Math.min(c.masaKerjaBulan, 12)) / 12);
  if (hitung !== c.thr) fail(`Fixture ${key}: ${hitung} != ${c.thr}`);
}
{
  const c = f.lemburUpahSejamBulat;
  if (c.upahSebulan / l.pembagiUpahSejam !== c.upahSejam) fail('Fixture lembur: upah sejam tidak bulat persis');
  const cek = [
    ['hariKerja3Jam', totalKali(l.pengali.hariKerja, 3)],
    ['liburPola6SembilanJam', totalKali(l.pengali.liburPola6, 9)],
    ['liburPola6Terpendek6Jam', totalKali(l.pengali.liburPola6Terpendek, 6)],
    ['liburPola5SepuluhJam', totalKali(l.pengali.liburPola5, 10)],
  ];
  for (const [key, kali] of cek) {
    if (roundIDR(c.upahSejam * kali) !== c[key]) fail(`Fixture ${key}: ${c.upahSejam} x ${kali} != ${c[key]}`);
  }
}
console.log('Asersi freeze lolos: THR 1/12/H-7/5%, lembur 173 + batas 4/18 + tangga Pasal 31 empat pola, fixture rumus cocok persis.');

const payload = { thr: src.thr, lembur: src.lembur };
const out = {
  meta: {
    dataset: 'id-thr-lembur',
    sumberResmi: [
      'https://peraturan.go.id/files/pp35-2021bt.pdf',
      'https://sumbarprov.go.id/home/news/7947-peraturan-menteri-ketenagakerjaan-republik-indonesia-nomor-6-tahun-2016-tentang',
      'https://setkab.go.id/pekerja-dengan-masa-kerja-1-bulan-kini-berhak-dapat-thr/',
      'https://berkas.dpr.go.id/jdih/document/pp/4638.pdf',
    ],
    nomorAturan: [
      'Permenaker 6/2016 tentang THR Keagamaan bagi Pekerja/Buruh di Perusahaan (Pasal 1-7, 10; ditetapkan 8 Mar 2016)',
      'PP 36/2021 tentang Pengupahan (Pasal 8-9 THR wajib + tenggat H-7, Pasal 62 denda terlambat 5%)',
      'PP 35/2021 tentang PKWT, Alih Daya, Waktu Kerja dan Waktu Istirahat, dan PHK (Pasal 26 batas lembur, Pasal 31 pengali, Pasal 32 dasar 1/173 + 100%/75%, Pasal 33 upah harian 25/21)',
      'PP 58/2023 + PMK 168/2023 (PPh 21 THR sebagai penghasilan tidak teratur: digabung bruto bulan pembayaran, TER; dataset id-payroll GAJ-1)',
    ],
    tanggalBerlaku: '2021-02-02',
    // Bukan tanggal perubahan aturan: umur maksimum snapshot 12 bulan
    // (spec §2.5) — melewatinya menyalakan banner basi sampai dataset
    // dicek ulang ke teks resmi.
    validUntil: '2027-12-13',
    frozenAt: '2026-12-13',
    sourceFile: 'scripts/data/id-thr-lembur-source.json',
    sourceSha256: createHash('sha256').update(srcBuf).digest('hex'),
    sha256: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
    unverified: [
      'UU Pelindungan Ketenagakerjaan 2026 (U2; disebut UU 27/2026 di sumber sekunder, diundangkan 28 Okt 2026 dengan masa transisi): naskah resmi tidak berhasil diverifikasi langsung dari JDIH/peraturan.go.id dalam sprint ini, jadi tidak mengubah angka dataset. Peraturan pelaksana lama tetap berlaku sepanjang tidak bertentangan menurut laporan sekunder — UNVERIFIED; validUntil adalah umur maksimum snapshot, bukan klaim tanggal berlaku UU baru.',
      'Permenaker 6/2016: halaman JDIH Kemnaker langsung tidak ter-fetch; teks lengkap Pasal 1-13 dibaca dari portal resmi Pemprov Sumatera Barat dan cocok dengan ringkasan resmi Sekretariat Kabinet + PP 36/2021 Pasal 8/9/62.',
      'Peraturan THR/lembur tidak memuat contoh perhitungan rupiah resmi; fixture adalah hitungan rumus resmi itu sendiri (8/12, penuh, tangga Pasal 31), bukan contoh dari peraturan.',
      'Pecahan bulan masa kerja THR: peraturan menyebut (masa kerja/12) tanpa rincian hari; konvensi pecahan bulan kalender adalah konvensi tool yang dinyatakan di UI, bukan bunyi peraturan.',
      'Jam lembur hari libur di luar tangga Pasal 31 (di atas jam ke-11 pola 6 / ke-9 terpendek / ke-12 pola 5): peraturan tidak mengatur pengalinya; tool meneruskan pengali terakhir x4 berlabel dan dapat diedit.',
    ],
    verification: 'PP 35/2021 dibaca dari Lembaran Negara No.45/2021 di peraturan.go.id (Pasal 26 ayat 1-2 batas 4/18 di luar istirahat/libur; Pasal 27 ayat 2-5 pengecualian golongan jabatan tertentu; Pasal 31 ayat 1-3 empat tangga pengali; Pasal 32 ayat 2-4 pembagi 173, dasar 100% pokok+tunjangan tetap, 75% keseluruhan bila pokok+tunjangan tetap di bawah 75%; Pasal 33 ayat 1 harian x25/x21). THR: teks Permenaker 6/2016 Pasal 1 angka 2 (lima hari raya), Pasal 2 ayat 1 (masa kerja 1 bulan), Pasal 3 ayat 1-3 (penuh/proporsional/komponen upah/harian lepas rata-rata), Pasal 4 (perjanjian lebih baik berlaku), Pasal 5 ayat 4 (H-7), Pasal 7 (PHK PKWTT 30 hari sebelum hari raya), Pasal 10 ayat 1 (denda 5%); ditegaskan PP 36/2021 Pasal 8/9/62 dari salinan resmi DPR. PPh THR mengikuti metode dataset id-payroll (PMK 168/2023: penghasilan tidak teratur digabung bruto masa pembayaran).',
  },
  ...payload,
};
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log('Ditulis:', path.relative(root, outPath), 'sha256 payload:', out.meta.sha256);
