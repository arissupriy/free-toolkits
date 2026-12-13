// Freeze dataset payroll Indonesia (Sprint GAJ-1, Kategori 14).
//
// Sumber: transkripsi teks resmi di scripts/data/id-payroll-source.json,
// diverifikasi live 2026-12-13 dari sumber resmi bernama di meta
// (JDIH Kemenkeu/BPK, DJP pajak.go.id, BPJS Ketenagakerjaan, BPS) —
// jalur transkripsi lampiran dicatat apa adanya di meta.verification.
// Tidak ada angka dari incumbent/kalkulator/snippet pencarian.
//
// Gerbang freeze (gagal = exit 1, dataset TIDAK ditulis):
//  - lapisan TER A/B/C = 44/40/41, batas & tarif monoton naik, tarif
//    pertama 0% dan terakhir 34%, lapisan terakhir terbuka;
//  - pemetaan PTKP 8 status lengkap, nilai = komponen UU PPh
//    (54jt + kawin 4,5jt + tanggungan 4,5jt maks 3), kategori cocok
//    PP 58/2023 Pasal 2;
//  - lapisan Pasal 17 monoton, tarif 5/15/25/30/35;
//  - tarif BPJS dua sisi menjumlah total resmi, plafon positif,
//    plafon JP = plafon lama x (1 + pertumbuhan PDB BPS 5,11%)
//    dibulatkan ke bawah ke kelipatan Rp100 (PP 45/2015 Pasal 29);
//  - sampel silang: contoh resmi DJP/PMK (Tuan R/A/B/N) dihitung
//    ulang dari tabel transkripsi dan harus cocok persis.
// Build TIDAK menjalankan skrip ini dan tidak pernah fetch (pola repo).
// Update tarif = perbarui transkripsi sumber, jalankan ulang skrip ini,
// commit dataset (swap dataset, bukan edit kode tool) — delta D-4.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-payroll-source.json');
const outPath = path.join(root, 'src', 'data', 'id-payroll.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));

const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const bp = (persen) => Math.round(persen * 100); // basis poin integer
const roundIDR = (x) => Math.floor(x + 0.5); // setengah ke atas, tak-negatif

// --- TER bulanan ---
const EXPECTED_LAYERS = { A: 44, B: 40, C: 41 };
for (const [kat, layers] of Object.entries(src.terBulanan)) {
  if (layers.length !== EXPECTED_LAYERS[kat]) fail(`TER ${kat}: ${layers.length} lapisan != ${EXPECTED_LAYERS[kat]}`);
  if (layers[0].tarifPersen !== 0) fail(`TER ${kat}: tarif pertama bukan 0%`);
  if (layers.at(-1).tarifPersen !== 34) fail(`TER ${kat}: tarif terakhir bukan 34%`);
  if (layers.at(-1).batasAtas !== null) fail(`TER ${kat}: lapisan terakhir harus terbuka (null)`);
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i];
    if (bp(l.tarifPersen) !== l.tarifPersen * 100) fail(`TER ${kat}[${i}]: tarif bukan kelipatan 0,01%`);
    if (i > 0) {
      if (l.tarifPersen <= layers[i - 1].tarifPersen) fail(`TER ${kat}[${i}]: tarif tidak monoton naik`);
      const prev = layers[i - 1].batasAtas;
      if (l.batasAtas !== null && prev !== null && l.batasAtas <= prev) fail(`TER ${kat}[${i}]: batas tidak monoton naik`);
    }
    if (l.batasAtas !== null && (!Number.isInteger(l.batasAtas) || l.batasAtas <= 0)) fail(`TER ${kat}[${i}]: batas bukan integer positif`);
  }
}
const terRate = (kat, bruto) => {
  for (const l of src.terBulanan[kat]) if (l.batasAtas === null || bruto <= l.batasAtas) return l.tarifPersen;
  fail('TER lookup jatuh');
};

// --- PTKP ---
const EXPECTED_KATEGORI = { 'TK/0': 'A', 'TK/1': 'A', 'K/0': 'A', 'TK/2': 'B', 'K/1': 'B', 'TK/3': 'B', 'K/2': 'B', 'K/3': 'C' };
if (src.statusPtkp.length !== 8) fail('status PTKP harus 8');
for (const s of src.statusPtkp) {
  if (EXPECTED_KATEGORI[s.status] !== s.kategoriTer) fail(`${s.status}: kategori ${s.kategoriTer} != ${EXPECTED_KATEGORI[s.status]}`);
  const kawin = s.status.startsWith('K/') ? src.ptkpKomponen.tambahanKawin : 0;
  const tanggungan = Math.min(Number(s.status.split('/')[1]), src.ptkpKomponen.maksTanggungan);
  const hitung = src.ptkpKomponen.diriSendiri + kawin + tanggungan * src.ptkpKomponen.perTanggungan;
  if (hitung !== s.ptkp) fail(`${s.status}: PTKP ${s.ptkp} != komponen ${hitung}`);
}

// --- Pasal 17 ---
const EXPECTED_P17 = [5, 15, 25, 30, 35];
if (src.pasal17.length !== 5) fail('Pasal 17 harus 5 lapisan');
src.pasal17.forEach((l, i) => {
  if (l.tarifPersen !== EXPECTED_P17[i]) fail(`Pasal 17[${i}]: tarif ${l.tarifPersen} != ${EXPECTED_P17[i]}`);
  if (i > 0 && l.batasAtas !== null && src.pasal17[i - 1].batasAtas !== null && l.batasAtas <= src.pasal17[i - 1].batasAtas) fail('Pasal 17: batas tidak monoton');
});
if (src.pasal17.at(-1).batasAtas !== null) fail('Pasal 17: lapisan terakhir harus terbuka');
const pphPasal17 = (pkp) => {
  let sisa = Math.max(0, pkp), bawah = 0, pajak = 0;
  for (const l of src.pasal17) {
    const lebar = l.batasAtas === null ? sisa : Math.min(sisa, l.batasAtas - bawah);
    if (lebar > 0) { pajak += (lebar * bp(l.tarifPersen)) / 10000; sisa -= lebar; }
    if (l.batasAtas !== null) bawah = l.batasAtas;
    if (sisa <= 0) break;
  }
  return roundIDR(pajak);
};
const pkpBulatBawahRibuan = (neto, ptkp) => Math.max(0, Math.floor((neto - ptkp) / 1000) * 1000);
const biayaJabatan = (bruto, bulan) => Math.min(roundIDR((bruto * bp(src.biayaJabatan.tarifPersen)) / 10000), src.biayaJabatan.maksSebulan * bulan);

// --- BPJS ---
const b = src.bpjs;
if (bp(b.kesehatan.pekerjaPersen) + bp(b.kesehatan.pemberiKerjaPersen) !== 500) fail('BPJS Kesehatan total bukan 5%');
if (b.kesehatan.batasAtasUpah !== 12000000) fail('plafon Kesehatan bukan Rp12.000.000 (Perpres 64/2020 Pasal 32)');
if (bp(b.jht.pekerjaPersen) + bp(b.jht.pemberiKerjaPersen) !== 570) fail('JHT total bukan 5,7%');
if (bp(b.jp.pekerjaPersen) + bp(b.jp.pemberiKerjaPersen) !== 300) fail('JP total bukan 3%');
// Plafon JP Maret 2026: PP 45/2015 Pasal 29 ayat (3) — plafon lama
// (halaman resmi BPJS Ketenagakerjaan) x 1,0511 (pertumbuhan PDB 2025
// 5,11%, BPS 5 Feb 2026), dibulatkan ke bawah ke kelipatan Rp100.
const plafonJpHitung = Math.floor((b.jp.batasAtasUpahSebelumnya * 10511) / 10000 / 100) * 100;
if (plafonJpHitung !== b.jp.batasAtasUpah) fail(`plafon JP ${b.jp.batasAtasUpah} != hitungan PP45xBPS ${plafonJpHitung}`);
for (const [risiko, tarif] of Object.entries(b.jkk.tarifPemberiKerjaPerRisiko)) {
  const murni = b.jkk.tarifJkkMurniPerRisiko[risiko];
  if (bp(tarif) - bp(b.jkk.rekomposisiJkpPersen) !== bp(murni)) fail(`JKK ${risiko}: dasar - rekomposisi != murni PP 6/2025`);
}
if (bp(b.jkm.pemberiKerjaPersen) !== 30) fail('JKM bukan 0,3%');
if (bp(b.jkp.pemerintahPersen) + bp(b.jkp.rekomposisiJkkPersen) !== bp(b.jkp.totalPersen)) fail('JKP: pemerintah + rekomposisi != total');

// --- Sampel silang contoh resmi ---
const f = src.fixtureResmi;
{ // Tuan R (DJP): K/0 TER A
  const r = f.tuanR;
  if (terRate('A', r.brutoSebulan) !== r.terPersen) fail('Tuan R: tarif TER tidak cocok');
  if (roundIDR(r.brutoSebulan * r.terPersen / 100) !== r.pphJanNovSebulan) fail('Tuan R: PPh Jan-Nov tidak cocok');
  const neto = r.brutoSebulan * 12 - biayaJabatan(r.brutoSebulan * 12, 12) - r.iuranPensiunSendiriSebulan * 12;
  const setahun = pphPasal17(pkpBulatBawahRibuan(neto, 58500000));
  if (setahun !== r.pphSetahun) fail(`Tuan R: PPh setahun ${setahun} != ${r.pphSetahun}`);
  if (setahun - 11 * r.pphJanNovSebulan !== r.pphDesember) fail('Tuan R: PPh Desember tidak cocok');
}
{ // Tuan A (Lampiran PMK 168/2023 I.1)
  const a = f.tuanA;
  if (terRate('A', a.brutoBulanBiasa) !== a.terBulanBiasaPersen) fail('Tuan A: tarif TER bulan biasa tidak cocok');
  if (roundIDR(a.brutoBulanBiasa * a.terBulanBiasaPersen / 100) !== a.pphBulanBiasa) fail('Tuan A: PPh bulan biasa tidak cocok');
  if (pphPasal17(a.pkp) !== a.pphSetahun) fail('Tuan A: PPh setahun Pasal 17 tidak cocok');
  if (a.pphSetahun - a.potongJanNov !== a.pphDesember) fail('Tuan A: PPh Desember tidak cocok');
}
{ // Tuan B (Lampiran PMK 168/2023 I.2.1.1, 4 bulan)
  const t = f.tuanB;
  if (terRate('A', t.brutoSebulan) !== t.terPersen) fail('Tuan B: tarif TER tidak cocok');
  const bruto = t.brutoSebulan * t.bulanBekerja;
  const neto = bruto - biayaJabatan(bruto, t.bulanBekerja) - 100000 * t.bulanBekerja;
  const pkp = pkpBulatBawahRibuan(neto, 54000000);
  if (pkp !== t.pkp) fail(`Tuan B: PKP ${pkp} != ${t.pkp}`);
  if (pphPasal17(pkp) !== t.pphSetahun) fail('Tuan B: PPh setahun tidak cocok');
  if (3 * t.pphSepNovSebulan - t.pphSetahun !== t.lebihPotong) fail('Tuan B: lebih potong tidak cocok');
}
{ // Tuan N (DJP, tidak tetap bulanan, TER A tiap bulan)
  const n = f.tuanN;
  n.brutoPerBulan.forEach((bruto, i) => {
    const pph = roundIDR(bruto * terRate('A', bruto) / 100);
    if (pph !== n.pphPerBulan[i]) fail(`Tuan N bulan ${i + 1}: ${pph} != ${n.pphPerBulan[i]}`);
  });
  if (n.brutoPerBulan.reduce((x, y) => x + y, 0) !== n.totalBruto) fail('Tuan N: total bruto tidak cocok');
  if (n.pphPerBulan.reduce((x, y) => x + y, 0) !== n.totalPph) fail('Tuan N: total PPh tidak cocok');
}
console.log('Asersi freeze lolos: TER 44/40/41 monoton, PTKP 8 status, Pasal 17, BPJS dua sisi + plafon JP PP45xBPS, fixture Tuan R/A/B/N cocok persis.');

const payload = {
  terBulanan: src.terBulanan,
  terHarian: src.terHarian,
  statusPtkp: src.statusPtkp,
  ptkpKomponen: src.ptkpKomponen,
  pasal17: src.pasal17,
  biayaJabatan: src.biayaJabatan,
  bpjs: src.bpjs,
};
const out = {
  meta: {
    dataset: 'id-payroll',
    sumberResmi: [
      'https://jdih.kemenkeu.go.id/dok/pp-58-tahun-2023/overview',
      'https://jdih.kemenkeu.go.id/dok/pmk-168-tahun-2023',
      'https://peraturan.bpk.go.id/Details/274247/pp-no-58-tahun-2023-tarif-pemotongan-pajak-penghasilan-pasal-21-atas-penghasilan',
      'https://peraturan.bpk.go.id/Details/286951/pmk-no-168-tahun-2023',
      'https://www.pajak.go.id/id/siaran-pers/djp-mudahkan-penghitungan-pph-pasal-21',
      'https://www.bpjsketenagakerjaan.go.id/artikel/18901/artikel-cara-mendaftar-sebagai-peserta-pu-bpjs-ketenagakerjaan.bpjs',
      'https://www.bps.go.id/id/pressrelease/2026/02/05/2546/ekonomi-indonesia-tahun-2025-tumbuh-5-11-persen.html',
    ],
    nomorAturan: [
      'PP 58/2023 (TER PPh 21, berlaku 1 Jan 2024)',
      'PMK 168/2023 (petunjuk pelaksanaan pemotongan PPh 21/26)',
      'UU PPh jo. UU 7/2021 HPP (PTKP Pasal 7, tarif Pasal 17)',
      'Perpres 82/2018 jo. Perpres 64/2020 Pasal 30 & 32 (iuran + plafon BPJS Kesehatan PPU)',
      'PP 44/2015 (JKK/JKM), PP 45/2015 Pasal 28-29 (JP), PP 46/2015 (JHT)',
      'PP 37/2021 jo. PP 6/2025 Pasal 11 (JKP 0,36% = pemerintah 0,22% + rekomposisi JKK 0,14%)',
    ],
    tanggalBerlaku: '2026-03-01',
    validUntil: '2027-03-01',
    frozenAt: '2026-12-13',
    sourceFile: 'scripts/data/id-payroll-source.json',
    sourceSha256: createHash('sha256').update(srcBuf).digest('hex'),
    // sha256 atas payload kanonik (JSON.stringify payload di bawah,
    // tanpa meta) — diverifikasi tes; meta tidak meng-hash dirinya.
    sha256: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
    unverified: [
      'Plafon JP Rp11.086.300 berlaku 1 Mar 2026: surat BPJS Ketenagakerjaan B/1226/022026 (25 Feb 2026) tidak berhasil di-fetch langsung dari domain resmi; nilai dibuktikan hitungan PP 45/2015 Pasal 29 ayat (3) dari plafon lama resmi Rp10.547.400 x 1,0511 (PDB 2025 tumbuh 5,11%, BPS) dibulatkan ke bawah ke Rp100, dan konsisten dengan laporan sekunder. validUntil 2027-03-01 = penyesuaian Maret berikutnya.',
      'Kabar UU/PP 2026 (U2, termasuk penyebutan UU 27/2026 di sumber sekunder): teks resmi tidak diverifikasi dalam sprint ini dan tidak mengubah angka dataset tanpa teks resmi.',
      'Tambahan PTKP istri berpenghasilan digabung: tidak ditanam; engine hanya 8 status standar, di luar itu PTKP kustom berlabel.',
    ],
    verification: 'Identitas + status berlaku PP 58/2023 & PMK 168/2023 diverifikasi di JDIH Kemenkeu dan JDIH BPK; skema TER vs Pasal 17, pemetaan PTKP->kategori, dan nilai PTKP dari siaran pers DJP pajak.go.id. Tabel lampiran TER A/B/C dan contoh lampiran PMK ditranskripsi dari salinan/paparan resmi DJP berfooter pajak.go.id/jdih.kemenkeu.go.id yang ter-host pihak ketiga (halaman JDIH ter-fetch hanya memuat metadata) dan saling cocok antar-render serta dengan siaran pers DJP; contoh resmi Tuan R/A/B/N dihitung ulang dari tabel dan cocok persis (asersi freeze). Tarif BPJS Ketenagakerjaan PU dari halaman resmi bpjsketenagakerjaan.go.id (JKK dibayar pemberi kerja 0,24-1,74%, 0,14% di dalamnya direkomposisi ke JKP per PP 6/2025 Pasal 11); iuran+plafon Kesehatan dari teks Perpres 64/2020 Pasal 30/32. Komponen bruto PMK Pasal 5: iuran JKK/JKM/kesehatan pemberi kerja masuk bruto, JHT/JP pemberi kerja tidak (Pasal 7); PKP dibulatkan ke bawah ribuan penuh (Pasal 8 ayat 4); biaya jabatan 5% maks Rp500.000/bln (Pasal 10). Pembulatan PPh TER bulanan ke rupiah penuh adalah konvensi engine (setengah ke atas), bukan bunyi peraturan yang ditemukan.',
  },
  ...payload,
};
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log('Ditulis:', path.relative(root, outPath), 'sha256 payload:', out.meta.sha256);
