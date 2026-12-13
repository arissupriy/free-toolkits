// id-payroll — mesin bersama Kategori 14 (Sprint GAJ-1): PPh 21 TER
// (PP 58/2023 + PMK 168/2023), rekalkulasi masa pajak terakhir Pasal 17
// UU PPh jo. UU HPP, dan iuran BPJS Kesehatan/Ketenagakerjaan dua sisi
// berplafon. Fungsi murni, integer rupiah di semua keluaran.
//
// Dataset beku: src/data/id-payroll.json (scripts/freeze-id-payroll.mjs,
// meta provenans + sha256; impor JSON hanya di halaman tool pemilik —
// delta D-8 lazy per halaman, beranda/katalog 0 chunk kategori).
// Setiap preset tarif/plafon dapat ditimpa pemanggil; timpaan menandai
// hasil `tarifKustom: true` agar UI melabelinya "tarif kustom".
//
// Pembulatan (didokumentasikan, bukan diklaim bunyi peraturan kecuali
// disebut): PKP dibulatkan ke bawah hingga ribuan penuh (PMK 168/2023
// Pasal 8 ayat 4 — resmi). PPh TER bulanan & iuran BPJS dibulatkan ke
// rupiah penuh setengah ke atas (konvensi engine, roundIDR proyek;
// contoh resmi DJP/PMK semuanya bulat). Hasil = estimasi, bukan
// ketetapan pajak/iuran.
import data from '../../data/id-payroll.json' with { type: 'json' };

export const PAYROLL_META = data.meta;
export type KategoriTer = 'A' | 'B' | 'C';
export type StatusPtkp = (typeof data.statusPtkp)[number]['status'];
export type RisikoJkk = keyof typeof data.bpjs.jkk.tarifPemberiKerjaPerRisiko;

const bp = (persen: number) => Math.round(persen * 100);
const roundIDR = (x: number) => Math.floor(x + 0.5);
const dariPersen = (dasar: number, persen: number) => roundIDR((dasar * bp(persen)) / 10000);

/** Label provenans dekat hasil (hook UI delta D-4). */
export function labelProvenans(): string {
  return `Tarif per ${data.meta.tanggalBerlaku} · sumber resmi (PP 58/2023, PMK 168/2023, Perpres 64/2020, PP 44/45/46/2015, PP 6/2025) · snapshot ${data.meta.frozenAt} — bisa diedit manual`;
}

/** Banner tarif-basi: true bila `now` melewati validUntil dataset. */
export function datasetBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${data.meta.validUntil}T00:00:00+07:00`).getTime();
}

export function infoStatusPtkp(status: StatusPtkp) {
  const s = data.statusPtkp.find((x) => x.status === status);
  if (!s) throw new Error(`Status PTKP tidak dikenal: ${status}`);
  return { status: s.status, ptkp: s.ptkp, kategoriTer: s.kategoriTer as KategoriTer };
}

/** Tarif TER bulanan (%) untuk bruto sebulan pada kategori. */
export function tarifTerBulanan(kategori: KategoriTer, brutoSebulan: number): number {
  for (const l of data.terBulanan[kategori]) {
    if (l.batasAtas === null || brutoSebulan <= l.batasAtas) return l.tarifPersen;
  }
  throw new Error('Lookup TER jatuh');
}

/** Tarif TER harian (%) pegawai tidak tetap dibayar harian. */
export function tarifTerHarian(brutoSehari: number): number {
  for (const l of data.terHarian) if (brutoSehari <= l.batasAtas) return l.tarifPersen;
  return data.terHarian.at(-1)!.tarifPersen;
}

/** PPh 21 masa selain masa pajak terakhir: TER x bruto sebulan. */
export function pphTerBulanan(status: StatusPtkp, brutoSebulan: number) {
  const { kategoriTer } = infoStatusPtkp(status);
  const tarifPersen = tarifTerBulanan(kategoriTer, brutoSebulan);
  return { kategoriTer, tarifPersen, pph: dariPersen(brutoSebulan, tarifPersen) };
}

/** PPh Pasal 17 atas PKP setahun (lapisan progresif). */
export function pphPasal17(pkp: number): number {
  let sisa = Math.max(0, pkp);
  let bawah = 0;
  let pajak = 0;
  for (const l of data.pasal17) {
    const lebar = l.batasAtas === null ? sisa : Math.min(sisa, l.batasAtas - bawah);
    if (lebar > 0) {
      pajak += (lebar * bp(l.tarifPersen)) / 10000;
      sisa -= lebar;
    }
    if (l.batasAtas !== null) bawah = l.batasAtas;
    if (sisa <= 0) break;
  }
  return roundIDR(pajak);
}

export interface RekalkulasiInput {
  status: StatusPtkp;
  /** PTKP kustom berlabel (di luar 8 status standar); menandai kustom. */
  ptkpKustom?: number;
  brutoSetahun: number;
  /** Bulan bekerja dalam tahun pajak (1-12); plafon biaya jabatan = bulan x Rp500.000. */
  bulanBekerja?: number;
  /** Iuran pensiun/JHT/JP sisi pegawai + zakat via pemberi kerja setahun (pengurang PMK Pasal 10). */
  pengurangLainSetahun?: number;
  /** Total PPh sudah dipotong masa sebelumnya (kredit TER Jan-Nov). */
  sudahDipotong: number;
}

/**
 * Rekalkulasi masa pajak terakhir (Desember / bulan berhenti bekerja):
 * PPh terutang setahun Pasal 17 dikurangi yang sudah dipotong.
 * Hasil negatif = lebih potong (dikembalikan ke pegawai).
 */
export function rekalkulasiMasaTerakhir(input: RekalkulasiInput) {
  const bulan = input.bulanBekerja ?? 12;
  const ptkp = input.ptkpKustom ?? infoStatusPtkp(input.status).ptkp;
  const biayaJabatan = Math.min(
    dariPersen(input.brutoSetahun, data.biayaJabatan.tarifPersen),
    data.biayaJabatan.maksSebulan * bulan,
  );
  const neto = input.brutoSetahun - biayaJabatan - (input.pengurangLainSetahun ?? 0);
  const pkp = Math.max(0, Math.floor((neto - ptkp) / 1000) * 1000);
  const pphSetahun = pphPasal17(pkp);
  return {
    ptkp,
    biayaJabatan,
    neto,
    pkp,
    pphSetahun,
    sudahDipotong: input.sudahDipotong,
    pphMasaTerakhir: pphSetahun - input.sudahDipotong,
    tarifKustom: input.ptkpKustom !== undefined,
  };
}

export interface BpjsInput {
  /** Upah dasar iuran sebulan (gaji pokok + tunjangan tetap), dapat diedit. */
  upahDasar: number;
  risikoJkk?: RisikoJkk;
  /** Upah minimum kabupaten/kota/provinsi: batas bawah dasar Kesehatan. */
  upahMinimum?: number;
  /** Timpaan preset berlabel "tarif kustom". */
  kustom?: Partial<{
    kesehatanPekerjaPersen: number;
    kesehatanPemberiKerjaPersen: number;
    plafonKesehatan: number;
    jhtPekerjaPersen: number;
    jhtPemberiKerjaPersen: number;
    jpPekerjaPersen: number;
    jpPemberiKerjaPersen: number;
    plafonJp: number;
    jkkPemberiKerjaPersen: number;
    jkmPemberiKerjaPersen: number;
  }>;
}

interface SisiIuran { pekerja: number; pemberiKerja: number; dasar: number }

/**
 * Iuran BPJS sebulan dua sisi berplafon. JKK dibayar pemberi kerja
 * tarif dasar PP 44/2015 (0,14% di dalamnya direkomposisi ke JKP per
 * PP 6/2025 — JKP tanpa iuran tambahan pekerja/pemberi kerja).
 * Jumlah segmen = total persis (integer rupiah per komponen).
 */
export function iuranBpjs(input: BpjsInput) {
  const k = input.kustom ?? {};
  const b = data.bpjs;
  const risiko = input.risikoJkk ?? 'sangatRendah';
  const plafonKes = k.plafonKesehatan ?? b.kesehatan.batasAtasUpah;
  const plafonJp = k.plafonJp ?? b.jp.batasAtasUpah;
  const dasarKes = Math.min(Math.max(input.upahDasar, input.upahMinimum ?? 0), plafonKes);
  const dasarJp = Math.min(input.upahDasar, plafonJp);
  const seg = (dasar: number, pekerjaPersen: number, pemberiKerjaPersen: number): SisiIuran => ({
    dasar,
    pekerja: dariPersen(dasar, pekerjaPersen),
    pemberiKerja: dariPersen(dasar, pemberiKerjaPersen),
  });
  const kesehatan = seg(dasarKes, k.kesehatanPekerjaPersen ?? b.kesehatan.pekerjaPersen, k.kesehatanPemberiKerjaPersen ?? b.kesehatan.pemberiKerjaPersen);
  const jht = seg(input.upahDasar, k.jhtPekerjaPersen ?? b.jht.pekerjaPersen, k.jhtPemberiKerjaPersen ?? b.jht.pemberiKerjaPersen);
  const jp = seg(dasarJp, k.jpPekerjaPersen ?? b.jp.pekerjaPersen, k.jpPemberiKerjaPersen ?? b.jp.pemberiKerjaPersen);
  const jkk = seg(input.upahDasar, 0, k.jkkPemberiKerjaPersen ?? b.jkk.tarifPemberiKerjaPerRisiko[risiko]);
  const jkm = seg(input.upahDasar, 0, k.jkmPemberiKerjaPersen ?? b.jkm.pemberiKerjaPersen);
  const program = { kesehatan, jht, jp, jkk, jkm };
  const totalPekerja = Object.values(program).reduce((s, p) => s + p.pekerja, 0);
  const totalPemberiKerja = Object.values(program).reduce((s, p) => s + p.pemberiKerja, 0);
  return {
    ...program,
    risikoJkk: risiko,
    totalPekerja,
    totalPemberiKerja,
    total: totalPekerja + totalPemberiKerja,
    tarifKustom: Object.keys(k).length > 0,
  };
}

/** Ambang bruto sebulan tarif TER 0% per kategori (lapisan pertama). */
export function ambangTerNol(kategori: KategoriTer): number {
  return data.terBulanan[kategori][0].batasAtas as number;
}

/**
 * Preset tarif/plafon BPJS dari dataset beku — satu-satunya sumber
 * nilai awal bidang "tarif kustom" di UI (tidak disalin ke komponen).
 */
export function bpjsDefaults(risikoJkk: RisikoJkk = 'sangatRendah') {
  const b = data.bpjs;
  return {
    kesehatanPekerjaPersen: b.kesehatan.pekerjaPersen,
    kesehatanPemberiKerjaPersen: b.kesehatan.pemberiKerjaPersen,
    plafonKesehatan: b.kesehatan.batasAtasUpah,
    jhtPekerjaPersen: b.jht.pekerjaPersen,
    jhtPemberiKerjaPersen: b.jht.pemberiKerjaPersen,
    jpPekerjaPersen: b.jp.pekerjaPersen,
    jpPemberiKerjaPersen: b.jp.pemberiKerjaPersen,
    plafonJp: b.jp.batasAtasUpah,
    jkkPemberiKerjaPersen: b.jkk.tarifPemberiKerjaPerRisiko[risikoJkk],
    jkmPemberiKerjaPersen: b.jkm.pemberiKerjaPersen,
  };
}
