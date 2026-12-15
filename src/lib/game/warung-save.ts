// Data save Warung Tycoon (spec §5.1) di atas envelope shell
// PengelolaSave (A/B IndexedDB, cap 64 KB, kode cadangan GN1.,
// sinkronisasi GAM-3). Prestige disiapkan sejak v1 (bintangResep,
// omzetSeumurHidup, jumlahPrestige) walau UI-nya menyusul.
// Nama warung teks bebas lokal maks 24 karakter — hanya di
// perangkat + kartu skor/kode cadangan pilihan pemain. Blob
// sinkronisasi MENANGGALKAN nama (dataUntukSync, spec §4.1
// "teks lokal saja, tidak dikirim ke server"); menerapkan save
// cloud mempertahankan nama lokal perangkat ini.
// Normalisasi defensif: field kurang dilengkapi, nilai mustahil
// di-clamp (korupsi, bukan anti-cheat), bukan objek -> null.

import { PengelolaSave, type StoreSave, type HasilMuat } from './save.ts';
import {
  MENU_BY_ID, MENU_AWAL, UPGRADE, KARYAWAN, EVENT_WARUNG, TARGET_WARUNG,
  REPUTASI_MIN, REPUTASI_MAKS, hargaSah, metaWarungBaru,
  type MetaWarung, type JalurUpgrade, type PeranKaryawan, type EventId,
} from './warung-rules.ts';
import { clamp } from './rng.ts';

export const ID_GAME_WARUNG = 'warung-tycoon';
export const VERSI_SAVE_WARUNG = 1;
export const NAMA_WARUNG_MAKS = 24;

export interface PengaturanWarung {
  /** Volume SFX 0–1. */
  sfx: number;
  musik: boolean;
  gerak: 'penuh' | 'kurangi';
  /** Mode Antrean Sabar (kesabaran ×1,5, laba −10%). */
  sabar: boolean;
  kecepatan: 1 | 2;
}

export interface DataWarung {
  v: 1;
  seed: number;
  kas: number;
  hariKe: number;
  tahapLokasi: number;
  reputasi: number;
  namaWarung: string;
  menuTerbuka: string[];
  harga: Record<string, number>;
  upgrade: Partial<Record<JalurUpgrade, number>>;
  karyawan: Partial<Record<PeranKaryawan, number>>;
  cabang: number;
  bintangResep: number;
  jumlahPrestige: number;
  omzetSeumurHidup: number;
  totalOmzet: number;
  totalPelanggan: number;
  labaHarianTerakhir: number[];
  eventAktif: { id: EventId; sisaHari: number } | null;
  tunggakanSewaHari: number;
  stokKering: Record<string, number>;
  pinjamanSisa: number;
  pinjamanTersedia: boolean;
  targetSelesai: string[];
  pengaturan: PengaturanWarung;
}

export function pengaturanWarungBaku(): PengaturanWarung {
  return { sfx: 0.8, musik: false, gerak: 'penuh', sabar: false, kecepatan: 1 };
}

export function dataWarungBaru(seed: number, namaWarung = 'Warungku'): DataWarung {
  return dataDariMeta(metaWarungBaru(seed), namaWarung, pengaturanWarungBaku());
}

export function dataDariMeta(
  meta: MetaWarung, namaWarung: string, pengaturan: PengaturanWarung,
): DataWarung {
  return {
    v: 1, seed: meta.seed, kas: meta.kas, hariKe: meta.hariKe,
    tahapLokasi: meta.tahap, reputasi: meta.reputasi,
    namaWarung: bersihkanNama(namaWarung),
    menuTerbuka: [...meta.menuTerbuka], harga: { ...meta.harga },
    upgrade: { ...meta.upgrade }, karyawan: { ...meta.karyawan },
    cabang: meta.cabang, bintangResep: meta.bintangResep,
    jumlahPrestige: meta.jumlahPrestige,
    omzetSeumurHidup: meta.omzetSeumurHidup, totalOmzet: meta.totalOmzet,
    totalPelanggan: meta.totalPelanggan,
    labaHarianTerakhir: [...meta.labaHarianTerakhir],
    eventAktif: meta.eventAktif ? { ...meta.eventAktif } : null,
    tunggakanSewaHari: meta.tunggakanSewaHari,
    stokKering: { ...meta.stokKering },
    pinjamanSisa: meta.pinjamanSisa, pinjamanTersedia: meta.pinjamanTersedia,
    targetSelesai: [...meta.targetSelesai], pengaturan: { ...pengaturan },
  };
}

export function metaDariData(data: DataWarung): MetaWarung {
  return {
    seed: data.seed, kas: data.kas, hariKe: data.hariKe,
    tahap: data.tahapLokasi, reputasi: data.reputasi,
    menuTerbuka: [...data.menuTerbuka], harga: { ...data.harga },
    upgrade: { ...data.upgrade }, karyawan: { ...data.karyawan },
    cabang: data.cabang, bintangResep: data.bintangResep,
    jumlahPrestige: data.jumlahPrestige,
    omzetSeumurHidup: data.omzetSeumurHidup, totalOmzet: data.totalOmzet,
    totalPelanggan: data.totalPelanggan,
    labaHarianTerakhir: [...data.labaHarianTerakhir],
    eventAktif: data.eventAktif ? { ...data.eventAktif } : null,
    tunggakanSewaHari: data.tunggakanSewaHari,
    stokKering: { ...data.stokKering },
    pinjamanSisa: data.pinjamanSisa, pinjamanTersedia: data.pinjamanTersedia,
    targetSelesai: [...data.targetSelesai],
  };
}

/** Nama warung lokal: buang karakter kontrol, maks 24 karakter. */
export function bersihkanNama(nama: unknown): string {
  if (typeof nama !== 'string') return 'Warungku';
  const bersih = nama.replace(/[\u0000-\u001f\u007f]/g, '').trim()
    .slice(0, NAMA_WARUNG_MAKS).trim();
  return bersih || 'Warungku';
}

const angka = (v: unknown, min: number, maks: number, baku: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? clamp(v, min, maks) : baku;
const bulat = (v: unknown, min: number, maks: number, baku: number): number =>
  Math.floor(angka(v, min, maks, baku));

/**
 * Normalisasi/migrasi data mentah -> DataWarung v1. Fixture lama
 * (tanpa prestige/pinjaman/pengaturan) dilengkapi; id tak dikenal
 * dibuang; kas negatif/absurd di-clamp; bukan objek -> null.
 */
export function normalisasiDataWarung(raw: unknown): DataWarung | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const data = dataWarungBaru(bulat(o.seed, 0, 0xffffffff, 1));
  data.kas = bulat(o.kas, 0, 10_000_000_000, data.kas);
  data.hariKe = bulat(o.hariKe, 1, 1_000_000, 1);
  data.tahapLokasi = bulat(o.tahapLokasi ?? o.tahap, 1, 4, 1);
  data.reputasi = Math.round(angka(o.reputasi, REPUTASI_MIN, REPUTASI_MAKS, 3) * 100) / 100;
  data.namaWarung = bersihkanNama(o.namaWarung);
  const menuTerbuka = Array.isArray(o.menuTerbuka)
    ? o.menuTerbuka.filter((id): id is string => typeof id === 'string' && id in MENU_BY_ID)
    : [];
  data.menuTerbuka = [...new Set([...MENU_AWAL, ...menuTerbuka])];
  const harga = (o.harga ?? {}) as Record<string, unknown>;
  data.harga = {};
  for (const [id, nilai] of Object.entries(harga)) {
    if (id in MENU_BY_ID && typeof nilai === 'number' && Number.isFinite(nilai)) {
      const sah = hargaSah(MENU_BY_ID[id], nilai);
      if (sah !== MENU_BY_ID[id].harga) data.harga[id] = sah;
    }
  }
  const upgrade = (o.upgrade ?? {}) as Record<string, unknown>;
  data.upgrade = {};
  for (const jalur of Object.keys(UPGRADE) as JalurUpgrade[]) {
    const tingkat = bulat(upgrade[jalur], 0, 3, 0);
    if (tingkat > 0) data.upgrade[jalur] = tingkat;
  }
  const karyawan = (o.karyawan ?? {}) as Record<string, unknown>;
  data.karyawan = {};
  for (const [peran, def] of Object.entries(KARYAWAN)) {
    const jumlah = bulat(karyawan[peran], 0, def.maks, 0);
    if (jumlah > 0) data.karyawan[peran as PeranKaryawan] = jumlah;
  }
  data.cabang = bulat(o.cabang, 0, 99, 0);
  if (data.cabang > 0) data.karyawan.manajer = data.cabang;
  data.bintangResep = bulat(o.bintangResep, 0, 1000, 0);
  data.jumlahPrestige = bulat(o.jumlahPrestige, 0, 1000, 0);
  data.omzetSeumurHidup = bulat(o.omzetSeumurHidup, 0, 1e12, 0);
  data.totalOmzet = bulat(o.totalOmzet, 0, 1e12, 0);
  data.totalPelanggan = bulat(o.totalPelanggan, 0, 1e9, 0);
  data.labaHarianTerakhir = Array.isArray(o.labaHarianTerakhir)
    ? o.labaHarianTerakhir
      .filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
      .map((n) => clamp(Math.round(n), -1e9, 1e9)).slice(-7)
    : [];
  const event = o.eventAktif as { id?: unknown; sisaHari?: unknown } | null;
  data.eventAktif = event && typeof event.id === 'string' && event.id in EVENT_WARUNG
    ? { id: event.id as EventId, sisaHari: bulat(event.sisaHari, 0, 7, 0) }
    : null;
  data.tunggakanSewaHari = bulat(o.tunggakanSewaHari, 0, 3, 0);
  const stokKering = (o.stokKering ?? {}) as Record<string, unknown>;
  data.stokKering = {};
  for (const [id, nilai] of Object.entries(stokKering)) {
    if (id in MENU_BY_ID) {
      const jumlah = bulat(nilai, 0, 10000, 0);
      if (jumlah > 0) data.stokKering[id] = jumlah;
    }
  }
  data.pinjamanSisa = bulat(o.pinjamanSisa, 0, 300_000, 0);
  data.pinjamanTersedia = o.pinjamanTersedia === true;
  const targetSah = new Set(TARGET_WARUNG.map((t) => t.id));
  data.targetSelesai = Array.isArray(o.targetSelesai)
    ? [...new Set(o.targetSelesai.filter(
      (id): id is string => typeof id === 'string' && targetSah.has(id)))]
    : [];
  const p = (o.pengaturan ?? {}) as Record<string, unknown>;
  data.pengaturan = {
    sfx: angka(p.sfx, 0, 1, 0.8),
    musik: p.musik === true,
    gerak: p.gerak === 'kurangi' ? 'kurangi' : 'penuh',
    sabar: p.sabar === true,
    kecepatan: p.kecepatan === 2 ? 2 : 1,
  };
  return data;
}

/**
 * Rantai migrasi envelope: langkah v -> v+1 ditambahkan di sini
 * selamanya saat skema naik. v1 adalah versi pertama; fixture
 * pra-v1 dilengkapi normalisasiDataWarung.
 */
export const MIGRASI_WARUNG: Record<number, (data: never) => unknown> = {};

export function buatPengelolaWarung(
  store: StoreSave, deviceId: string,
): PengelolaSave<DataWarung> {
  return new PengelolaSave<DataWarung>(ID_GAME_WARUNG, store, {
    versiKini: VERSI_SAVE_WARUNG,
    deviceId,
    migrasi: MIGRASI_WARUNG,
    validasi: (d) => normalisasiDataWarung(d) !== null,
  });
}

/** Muat + normalisasi: data yang kembali selalu bentuk v1 sah. */
export async function muatWarung(
  pengelola: PengelolaSave<DataWarung>,
): Promise<HasilMuat<DataWarung>> {
  const hasil = await pengelola.muat();
  if (hasil.data) {
    const normal = normalisasiDataWarung(hasil.data);
    if (normal) return { ...hasil, data: normal };
  }
  return hasil;
}

/**
 * Salinan data untuk blob sinkronisasi: nama warung ditanggalkan
 * ke baku "Warungku" agar teks bebas pemain tidak pernah
 * meninggalkan perangkat lewat /api/* (spec §4.1/§5.1).
 * Kode cadangan GN1. pilihan pemain tetap membawa nama.
 */
export function dataUntukSync(data: DataWarung): DataWarung {
  return { ...data, namaWarung: 'Warungku' };
}

/**
 * Gabung data cloud yang diterapkan: bila nama cloud adalah baku
 * hasil penanggalan sync, nama lokal perangkat ini dipertahankan
 * (tiap perangkat boleh punya nama spanduk sendiri).
 */
export function gabungNamaLokal(dataCloud: DataWarung, namaLokal: string): DataWarung {
  return dataCloud.namaWarung === 'Warungku'
    ? { ...dataCloud, namaWarung: bersihkanNama(namaLokal) }
    : dataCloud;
}

/** Ukuran save ter-serialisasi (bukti jauh di bawah cap 64 KB). */
export function ukuranDataWarung(data: DataWarung): number {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}
