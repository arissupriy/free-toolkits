// Freeze dataset properti Kategori 14 (Sprint GAJ-7): kerangka
// BPHTB/PBB UU HKPD + preset Perda terverifikasi + patokan LTV BI.
// Transkripsi di scripts/data/id-properti-source.json, diverifikasi
// live 2026-12-13 dari sumber resmi bernama di meta: Bapenda DKI
// Jakarta + BPK Perwakilan DKI (Perda DKI 1/2024), PDF Perda Kota
// Bogor 11/2023 di domain Bapenda Kota Bogor (Pasal 6/8/12/13),
// halaman peraturan Bank Indonesia PADG 30/2025 (tabel LTV/FTV).
// Kejujuran delta D-5: preset HANYA 2 daerah yang Perda-nya
// benar-benar terverifikasi; daerah lain = parameter manual
// berlabel "isi dari Perda daerahmu". Persentase NJOP kedua preset
// diatur peraturan kepala daerah dan tidak terverifikasi langsung
// -> manual berlabel, tidak dipreset. Perpanjangan LTV sampai 2027
// (kabar RDG Oktober 2026) UNVERIFIED dari teks PADG -> validUntil
// tetap 2027-01-01 sesuai PADG 30/2025, banner basi sesudahnya.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-properti-source.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));
const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const roundIDR = (x) => Math.floor(x + 0.5);

// --- Kerangka UU HKPD ---
const k = src.kerangka;
if (k.bphtbTarifMaksPersen !== 5) fail('Tarif BPHTB maks bukan 5% (UU 1/2022 Pasal 47)');
if (k.bphtbNpoptkpMin !== 80000000) fail('NPOPTKP min bukan Rp80jt (Pasal 46 ayat 5)');
if (k.bphtbNpoptkpWarisMin !== 300000000) fail('NPOPTKP waris min bukan Rp300jt (Pasal 46 ayat 6)');
if (k.pbbTarifMaksPersen !== 0.5) fail('Tarif PBB-P2 maks bukan 0,5% (Pasal 41)');
if (k.pbbNjoptkpMin !== 10000000) fail('NJOPTKP min bukan Rp10jt (Pasal 40 ayat 3)');
if (k.pbbPersenNjopMin !== 20 || k.pbbPersenNjopMaks !== 100) fail('Persentase NJOP bukan 20-100% (Pasal 40 ayat 5)');

// --- Preset Perda terverifikasi saja ---
if (src.preset.length !== 2) fail(`Preset ${src.preset.length} != 2 daerah terverifikasi GAJ-7`);
const dki = src.preset.find((p) => p.id === 'dki-jakarta');
const bogor = src.preset.find((p) => p.id === 'kota-bogor');
if (!dki || !bogor) fail('Preset DKI/Bogor hilang');
if (dki.bphtbTarifPersen !== 5 || dki.npoptkp !== 250000000 || dki.npoptkpWaris !== 1000000000) fail('DKI BPHTB bukan 5%/250jt/1M (Perda 1/2024)');
if (dki.pbbTarifPersen !== 0.5 || dki.pbbTarifPanganPersen !== 0.25 || dki.njoptkp !== 60000000) fail('DKI PBB bukan 0,5%/0,25%/60jt (Perda 1/2024)');
if (bogor.bphtbTarifPersen !== 5 || bogor.npoptkp !== 80000000 || bogor.npoptkpWaris !== 300000000) fail('Bogor BPHTB bukan 5%/80jt/300jt (Perda 11/2023 Pasal 12-13)');
if (bogor.njoptkp !== 50000000) fail('Bogor NJOPTKP bukan Rp50jt (Perda 11/2023 Pasal 6 ayat 3)');
if (bogor.pbbTarifPersen !== 0.25) fail('Bogor tarif PBB bukan tunggal 0,25% (Perda 4/2025)');
for (const p of src.preset) {
  if (p.npoptkp < k.bphtbNpoptkpMin) fail(`${p.nama} NPOPTKP di bawah lantai UU`);
  if (p.npoptkpWaris < k.bphtbNpoptkpWarisMin) fail(`${p.nama} NPOPTKP waris di bawah lantai UU`);
  if (p.bphtbTarifPersen > k.bphtbTarifMaksPersen) fail(`${p.nama} tarif BPHTB di atas plafon UU`);
  if (p.pbbTarifPersen > k.pbbTarifMaksPersen) fail(`${p.nama} tarif PBB di atas plafon UU`);
  if (p.njoptkp < k.pbbNjoptkpMin) fail(`${p.nama} NJOPTKP di bawah lantai UU`);
  if (p.persenNjop !== null) fail(`${p.nama} persentase NJOP harus manual (belum terverifikasi langsung)`);
  if (!p.sumber.every((u) => u.includes('.go.id'))) fail(`${p.nama} sumber preset harus domain resmi .go.id`);
  // Fixture silang: BPHTB harga Rp1M hak pertama.
  const bphtb1M = roundIDR(Math.max(0, 1000000000 - p.npoptkp) * p.bphtbTarifPersen / 100);
  const harap = p.id === 'dki-jakarta' ? 37500000 : 46000000;
  if (bphtb1M !== harap) fail(`${p.nama} fixture BPHTB Rp1M ${bphtb1M} != ${harap}`);
}

// --- LTV Bank Indonesia PADG 30/2025 ---
const ltv = src.ltv;
if (ltv.memenuhiNplPersen !== 100) fail('LTV bank memenuhi NPL/NPF bukan 100% (PADG 30/2025)');
if (ltv.tidakMemenuhi.length !== 4) fail('Tabel LTV tidak-memenuhi harus 4 baris tipe properti');
const harapLtv = [[95, 90], [95, 95], [100, 95], [95, 90]];
ltv.tidakMemenuhi.forEach((r, i) => {
  if (r.fasilitas1 !== harapLtv[i][0] || r.fasilitas2dst !== harapLtv[i][1]) fail(`LTV baris ${i} bukan tabel PADG 30/2025`);
});
if (ltv.validUntil !== '2027-01-01') fail('validUntil LTV harus 2027-01-01 (batasan PADG 30/2025 sampai 31 Des 2026)');
if (!ltv.sumber.every((u) => u.includes('bi.go.id'))) fail('Sumber LTV harus bi.go.id');
console.log('Asersi freeze lolos: kerangka UU HKPD (BPHTB maks 5%, NPOPTKP min 80jt/waris 300jt, PBB maks 0,5%, NJOPTKP min 10jt, persentase NJOP 20-100%), preset DKI 1/2024 + Bogor 11/2023 jo. 4/2025 terverifikasi resmi, persentase NJOP manual, LTV PADG 30/2025 tabel persis.');

const sha = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sourceSha256 = createHash('sha256').update(srcBuf).digest('hex');

const bphtbPayload = { dicekPada: src.dicekPada, kerangka: k, preset: src.preset };
writeFileSync(path.join(root, 'src', 'data', 'id-bphtb-pbb.json'), JSON.stringify({
  meta: {
    dataset: 'id-bphtb-pbb',
    sumberResmi: src.preset.flatMap((p) => p.sumber),
    nomorAturan: [
      'UU 1/2022 (UU HKPD) Pasal 38-43 PBB-P2: NJOPTKP paling sedikit Rp10.000.000, persentase NJOP 20-100%, tarif paling tinggi 0,5%',
      'UU 1/2022 (UU HKPD) Pasal 44-49 BPHTB: NPOP harga transaksi/nilai pasar, NPOPTKP paling sedikit Rp80.000.000 hak pertama dan Rp300.000.000 waris/hibah wasiat keluarga sedarah satu derajat, tarif paling tinggi 5%, pokok = tarif x (dasar - NPOPTKP)',
      'Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024: BPHTB 5%, NPOPTKP Rp250.000.000 / waris Rp1.000.000.000, PBB-P2 0,5% (pangan/ternak 0,25%), NJOPTKP Rp60.000.000',
      'Perda Kota Bogor Nomor 11 Tahun 2023 Pasal 6/12/13 jo. Perda Nomor 4 Tahun 2025: BPHTB 5%, NPOPTKP Rp80.000.000 / waris Rp300.000.000, NJOPTKP Rp50.000.000, tarif PBB-P2 tunggal 0,25%',
    ],
    tanggalBerlaku: '2024-01-05',
    validUntil: '2027-12-13',
    frozenAt: src.dicekPada,
    sha256: sha(bphtbPayload),
    sourceSha256,
    unverified: [
      'UNVERIFIED: NPOPTKP/NJOPTKP/tarif daerah selain DKI Jakarta dan Kota Bogor — mode manual berlabel isi dari Perda daerahmu, tidak dipreset dari blog/incumbent (delta D-5)',
      'UNVERIFIED: persentase NJOP untuk perhitungan PBB-P2 DKI (Pergub 17/2024) dan Kota Bogor (Peraturan Wali Kota) — input manual berlabel isi dari SPPT',
      'UNVERIFIED: tarif PBB-P2 Kota Bogor 0,25% jo. Perda 4/2025 terkonfirmasi keberadaan Perda-nya di JDIH BPK dan transkripsi teks perubahannya, tetapi PDF resmi Perda 4/2025 tidak ter-fetch langsung dari domain Kota Bogor saat freeze',
      'UNVERIFIED: pengurangan/pembebasan BPHTB-PBB berkala (Kepgub/Perwali insentif, MBR, pemutihan) tidak dimodelkan — periksa pengumuman Bapenda setempat',
      'Biaya notaris/PPAT bukan tarif resmi dataset ini — kisaran estimasi persen yang dapat diedit pengguna',
    ],
  },
  ...bphtbPayload,
}, null, 2) + '\n');

const kprPayload = { dicekPada: src.dicekPada, ltv };
writeFileSync(path.join(root, 'src', 'data', 'id-kpr-ltv.json'), JSON.stringify({
  meta: {
    dataset: 'id-kpr-ltv',
    sumberResmi: ltv.sumber,
    nomorAturan: [
      'PADG Nomor 30 Tahun 2025 tentang Perubahan Ketujuh atas PADG 21/25/PADG/2019: batasan rasio LTV/FTV kredit/pembiayaan properti — bank memenuhi persyaratan NPL/NPF paling tinggi 100% semua tipe; bank tidak memenuhi 90-100% per tipe/fasilitas; berlaku 1 Januari 2026 sampai 31 Desember 2026',
    ],
    tanggalBerlaku: '2026-01-01',
    validUntil: ltv.validUntil,
    frozenAt: src.dicekPada,
    sha256: sha(kprPayload),
    sourceSha256,
    unverified: [
      'UNVERIFIED: perpanjangan pelonggaran LTV sampai 31 Desember 2027 (kabar keputusan RDG Bank Indonesia Oktober 2026) belum terverifikasi dari teks PADG resmi saat freeze — banner basi menyala sesudah 31 Desember 2026 sampai dataset diperbarui',
      'Tanpa dataset bunga/nama bank: bunga fixed/floating adalah asumsi pengguna berlabel, bukan penawaran bank',
      'LTV adalah batas atas kebijakan makroprudensial, bukan jaminan persetujuan/DP 0% — bank menilai kemampuan bayar pemohon',
    ],
  },
  ...kprPayload,
}, null, 2) + '\n');
console.log('Dataset ditulis: src/data/id-bphtb-pbb.json + src/data/id-kpr-ltv.json');
