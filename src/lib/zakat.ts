// zakat — mesin kalkulator-zakat (ISL-5, spec §2.2).
// Dataset beku src/data/zakat-params.json: nisab SK Ketua
// BAZNAS 15/2026 + fitrah/fidyah SK 14/2026, diverifikasi
// ulang langsung baznas.go.id 2026-12-13 (meta dataset).
// Semua preset dapat ditimpa pemanggil; timpaan ditandai
// `manual: true` agar UI melabelinya "manualmu".
//
// Pembulatan (dinyatakan, konvensi engine): kadar 2,5% =
// dasar/40 eksak, hasil rupiah dibulatkan ke rupiah penuh
// setengah ke atas. Nisab tercapai bila dasar >= nisab
// (tepat di ambang = wajib, fixture spec §3.C). Dasar
// kosong/tidak sah -> null, bukan hasil Rp0 membingungkan.
// Alat bantu hitung, bukan fatwa: bruto/bersih dan zakat
// profesi adalah pilihan berlabel di UI.
import data from '../data/zakat-params.json' with { type: 'json' };

export const ZAKAT_META = data.meta;
export const ZAKAT_PARAMS = data.parameter;

const roundIDR = (x: number) => Math.floor(x + 0.5);
const sah = (x: number | null | undefined): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Banner basi: true bila `now` mencapai validUntil dataset. */
export function datasetBasi(now: Date = new Date()): boolean {
  return now.getTime() >= new Date(`${data.meta.validUntil}T00:00:00+07:00`).getTime();
}

/** Label sumber dekat hasil. */
export function labelSumber(): string {
  return 'Nisab per SK Ketua BAZNAS No. 15 Tahun 2026 · fitrah & fidyah per SK Ketua BAZNAS No. 14 Tahun 2026 (1447 H/2026 M) — semua nilai dapat diedit';
}

export interface HasilNisab {
  dasar: number;
  nisab: number;
  nisabManual: boolean;
  mencapaiNisab: boolean;
  kurang: number; // rupiah/gram menuju nisab, 0 bila tercapai
  zakat: number; // 0 bila belum mencapai nisab
}

function hitungNisab(dasar: number | null, nisab: number, nisabPreset: number): HasilNisab | null {
  if (!sah(dasar) || !sah(nisab) || nisab <= 0) return null;
  const mencapai = dasar >= nisab;
  return {
    dasar, nisab, nisabManual: nisab !== nisabPreset,
    mencapaiNisab: mencapai,
    kurang: mencapai ? 0 : roundIDR(nisab - dasar),
    zakat: mencapai ? roundIDR(dasar / 40) : 0,
  };
}

/** Zakat penghasilan bulanan; mode bruto/bersih pilihan berlabel. */
export function zakatPenghasilan(input: {
  penghasilan: number | null;
  potongan?: number | null; // hanya dipakai mode bersih
  mode: 'bruto' | 'bersih';
  nisabBulan?: number;
}) {
  const nisab = input.nisabBulan ?? ZAKAT_PARAMS.nisabRupiahBulan;
  if (!sah(input.penghasilan)) return null;
  const potongan = input.mode === 'bersih' && sah(input.potongan) ? input.potongan : 0;
  const dasar = Math.max(0, input.penghasilan - potongan);
  const hasil = hitungNisab(dasar, nisab, ZAKAT_PARAMS.nisabRupiahBulan);
  return hasil && { ...hasil, mode: input.mode, potongan, zakatTahun: hasil.zakat * 12 };
}

/** Zakat maal/tabungan: (total harta - utang jatuh tempo) vs nisab tahun. */
export function zakatMaal(input: { totalHarta: number | null; utang?: number | null; nisabTahun?: number }) {
  const nisab = input.nisabTahun ?? ZAKAT_PARAMS.nisabRupiahTahun;
  if (!sah(input.totalHarta)) return null;
  const utang = sah(input.utang) ? input.utang : 0;
  const dasar = Math.max(0, input.totalHarta - utang);
  const hasil = hitungNisab(dasar, nisab, ZAKAT_PARAMS.nisabRupiahTahun);
  return hasil && { ...hasil, utang };
}

/** Zakat perdagangan: (stok/modal + kas/piutang - utang) vs nisab tahun. */
export function zakatPerdagangan(input: {
  stokModal: number | null; kasPiutang?: number | null; utang?: number | null; nisabTahun?: number;
}) {
  const nisab = input.nisabTahun ?? ZAKAT_PARAMS.nisabRupiahTahun;
  if (!sah(input.stokModal)) return null;
  const kas = sah(input.kasPiutang) ? input.kasPiutang : 0;
  const utang = sah(input.utang) ? input.utang : 0;
  const dasar = Math.max(0, input.stokModal + kas - utang);
  const hasil = hitungNisab(dasar, nisab, ZAKAT_PARAMS.nisabRupiahTahun);
  return hasil && { ...hasil, kasPiutang: kas, utang };
}

/** Zakat emas: ambang 85 gram; nilai = gram x harga/gram (preset turunan SK). */
export function zakatEmas(input: { gram: number | null; hargaPerGram?: number }) {
  const harga = input.hargaPerGram ?? ZAKAT_PARAMS.hargaEmasPerGramTurunanSk;
  if (!sah(input.gram) || !sah(harga) || harga <= 0) return null;
  const nilai = roundIDR(input.gram * harga);
  const mencapai = input.gram >= ZAKAT_PARAMS.nisabGramEmas;
  return {
    gram: input.gram, hargaPerGram: harga,
    hargaManual: harga !== ZAKAT_PARAMS.hargaEmasPerGramTurunanSk,
    nilai, nisabGram: ZAKAT_PARAMS.nisabGramEmas,
    mencapaiNisab: mencapai,
    kurangGram: mencapai ? 0 : Math.round((ZAKAT_PARAMS.nisabGramEmas - input.gram) * 100) / 100,
    zakat: mencapai ? roundIDR(nilai / 40) : 0,
    zakatGram: mencapai ? Math.round((input.gram / 40) * 100) / 100 : 0,
  };
}

/** Zakat fitrah: jiwa x (uang per jiwa ATAU beras kg/liter x harga). */
export function zakatFitrah(input: {
  jiwa: number;
  satuan: 'uang' | 'kg' | 'liter';
  rupiahPerJiwa?: number;
  hargaPerSatuan?: number; // per kg atau per liter, sesuai satuan
}) {
  const jiwa = Math.max(0, Math.floor(input.jiwa || 0));
  if (jiwa <= 0) return null;
  const presetUang = ZAKAT_PARAMS.fitrah.rupiahPerJiwa;
  if (input.satuan === 'uang') {
    const per = input.rupiahPerJiwa ?? presetUang;
    if (!sah(per)) return null;
    return {
      jiwa, satuan: input.satuan, perJiwa: per, manual: per !== presetUang,
      totalRupiah: roundIDR(jiwa * per),
      totalKg: jiwa * ZAKAT_PARAMS.fitrah.kgBerasPerJiwa,
      totalLiter: jiwa * ZAKAT_PARAMS.fitrah.literBerasPerJiwa,
    };
  }
  const takaran = input.satuan === 'kg'
    ? ZAKAT_PARAMS.fitrah.kgBerasPerJiwa : ZAKAT_PARAMS.fitrah.literBerasPerJiwa;
  // Harga preset turunan acuan uang SK: Rp50.000 / takaran, dibulatkan.
  const presetHarga = roundIDR(presetUang / takaran);
  const harga = input.hargaPerSatuan ?? presetHarga;
  if (!sah(harga)) return null;
  const totalTakaran = jiwa * takaran;
  return {
    jiwa, satuan: input.satuan, perJiwa: takaran, hargaPerSatuan: harga,
    manual: harga !== presetHarga,
    // Preset harga adalah turunan acuan uang SK yang dibulatkan untuk
    // ditampilkan (50.000/3,5 = 14.286); total preset harus persis
    // jiwa x acuan uang, bukan 50.001/jiwa akibat pembulatan harga.
    totalRupiah: harga === presetHarga ? jiwa * presetUang : roundIDR(totalTakaran * harga),
    totalKg: jiwa * ZAKAT_PARAMS.fitrah.kgBerasPerJiwa,
    totalLiter: jiwa * ZAKAT_PARAMS.fitrah.literBerasPerJiwa,
  };
}

/** Fidyah: jiwa x hari x nilai per jiwa per hari (+ takaran mud). */
export function fidyah(input: { jiwa: number; hari: number; rupiahPerJiwaPerHari?: number }) {
  const jiwa = Math.max(0, Math.floor(input.jiwa || 0));
  const hari = Math.max(0, Math.floor(input.hari || 0));
  if (jiwa <= 0 || hari <= 0) return null;
  const preset = ZAKAT_PARAMS.fidyah.rupiahPerJiwaPerHari;
  const per = input.rupiahPerJiwaPerHari ?? preset;
  if (!sah(per)) return null;
  return {
    jiwa, hari, perJiwaPerHari: per, manual: per !== preset,
    totalRupiah: roundIDR(jiwa * hari * per),
    totalMud: jiwa * hari * ZAKAT_PARAMS.fidyah.mudPerJiwaPerHari,
  };
}

/** Format rupiah id-ID: Rp7.640.144 (tanpa desimal). */
export function formatRupiah(n: number): string {
  return 'Rp' + roundIDR(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Parse input rupiah berformat ribuan: "10.000.000" -> 10000000, kosong -> null. */
export function parseRupiah(teks: string): number | null {
  const digit = String(teks ?? '').replace(/[^\d]/g, '');
  if (!digit) return null;
  const n = Number(digit);
  return Number.isFinite(n) ? n : null;
}

/** Teks ringkasan siap salin (jenis, dasar, nisab, hasil, sumber). */
export function ringkasanTeks(baris: string[]): string {
  return [...baris, labelSumber(), 'Dihitung dengan Kalkulator Zakat free-toolkits — alat bantu hitung, bukan fatwa.'].join('\n');
}
