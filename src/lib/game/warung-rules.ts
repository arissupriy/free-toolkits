// Rules polos Warung Tycoon (spec warung-tycoon.md §3, GAM-4
// sub-sprint 1): data menu/tahap/upgrade/karyawan/event/target,
// model ekonomi, settle offline cap ganda, transisi meta
// (pindah lokasi, cabang, prestige, pinjaman keluarga, mode
// seadanya — tidak ada bangkrut permanen §3.9), dan simulasi
// hari fixed-timestep 10 Hz. Murni tanpa DOM/waktu dinding:
// seed + aksi yang sama = hasil yang sama persis (rng.ts sfc32).
// Semua angka adalah angka balancing game berjangkar kisaran
// harga porsi warteg terdokumentasi (spec §3/§7.3), bukan data
// usaha dan bukan nasihat bisnis.
//
// DEVIASI TERUKUR dari spec (dilaporkan, bukan disembunyikan):
// 1. λ tabel §3.3 literal (pelanggan/menit nyata di jendela
//    gelombang hari 240 dtk) hanya menghasilkan ±4 pelanggan/hari
//    tahap 1, bertentangan dengan ±38/hari + laba ±Rp195 rb di
//    spec yang sama. λ dipakai sebagai BENTUK gelombang lalu
//    dikalibrasi faktor tetap per tahap agar ekspektasi harian
//    = targetPelanggan spec (lihat faktorKalibrasiLambda).
// 2. Buku resep spec menyebut 24 menu tetapi mendaftar 12 menu
//    tabel §3.2 + 18 nama susulan = 30 nama. Semua 30 nama
//    dipertahankan sebagai data; gerbang buka bertahap menjaga
//    pacing, bukan penghapusan konten bernama.
// 3. Cap offline 8 jam @50% secara matematis tidak pernah
//    mengikat hasil pada rate spec §3.7 (cap ≤3× laba harian
//    tercapai sesudah ±24 menit); kedua cap tetap ditegakkan
//    dan rincian settle menyatakan cap mana yang mengikat.
//
// TUNING SUB-SPRINT 4 (playtest skrip 4 kebijakan × multi-seed,
// tes game-gam4-balancing): angka spec (harga/COGS/syarat tahap/
// sewa/gaji/biaya upgrade/cap offline/rumus bintang) TIDAK
// diubah. Yang dituning hanya parameter implementasi yang spec
// serahkan ke kalibrasi simulasi §6.4: kurva elastisitas di
// zona 1,0–1,3× (spec hanya mengunci −1,8 di atas 1,3×; kurva
// lama membuat harga 1,3× dominan di semua tahap), saran prep
// pagi (kini memperhitungkan reputasi/harga/tingkat terlayani —
// saran lama membuang ±300 porsi/hari di tahap 4), masak
// otomatis pembantu (ambang hemat; lama = jebakan gaji di
// tahap 1), redaman promosi, dan cooldown sajikan. Prestige
// pertama terukur sesudah tuning: hari ±160 kasual = ±10,7 jam
// @×1 / ±5,4 jam @×2 sejak hari ke-3 (target spec 6–10 jam:
// tercapai pada campuran ×1 awal + ×2 yang dibuka progresi
// §2.1; rumus bintang tidak diubah). Sebelum tuning prestige
// ±13–14 jam @×1 dan laba tahap 4 negatif karena waste prep.

import { buatRng, buatRngDariState, clamp, hashSeed } from './rng.ts';

// --- Konstanta inti (spec §2.1, §3.1, §3.7, §3.8) ---

export const KAS_AWAL = 750_000;
export const DETIK_PER_HARI = 240; // 06.00–21.00, 16 dtk nyata/jam game
export const TICK_DETIK = 0.1; // logika 10 Hz (spec §6.1)
export const REPUTASI_AWAL = 3.0;
export const REPUTASI_MIN = 1.0;
export const REPUTASI_MAKS = 5.0;
export const HARGA_RASIO_MIN = 0.6;
export const HARGA_RASIO_MAKS = 1.8;
export const HARGA_LANGKAH = 500;
export const OFFLINE_CAP_JAM = 8;
export const OFFLINE_EFISIENSI = 0.5;
export const OFFLINE_CAP_KALI_LABA = 3;
export const PINJAMAN_KELUARGA = 300_000;
export const TUNGGAKAN_MAKS_HARI = 3;
export const ANTREAN_MAKS = 12; // kartu pelanggan bersamaan (spec §6.2)
/** Jeda sajikan manual pemain (ketuk lauk + sajikan), detik nyata. */
export const COOLDOWN_SAJI_DETIK = 1.2; // ketuk lauk + minuman + sajikan

// --- Menu (spec §3.2) ---

export type KategoriMenu = 'nasi' | 'lauk' | 'sayur' | 'minuman' | 'pelengkap';

export interface MenuWarung {
  id: string;
  nama: string;
  kategori: KategoriMenu;
  /** Harga acuan per porsi (rupiah). */
  harga: number;
  /** Biaya bahan per porsi (rupiah). */
  cogs: number;
  /** Porsi per batch masak. */
  batch: number;
  /** Detik nyata masak satu batch; 0 = stok kering. */
  masakDetik: number;
  /** Syarat terbuka: tahap lokasi + reputasi minimum. */
  bukaTahap: number;
  bukaReputasi: number;
  /** Bobot preferensi dasar pilihan pelanggan. */
  bobot: number;
  bersambal?: boolean;
  dingin?: boolean;
}

const m = (
  id: string, nama: string, kategori: KategoriMenu, harga: number, cogs: number,
  batch: number, masakDetik: number, bukaTahap: number, bukaReputasi: number,
  bobot: number, extra: Partial<MenuWarung> = {},
): MenuWarung => ({
  id, nama, kategori, harga, cogs, batch, masakDetik, bukaTahap, bukaReputasi, bobot, ...extra,
});

export const MENU_WARUNG: readonly MenuWarung[] = [
  // 6 menu awal (spec §3.1) — harga/COGS persis tabel §3.2.
  m('nasi-putih', 'Nasi Putih', 'nasi', 5000, 2200, 30, 20, 1, 0, 10),
  m('telur-balado', 'Telur Balado', 'lauk', 6000, 3000, 12, 25, 1, 0, 10, { bersambal: true }),
  m('orek-tempe', 'Orek Tempe', 'lauk', 4000, 1600, 15, 20, 1, 0, 8),
  m('sayur-lodeh', 'Sayur Lodeh', 'sayur', 4500, 1800, 15, 25, 1, 0, 7),
  m('es-teh-manis', 'Es Teh Manis', 'minuman', 3000, 800, 20, 10, 1, 0, 10, { dingin: true }),
  m('kerupuk', 'Kerupuk', 'pelengkap', 1500, 600, 30, 0, 1, 0, 8),
  // 6 menu lain tabel §3.2 persis.
  m('sambal-lalapan', 'Sambal + Lalapan', 'pelengkap', 2000, 600, 20, 10, 1, 3.1, 6, { bersambal: true }),
  m('pisang-goreng', 'Pisang Goreng', 'pelengkap', 3500, 1400, 15, 20, 1, 3.2, 6),
  m('kopi-tubruk', 'Kopi Tubruk', 'minuman', 5000, 1500, 15, 10, 1, 3.3, 6),
  m('ayam-goreng', 'Ayam Goreng', 'lauk', 11000, 6500, 10, 40, 2, 3.0, 9),
  m('ikan-kembung', 'Ikan Kembung Goreng', 'lauk', 9000, 5000, 10, 35, 2, 3.2, 7),
  m('rendang-sapi', 'Rendang Sapi', 'lauk', 16000, 10000, 8, 60, 2, 3.5, 7, { bersambal: true }),
  // 18 nama susulan spec §3.2; harga/COGS mengikuti pita margin
  // spec (protein 38–50%, sayur/tempe 55–65%, minuman 65–75%).
  m('perkedel', 'Perkedel Kentang', 'lauk', 4000, 1800, 15, 20, 1, 3.4, 6),
  m('tahu-isi', 'Tahu Isi', 'pelengkap', 3500, 1400, 15, 20, 1, 3.5, 6),
  m('gorengan-campur', 'Gorengan Campur', 'pelengkap', 3000, 1200, 20, 15, 1, 3.6, 6),
  m('capcay', 'Capcay Sayur', 'sayur', 6000, 2400, 12, 25, 2, 3.3, 6),
  m('terong-balado', 'Terong Balado', 'sayur', 5000, 2000, 12, 20, 2, 3.4, 6, { bersambal: true }),
  m('mi-goreng', 'Mi Goreng', 'lauk', 8000, 3600, 12, 30, 2, 3.6, 7),
  m('bihun-goreng', 'Bihun Goreng', 'lauk', 7000, 3150, 12, 25, 2, 3.7, 6),
  m('lele-goreng', 'Lele Goreng', 'lauk', 10000, 5500, 10, 35, 2, 3.8, 7),
  m('pindang-ikan', 'Pindang Ikan', 'lauk', 8000, 4400, 10, 30, 3, 3.8, 6),
  m('usus-ayam', 'Usus Ayam', 'lauk', 7000, 3500, 10, 30, 3, 3.9, 5, { bersambal: true }),
  m('jengkol-balado', 'Jengkol Balado', 'lauk', 8000, 4000, 10, 35, 3, 4.0, 5, { bersambal: true }),
  m('kikil-sapi', 'Kikil Sapi', 'lauk', 10000, 5500, 8, 45, 3, 4.0, 6),
  m('ayam-bakar', 'Ayam Bakar', 'lauk', 13000, 7800, 10, 50, 3, 4.1, 8),
  m('soto-ayam', 'Soto Ayam', 'lauk', 12000, 6600, 10, 45, 3, 4.2, 8),
  m('nasi-kuning', 'Nasi Kuning', 'nasi', 7000, 3150, 25, 30, 3, 4.2, 7),
  m('es-jeruk', 'Es Jeruk', 'minuman', 4000, 1200, 20, 10, 2, 3.5, 7, { dingin: true }),
  m('jus-alpukat', 'Jus Alpukat', 'minuman', 8000, 2800, 10, 15, 3, 4.3, 5, { dingin: true }),
  m('rawon-sapi', 'Rawon Sapi', 'lauk', 15000, 9000, 8, 60, 4, 4.3, 7),
];

export const MENU_BY_ID: Readonly<Record<string, MenuWarung>> =
  Object.fromEntries(MENU_WARUNG.map((menu) => [menu.id, menu]));
export const MENU_AWAL: readonly string[] = MENU_WARUNG
  .filter((menu) => menu.bukaReputasi === 0).map((menu) => menu.id);

/** Margin kotor 0–1: (harga − COGS) / harga. */
export function marginMenu(menu: MenuWarung): number {
  return (menu.harga - menu.cogs) / menu.harga;
}

/** Harga pemain sah: clamp 0,6×–1,8× acuan, langkah Rp500 (spec §3.2). */
export function hargaSah(menu: MenuWarung, harga: number): number {
  const langkah = Math.round(harga / HARGA_LANGKAH) * HARGA_LANGKAH;
  return clamp(langkah, Math.ceil(menu.harga * HARGA_RASIO_MIN / HARGA_LANGKAH) * HARGA_LANGKAH,
    Math.floor(menu.harga * HARGA_RASIO_MAKS / HARGA_LANGKAH) * HARGA_LANGKAH);
}

/**
 * Faktor permintaan dari rasio harga/acuan (spec §3.2): di bawah
 * 0,85× naik terbatas (kapasitas antrean membatasi volume), di
 * atas 1,3× turun curam elastisitas −1,8. Zona 1,0–1,3× tidak
 * dikunci spec; playtest sub-sprint 4 menunjukkan kemiringan
 * lama (−0,6 linear) membuat harga 1,3× dominan di semua tahap
 * (margin naik lebih cepat daripada permintaan turun), jadi
 * zona itu memakai elastisitas −1,6: menaikkan harga sedikit
 * tetap menguntungkan tipis + meredakan antrean, tetapi harga
 * acuan tidak lagi kalah telak dan 1,8× jelas merugikan.
 * Monoton tidak naik. Bintang Resep menaikkan harga yang
 * ditoleransi (+8%/bintang).
 */
export function faktorPermintaanHarga(rasio: number, bintangResep = 0): number {
  const r = rasio / (1 + 0.08 * Math.max(0, bintangResep));
  if (r <= 0.85) return Math.min(1.28, 1.09 + (0.85 - r) * 0.9);
  if (r <= 1) return 1 + (1 - r) * 0.6;
  if (r <= 1.3) return Math.pow(r, -1.6);
  return Math.pow(1.3, -1.6) * Math.pow(r / 1.3, -1.8);
}

// --- Tahap lokasi & cabang (spec §2.4, §3.3, §3.4) ---

export type Gelombang = 'sarapan' | 'siang' | 'malam' | 'luar';

/** Jendela gelombang dalam detik nyata hari 240 dtk (06.00 = 0). */
export const JENDELA_GELOMBANG: Record<Exclude<Gelombang, 'luar'>, [number, number]> = {
  sarapan: [0, 48], // 06.00–09.00
  siang: [80, 120], // 11.00–13.30 puncak
  malam: [184, 232], // 17.30–20.30
};

export function gelombangPada(detik: number): Gelombang {
  for (const [nama, [mulai, selesai]] of Object.entries(JENDELA_GELOMBANG)) {
    if (detik >= mulai && detik < selesai) return nama as Gelombang;
  }
  return 'luar';
}

export interface TahapLokasi {
  tahap: number;
  nama: string;
  /** Kas minimum syarat buka (ambang, bukan dipotong; spec §2.4). */
  syaratKas: number;
  syaratReputasi: number;
  sewaPerHari: number;
  utilitasPerHari: number;
  /** Bentuk λ gelombang spec §3.3 (dikalibrasi, lihat kepala berkas). */
  lambda: Record<Exclude<Gelombang, 'luar'>, number>;
  targetPelangganPerHari: number;
  /** Basket membesar di lokasi premium (menu mahal + lauk kedua). */
  faktorBasket: number;
  slotEtalaseDasar: number;
  tungkuDasar: number;
  karakter: string;
}

export const TAHAP_LOKASI: readonly TahapLokasi[] = [
  {
    tahap: 1, nama: 'Gerobak pinggir gang', syaratKas: 0, syaratReputasi: 0,
    sewaPerHari: 40_000, utilitasPerHari: 15_000,
    lambda: { sarapan: 1.2, siang: 2.6, malam: 1.6 }, targetPelangganPerHari: 38,
    faktorBasket: 1.0, slotEtalaseDasar: 4, tungkuDasar: 1,
    karakter: 'Anak kos, volume kecil, sewa murah',
  },
  {
    tahap: 2, nama: 'Warung tenda dekat kampus', syaratKas: 2_500_000, syaratReputasi: 3.0,
    sewaPerHari: 90_000, utilitasPerHari: 25_000,
    lambda: { sarapan: 1.8, siang: 4.2, malam: 2.4 }, targetPelangganPerHari: 62,
    faktorBasket: 1.05, slotEtalaseDasar: 4, tungkuDasar: 1,
    karakter: 'Puncak siang tajam, sensitif harga',
  },
  {
    tahap: 3, nama: 'Ruko dekat perkantoran', syaratKas: 15_000_000, syaratReputasi: 3.8,
    sewaPerHari: 220_000, utilitasPerHari: 45_000,
    lambda: { sarapan: 2.2, siang: 5.5, malam: 2.6 }, targetPelangganPerHari: 80,
    faktorBasket: 1.3, slotEtalaseDasar: 6, tungkuDasar: 2,
    karakter: 'Basket besar, minta cepat, harga toleran',
  },
  {
    tahap: 4, nama: 'Warung modern 2 lantai', syaratKas: 75_000_000, syaratReputasi: 4.3,
    sewaPerHari: 500_000, utilitasPerHari: 80_000,
    lambda: { sarapan: 3.0, siang: 7.5, malam: 4.0 }, targetPelangganPerHari: 112,
    faktorBasket: 1.55, slotEtalaseDasar: 8, tungkuDasar: 2,
    karakter: 'Semua segmen, antrean panjang',
  },
];

/** Tahap 5 = cabang (ekspansi pasif, bukan lokasi utama; spec §2.4). */
export const CABANG = {
  biayaPerCabang: 200_000_000,
  /**
   * Laba kotor pasif per cabang per hari sebelum gaji manajer.
   * Spec tidak mengunci angka ini; dikalibrasi playtest
   * sub-sprint 4 terhadap laba tahap 4 terealisasi (±Rp0,9–1,5
   * jt/hari profil tipikal–maks): bersih Rp1,15 jt/hari,
   * payback ±174 hari — memanjang sesudah payback tahap 4,
   * tidak lagi 308 hari yang membuat cabang tidak pernah
   * masuk akal dibeli.
   */
  labaKotorPerHari: 1_450_000,
  gajiManajerPerHari: 300_000,
} as const;
export const labaBersihCabangPerHari = (): number =>
  CABANG.labaKotorPerHari - CABANG.gajiManajerPerHari;

export function tahapDari(nomor: number): TahapLokasi {
  return TAHAP_LOKASI[clamp(Math.floor(nomor), 1, 4) - 1];
}

/** λ luar gelombang: napas pemain, 35% λ malam (bukan nol). */
const LAMBDA_LUAR_FAKTOR = 0.35;

/**
 * Faktor kalibrasi λ per tahap: ekspektasi kedatangan harian
 * (Σ λ bentuk × durasi jendela menit nyata) diskalakan tepat ke
 * targetPelangganPerHari spec. Lihat deviasi 1 di kepala berkas.
 */
export function faktorKalibrasiLambda(tahap: number): number {
  const t = tahapDari(tahap);
  let bentuk = 0;
  for (const g of ['sarapan', 'siang', 'malam'] as const) {
    const [a, b] = JENDELA_GELOMBANG[g];
    bentuk += t.lambda[g] * ((b - a) / 60);
  }
  const detikGelombang = Object.values(JENDELA_GELOMBANG)
    .reduce((s, [a, b]) => s + (b - a), 0);
  bentuk += t.lambda.malam * LAMBDA_LUAR_FAKTOR * ((DETIK_PER_HARI - detikGelombang) / 60);
  return t.targetPelangganPerHari / bentuk;
}

/** Faktor λ dari reputasi: 1,0–5,0 -> 0,75–1,25 (spec §3.3). */
export function faktorLambdaReputasi(reputasi: number): number {
  return 0.75 + ((clamp(reputasi, REPUTASI_MIN, REPUTASI_MAKS) - 1) / 4) * 0.5;
}

// --- Segmen pelanggan (spec §3.3) ---

export type SegmenId = 'anak-kos' | 'mahasiswa' | 'kantoran' | 'ibu-bungkus' | 'sopir';

export interface SegmenPelanggan {
  id: SegmenId;
  nama: string;
  sabarDetik: [number, number];
  /** Peluang pesanan bungkus. */
  peluangBungkus: number;
  /** Kepekaan harga: pengali eksponen faktor permintaan. */
  sensitivitasHarga: number;
  /** Selera menu premium (bobot lauk mahal). */
  seleraPremium: number;
}

export const SEGMEN: Record<SegmenId, SegmenPelanggan> = {
  'anak-kos': { id: 'anak-kos', nama: 'Anak kos', sabarDetik: [60, 90], peluangBungkus: 0.3, sensitivitasHarga: 1.3, seleraPremium: 0.6 },
  mahasiswa: { id: 'mahasiswa', nama: 'Mahasiswa', sabarDetik: [55, 80], peluangBungkus: 0.35, sensitivitasHarga: 1.2, seleraPremium: 0.8 },
  kantoran: { id: 'kantoran', nama: 'Kantoran', sabarDetik: [40, 55], peluangBungkus: 0.25, sensitivitasHarga: 0.7, seleraPremium: 1.6 },
  'ibu-bungkus': { id: 'ibu-bungkus', nama: 'Ibu bungkus', sabarDetik: [50, 70], peluangBungkus: 0.8, sensitivitasHarga: 1.0, seleraPremium: 1.0 },
  sopir: { id: 'sopir', nama: 'Sopir', sabarDetik: [45, 65], peluangBungkus: 0.2, sensitivitasHarga: 1.0, seleraPremium: 0.9 },
};

/** Campuran segmen per tahap (jumlah = 1). */
export const CAMPURAN_SEGMEN: Record<number, Partial<Record<SegmenId, number>>> = {
  1: { 'anak-kos': 0.45, mahasiswa: 0.2, 'ibu-bungkus': 0.2, sopir: 0.15 },
  2: { mahasiswa: 0.45, 'anak-kos': 0.3, 'ibu-bungkus': 0.15, sopir: 0.1 },
  3: { kantoran: 0.5, mahasiswa: 0.15, 'ibu-bungkus': 0.2, sopir: 0.15 },
  4: { kantoran: 0.35, 'anak-kos': 0.2, mahasiswa: 0.2, 'ibu-bungkus': 0.15, sopir: 0.1 },
};

// --- Upgrade & karyawan (spec §3.4, §3.5) ---

export type JalurUpgrade = 'dapur' | 'etalase' | 'kursi' | 'promosi' | 'logistik';

export interface TingkatUpgrade {
  nama: string;
  biaya: number;
  efek: string;
}

export const UPGRADE: Record<JalurUpgrade, { nama: string; tingkat: TingkatUpgrade[] }> = {
  dapur: {
    nama: 'Dapur',
    tingkat: [
      { nama: 'Kompor 2 tungku', biaya: 350_000, efek: '2 batch paralel' },
      { nama: 'Kompor 3 tungku + wajan besar', biaya: 1_200_000, efek: '3 batch; batch +50% porsi' },
      { nama: 'Dapur profesional', biaya: 6_000_000, efek: '4 batch; waktu masak −25%' },
    ],
  },
  etalase: {
    nama: 'Etalase',
    tingkat: [
      { nama: 'Etalase kaca 6 slot', biaya: 250_000, efek: '+2 slot lauk' },
      { nama: 'Etalase 8 slot + pemanas', biaya: 900_000, efek: '+2 slot; lauk hangat = reputasi +' },
      { nama: 'Etalase 10 slot', biaya: 3_500_000, efek: '+2 slot' },
    ],
  },
  kursi: {
    nama: 'Tempat duduk',
    tingkat: [
      { nama: '4 kursi plastik', biaya: 150_000, efek: 'Makan di tempat tidak mengantre kasir' },
      { nama: '12 kursi + kipas', biaya: 700_000, efek: 'Kesabaran +20%' },
      { nama: 'AC + Wi-Fi', biaya: 4_000_000, efek: 'Basket kantoran +15%' },
    ],
  },
  promosi: {
    nama: 'Promosi',
    tingkat: [
      { nama: 'Spanduk baru', biaya: 200_000, efek: 'Pelanggan +10%' },
      { nama: 'Brosur kampus/kantor', biaya: 800_000, efek: 'Pelanggan +15%' },
      { nama: 'Akun media sosial warung', biaya: 2_500_000, efek: 'Pelanggan +20%; event viral mungkin' },
    ],
  },
  logistik: {
    nama: 'Logistik',
    tingkat: [
      { nama: 'Kulkas bahan', biaya: 1_000_000, efek: 'Bahan mentah awet; biaya bahan −5%' },
      { nama: 'Langganan pasar pagi', biaya: 3_000_000, efek: 'Biaya bahan −8% lagi; harga stabil saat event' },
      // Jalur logistik spec hanya 2 tingkat; tingkat 3 = gudang cabang.
      { nama: 'Gudang bahan cabang', biaya: 9_000_000, efek: 'Biaya bahan −5% lagi untuk cabang' },
    ],
  },
};

export type PeranKaryawan = 'pembantu' | 'pelayan' | 'juru-masak' | 'kasir' | 'manajer';

export interface DefinisiKaryawan {
  nama: string;
  gajiPerHari: number;
  tahapMin: number;
  maks: number;
  efek: string;
}

export const KARYAWAN: Record<PeranKaryawan, DefinisiKaryawan> = {
  pembantu: { nama: 'Pembantu dapur', gajiPerHari: 60_000, tahapMin: 1, maks: 2, efek: 'Masak batch otomatis; +1 tungku efektif' },
  pelayan: { nama: 'Pelayan', gajiPerHari: 70_000, tahapMin: 2, maks: 3, efek: 'Melayani 1 pelanggan/6 dtk otomatis' },
  'juru-masak': { nama: 'Juru masak', gajiPerHari: 150_000, tahapMin: 3, maks: 1, efek: 'Waktu masak −35%; menu premium; terbuang −20%' },
  kasir: { nama: 'Kasir', gajiPerHari: 80_000, tahapMin: 3, maks: 1, efek: 'Pembayaran instan; basket +5%' },
  manajer: { nama: 'Manajer cabang', gajiPerHari: CABANG.gajiManajerPerHari, tahapMin: 4, maks: 99, efek: 'Cabang berjalan pasif penuh' },
};

/** Efek agregat upgrade + karyawan + prestige untuk simulasi. */
export interface EfekWarung {
  tungku: number;
  slotEtalase: number;
  faktorBatchPorsi: number;
  faktorWaktuMasak: number;
  faktorLambda: number;
  faktorCogs: number;
  faktorSabar: number;
  faktorBasket: number;
  /** Laju sajikan otomatis pelayan (pelanggan/detik). */
  lajuSajiOtomatis: number;
  masakOtomatis: boolean;
  faktorTerbuang: number;
  cooldownSajiDetik: number;
  reputasiPerHariBonus: number;
}

export function efekDari(
  tahap: number,
  upgrade: Partial<Record<JalurUpgrade, number>>,
  karyawan: Partial<Record<PeranKaryawan, number>>,
  bintangResep = 0,
): EfekWarung {
  const t = tahapDari(tahap);
  const dapur = clamp(upgrade.dapur ?? 0, 0, 3);
  const etalase = clamp(upgrade.etalase ?? 0, 0, 3);
  const kursi = clamp(upgrade.kursi ?? 0, 0, 3);
  const promosi = clamp(upgrade.promosi ?? 0, 0, 3);
  const logistik = clamp(upgrade.logistik ?? 0, 0, 3);
  const pembantu = clamp(karyawan.pembantu ?? 0, 0, KARYAWAN.pembantu.maks);
  const pelayan = clamp(karyawan.pelayan ?? 0, 0, KARYAWAN.pelayan.maks);
  const juruMasak = clamp(karyawan['juru-masak'] ?? 0, 0, 1);
  const kasir = clamp(karyawan.kasir ?? 0, 0, 1);
  // Promosi bertumpuk multiplikatif teredam (spec §3.5).
  const promoMentah = [1, 1.1, 1.1 * 1.15, 1.1 * 1.15 * 1.2][promosi];
  return {
    tungku: Math.max(t.tungkuDasar, [1, 2, 3, 4][dapur]) + pembantu,
    slotEtalase: Math.max(t.slotEtalaseDasar, 4 + etalase * 2),
    faktorBatchPorsi: dapur >= 2 ? 1.5 : 1,
    faktorWaktuMasak: (dapur >= 3 ? 0.75 : 1) * (juruMasak ? 0.65 : 1)
      / (1 + 0.05 * Math.max(0, bintangResep)),
    // Redaman 0,65 (playtest sub-sprint 4): promosi penuh +
    // reputasi 5 di tahap 4 mendatangkan ±1,8× target pelanggan
    // dan antrean jebol permanen; teredam lebih kuat, promosi
    // tetap terasa tanpa membuat reputasi spiral turun.
    faktorLambda: 1 + (promoMentah - 1) * 0.65,
    faktorCogs: (logistik >= 1 ? 0.95 : 1) * (logistik >= 2 ? 0.92 : 1)
      * (logistik >= 3 ? 0.95 : 1),
    faktorSabar: kursi >= 2 ? 1.2 : 1,
    faktorBasket: t.faktorBasket * (kasir ? 1.05 : 1) * (kursi >= 3 ? 1.1 : 1),
    lajuSajiOtomatis: pelayan / 6,
    masakOtomatis: pembantu > 0,
    faktorTerbuang: juruMasak ? 0.8 : 1,
    cooldownSajiDetik: COOLDOWN_SAJI_DETIK * (kasir ? 0.7 : 1) * (kursi >= 1 ? 0.9 : 1),
    reputasiPerHariBonus: etalase >= 2 ? 0.02 : 0,
  };
}

export function gajiHarian(karyawan: Partial<Record<PeranKaryawan, number>>): number {
  let total = 0;
  for (const [peran, def] of Object.entries(KARYAWAN)) {
    if (peran === 'manajer') continue; // gaji manajer di dalam laba cabang
    total += clamp(karyawan[peran as PeranKaryawan] ?? 0, 0, def.maks) * def.gajiPerHari;
  }
  return total;
}

// --- Event prosedural seeded (spec §3.6) ---

export type EventId =
  | 'cabai-naik' | 'hujan-deras' | 'rombongan' | 'kompetitor' | 'ramadan'
  | 'lebaran' | 'bahan-langka' | 'viral' | 'listrik-padam' | 'pelanggan-setia';

export interface DefinisiEvent {
  id: EventId;
  nama: string;
  kabar: string;
  durasiHari: number;
  faktorLambda: Partial<Record<Gelombang, number>>;
  faktorSabar: number;
  faktorCogsBersambal: number;
  peluangBungkusTambahan: number;
  /** Pilihan pemain (spec: event tidak mengambil kas tanpa pilihan). */
  pilihan?: { id: string; label: string }[];
}

export const EVENT_WARUNG: Record<EventId, DefinisiEvent> = {
  'cabai-naik': {
    id: 'cabai-naik', nama: 'Harga cabai naik', durasiHari: 2,
    kabar: 'Harga cabai di pasar naik. Menu bersambal lebih mahal dimasak.',
    faktorLambda: {}, faktorSabar: 1, faktorCogsBersambal: 1.25, peluangBungkusTambahan: 0,
    pilihan: [
      { id: 'tetap', label: 'Tetap sambal seperti biasa (biaya bahan naik)' },
      { id: 'kurangi', label: 'Kurangi sambal (biaya normal, reputasi turun sedikit)' },
    ],
  },
  'hujan-deras': {
    id: 'hujan-deras', nama: 'Hujan deras sore', durasiHari: 1,
    kabar: 'Hujan deras sore ini. Pelanggan malam berkurang, pesanan bungkus naik, kopi lebih laris dari es teh.',
    faktorLambda: { malam: 0.6 }, faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0.3,
  },
  rombongan: {
    id: 'rombongan', nama: 'Rombongan kantor/kampus', durasiHari: 1,
    kabar: 'Ada rombongan memesan menu yang sama di jam makan siang.',
    faktorLambda: {}, faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
  kompetitor: {
    id: 'kompetitor', nama: 'Kompetitor buka di seberang', durasiHari: 3,
    kabar: 'Warung baru buka di seberang. Pelanggan berkurang beberapa hari.',
    faktorLambda: { sarapan: 0.8, siang: 0.8, malam: 0.8, luar: 0.8 },
    faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
  ramadan: {
    id: 'ramadan', nama: 'Bulan Ramadan (kalender game)', durasiHari: 7,
    kabar: 'Bulan Ramadan di kalender game: siang sepi, buka puasa ramai, takjil laris.',
    faktorLambda: { siang: 0.4, malam: 2.2, sarapan: 0.7 },
    faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0.15,
  },
  lebaran: {
    id: 'lebaran', nama: 'Lebaran (kalender game)', durasiHari: 2,
    kabar: 'Lebaran di kalender game. Tutup tanpa sewa, atau buka melayani pemudik yang lewat.',
    faktorLambda: { sarapan: 1.8, siang: 1.8, malam: 1.8, luar: 1.8 },
    faktorSabar: 1.1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
    pilihan: [
      { id: 'buka', label: 'Buka: pelanggan ramai, harga lebih ditoleransi' },
      { id: 'tutup', label: 'Tutup: tanpa sewa, tanpa omzet' },
    ],
  },
  'bahan-langka': {
    id: 'bahan-langka', nama: 'Bahan langka di pasar', durasiHari: 1,
    kabar: 'Satu bahan langka di pasar pagi ini; menu itu tidak bisa dimasak hari ini.',
    faktorLambda: {}, faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
  viral: {
    id: 'viral', nama: 'Viral di media sosial', durasiHari: 1,
    kabar: 'Warungmu viral hari ini. Ramai sekali, tetapi semua buru-buru.',
    faktorLambda: { sarapan: 1.6, siang: 1.6, malam: 1.6, luar: 1.6 },
    faktorSabar: 0.8, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
  'listrik-padam': {
    id: 'listrik-padam', nama: 'Listrik padam', durasiHari: 1,
    kabar: 'Listrik padam: kompor gas tetap jalan, tetapi es mencair — minuman dingin habis.',
    faktorLambda: {}, faktorSabar: 0.95, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
  'pelanggan-setia': {
    id: 'pelanggan-setia', nama: 'Pelanggan setia ulang tahun', durasiHari: 1,
    kabar: 'Pelanggan setia memesan 20 porsi bungkus untuk syukuran bila stok cukup.',
    faktorLambda: {}, faktorSabar: 1, faktorCogsBersambal: 1, peluangBungkusTambahan: 0,
  },
};

/** Siklus musim event 30 hari game (spec §3.6, bukan kalender nyata). */
export const SIKLUS_EVENT_HARI = 30;
const EVENT_ACAK: { id: EventId; bobot: number }[] = [
  { id: 'cabai-naik', bobot: 3 }, { id: 'hujan-deras', bobot: 4 },
  { id: 'rombongan', bobot: 3 }, { id: 'kompetitor', bobot: 2 },
  { id: 'bahan-langka', bobot: 3 }, { id: 'viral', bobot: 2 },
  { id: 'listrik-padam', bobot: 2 }, { id: 'pelanggan-setia', bobot: 2 },
];
const PELUANG_EVENT_HARIAN = 0.45;

function kandidatEventMulai(seed: number, hariMulai: number, viralBoleh: boolean): EventId | null {
  const rng = buatRng((seed ^ hashSeed(`event-${hariMulai}`)) >>> 0);
  if (!rng.peluang(PELUANG_EVENT_HARIAN)) return null;
  const daftar = EVENT_ACAK.filter((e) => viralBoleh || e.id !== 'viral');
  const total = daftar.reduce((s, e) => s + e.bobot, 0);
  let gulung = rng.next() * total;
  for (const e of daftar) {
    gulung -= e.bobot;
    if (gulung <= 0) return e.id;
  }
  return daftar[daftar.length - 1].id;
}

/**
 * Event hari ini, murni dari (seed, hariKe): Ramadan hari siklus
 * 21–27 dan Lebaran 28–29 (kalender game), selain itu gulungan
 * seeded yang menghormati durasi multi-hari. Maksimal satu event.
 */
export function eventUntukHari(
  seed: number, hariKe: number, opsi: { viralBoleh?: boolean } = {},
): { id: EventId; hariKeberapa: number } | null {
  const siklus = ((hariKe - 1) % SIKLUS_EVENT_HARI) + 1;
  if (siklus >= 21 && siklus <= 27) return { id: 'ramadan', hariKeberapa: siklus - 20 };
  if (siklus === 28 || siklus === 29) return { id: 'lebaran', hariKeberapa: siklus - 27 };
  for (let mundur = 0; mundur < 3; mundur++) {
    const mulai = hariKe - mundur;
    if (mulai < 1) break;
    const siklusMulai = ((mulai - 1) % SIKLUS_EVENT_HARI) + 1;
    if (siklusMulai >= 21 && siklusMulai <= 29) continue;
    const id = kandidatEventMulai(seed, mulai, opsi.viralBoleh ?? false);
    if (id && mundur < EVENT_WARUNG[id].durasiHari) {
      // Event yang mulai lebih awal dan masih berjalan menang.
      if (mundur === 0) {
        const kemarin = eventUntukHari(seed, hariKe - 1, opsi);
        if (kemarin && kemarin.hariKeberapa < EVENT_WARUNG[kemarin.id].durasiHari
          && kemarin.id !== 'ramadan' && kemarin.id !== 'lebaran') {
          return { id: kemarin.id, hariKeberapa: kemarin.hariKeberapa + 1 };
        }
      }
      return { id, hariKeberapa: mundur + 1 };
    }
  }
  return null;
}

/** Menu yang tidak bisa dimasak hari bahan-langka (seeded). */
export function menuLangkaHari(seed: number, hariKe: number, menuTerbuka: readonly string[]): string | null {
  const lauk = menuTerbuka.filter((id) => MENU_BY_ID[id]?.kategori === 'lauk');
  if (!lauk.length) return null;
  const rng = buatRng((seed ^ hashSeed(`langka-${hariKe}`)) >>> 0);
  return rng.pilih(lauk);
}

// --- Target berjenjang (spec §2.4): selalu ada target dekat ---

export interface TargetWarung {
  id: string;
  label: string;
  /** Kunci statistik meta yang diukur. */
  ukur: 'totalPelanggan' | 'reputasi' | 'kas' | 'tahap' | 'cabang' | 'hariKe' | 'menuTerbuka' | 'karyawan';
  nilai: number;
}

export const TARGET_WARUNG: readonly TargetWarung[] = [
  { id: 'layani-50', label: 'Layani 50 pelanggan', ukur: 'totalPelanggan', nilai: 50 },
  { id: 'reputasi-35', label: 'Capai reputasi 3,5', ukur: 'reputasi', nilai: 3.5 },
  { id: 'menu-rendang', label: 'Buka menu rendang', ukur: 'menuTerbuka', nilai: 10 },
  { id: 'kas-1jt', label: 'Kumpulkan kas Rp1 jt', ukur: 'kas', nilai: 1_000_000 },
  { id: 'layani-250', label: 'Layani 250 pelanggan', ukur: 'totalPelanggan', nilai: 250 },
  { id: 'tahap-2', label: 'Pindah ke warung tenda dekat kampus', ukur: 'tahap', nilai: 2 },
  { id: 'rekrut-1', label: 'Rekrut karyawan pertama', ukur: 'karyawan', nilai: 1 },
  { id: 'reputasi-38', label: 'Capai reputasi 3,8', ukur: 'reputasi', nilai: 3.8 },
  { id: 'kas-5jt', label: 'Kumpulkan kas Rp5 jt', ukur: 'kas', nilai: 5_000_000 },
  { id: 'layani-1000', label: 'Layani 1.000 pelanggan', ukur: 'totalPelanggan', nilai: 1000 },
  { id: 'tahap-3', label: 'Pindah ke ruko dekat perkantoran', ukur: 'tahap', nilai: 3 },
  { id: 'menu-18', label: 'Buka 18 menu', ukur: 'menuTerbuka', nilai: 18 },
  { id: 'kas-25jt', label: 'Kumpulkan kas Rp25 jt', ukur: 'kas', nilai: 25_000_000 },
  { id: 'reputasi-43', label: 'Capai reputasi 4,3', ukur: 'reputasi', nilai: 4.3 },
  { id: 'tahap-4', label: 'Buka warung modern 2 lantai', ukur: 'tahap', nilai: 4 },
  { id: 'layani-5000', label: 'Layani 5.000 pelanggan', ukur: 'totalPelanggan', nilai: 5000 },
  { id: 'kas-100jt', label: 'Kumpulkan kas Rp100 jt', ukur: 'kas', nilai: 100_000_000 },
  { id: 'cabang-1', label: 'Buka cabang pertama', ukur: 'cabang', nilai: 1 },
  { id: 'hari-100', label: 'Bertahan 100 hari game', ukur: 'hariKe', nilai: 100 },
  { id: 'cabang-3', label: 'Kelola 3 cabang', ukur: 'cabang', nilai: 3 },
];

// --- Meta warung (keadaan antarhari; save membungkus ini) ---

export interface MetaWarung {
  seed: number;
  kas: number;
  hariKe: number;
  tahap: number;
  reputasi: number;
  menuTerbuka: string[];
  harga: Record<string, number>;
  upgrade: Partial<Record<JalurUpgrade, number>>;
  karyawan: Partial<Record<PeranKaryawan, number>>;
  cabang: number;
  /** Prestige disiapkan sejak skema v1 (UI menyusul, spec §8.2). */
  bintangResep: number;
  jumlahPrestige: number;
  omzetSeumurHidup: number;
  totalOmzet: number;
  totalPelanggan: number;
  labaHarianTerakhir: number[];
  eventAktif: { id: EventId; sisaHari: number } | null;
  tunggakanSewaHari: number;
  /** Stok kering antarhari (kerupuk) yang tidak basi. */
  stokKering: Record<string, number>;
  pinjamanSisa: number;
  pinjamanTersedia: boolean;
  targetSelesai: string[];
}

export function metaWarungBaru(seed: number): MetaWarung {
  return {
    seed: seed >>> 0, kas: KAS_AWAL, hariKe: 1, tahap: 1,
    reputasi: REPUTASI_AWAL, menuTerbuka: [...MENU_AWAL], harga: {},
    upgrade: {}, karyawan: {}, cabang: 0, bintangResep: 0, jumlahPrestige: 0,
    omzetSeumurHidup: 0, totalOmzet: 0, totalPelanggan: 0,
    labaHarianTerakhir: [], eventAktif: null, tunggakanSewaHari: 0, stokKering: {},
    pinjamanSisa: 0, pinjamanTersedia: false, targetSelesai: [],
  };
}

/** Harga jual pemain untuk menu (override sah atau acuan). */
export function hargaJual(meta: MetaWarung, menuId: string): number {
  const menu = MENU_BY_ID[menuId];
  if (!menu) return 0;
  const override = meta.harga[menuId];
  return override === undefined ? menu.harga : hargaSah(menu, override);
}

/** Menu yang syarat tahap+reputasinya terpenuhi tetapi belum terbuka. */
export function menuSiapDibuka(meta: MetaWarung): string[] {
  return MENU_WARUNG
    .filter((menu) => !meta.menuTerbuka.includes(menu.id)
      && meta.tahap >= menu.bukaTahap && meta.reputasi >= menu.bukaReputasi)
    .map((menu) => menu.id);
}

export function bukaMenuSiap(meta: MetaWarung): string[] {
  const baru = menuSiapDibuka(meta);
  meta.menuTerbuka.push(...baru);
  return baru;
}

export function syaratPindahTahap(meta: MetaWarung): { bisa: boolean; alasan: string } {
  if (meta.tahap >= 4) return { bisa: false, alasan: 'Sudah di tahap tertinggi; buka cabang untuk ekspansi.' };
  const berikut = tahapDari(meta.tahap + 1);
  if (meta.kas < berikut.syaratKas) {
    return { bisa: false, alasan: `Butuh kas ${formatRupiah(berikut.syaratKas)} untuk ${berikut.nama}.` };
  }
  if (meta.reputasi < berikut.syaratReputasi) {
    return { bisa: false, alasan: `Butuh reputasi ${berikut.syaratReputasi.toFixed(1).replace('.', ',')} untuk ${berikut.nama}.` };
  }
  return { bisa: true, alasan: `Siap pindah ke ${berikut.nama}.` };
}

export function pindahTahap(meta: MetaWarung): boolean {
  if (!syaratPindahTahap(meta).bisa) return false;
  meta.tahap++;
  bukaMenuSiap(meta);
  return true;
}

export function beliUpgrade(meta: MetaWarung, jalur: JalurUpgrade): boolean {
  const tingkat = clamp(meta.upgrade[jalur] ?? 0, 0, 3);
  if (tingkat >= 3) return false;
  const biaya = UPGRADE[jalur].tingkat[tingkat].biaya;
  if (meta.kas < biaya) return false;
  meta.kas -= biaya;
  meta.upgrade[jalur] = tingkat + 1;
  return true;
}

export function rekrut(meta: MetaWarung, peran: PeranKaryawan): boolean {
  const def = KARYAWAN[peran];
  if (meta.tahap < def.tahapMin) return false;
  const kini = meta.karyawan[peran] ?? 0;
  if (peran === 'manajer') {
    if (kini >= meta.cabang) return false; // satu manajer per cabang
  } else if (kini >= def.maks) return false;
  meta.karyawan[peran] = kini + 1;
  return true;
}

export function beliCabang(meta: MetaWarung): boolean {
  if (meta.tahap < 4 || meta.kas < CABANG.biayaPerCabang) return false;
  meta.kas -= CABANG.biayaPerCabang;
  meta.cabang++;
  meta.karyawan.manajer = meta.cabang;
  return true;
}

/** Bintang Resep dari omzet seumur hidup (spec §2.4). */
export function bintangDariOmzet(omzetSeumurHidup: number): number {
  return Math.floor(Math.sqrt(Math.max(0, omzetSeumurHidup) / 500_000_000));
}

/**
 * Prestige "Naik Kelas" disiapkan di rules (UI menyusul): reset
 * kas/upgrade/lokasi/karyawan/cabang, Bintang Resep permanen.
 * Tidak pernah dipaksakan, tidak mengunci konten.
 */
export function naikKelas(meta: MetaWarung): { bisa: boolean; bintangBaru: number } {
  const bintang = bintangDariOmzet(meta.omzetSeumurHidup);
  if (meta.tahap < 4 || bintang <= meta.bintangResep) {
    return { bisa: false, bintangBaru: meta.bintangResep };
  }
  const baru = metaWarungBaru(meta.seed);
  baru.bintangResep = bintang;
  baru.jumlahPrestige = meta.jumlahPrestige + 1;
  baru.omzetSeumurHidup = meta.omzetSeumurHidup;
  baru.hariKe = meta.hariKe;
  Object.assign(meta, baru);
  return { bisa: true, bintangBaru: bintang };
}

/** Mode Masak Seadanya (spec §3.9): kas di bawah batch termurah. */
export function biayaBatchTermurah(): number {
  return Math.min(...MENU_WARUNG.filter((x) => x.kategori === 'lauk')
    .map((x) => x.cogs * x.batch));
}
export function modeSeadanya(meta: MetaWarung): boolean {
  return meta.kas < biayaBatchTermurah();
}

/** Pinjaman keluarga sekali per penurunan tahap (spec §3.9). */
export function ambilPinjamanKeluarga(meta: MetaWarung): boolean {
  if (!meta.pinjamanTersedia || meta.pinjamanSisa > 0) return false;
  meta.kas += PINJAMAN_KELUARGA;
  meta.pinjamanSisa = PINJAMAN_KELUARGA;
  meta.pinjamanTersedia = false;
  return true;
}

function nilaiTarget(meta: MetaWarung, target: TargetWarung): number {
  switch (target.ukur) {
    case 'menuTerbuka': return meta.menuTerbuka.length;
    case 'karyawan': return Object.values(meta.karyawan).reduce((s, n) => s + (n ?? 0), 0);
    default: return meta[target.ukur];
  }
}

/** Tandai target tercapai; kembalikan yang baru selesai. */
export function periksaTarget(meta: MetaWarung): TargetWarung[] {
  const baru: TargetWarung[] = [];
  for (const target of TARGET_WARUNG) {
    if (!meta.targetSelesai.includes(target.id) && nilaiTarget(meta, target) >= target.nilai) {
      meta.targetSelesai.push(target.id);
      baru.push(target);
    }
  }
  return baru;
}

export function targetBerikutnya(meta: MetaWarung): TargetWarung | null {
  return TARGET_WARUNG.find((t) => !meta.targetSelesai.includes(t.id)) ?? null;
}

// --- Perkiraan ekonomi analitik (profil tipikal per tahap) ---

/**
 * Profil tipikal: promosi & karyawan wajar di tahap itu.
 * Dikalibrasi ulang playtest sub-sprint 4 ke laba terealisasi
 * kebijakan kasual (bukan profil maks reputasi 5 + promosi
 * penuh): analitik lama meremehkan tahap 3–4 ±2× sehingga
 * perkiraan balik modal UI terlalu pesimistis.
 */
const PROFIL_TIPIKAL: Record<number, { faktorLambda: number; gaji: number; tingkatLayanan: number }> = {
  1: { faktorLambda: 1.0, gaji: 0, tingkatLayanan: 0.87 },
  2: { faktorLambda: 1.15, gaji: 70_000, tingkatLayanan: 0.88 },
  3: { faktorLambda: 1.35, gaji: 210_000, tingkatLayanan: 0.87 },
  4: { faktorLambda: 1.6, gaji: 350_000, tingkatLayanan: 0.87 },
};

/** Peluang lauk kedua menurut tahap (spec §3.3: 28% -> 45% tahap 3+). */
export function peluangLaukKedua(tahap: number, faktorBasket = tahapDari(tahap).faktorBasket): number {
  const dasar = tahap >= 3 ? 0.45 : 0.28;
  return clamp(dasar + (faktorBasket - tahapDari(tahap).faktorBasket) * 0.3
    + (tahapDari(tahap).faktorBasket - 1) * 0.3, 0, 0.8);
}

/**
 * Basket rata-rata analitik dari menu yang terbuka di tahap itu
 * (nasi 92%, lauk 100% + kedua, minuman 55%, pelengkap 35%).
 */
export function perkiraanBasket(tahap: number): { omzet: number; cogs: number } {
  const terbuka = MENU_WARUNG.filter((x) => x.bukaTahap <= tahap);
  const rata = (kat: KategoriMenu, ambil: (x: MenuWarung) => number) => {
    const daftar = terbuka.filter((x) => x.kategori === kat);
    const bobotTotal = daftar.reduce((s, x) => s + x.bobot * (kat === 'lauk' ? Math.pow(x.harga / 6000, tahap >= 3 ? 0.7 : 0.2) : 1), 0);
    return daftar.reduce((s, x) => s + ambil(x) * x.bobot
      * (kat === 'lauk' ? Math.pow(x.harga / 6000, tahap >= 3 ? 0.7 : 0.2) : 1), 0) / bobotTotal;
  };
  const pKedua = peluangLaukKedua(tahap);
  const omzet = 0.92 * rata('nasi', (x) => x.harga)
    + (1 + pKedua) * rata('lauk', (x) => x.harga)
    + 0.55 * rata('minuman', (x) => x.harga)
    + 0.35 * rata('pelengkap', (x) => x.harga);
  const cogs = 0.92 * rata('nasi', (x) => x.cogs)
    + (1 + pKedua) * rata('lauk', (x) => x.cogs)
    + 0.55 * rata('minuman', (x) => x.cogs)
    + 0.35 * rata('pelengkap', (x) => x.cogs);
  return { omzet, cogs };
}

export interface PerkiraanHarian {
  tahap: number;
  pelangganDatang: number;
  pelangganTerlayani: number;
  basketOmzet: number;
  omzet: number;
  biayaBahan: number;
  biayaTetap: number;
  gaji: number;
  labaBersih: number;
}

/** Perkiraan laba harian profil tipikal (bukan janji; spec §3.3). */
export function perkiraanLabaHarian(tahap: number): PerkiraanHarian {
  const t = tahapDari(tahap);
  const profil = PROFIL_TIPIKAL[t.tahap];
  const basket = perkiraanBasket(t.tahap);
  const datang = t.targetPelangganPerHari * profil.faktorLambda;
  const terlayani = datang * profil.tingkatLayanan;
  const omzet = terlayani * basket.omzet;
  const biayaBahan = terlayani * basket.cogs * 1.08; // +8% terbuang wajar
  const biayaTetap = t.sewaPerHari + t.utilitasPerHari;
  return {
    tahap: t.tahap, pelangganDatang: datang, pelangganTerlayani: terlayani,
    basketOmzet: basket.omzet, omzet, biayaBahan, biayaTetap,
    gaji: profil.gaji, labaBersih: omzet - biayaBahan - biayaTetap - profil.gaji,
  };
}

/**
 * Payback ambang tahap berikutnya dalam hari laba tahap kini.
 * Kurva memanjang per tingkat (spec §3.8 anti-grind terbalik:
 * hadiah besar butuh waktu lebih lama, bukan lebih singkat).
 */
export function paybackHari(tahapKini: number): number {
  if (tahapKini >= 4) return CABANG.biayaPerCabang / perkiraanLabaHarian(4).labaBersih;
  return tahapDari(tahapKini + 1).syaratKas / perkiraanLabaHarian(tahapKini).labaBersih;
}

// --- Settle offline cap ganda (spec §3.7) ---

export interface HasilSettleOffline {
  /** Rata-rata laba bersih harian 3 hari terakhir yang dipakai. */
  rataLabaHarian: number;
  hariTerpakai: number;
  elapsedMs: number;
  /** Elapsed yang diakui sesudah cap waktu. */
  dibayarMs: number;
  efisiensi: number;
  capJam: number;
  /** Hasil cap waktu saja (8 jam @50%), sebelum cap laba. */
  hasilCapWaktu: number;
  /** Plafon ≤3× laba harian rata-rata. */
  capTigaHari: number;
  hasil: number;
  /** Cap mana yang mengikat hasil akhir (dinyatakan terbuka). */
  terpotongOleh: 'waktu' | 'tiga-hari' | null;
}

/**
 * Pendapatan offline: rate laba bersih per detik nyata hari game
 * (240 dtk) dari rata-rata 3 hari terakhir, efisiensi 50%, cap
 * 8 jam DAN ≤3× laba harian. Sewa/gaji tidak ditagih terpisah
 * (sudah di dalam laba bersih). Jam mundur -> 0 tanpa hukuman.
 */
export function hitungSettleOffline(opsi: {
  labaHarianTerakhir: readonly number[];
  lastSeenMs: number;
  sekarangMs: number;
  capJam?: number;
  efisiensi?: number;
  capKaliLaba?: number;
}): HasilSettleOffline {
  const capJam = opsi.capJam ?? OFFLINE_CAP_JAM;
  const efisiensi = opsi.efisiensi ?? OFFLINE_EFISIENSI;
  const capKali = opsi.capKaliLaba ?? OFFLINE_CAP_KALI_LABA;
  const tiga = opsi.labaHarianTerakhir.slice(-3).filter((n) => Number.isFinite(n));
  const rata = tiga.length ? tiga.reduce((s, n) => s + n, 0) / tiga.length : 0;
  const elapsedMs = Math.max(0, opsi.sekarangMs - opsi.lastSeenMs);
  const dibayarMs = Math.min(elapsedMs, capJam * 3600_000);
  const ratePerDetik = Math.max(0, rata) / DETIK_PER_HARI;
  const hasilCapWaktu = (dibayarMs / 1000) * ratePerDetik * efisiensi;
  const capTigaHari = Math.max(0, rata) * capKali;
  const hasil = Math.floor(Math.min(hasilCapWaktu, capTigaHari));
  return {
    rataLabaHarian: rata, hariTerpakai: tiga.length, elapsedMs, dibayarMs,
    efisiensi, capJam, hasilCapWaktu, capTigaHari, hasil,
    terpotongOleh: hasil <= 0 ? null
      : hasilCapWaktu > capTigaHari ? 'tiga-hari'
        : elapsedMs > capJam * 3600_000 ? 'waktu' : null,
  };
}

/** Terapkan settle ke meta; kembalikan rincian untuk modal sambutan. */
export function terapkanSettleOffline(
  meta: MetaWarung, lastSeenMs: number, sekarangMs: number,
): HasilSettleOffline {
  const hasil = hitungSettleOffline({
    labaHarianTerakhir: meta.labaHarianTerakhir, lastSeenMs, sekarangMs,
  });
  meta.kas += hasil.hasil;
  return hasil;
}

// --- Format angka Indonesia (spec §3.8) ---

export function formatRupiah(n: number): string {
  const tanda = n < 0 ? '−' : '';
  const abs = Math.abs(Math.round(n));
  const desimal = (v: number) => v.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  if (abs >= 1_000_000_000) return `${tanda}Rp${desimal(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${tanda}Rp${desimal(abs / 1_000_000)} jt`;
  if (abs >= 1000) return `${tanda}Rp${desimal(abs / 1000)} rb`;
  return `${tanda}Rp${abs}`;
}

// --- Simulasi hari fixed-timestep 10 Hz (spec §2, §3.3, §6.1) ---

export interface Pelanggan {
  id: number;
  segmen: SegmenId;
  /** Id menu pesanan (nasi?, lauk, lauk kedua?, minuman?, pelengkap?). */
  pesanan: string[];
  favorit: string;
  bungkus: boolean;
  sabarAwalDetik: number;
  sabarSisaDetik: number;
  tungguDetik: number;
}

export interface BatchMasak {
  menuId: string;
  sisaDetik: number;
  totalDetik: number;
  porsi: number;
}

export type EventHari =
  | { jenis: 'pelanggan-datang'; pelangganId: number }
  | { jenis: 'terlayani'; pelangganId: number; nilai: number }
  | { jenis: 'pergi'; pelangganId: number; sebab: 'kesabaran' | 'kehabisan' | 'antrean-penuh' }
  | { jenis: 'batch-matang'; menuId: string; porsi: number }
  | { jenis: 'hari-tutup' };

export interface LaporanHari {
  hariKe: number;
  libur: boolean;
  omzet: number;
  biayaBahan: number;
  gaji: number;
  sewa: number;
  utilitas: number;
  labaCabang: number;
  labaBersih: number;
  kasAkhir: number;
  datang: number;
  terlayani: number;
  pergi: number;
  terbuangPorsi: number;
  nilaiTerbuang: number;
  reputasiDelta: number;
  reputasiAkhir: number;
  tunggakanSewaHari: number;
  turunTahap: boolean;
  karyawanBerhenti: boolean;
  cicilanPinjaman: number;
  menuBaru: string[];
  targetBaru: string[];
  event: EventId | null;
}

export interface StateHari {
  hariKe: number;
  tahap: number;
  detik: number;
  tick: number;
  status: 'buka' | 'tutup' | 'libur';
  rngState: [number, number, number, number];
  menuHariIni: string[];
  menuTerbuka: string[];
  /** Harga jual snapshot pagi (perubahan harga berlaku besok). */
  harga: Record<string, number>;
  stok: Record<string, number>;
  batch: BatchMasak[];
  antrean: Pelanggan[];
  pelangganBerikutId: number;
  kasAwal: number;
  /** Kas berjalan: omzet masuk, biaya bahan keluar saat masak. */
  kas: number;
  omzet: number;
  biayaBahan: number;
  datang: number;
  terlayani: number;
  pergi: number;
  reputasiAwal: number;
  reputasiDelta: number;
  cooldownSajiDetik: number;
  akumulatorSajiOtomatis: number;
  event: { id: EventId; hariKeberapa: number } | null;
  pilihanEvent: string | null;
  menuLangka: string | null;
  rombongan: { menuId: string; sisa: number } | null;
  pesananBesarTersedia: boolean;
  obralMalam: boolean;
  sabarMode: boolean;
  sewaDitunda: boolean;
  logistikTingkat: number;
  bintangResep: number;
  faktorHargaRata: number;
  hariPertama: boolean;
  efek: EfekWarung;
  laporan: LaporanHari | null;
}

export interface OpsiHari {
  menuHariIni?: string[];
  pilihanEvent?: string;
  sabarMode?: boolean;
  obralMalam?: boolean;
  stokAwal?: Record<string, number>;
  /** Batch prep subuh sebelum buka: menuId -> jumlah batch, biaya dipotong. */
  masakPagi?: Record<string, number>;
}

/** Stok bahan awal sudah terbayar ±40 porsi campuran (spec §3.1). */
export const STOK_AWAL: Record<string, number> = {
  'nasi-putih': 20, 'telur-balado': 6, 'orek-tempe': 8,
  'sayur-lodeh': 6, 'es-teh-manis': 10, kerupuk: 10,
};

export function buatHari(meta: MetaWarung, opsi: OpsiHari = {}): StateHari {
  const efek = efekDari(meta.tahap, meta.upgrade, meta.karyawan, meta.bintangResep);
  const event = eventUntukHari(meta.seed, meta.hariKe, {
    viralBoleh: (meta.upgrade.promosi ?? 0) >= 3,
  });
  const pilihanEvent = opsi.pilihanEvent
    ?? (event?.id === 'lebaran' ? 'buka' : event?.id === 'cabai-naik' ? 'tetap' : null);
  const libur = event?.id === 'lebaran' && pilihanEvent === 'tutup';
  const laukSayur = meta.menuTerbuka
    .filter((id) => ['lauk', 'sayur'].includes(MENU_BY_ID[id]?.kategori))
    .sort((a, b) => MENU_BY_ID[b].bobot - MENU_BY_ID[a].bobot);
  const menuHariIni = (opsi.menuHariIni ?? laukSayur.slice(0, efek.slotEtalase))
    .filter((id) => meta.menuTerbuka.includes(id)).slice(0, efek.slotEtalase);
  const harga: Record<string, number> = {};
  for (const id of meta.menuTerbuka) harga[id] = hargaJual(meta, id);
  const stok: Record<string, number> = { ...(opsi.stokAwal
    ?? (meta.hariKe === 1 && meta.totalOmzet === 0 ? STOK_AWAL : {})),
    ...meta.stokKering };
  if (event?.id === 'listrik-padam') {
    for (const id of Object.keys(stok)) if (MENU_BY_ID[id]?.dingin) stok[id] = 0;
  }
  const rng = buatRng((meta.seed ^ hashSeed(`hari-${meta.hariKe}`)) >>> 0);
  const rombongan = event?.id === 'rombongan' && menuHariIni.length
    ? { menuId: rng.pilih(menuHariIni), sisa: rng.int(12, 20) } : null;
  const faktorHargaRata = menuHariIni.length
    ? menuHariIni.reduce((s, id) => s + faktorPermintaanHarga(
      harga[id] / MENU_BY_ID[id].harga, meta.bintangResep), 0) / menuHariIni.length
    : 1;
  const state: StateHari = {
    hariKe: meta.hariKe, tahap: meta.tahap, detik: 0, tick: 0,
    status: libur ? 'libur' : 'buka', rngState: rng.state(),
    menuHariIni, menuTerbuka: [...meta.menuTerbuka], harga, stok,
    batch: [], antrean: [], pelangganBerikutId: 1,
    kasAwal: meta.kas, kas: meta.kas, omzet: 0, biayaBahan: 0,
    datang: 0, terlayani: 0, pergi: 0,
    reputasiAwal: meta.reputasi, reputasiDelta: 0,
    cooldownSajiDetik: 0, akumulatorSajiOtomatis: 0,
    event, pilihanEvent,
    menuLangka: event?.id === 'bahan-langka'
      ? menuLangkaHari(meta.seed, meta.hariKe, meta.menuTerbuka) : null,
    rombongan, pesananBesarTersedia: event?.id === 'pelanggan-setia',
    obralMalam: opsi.obralMalam ?? false, sabarMode: opsi.sabarMode ?? false,
    sewaDitunda: modeSeadanya(meta),
    logistikTingkat: meta.upgrade.logistik ?? 0,
    hariPertama: meta.hariKe === 1 && meta.totalOmzet === 0,
    bintangResep: meta.bintangResep, faktorHargaRata, efek, laporan: null,
  };
  // Prep subuh: batch pagi dimasak sebelum buka (warteg masak
  // sebelum subuh), biaya bahan tetap dipotong dari kas.
  if (opsi.masakPagi && !libur) {
    for (const [menuId, jumlah] of Object.entries(opsi.masakPagi)) {
      const menu = MENU_BY_ID[menuId];
      if (!menu || menuId === state.menuLangka) continue;
      for (let sisa = jumlah; sisa >= 0.5; sisa -= Math.min(1, sisa)) {
        const porsi = Math.round(menu.batch * efek.faktorBatchPorsi
          * Math.min(1, sisa));
        const biaya = Math.round(menu.cogs * porsi * efek.faktorCogs
          * faktorCogsEvent(state, menu));
        if (state.kas < biaya) break;
        state.kas -= biaya;
        state.biayaBahan += biaya;
        state.stok[menuId] = (state.stok[menuId] ?? 0) + porsi;
      }
    }
  }
  return state;
}

/** λ kedatangan saat ini, pelanggan per menit nyata. */
export function lambdaSaatIni(state: StateHari): number {
  if (state.status !== 'buka') return 0;
  const t = tahapDari(state.tahap);
  const gelombang = gelombangPada(state.detik);
  const bentuk = gelombang === 'luar' ? t.lambda.malam * LAMBDA_LUAR_FAKTOR : t.lambda[gelombang];
  const eventFaktor = state.event
    ? (EVENT_WARUNG[state.event.id].faktorLambda[gelombang] ?? 1) : 1;
  return bentuk * faktorKalibrasiLambda(state.tahap)
    * faktorLambdaReputasi(state.reputasiAwal + state.reputasiDelta)
    * state.efek.faktorLambda * state.faktorHargaRata * eventFaktor
    * (state.hariPertama ? 0.85 : 1); // hari pertama landai (spec §2.2)
}

function faktorCogsEvent(state: StateHari, menu: MenuWarung): number {
  if (state.event?.id !== 'cabai-naik' || !menu.bersambal) return 1;
  if (state.pilihanEvent === 'kurangi') return 1;
  if (state.logistikTingkat >= 2) return 1; // langganan pasar: harga stabil
  return EVENT_WARUNG['cabai-naik'].faktorCogsBersambal;
}

/**
 * Mulai masak satu batch: biaya bahan dipotong sekarang, tungku
 * terbatas, menu langka ditolak. Kembalikan null bila sukses,
 * atau alasan penolakan berbahasa Indonesia untuk UI.
 */
export function mulaiMasak(state: StateHari, menuId: string,
  opsi: { porsiFaktor?: number } = {}): string | null {
  if (state.status !== 'buka') return 'Warung sedang tutup.';
  const menu = MENU_BY_ID[menuId];
  if (!menu || !state.menuTerbuka.includes(menuId)) return 'Menu belum terbuka.';
  if (['lauk', 'sayur'].includes(menu.kategori) && !state.menuHariIni.includes(menuId)) {
    return 'Menu tidak ada di etalase hari ini.';
  }
  if (state.menuLangka === menuId) return 'Bahan menu ini langka di pasar hari ini.';
  const seadanya = state.kas < biayaBatchTermurah();
  if (seadanya && menu.cogs > 2000) return 'Mode Masak Seadanya: hanya menu termurah.';
  let porsi = Math.round(menu.batch * state.efek.faktorBatchPorsi
    * clamp(opsi.porsiFaktor ?? 1, 0.25, 1));
  if (seadanya) porsi = Math.max(1, Math.ceil(porsi / 2));
  const biaya = Math.round(menu.cogs * porsi * state.efek.faktorCogs
    * faktorCogsEvent(state, menu));
  if (state.kas < biaya) return 'Kas tidak cukup untuk bahan batch ini.';
  if (menu.masakDetik === 0) { // stok kering: langsung tersedia
    state.kas -= biaya; state.biayaBahan += biaya;
    state.stok[menuId] = (state.stok[menuId] ?? 0) + porsi;
    return null;
  }
  if (state.batch.length >= state.efek.tungku) return 'Semua tungku sedang dipakai.';
  state.kas -= biaya; state.biayaBahan += biaya;
  const total = menu.masakDetik * state.efek.faktorWaktuMasak;
  state.batch.push({ menuId, sisaDetik: total, totalDetik: total, porsi });
  return null;
}

function bobotMenu(state: StateHari, menu: MenuWarung, segmen: SegmenPelanggan): number {
  let bobot = menu.bobot
    * Math.pow(menu.harga / 6000, (segmen.seleraPremium - 1) * 0.8
      + (state.tahap >= 3 ? 0.5 : 0))
    * Math.pow(faktorPermintaanHarga(
      (state.harga[menu.id] ?? menu.harga) / menu.harga, state.bintangResep),
    segmen.sensitivitasHarga);
  if (state.event?.id === 'hujan-deras') {
    if (menu.id === 'kopi-tubruk') bobot *= 2;
    if (menu.id === 'es-teh-manis') bobot *= 0.4;
  }
  if (state.event?.id === 'ramadan' && gelombangPada(state.detik) === 'malam'
    && ['pisang-goreng', 'gorengan-campur', 'tahu-isi'].includes(menu.id)) bobot *= 2.5;
  if (state.stok[menu.id] === 0) bobot *= 0.35; // tetap bisa dipesan, lalu beralih/pergi
  return bobot;
}

function pilihBerbobot(
  rng: ReturnType<typeof buatRng>, daftar: MenuWarung[],
  bobot: (menu: MenuWarung) => number,
): MenuWarung | null {
  if (!daftar.length) return null;
  const total = daftar.reduce((s, x) => s + bobot(x), 0);
  let gulung = rng.next() * total;
  for (const menu of daftar) {
    gulung -= bobot(menu);
    if (gulung <= 0) return menu;
  }
  return daftar[daftar.length - 1];
}

function buatPelanggan(state: StateHari, rng: ReturnType<typeof buatRng>,
  favoritPaksa?: string): Pelanggan {
  const campuran = CAMPURAN_SEGMEN[state.tahap];
  const segmenId = pilihBerbobot(rng,
    (Object.keys(campuran) as SegmenId[]).map((id) => ({
      ...MENU_WARUNG[0], id,
    } as unknown as MenuWarung)),
    (x) => campuran[x.id as SegmenId] ?? 0)?.id as SegmenId;
  const segmen = SEGMEN[segmenId];
  const dariKategori = (kat: KategoriMenu, hanyaHariIni = false) => state.menuTerbuka
    .filter((id) => MENU_BY_ID[id].kategori === kat
      && (!hanyaHariIni || state.menuHariIni.includes(id)))
    .map((id) => MENU_BY_ID[id]);
  const pesanan: string[] = [];
  if (rng.peluang(0.92)) {
    const nasi = pilihBerbobot(rng, dariKategori('nasi'), (x) => bobotMenu(state, x, segmen));
    if (nasi) pesanan.push(nasi.id);
  }
  const laukDaftar = state.menuHariIni.map((id) => MENU_BY_ID[id]);
  const favorit = favoritPaksa
    ?? pilihBerbobot(rng, laukDaftar, (x) => bobotMenu(state, x, segmen))?.id
    ?? 'telur-balado';
  pesanan.push(favorit);
  if (rng.peluang(peluangLaukKedua(state.tahap, state.efek.faktorBasket))) {
    const kedua = pilihBerbobot(rng, laukDaftar.filter((x) => x.id !== favorit),
      (x) => bobotMenu(state, x, segmen));
    if (kedua) pesanan.push(kedua.id);
  }
  const fb = state.efek.faktorBasket;
  if (rng.peluang(clamp(0.55 + (fb - 1) * 0.1, 0, 0.9))) {
    const minuman = pilihBerbobot(rng, dariKategori('minuman'),
      (x) => bobotMenu(state, x, segmen));
    if (minuman) pesanan.push(minuman.id);
  }
  if (rng.peluang(clamp(0.35 + (fb - 1) * 0.1, 0, 0.8))) {
    const pelengkap = pilihBerbobot(rng, dariKategori('pelengkap'),
      (x) => bobotMenu(state, x, segmen));
    if (pelengkap) pesanan.push(pelengkap.id);
  }
  const eventSabar = state.event ? EVENT_WARUNG[state.event.id].faktorSabar : 1;
  const sabar = rng.rentang(segmen.sabarDetik[0], segmen.sabarDetik[1])
    * state.efek.faktorSabar * eventSabar * (state.sabarMode ? 1.5 : 1);
  const peluangBungkus = clamp(segmen.peluangBungkus
    + (state.event ? EVENT_WARUNG[state.event.id].peluangBungkusTambahan : 0), 0, 0.95);
  return {
    id: state.pelangganBerikutId++, segmen: segmenId, pesanan, favorit,
    bungkus: rng.peluang(peluangBungkus),
    sabarAwalDetik: sabar, sabarSisaDetik: sabar, tungguDetik: 0,
  };
}

function stokCukup(state: StateHari, pesanan: string[]): boolean {
  const perlu: Record<string, number> = {};
  for (const id of pesanan) perlu[id] = (perlu[id] ?? 0) + 1;
  return Object.entries(perlu).every(([id, n]) => (state.stok[id] ?? 0) >= n);
}

function layani(state: StateHari, pelanggan: Pelanggan): number {
  let nilai = 0;
  for (const id of pelanggan.pesanan) {
    state.stok[id] = (state.stok[id] ?? 0) - 1;
    nilai += state.harga[id] ?? MENU_BY_ID[id].harga;
  }
  if (state.obralMalam && state.detik >= 200) nilai = Math.round(nilai * 0.7);
  state.omzet += nilai;
  state.kas += nilai;
  state.terlayani++;
  state.reputasiDelta += pelanggan.tungguDetik < pelanggan.sabarAwalDetik * 0.5 ? 0.0008 : 0.0003;
  state.antrean = state.antrean.filter((p) => p.id !== pelanggan.id);
  return nilai;
}

/**
 * Sajikan satu pelanggan (default terdepan). Stok favorit habis:
 * 60% beralih lauk tersedia, 40% pergi (spec §3.3). Item
 * minuman/pelengkap habis dicoret dari pesanan. Kembalikan nilai
 * omzet, atau 0 bila belum tersaji.
 */
export function sajikan(state: StateHari, pelangganId?: number): number {
  if (state.status !== 'buka' || state.cooldownSajiDetik > 0) return 0;
  const pelanggan = pelangganId === undefined
    ? state.antrean[0] : state.antrean.find((p) => p.id === pelangganId);
  if (!pelanggan) return 0;
  if (!stokCukup(state, pelanggan.pesanan)) {
    const kurang = pelanggan.pesanan.filter((id) => (state.stok[id] ?? 0) <= 0);
    const rng = buatRngDariState(state.rngState);
    if (kurang.includes(pelanggan.favorit)) {
      const pengganti = state.menuHariIni.filter(
        (id) => id !== pelanggan.favorit && (state.stok[id] ?? 0) > 0);
      if (pengganti.length && rng.peluang(0.6)) {
        const baru = rng.pilih(pengganti);
        pelanggan.pesanan = pelanggan.pesanan.map(
          (id) => (id === pelanggan.favorit ? baru : id));
        pelanggan.favorit = baru;
      } else {
        state.rngState = rng.state();
        state.antrean = state.antrean.filter((p) => p.id !== pelanggan.id);
        state.pergi++;
        state.reputasiDelta -= 0.02;
        return 0;
      }
    } else if (kurang.some((id) => MENU_BY_ID[id].kategori === 'nasi')) {
      state.rngState = rng.state();
      return 0; // nasi habis: masak dulu, pelanggan menunggu
    } else {
      pelanggan.pesanan = pelanggan.pesanan.filter((id) => !kurang.includes(id));
    }
    state.rngState = rng.state();
    if (!stokCukup(state, pelanggan.pesanan)) return 0;
  }
  const nilai = layani(state, pelanggan);
  state.cooldownSajiDetik = state.efek.cooldownSajiDetik;
  return nilai;
}

/** Pesanan besar pelanggan setia: 20 porsi bila stok cukup. */
export function layaniPesananBesar(state: StateHari): boolean {
  if (!state.pesananBesarTersedia || state.status !== 'buka') return false;
  const lauk = state.menuHariIni.find((id) => (state.stok[id] ?? 0) >= 20);
  if (!lauk || (state.stok['nasi-putih'] ?? 0) < 20) return false;
  state.stok[lauk] -= 20;
  state.stok['nasi-putih'] -= 20;
  const nilai = Math.round(20 * ((state.harga['nasi-putih'] ?? 5000)
    + (state.harga[lauk] ?? MENU_BY_ID[lauk].harga)) * 0.95);
  state.omzet += nilai;
  state.kas += nilai;
  state.terlayani++;
  state.reputasiDelta += 0.05;
  state.pesananBesarTersedia = false;
  return true;
}

/**
 * Usulan jumlah batch pagi (spec §2.3): ekspektasi pelanggan
 * TERLAYANI, bukan sekadar datang — reputasi, harga rata-rata
 * etalase, dan tingkat terlayani per tahap (antrean puncak
 * membatasi tahap 3–4) ikut dihitung, dan prep pagi hanya
 * ±88% kebutuhan karena restock siang/malam menambal sisanya.
 * Saran lama (target × promosi saja) membuang ±300 porsi/hari
 * di tahap 4 dan membuat laba tahap 4 negatif saat reputasi
 * turun (playtest sub-sprint 4). Nasi/minuman/pelengkap dibagi
 * ke menu terbuka se-kategori menurut bobot agar menu susulan
 * (nasi kuning, kopi, sambal…) tidak selalu kehabisan.
 */
export function saranMasakPagi(meta: MetaWarung, menuHariIni: string[]): Record<string, number> {
  const efek = efekDari(meta.tahap, meta.upgrade, meta.karyawan, meta.bintangResep);
  const faktorHarga = menuHariIni.length
    ? menuHariIni.reduce((s, id) => s + faktorPermintaanHarga(
      hargaJual(meta, id) / MENU_BY_ID[id].harga, meta.bintangResep), 0) / menuHariIni.length
    : 1;
  const tingkatTerlayani = [0.95, 0.95, 0.9, 0.8][clamp(meta.tahap, 1, 4) - 1];
  const terlayani = tahapDari(meta.tahap).targetPelangganPerHari
    * efek.faktorLambda * faktorLambdaReputasi(meta.reputasi)
    * faktorHarga * tingkatTerlayani * 0.88;
  const saran: Record<string, number> = {};
  const tambah = (id: string, porsi: number) => {
    if (porsi > MENU_BY_ID[id].batch * 0.25) saran[id] = Math.max(0.5, Math.round(porsi / (MENU_BY_ID[id].batch / 2)) / 2);
  };
  // Bobot pilihan pelanggan mendekati bobotMenu: menu premium
  // lebih dipilih di tahap lanjut.
  const bobotPilih = (id: string) => MENU_BY_ID[id].bobot
    * Math.pow(MENU_BY_ID[id].harga / 6000, meta.tahap >= 3 ? 0.5 : 0.1);
  const bagiKategori = (kategori: KategoriMenu, totalPorsi: number, hanya?: string[]) => {
    const daftar = (hanya ?? meta.menuTerbuka)
      .filter((id) => MENU_BY_ID[id]?.kategori === kategori);
    const bobotTotal = daftar.reduce((s, id) => s + bobotPilih(id), 0) || 1;
    for (const id of daftar) tambah(id, totalPorsi * (bobotPilih(id) / bobotTotal));
  };
  bagiKategori('nasi', terlayani * 0.92);
  // Lauk + sayur satu kolam pesanan (favorit dari etalase hari ini).
  const kolamLauk = menuHariIni.filter(
    (id) => ['lauk', 'sayur'].includes(MENU_BY_ID[id].kategori));
  const bobotLauk = kolamLauk.reduce((s, id) => s + bobotPilih(id), 0) || 1;
  for (const id of kolamLauk) {
    tambah(id, terlayani * (1 + peluangLaukKedua(meta.tahap, efek.faktorBasket))
      * (bobotPilih(id) / bobotLauk));
  }
  bagiKategori('minuman', terlayani * clamp(0.55 + (efek.faktorBasket - 1) * 0.1, 0, 0.9));
  const pelengkap = terlayani * clamp(0.35 + (efek.faktorBasket - 1) * 0.1, 0, 0.8);
  tambah('kerupuk', Math.max(0, pelengkap * 0.6 - (meta.stokKering.kerupuk ?? 0)));
  bagiKategori('pelengkap', pelengkap * 0.4,
    meta.menuTerbuka.filter((id) => id !== 'kerupuk'));
  return saran;
}

export interface AksiHari {
  sajikan?: number | true;
  masak?: string;
  masakSetengah?: boolean;
  obralMalam?: boolean;
}

/**
 * Satu tick simulasi tetap 0,1 dtk (10 Hz): kedatangan Poisson
 * seeded, kesabaran, batch masak, sajikan otomatis pelayan,
 * masak otomatis pembantu. Render membaca state, tidak memilikinya.
 */
export function langkahHari(state: StateHari, aksi: AksiHari = {}): EventHari[] {
  const events: EventHari[] = [];
  if (state.status !== 'buka') return events;
  if (aksi.obralMalam !== undefined) state.obralMalam = aksi.obralMalam;
  if (aksi.masak) mulaiMasak(state, aksi.masak, { porsiFaktor: aksi.masakSetengah ? 0.5 : 1 });
  const rng = buatRngDariState(state.rngState);
  state.tick++;
  state.detik = Math.min(DETIK_PER_HARI, state.tick * TICK_DETIK);
  state.cooldownSajiDetik = Math.max(0, state.cooldownSajiDetik - TICK_DETIK);

  // Batch masak berjalan.
  for (const batch of [...state.batch]) {
    batch.sisaDetik -= TICK_DETIK;
    if (batch.sisaDetik <= 0) {
      state.batch = state.batch.filter((b) => b !== batch);
      state.stok[batch.menuId] = (state.stok[batch.menuId] ?? 0) + batch.porsi;
      events.push({ jenis: 'batch-matang', menuId: batch.menuId, porsi: batch.porsi });
    }
  }

  // Kedatangan Poisson + rombongan jam siang.
  const rataPerTick = (lambdaSaatIni(state) / 60) * TICK_DETIK;
  let datangBaru = rng.peluang(1 - Math.exp(-rataPerTick)) ? 1 : 0;
  if (datangBaru && rng.peluang(rataPerTick / 2)) datangBaru++;
  const spawn = (favoritPaksa?: string) => {
    state.datang++;
    if (state.antrean.length >= ANTREAN_MAKS) {
      state.pergi++;
      state.reputasiDelta -= 0.005;
      return;
    }
    const pelanggan = buatPelanggan(state, rng, favoritPaksa);
    state.antrean.push(pelanggan);
    events.push({ jenis: 'pelanggan-datang', pelangganId: pelanggan.id });
  };
  for (let i = 0; i < datangBaru; i++) spawn();
  if (state.rombongan && state.detik >= JENDELA_GELOMBANG.siang[0]
    && state.rombongan.sisa > 0) {
    state.rombongan.sisa--;
    spawn(state.rombongan.menuId);
  }

  // Pelanggan pembuka (spec §2.2): pelanggan reguler pagi selalu
  // datang <=6 dtk sesudah buka bila Poisson belum mengirim —
  // pelanggan pertama tersaji <=20 dtk terjamin, bukan peluang.
  if (state.datang === 0 && state.tick >= 60) spawn();

  // Kesabaran menyusut.
  for (const pelanggan of [...state.antrean]) {
    pelanggan.tungguDetik += TICK_DETIK;
    pelanggan.sabarSisaDetik -= TICK_DETIK;
    if (pelanggan.sabarSisaDetik <= 0) {
      state.antrean = state.antrean.filter((p) => p.id !== pelanggan.id);
      state.pergi++;
      state.reputasiDelta -= 0.01;
      events.push({ jenis: 'pergi', pelangganId: pelanggan.id, sebab: 'kesabaran' });
    }
  }
  state.rngState = rng.state();

  // Aksi pemain + karyawan otomatis.
  if (aksi.sajikan !== undefined) {
    const sebelum = state.terlayani;
    const nilai = sajikan(state, aksi.sajikan === true ? undefined : aksi.sajikan);
    if (nilai > 0 && state.terlayani > sebelum) {
      events.push({ jenis: 'terlayani', pelangganId: -1, nilai });
    }
  }
  if (state.efek.lajuSajiOtomatis > 0) {
    state.akumulatorSajiOtomatis = Math.min(1,
      state.akumulatorSajiOtomatis + state.efek.lajuSajiOtomatis * TICK_DETIK);
    while (state.akumulatorSajiOtomatis >= 1) {
      const kandidat = [...state.antrean]
        .sort((a, b) => a.pesanan.length - b.pesanan.length)
        .find((p) => stokCukup(state, p.pesanan));
      if (!kandidat) break;
      const nilai = layani(state, kandidat);
      state.akumulatorSajiOtomatis -= 1;
      events.push({ jenis: 'terlayani', pelangganId: kandidat.id, nilai });
    }
  }
  // Pembantu memasak hemat (playtest sub-sprint 4): hanya saat
  // stok benar-benar menipis (≤2) atau antrean depan kehabisan,
  // ½ batch sesudah jam makan siang, berhenti 175 dtk — ambang
  // lama (<½ batch, batch penuh sampai 190 dtk) membuang bahan
  // lebih besar daripada gaji pembantu di tahap 1.
  if (state.efek.masakOtomatis && state.detik < 175
    && state.batch.length < state.efek.tungku) {
    const depanHabis = state.antrean[0]?.pesanan.find(
      (id) => (state.stok[id] ?? 0) <= 0 && id !== state.menuLangka
        && !state.batch.some((b) => b.menuId === id));
    const perlu = depanHabis ?? [...state.menuHariIni, 'nasi-putih', 'es-teh-manis']
      .find((id) => state.menuTerbuka.includes(id) && id !== state.menuLangka
        && (state.stok[id] ?? 0) <= 2
        && !state.batch.some((b) => b.menuId === id));
    if (perlu) {
      mulaiMasak(state, perlu, { porsiFaktor: state.detik > 110 ? 0.5 : 1 });
    }
  }

  if (state.detik >= DETIK_PER_HARI) {
    state.status = 'tutup';
    events.push({ jenis: 'hari-tutup' });
  }
  return events;
}

/**
 * Tutup hari (21.00): laporan + terapkan ke meta. Kas tidak
 * pernah negatif — kekurangan menjadi tunggakan sewa (maks 3
 * hari, tanpa bunga), lalu turun tahap; tidak ada bangkrut
 * permanen dan tidak ada reset paksa (spec §3.9).
 */
export function tutupHari(state: StateHari, meta: MetaWarung): LaporanHari {
  if (state.laporan) return state.laporan;
  const t = tahapDari(state.tahap);
  const libur = state.status === 'libur';
  let omzet = state.omzet;
  let terbuangPorsi = 0;
  let nilaiTerbuang = 0;
  if (!libur) {
    for (const [id, sisa] of Object.entries(state.stok)) {
      if (sisa <= 0 || id === 'kerupuk') continue; // kerupuk stok kering awet
      const menu = MENU_BY_ID[id];
      if (!menu) continue;
      const terbuang = sisa * state.efek.faktorTerbuang;
      terbuangPorsi += terbuang;
      nilaiTerbuang += terbuang * menu.cogs;
      // Juru masak menyelamatkan sebagian sisa sebagai obral.
      omzet += Math.round((sisa - terbuang) * (state.harga[id] ?? menu.harga) * 0.7);
    }
  }
  const gaji = libur ? 0 : gajiHarian(meta.karyawan);
  const sewa = libur || state.sewaDitunda ? 0 : t.sewaPerHari;
  const utilitas = libur ? 0 : t.utilitasPerHari;
  const labaCabang = libur ? 0 : meta.cabang * labaBersihCabangPerHari();
  let labaBersih = omzet - state.biayaBahan - gaji - sewa - utilitas + labaCabang;
  let penyesuaianSabar = 0;
  if (state.sabarMode && labaBersih > 0) {
    penyesuaianSabar = Math.round(labaBersih * 0.1); // Antrean Sabar: laba −10%
    labaBersih -= penyesuaianSabar;
  }
  let kasAkhir = state.kas + (omzet - state.omzet) - gaji - sewa - utilitas
    + labaCabang - penyesuaianSabar;
  let karyawanBerhenti = false;
  let turunTahap = false;
  if (state.sewaDitunda && !libur) meta.tunggakanSewaHari++;
  if (kasAkhir < 0) {
    kasAkhir = 0; // lantai anti-bangkrut: kas tidak pernah negatif
    if (!state.sewaDitunda) meta.tunggakanSewaHari++;
    if (gaji > 0) {
      karyawanBerhenti = true;
      for (const peran of Object.keys(meta.karyawan) as PeranKaryawan[]) {
        if (peran !== 'manajer') meta.karyawan[peran] = 0;
      }
    }
  } else if (!state.sewaDitunda) {
    meta.tunggakanSewaHari = 0;
  }
  if (meta.tunggakanSewaHari >= TUNGGAKAN_MAKS_HARI) {
    turunTahap = meta.tahap > 1;
    if (turunTahap) meta.tahap--;
    meta.reputasi = clamp(meta.reputasi - 0.3, REPUTASI_MIN, REPUTASI_MAKS);
    meta.tunggakanSewaHari = 0;
    meta.pinjamanTersedia = true;
    for (const peran of Object.keys(meta.karyawan) as PeranKaryawan[]) {
      if (peran !== 'manajer') meta.karyawan[peran] = 0;
    }
    karyawanBerhenti = karyawanBerhenti || gaji > 0;
  }
  let cicilanPinjaman = 0;
  if (meta.pinjamanSisa > 0 && labaBersih > 0 && kasAkhir > 0) {
    cicilanPinjaman = Math.min(meta.pinjamanSisa,
      Math.floor(labaBersih * 0.1), kasAkhir);
    kasAkhir -= cicilanPinjaman;
    meta.pinjamanSisa -= cicilanPinjaman;
  }
  let reputasiDelta = clamp(state.reputasiDelta + state.efek.reputasiPerHariBonus,
    -0.15, 0.15);
  if (state.event?.id === 'cabai-naik' && state.pilihanEvent === 'kurangi') {
    reputasiDelta -= 0.03;
  }
  meta.reputasi = Math.round(clamp(meta.reputasi + reputasiDelta,
    REPUTASI_MIN, REPUTASI_MAKS) * 100) / 100;
  meta.stokKering = state.stok.kerupuk > 0 ? { kerupuk: state.stok.kerupuk } : {};
  meta.kas = Math.max(0, Math.round(kasAkhir));
  meta.totalOmzet += omzet;
  meta.omzetSeumurHidup += omzet;
  meta.totalPelanggan += state.terlayani;
  meta.labaHarianTerakhir = [...meta.labaHarianTerakhir, Math.round(labaBersih)].slice(-7);
  meta.eventAktif = state.event
    && state.event.hariKeberapa < EVENT_WARUNG[state.event.id].durasiHari
    ? { id: state.event.id, sisaHari: EVENT_WARUNG[state.event.id].durasiHari - state.event.hariKeberapa }
    : null;
  meta.hariKe++;
  const menuBaru = bukaMenuSiap(meta);
  const targetBaru = periksaTarget(meta).map((x) => x.id);
  const laporan: LaporanHari = {
    hariKe: state.hariKe, libur, omzet, biayaBahan: state.biayaBahan,
    gaji, sewa, utilitas, labaCabang, labaBersih: Math.round(labaBersih),
    kasAkhir: meta.kas, datang: state.datang, terlayani: state.terlayani,
    pergi: state.pergi, terbuangPorsi: Math.round(terbuangPorsi),
    nilaiTerbuang: Math.round(nilaiTerbuang), reputasiDelta,
    reputasiAkhir: meta.reputasi, tunggakanSewaHari: meta.tunggakanSewaHari,
    turunTahap, karyawanBerhenti, cicilanPinjaman, menuBaru, targetBaru,
    event: state.event?.id ?? null,
  };
  state.laporan = laporan;
  state.status = 'tutup';
  return laporan;
}

export function salinStateHari(state: StateHari): StateHari {
  return JSON.parse(JSON.stringify(state)) as StateHari;
}
