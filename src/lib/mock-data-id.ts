// Mock Data Generator Indonesia (Wave B): data contoh fiktif berlabel
// untuk pengembangan/demo — nama, alamat, kota/provinsi, UMKM, produk,
// order — deterministik dari seed (seed sama = data sama persis,
// bisa dibagikan lewat URL). SENGAJA tanpa NIK/NPWP/nomor rekening:
// tidak ada kolom identitas resmi, email memakai domain .example
// (tercadang RFC 2606, tidak bisa menerima surat), telepon memakai
// blok 0000 dan kolomnya bernama telepon_fiktif.
// Murni, tanpa DOM — diuji di tests/mock-data-id.test.mjs.
// Beda dari tab data palsu lorem-ipsum-generator (faker generik):
// di sini skema preset Indonesia siap ekspor JSON/CSV/SQL/TypeScript.

export type PresetId = 'pelanggan' | 'order' | 'produk' | 'karyawan' | 'umkm';
export type Baris = Record<string, string | number>;

export const PRESET: Array<{ id: PresetId; label: string; labelEn: string; ikon: string; deskripsi: string; deskripsiEn: string; tabel: string }> = [
  { id: 'pelanggan', label: 'Pelanggan', labelEn: 'Customers', ikon: '👥', deskripsi: 'Nama, kontak fiktif, kota & provinsi', deskripsiEn: 'Names, fictitious contacts, city & province', tabel: 'pelanggan' },
  { id: 'order', label: 'Order', labelEn: 'Orders', ikon: '🧾', deskripsi: 'Pesanan UMKM: produk, qty, total, status', deskripsiEn: 'Small-business orders: product, qty, total, status', tabel: 'orders' },
  { id: 'produk', label: 'Produk', labelEn: 'Products', ikon: '📦', deskripsi: 'Katalog produk, harga, stok, SKU', deskripsiEn: 'Product catalog, price, stock, SKU', tabel: 'produk' },
  { id: 'karyawan', label: 'Karyawan', labelEn: 'Employees', ikon: '💼', deskripsi: 'Nama, jabatan, departemen, gaji pokok', deskripsiEn: 'Names, job title, department, base salary', tabel: 'karyawan' },
  { id: 'umkm', label: 'UMKM', labelEn: 'Small businesses (UMKM)', ikon: '🏪', deskripsi: 'Nama usaha, bidang, kota, omzet/bulan', deskripsiEn: 'Business name, sector, city, monthly revenue', tabel: 'umkm' },
];

// --- RNG deterministik: hash seed teks -> mulberry32 -----------------
export function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function buatRng(seed: string): () => number {
  let a = hashSeed(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Kolam data (nama umum Indonesia; kombinasi acak = fiktif) -------
const DEPAN = ['Agus', 'Ahmad', 'Andi', 'Anisa', 'Arif', 'Ayu', 'Bambang', 'Bayu', 'Budi', 'Citra',
  'Dedi', 'Dewi', 'Dian', 'Dimas', 'Dina', 'Eko', 'Endah', 'Fajar', 'Fitri', 'Galih',
  'Gita', 'Hadi', 'Hana', 'Hendra', 'Heru', 'Indah', 'Intan', 'Irwan', 'Joko', 'Kartika',
  'Lestari', 'Lia', 'Lukman', 'Maya', 'Mega', 'Muhammad', 'Nadia', 'Nina', 'Novi', 'Nur',
  'Putra', 'Putri', 'Rahmat', 'Rani', 'Ratna', 'Rian', 'Rina', 'Rizki', 'Rudi', 'Sari',
  'Sinta', 'Slamet', 'Sri', 'Tania', 'Teguh', 'Tina', 'Tri', 'Vina', 'Wahyu', 'Wati',
  'Wulan', 'Yoga', 'Yudi', 'Yuni', 'Yusuf', 'Zahra', 'Made', 'Kadek', 'Nyoman', 'Wayan',
  'Putu', 'Komang', 'Irfan', 'Fikri', 'Salma', 'Bagus', 'Cahya', 'Damar', 'Kirana', 'Larisa'];
const BELAKANG = ['Saputra', 'Saputri', 'Wijaya', 'Santoso', 'Pratama', 'Kusuma', 'Nugroho', 'Hidayat',
  'Rahmawati', 'Anggraini', 'Puspita', 'Handoko', 'Setiawan', 'Firmansyah', 'Utama', 'Permata',
  'Mahardika', 'Nugraha', 'Saputro', 'Wibowo', 'Hartono', 'Gunawan', 'Salim', 'Halim',
  'Pramudya', 'Aditya', 'Ramadhan', 'Fauzi', 'Maulana', 'Hakim', 'Syahputra', 'Nugraheni',
  'Larasati', 'Pangestu', 'Wicaksono', 'Budiman', 'Kurniawan', 'Suryadi', 'Hartawan', 'Lubis',
  'Nasution', 'Siregar', 'Hutagalung', 'Simanjuntak', 'Manurung', 'Panggabean', 'Sihombing'];
const KOTA: Array<[string, string]> = [
  ['Jakarta', 'DKI Jakarta'], ['Bogor', 'Jawa Barat'], ['Depok', 'Jawa Barat'],
  ['Bekasi', 'Jawa Barat'], ['Bandung', 'Jawa Barat'], ['Semarang', 'Jawa Tengah'],
  ['Solo', 'Jawa Tengah'], ['Yogyakarta', 'DI Yogyakarta'], ['Surabaya', 'Jawa Timur'],
  ['Malang', 'Jawa Timur'], ['Kediri', 'Jawa Timur'], ['Medan', 'Sumatera Utara'],
  ['Palembang', 'Sumatera Selatan'], ['Padang', 'Sumatera Barat'], ['Pekanbaru', 'Riau'],
  ['Batam', 'Kepulauan Riau'], ['Makassar', 'Sulawesi Selatan'], ['Manado', 'Sulawesi Utara'],
  ['Denpasar', 'Bali'], ['Mataram', 'Nusa Tenggara Barat'], ['Kupang', 'Nusa Tenggara Timur'],
  ['Pontianak', 'Kalimantan Barat'], ['Banjarmasin', 'Kalimantan Selatan'],
  ['Balikpapan', 'Kalimantan Timur'], ['Samarinda', 'Kalimantan Timur'],
  ['Jayapura', 'Papua'], ['Ambon', 'Maluku'], ['Banda Aceh', 'Aceh'],
  ['Lampung', 'Lampung'], ['Jambi', 'Jambi'], ['Bengkulu', 'Bengkulu'],
  ['Cirebon', 'Jawa Barat'], ['Tegal', 'Jawa Tengah'], ['Purwokerto', 'Jawa Tengah'],
  ['Madiun', 'Jawa Timur'], ['Jember', 'Jawa Timur'], ['Serang', 'Banten'],
  ['Tangerang', 'Banten'], ['Cilegon', 'Banten'], ['Kendari', 'Sulawesi Tenggara'],
];
const JALAN = ['Merdeka', 'Sudirman', 'Diponegoro', 'Gajah Mada', 'Ahmad Yani', 'Kartini',
  'Pahlawan', 'Kenanga', 'Melati', 'Anggrek', 'Cendana', 'Flamboyan', 'Mawar', 'Dahlia',
  'Sisingamangaraja', 'Imam Bonjol', 'Hasanuddin', 'Veteran', 'Pemuda', 'Kebon Jeruk'];
const USAHA_A = ['Warung', 'Kedai', 'Toko', 'Dapur', 'Bengkel', 'Studio', 'Roti', 'Kopi', 'Sate', 'Bakso',
  'Laundry', 'Salon', 'Konveksi', 'Percetakan', 'Sembako', 'Batik', 'Kerajinan', 'Furniture', 'Elektronik', 'Farmasi'];
const USAHA_B = ['Senja', 'Barokah', 'Sejahtera', 'Makmur', 'Jaya', 'Rasa', 'Nusantara', 'Keluarga',
  'Berkah', 'Sederhana', 'Maju Bersama', 'Cahaya', 'Pagi', 'Sore', 'Kita', 'Bersama'];
const BIDANG = ['Kuliner', 'Fesyen', 'Kerajinan', 'Jasa', 'Ritel', 'Pertanian', 'Teknologi', 'Kesehatan', 'Pendidikan', 'Otomotif'];
const PRODUK: Array<[string, string, number, number]> = [
  ['Kopi Arabika 200g', 'Minuman', 45000, 120000], ['Kopi Robusta 200g', 'Minuman', 30000, 75000],
  ['Teh Melati 100g', 'Minuman', 15000, 40000], ['Sambal Bawang 150ml', 'Makanan', 18000, 45000],
  ['Keripik Singkong Balado', 'Makanan', 12000, 30000], ['Rendang Kemasan 250g', 'Makanan', 55000, 110000],
  ['Batik Tulis Mega Mendung', 'Fesyen', 250000, 750000], ['Kaos Polos Katun', 'Fesyen', 45000, 99000],
  ['Tas Anyaman Pandan', 'Kerajinan', 65000, 180000], ['Dompet Kulit Sintetis', 'Fesyen', 55000, 150000],
  ['Madu Hutan 500ml', 'Kesehatan', 85000, 180000], ['Minyak Herbal 100ml', 'Kesehatan', 35000, 80000],
  ['Beras Premium 5kg', 'Sembako', 68000, 85000], ['Gula Aren 1kg', 'Sembako', 28000, 45000],
  ['Sabun Kopi Alami', 'Kecantikan', 22000, 48000], ['Lilin Aromaterapi', 'Rumah Tangga', 38000, 95000],
  ['Notebook A5 Daur Ulang', 'Alat Tulis', 25000, 60000], ['Pulpen Gel 0.5 (12 pcs)', 'Alat Tulis', 30000, 55000],
  ['Tumbler Stainless 500ml', 'Rumah Tangga', 75000, 160000], ['Hoodie Fleece', 'Fesyen', 120000, 250000],
];
const JABATAN: Array<[string, string, number, number]> = [
  ['Staf Administrasi', 'Operasional', 3500000, 5500000], ['Kasir', 'Operasional', 3200000, 4500000],
  ['Barista', 'Operasional', 3300000, 5000000], ['Koki', 'Dapur', 4000000, 7000000],
  ['Sales Lapangan', 'Penjualan', 3800000, 6500000], ['Admin Media Sosial', 'Pemasaran', 4000000, 7000000],
  ['Desainer Grafis', 'Pemasaran', 5000000, 9000000], ['Programmer', 'Teknologi', 7000000, 15000000],
  ['Akuntan', 'Keuangan', 5500000, 10000000], ['Manajer Toko', 'Manajemen', 8000000, 14000000],
  ['Kurir', 'Logistik', 3200000, 4800000], ['Petugas Gudang', 'Logistik', 3300000, 5000000],
];
const STATUS_ORDER = ['baru', 'diproses', 'dikirim', 'selesai', 'selesai', 'selesai', 'dibatalkan'];
const BAYAR = ['QRIS', 'Transfer Bank', 'E-Wallet', 'Tunai', 'COD'];
const KANAL = ['Toko Fisik', 'WhatsApp', 'Marketplace', 'Instagram', 'Situs Web'];

function pilih<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}
function bulat(rng: () => number, min: number, max: number, langkah = 1): number {
  const n = Math.floor((min + rng() * (max - min)) / langkah) * langkah;
  return Math.max(min, n);
}
function nama(rng: () => number): string {
  return `${pilih(rng, DEPAN)} ${pilih(rng, BELAKANG)}`;
}
function emailDari(namaLengkap: string, i: number): string {
  const slug = namaLengkap.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '');
  return `${slug}${i + 1}@contoh.example`;
}
function teleponFiktif(rng: () => number): string {
  // Blok 0000 + 4 digit: pola fiktif yang jelas, kolom bernama _fiktif.
  return `0812-0000-${String(Math.floor(rng() * 10000)).padStart(4, '0')}`;
}
function alamat(rng: () => number): string {
  return `Jl. ${pilih(rng, JALAN)} No. ${bulat(rng, 1, 199)}`;
}
function tanggal(rng: () => number): string {
  // 2025-01-01 .. 2026-12-31 deterministik dari rng.
  const hari = Math.floor(rng() * 730);
  const d = new Date(Date.UTC(2025, 0, 1 + hari));
  return d.toISOString().slice(0, 10);
}

export function generateMock(preset: PresetId, jumlah: number, seed: string): Baris[] {
  const n = Math.max(1, Math.min(1000, Number.isFinite(jumlah) ? Math.floor(jumlah) : 10));
  const rng = buatRng(`${preset}:${seed}`);
  const rows: Baris[] = [];
  for (let i = 0; i < n; i++) {
    const [kota, provinsi] = pilih(rng, KOTA);
    if (preset === 'pelanggan') {
      const nm = nama(rng);
      rows.push({
        id: i + 1, nama: nm, email: emailDari(nm, i),
        telepon_fiktif: teleponFiktif(rng), alamat: alamat(rng),
        kota, provinsi, terdaftar_pada: tanggal(rng),
        total_belanja_idr: bulat(rng, 0, 5000000, 1000),
      });
    } else if (preset === 'order') {
      const [produk, , min, max] = pilih(rng, PRODUK);
      const harga = bulat(rng, min, max, 500);
      const qty = bulat(rng, 1, 12);
      rows.push({
        id: `ORD-${String(i + 1).padStart(4, '0')}`, tanggal: tanggal(rng),
        pelanggan: nama(rng), produk, qty, harga_satuan_idr: harga,
        total_idr: harga * qty, status: pilih(rng, STATUS_ORDER),
        pembayaran: pilih(rng, BAYAR), kanal: pilih(rng, KANAL), kota_tujuan: kota,
      });
    } else if (preset === 'produk') {
      const [produk, kategori, min, max] = pilih(rng, PRODUK);
      rows.push({
        sku: `SKU-${String(i + 1).padStart(4, '0')}`, nama: produk, kategori,
        harga_idr: bulat(rng, min, max, 500), stok: bulat(rng, 0, 500),
        berat_gram: bulat(rng, 50, 5000, 10),
        terjual: bulat(rng, 0, 2000),
      });
    } else if (preset === 'karyawan') {
      const nm = nama(rng);
      const [jabatan, departemen, min, max] = pilih(rng, JABATAN);
      rows.push({
        id: `KRY-${String(i + 1).padStart(4, '0')}`, nama: nm, jabatan, departemen,
        email: emailDari(nm, i), kota, bergabung_pada: tanggal(rng),
        gaji_pokok_idr: bulat(rng, min, max, 50000),
      });
    } else {
      const usaha = `${pilih(rng, USAHA_A)} ${pilih(rng, USAHA_B)}`;
      rows.push({
        id: i + 1, nama_usaha: usaha, pemilik: nama(rng),
        bidang: pilih(rng, BIDANG), alamat: alamat(rng), kota, provinsi,
        telepon_fiktif: teleponFiktif(rng),
        karyawan: bulat(rng, 1, 50),
        omzet_bulan_idr: bulat(rng, 3000000, 300000000, 500000),
      });
    }
  }
  return rows;
}

// --- Ekspor ----------------------------------------------------------
export function kolomDari(rows: Baris[]): string[] {
  return rows.length ? Object.keys(rows[0]) : [];
}

export function keJson(rows: Baris[]): string {
  return JSON.stringify(rows, null, 2);
}

function selCsv(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export function keCsv(rows: Baris[]): string {
  const kolom = kolomDari(rows);
  return [kolom.join(','), ...rows.map((r) => kolom.map((k) => selCsv(r[k])).join(','))].join('\n');
}

export function namaTabelAman(tabel: string): string {
  const bersih = tabel.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^([0-9])/, '_$1');
  return bersih || 'data_contoh';
}
function selSql(v: string | number): string {
  return typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`;
}
export function keSql(rows: Baris[], tabel: string, locale: 'id' | 'en' = 'id'): string {
  const kolom = kolomDari(rows);
  const t = namaTabelAman(tabel);
  const nilai = rows.map((r) => `  (${kolom.map((k) => selSql(r[k])).join(', ')})`).join(',\n');
  const penanda = locale === 'en' ? '-- FICTITIOUS sample data (mock-data-indonesia) — not real people\'s data' : '-- Data contoh FIKTIF (mock-data-indonesia) — bukan data orang sungguhan';
  return `${penanda}\nINSERT INTO ${t} (${kolom.join(', ')}) VALUES\n${nilai};`;
}

function tipeTs(v: string | number): string {
  return typeof v === 'number' ? 'number' : 'string';
}
export function keTypescript(rows: Baris[], preset: PresetId, locale: 'id' | 'en' = 'id'): string {
  const kolom = kolomDari(rows);
  const namaTipe = preset[0].toUpperCase() + preset.slice(1);
  const fields = kolom.map((k) => `  ${k}: ${tipeTs(rows[0][k])};`).join('\n');
  const penanda = locale === 'en' ? '// FICTITIOUS sample data (mock-data-indonesia) — not real people\'s data' : '// Data contoh FIKTIF (mock-data-indonesia) — bukan data orang sungguhan';
  return `${penanda}\nexport interface ${namaTipe} {\n${fields}\n}\n\nexport const data${namaTipe}: ${namaTipe}[] = ${JSON.stringify(rows, null, 2)};`;
}

export type FormatEkspor = 'json' | 'csv' | 'sql' | 'ts';
export function ekspor(rows: Baris[], preset: PresetId, format: FormatEkspor, locale: 'id' | 'en' = 'id'): string {
  const tabel = PRESET.find((p) => p.id === preset)?.tabel ?? 'data_contoh';
  switch (format) {
    case 'csv': return keCsv(rows);
    case 'sql': return keSql(rows, tabel, locale);
    case 'ts': return keTypescript(rows, preset, locale);
    default: return keJson(rows);
  }
}
