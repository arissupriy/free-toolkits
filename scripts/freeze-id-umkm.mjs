// Freeze dataset UMKM Kategori 14 (Sprint GAJ-6): fee marketplace +
// PPh final UMKM. Transkripsi di scripts/data/id-umkm-source.json,
// diverifikasi live 2026-12-13 dari sumber resmi bernama di meta:
// halaman Seller University Tokopedia & TikTok Shop (Pengenalan
// Biaya Penjual diperbarui 02/11/2026; Biaya Komisi Dinamis
// 16/09/2026, 30 kategori + contoh resmi sepatu/laptop), halaman
// Pusat Edukasi Penjual Shopee (Biaya Pembayaran Mall), teks PP
// 20/2026 + penjelasan PP 55/2022 Pasal 60 contoh Tuan R di
// pajak.go.id (DJP), ringkasan PMK 164/2023 JDIH Kemenkeu.
// Kejujuran delta D-6: tabel admin Shopee per subkategori dan
// komisi ojol food tidak terverifikasi dari halaman resmi yang
// ter-fetch langsung -> mode manual berlabel, TIDAK dipreset dari
// blog/incumbent. Umur snapshot fee terpendek di kategori: 3 bulan.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'id-umkm-source.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));
const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const roundIDR = (x) => Math.floor(x + 0.5);

// --- Fee Tokopedia/TikTok: struktur resmi ---
const tt = src.fee.tokopediaTiktok;
if (tt.komisiPlatform.minPersen !== 2.5 || tt.komisiPlatform.maksPersen !== 12.2) fail('Komisi platform bukan rentang resmi 2,5-12,20%');
const din = tt.komisiDinamis;
if (din.kategori.length !== 30) fail(`Kategori komisi dinamis ${din.kategori.length} != 30 tabel resmi`);
if (din.capPerItem !== 60000) fail('Cap komisi dinamis bukan Rp60.000/item');
for (const k of din.kategori) {
  if (k.persen < 3 || k.persen > 8) fail(`Komisi dinamis ${k.nama} ${k.persen}% di luar rentang resmi 3-8%`);
}
if (new Set(din.kategori.map((k) => k.nama)).size !== 30) fail('Nama kategori komisi dinamis duplikat');
const ex = din.contohResmi;
if (Math.min(roundIDR(ex.sepatuHarga * ex.sepatuPersen / 100), din.capPerItem) !== ex.sepatuFee) fail('Contoh resmi sepatu tidak cocok');
if (roundIDR(ex.laptopHarga * ex.laptopPersen / 100) !== ex.laptopFeeTanpaCap) fail('Contoh resmi laptop tanpa cap tidak cocok');
if (Math.min(ex.laptopFeeTanpaCap, din.capPerItem) !== ex.laptopFeeFinal) fail('Contoh resmi laptop cap tidak cocok');
if (ex.sepatuFee + ex.laptopFeeFinal !== ex.total) fail('Contoh resmi total tidak menutup');
if (tt.pemrosesanPesananPerPesanan !== 1250) fail('Pemrosesan pesanan bukan Rp1.250');
if (tt.logistikPerPesanan.min !== 540 || tt.logistikPerPesanan.maks !== 5060) fail('Logistik bukan rentang resmi Rp540-Rp5.060');
if (tt.layananMall.persen !== 1.8 || tt.layananMall.capPerProduk !== 50000) fail('Layanan Mall bukan 1,8% maks Rp50.000');
if (tt.growthXtraOpsional.minPersen !== 2 || tt.growthXtraOpsional.maksPersen !== 4) fail('Growth Xtra bukan 2-4%');
if (tt.preOrderOpsionalPersen !== 3) fail('Pre-order bukan 3%');
// --- Shopee/ojol: manual, tidak boleh ada preset persen admin ---
if (src.fee.shopee.adminPerKategori !== 'manual') fail('Admin Shopee harus manual (belum terverifikasi resmi langsung)');
if (src.fee.shopee.pembayaranMall.persen !== 1.8 || src.fee.shopee.pembayaranMall.capPerKuantitas !== 50000) fail('Pembayaran Mall Shopee bukan 1,8% maks Rp50.000');
if (src.fee.ojolFood.mode !== 'manual' || 'persen' in src.fee.ojolFood) fail('Ojol food harus manual tanpa preset persen');

// --- PPh final UMKM: PP 55/2022 jo. PP 20/2026 ---
const p = src.pajak;
if (p.tarifPersen !== 0.5) fail('Tarif PPh final bukan 0,5% (Pasal 56 ayat 2)');
if (p.plafonOmzet !== 4800000000) fail('Plafon omzet bukan Rp4,8 miliar (Pasal 57 ayat 1)');
if (p.bebasOrangPribadi !== 500000000) fail('Bebas orang pribadi bukan Rp500 juta (Pasal 60 ayat 2)');
if (p.jangka.koperasiTahunPajak !== 4) fail('Jangka koperasi bukan 4 tahun pajak (Pasal 57 ayat 2 huruf f)');
if (p.setorTanggal !== 15) fail('Tenggat setor bukan tanggal 15 bulan berikutnya (PMK 164/2023)');
const f = p.fixtureTuanR;
let kumulatif = 0;
f.omzet.forEach((omzet, i) => {
  const sebelum = kumulatif; kumulatif += omzet;
  const kena = Math.max(0, kumulatif - p.bebasOrangPribadi) - Math.max(0, sebelum - p.bebasOrangPribadi);
  if (kena !== f.kenaPajak[i]) fail(`Fixture Tuan R bulan ${i + 1}: kena ${kena} != contoh resmi ${f.kenaPajak[i]}`);
  if (roundIDR(kena * p.tarifPersen / 100) !== f.pph[i]) fail(`Fixture Tuan R bulan ${i + 1}: PPh tidak cocok contoh resmi`);
});
if (f.omzet.reduce((a, b) => a + b, 0) !== f.totalOmzet) fail('Fixture Tuan R total omzet tidak menutup');
if (f.kenaPajak.reduce((a, b) => a + b, 0) !== f.totalKenaPajak) fail('Fixture Tuan R total kena pajak tidak menutup');
if (f.pph.reduce((a, b) => a + b, 0) !== f.totalPph) fail('Fixture Tuan R total PPh tidak menutup');
console.log('Asersi freeze lolos: komisi dinamis 30 kategori 3-8% cap Rp60rb + contoh resmi cocok, struktur fee Tokopedia/TikTok + pembayaran Mall Shopee resmi, Shopee-admin/ojol manual, PPh final 0,5%/Rp4,8M/Rp500jt + fixture Tuan R resmi cocok persis.');

const sha = (o) => createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sourceSha256 = createHash('sha256').update(srcBuf).digest('hex');

const feePayload = { dicekPada: src.fee.dicekPada, tokopediaTiktok: tt, shopee: src.fee.shopee, ojolFood: src.fee.ojolFood, tokoSendiri: src.fee.tokoSendiri };
writeFileSync(path.join(root, 'src', 'data', 'id-marketplace-fee.json'), JSON.stringify({
  meta: {
    dataset: 'id-marketplace-fee',
    sumberResmi: [...tt.sumber, ...src.fee.shopee.sumber],
    nomorAturan: [
      'Seller University Tokopedia & TikTok Shop by Tokopedia — Pengenalan Biaya Penjual (diperbarui 02/11/2026): komisi platform 2,5-12,20% per subkategori/tipe penjual, komisi dinamis 3-8% maks Rp60.000/produk, pemrosesan pesanan Rp1.250/pesanan, logistik Rp540-Rp5.060/pesanan, layanan Mall 1,8% maks Rp50.000/produk, Growth Xtra opsional 2-4%, pre-order opsional 3%',
      'Seller University Tokopedia & TikTok Shop — Biaya Komisi Dinamis (diperbarui 16/09/2026): tabel 30 kategori termasuk pajak, cap Rp60.000/item sejak 16 September 2026, rumus (harga - diskon penjual) x tarif, contoh resmi sepatu Rp500.000x8%=Rp40.000 + laptop Rp20.000.000x4% kena cap Rp60.000',
      'Pusat Edukasi Penjual Shopee — Ketentuan Biaya untuk Penjual Shopee Mall (article/6756): Biaya Pembayaran Mall 1,8% maks Rp50.000 per kuantitas produk, sama rata semua kategori, termasuk PPN, dasar harga asli dikurangi diskon/voucher penjual',
    ],
    tanggalBerlaku: '2026-11-02',
    // Umur maksimum snapshot fee TERPENDEK di kategori (delta D-6):
    // 3 bulan sejak dicek — melewatinya banner basi menyala.
    validUntil: '2027-03-13',
    frozenAt: '2026-12-13',
    sourceFile: 'scripts/data/id-umkm-source.json',
    sourceSha256,
    sha256: sha(feePayload),
    unverified: [
      'Tabel Biaya Administrasi Shopee per subkategori (Non-Star/Star/Mall) TIDAK berhasil di-fetch langsung dari seller.shopee.co.id dalam sprint ini, jadi tidak dipreset dari sumber sekunder/blog seller: persen admin Shopee adalah isian manual pengguna dari Seller Centre-nya, berlabel fee kustom sejak awal. Yang terverifikasi resmi langsung hanya Biaya Pembayaran Shopee Mall 1,8% maks Rp50.000.',
      'Komisi merchant ojol food (GoFood/GrabFood/ShopeeFood) tidak diumumkan terbuka sebagai tarif standar di halaman resmi yang terverifikasi sprint ini dan diatur per perjanjian merchant: mode manual berlabel perjanjian, tanpa preset persen.',
      'Komisi platform Tokopedia/TikTok Shop persis per subkategori produk (rentang resmi 2,5-12,20%) ada di halaman resmi terpisah/Seller Center per produk: tool memakai rentang resmi sebagai pagar isian, persen persis diisi pengguna dari Seller Center-nya.',
      'Pungutan PPh Pasal 22 marketplace (PMK 37/2025) adalah pajak, bukan fee platform, dan tidak dicampur ke batang untung; diarahkan ke pajak-umkm. Status/timing pungutan per platform berubah-ubah dan tidak dibekukan sebagai fee.',
      'Diskon komisi platform (GMV Max/Growth Xtra), program opsional lain, iklan, dan afiliasi tidak dimodelkan sebagai preset; persen program opsional yang diisi pengguna adalah fee kustom berlabel.',
    ],
    verification: 'Halaman Pengenalan Biaya Penjual dan Biaya Komisi Dinamis dibaca langsung dari seller-id.tokopedia.com pada 2026-12-13 (tanggal diperbarui halaman 02/11/2026 dan 16/09/2026); tabel 30 kategori komisi dinamis ditranskripsi utuh dan contoh perhitungan resmi di halaman yang sama direproduksi persis oleh asersi freeze. Halaman Ketentuan Biaya Shopee Mall dibaca langsung dari seller.shopee.co.id/edu/article/6756 pada 2026-12-13.',
  },
  ...feePayload,
}, null, 2) + '\n');

const pajakPayload = { tarifPersen: p.tarifPersen, plafonOmzet: p.plafonOmzet, bebasOrangPribadi: p.bebasOrangPribadi, subjek: p.subjek, jangka: p.jangka, setorTanggal: p.setorTanggal, kapKjs: p.kapKjs, fixtureTuanR: f };
writeFileSync(path.join(root, 'src', 'data', 'id-pph-umkm.json'), JSON.stringify({
  meta: {
    dataset: 'id-pph-umkm',
    sumberResmi: [
      'https://pajak.go.id/id/peraturan/2v3qBj01rD-20-tahun-2026',
      'https://pajak.go.id/peraturan/MdMzuqBYlx',
      'https://jdih.kemenkeu.go.id/dok/pmk-164-tahun-2023/summary',
    ],
    nomorAturan: [
      'PP 20/2026 tentang Perubahan atas PP 55/2022 (diundangkan 22 April 2026, LN 2026 No.43; teks resmi pajak.go.id/DJP): Pasal 56 tarif final 0,5% + pengecualian jasa pekerjaan bebas (termasuk kreator konten daring), Pasal 57 subjek hanya orang pribadi + perseroan perorangan 1 orang + koperasi dengan peredaran bruto tidak melebihi Rp4.800.000.000/1 Tahun Pajak, koperasi maks 4 Tahun Pajak sejak terdaftar, Pasal 58 peredaran bruto agregat (termasuk suami-istri + perseroan perorangan yang didirikan), Pasal 59 dihapus (orang pribadi & perseroan perorangan tanpa batas waktu), Pasal II ketentuan peralihan (CV/firma/PT biasa/BUMDes lama sampai jangka waktunya habis; koperasi lama s.d. 2029)',
      'PP 55/2022 tentang Penyesuaian Pengaturan di Bidang Pajak Penghasilan (teks + penjelasan resmi pajak.go.id/DJP): Pasal 60 ayat (2) bagian peredaran bruto orang pribadi sampai Rp500.000.000/1 Tahun Pajak tidak dikenai PPh, dihitung kumulatif; penjelasan Pasal 60 contoh resmi Tuan R (omzet Rp1,2 miliar, kena pajak Rp700 juta, PPh Rp3.500.000) menjadi fixture; penjelasan Pasal 61 melewati Rp4,8 miliar di tengah tahun tetap final sampai akhir tahun pajak itu',
      'PMK 164/2023 tentang Tata Cara Pengenaan PPh atas Penghasilan WP Peredaran Bruto Tertentu (JDIH Kemenkeu): dasar peredaran bruto setiap bulan, setor sendiri setiap bulan paling lambat tanggal 15 bulan berikutnya, kode billing KAP-KJS 411128-420 menurut materi edukasi DJP',
    ],
    tanggalBerlaku: '2026-04-22',
    validUntil: '2027-12-13',
    frozenAt: '2026-12-13',
    sourceFile: 'scripts/data/id-umkm-source.json',
    sourceSha256,
    sha256: sha(pajakPayload),
    unverified: [
      'Kelayakan per pengguna (subjek PP 20/2026, agregasi suami-istri/perseroan perorangan, jasa pekerjaan bebas, ketentuan peralihan CV/firma/PT/BUMDes lama) ditentukan DJP, bukan tool ini; tool menghitung skema final untuk subjek yang dipilih dan menyatakan batasnya.',
      'Pungutan PPh Pasal 22 oleh marketplace yang ditunjuk (PMK 37/2025) dapat menjadi pelunasan PPh final atas penjualan yang sama; tool tidak menguranginya otomatis karena status pungutan per platform/transaksi adalah data pengguna — dinyatakan di UI agar tidak setor ganda.',
      'Pembulatan rupiah PPh per bulan mengikuti konvensi integer rupiah tool (setengah ke atas); peraturan contoh resmi memakai angka bulat sehingga tidak membuktikan aturan pembulatan pecahan rupiah.',
      'Geser tenggat setor dari hari libur memakai dataset SKB id-holidays berlabel snapshot + akhir pekan; ketentuan hari libur resmi yang berlaku tetap milik DJP/kalender resmi.',
    ],
    verification: 'Teks PP 20/2026 dibaca lengkap dari pajak.go.id (DJP) pada 2026-12-13: Pasal 56 ayat (2) tarif 0,5%, Pasal 57 ayat (1) subjek + plafon Rp4.800.000.000, ayat (2) huruf f koperasi 4 Tahun Pajak, ayat (4) sekali melewati plafon/agregat tidak dapat memakai final lagi tahun berikutnya, Pasal 58 agregasi, Pasal 59 dihapus, Pasal II peralihan, ditetapkan/diundangkan 22 April 2026 LN 2026 No.43. Penjelasan PP 55/2022 di pajak.go.id: contoh Tuan R Pasal 60 direproduksi persis sebagai fixture dan contoh Pasal 61 (melewati plafon Agustus tetap final sampai akhir tahun). Ringkasan resmi PMK 164/2023 JDIH Kemenkeu: setor paling lambat tanggal 15 bulan berikutnya.',
  },
  ...pajakPayload,
}, null, 2) + '\n');
console.log('Ditulis: src/data/id-marketplace-fee.json sha256', sha(feePayload), '+ src/data/id-pph-umkm.json sha256', sha(pajakPayload));
