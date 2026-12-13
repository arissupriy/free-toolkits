// gaji-bersih — komposisi murni tool gaji-bersih (Sprint GAJ-2) di
// atas mesin id-payroll: bruto sebulan -> PPh 21 TER + BPJS sisi
// pekerja -> gaji bersih; sisi pemberi kerja -> biaya perusahaan;
// rekalkulasi Desember Pasal 17 dengan asumsi bruto tetap 12 bulan.
// Dipisah dari komponen agar terfixture Node dan dipakai ulang
// slip-gaji (GAJ-3). Integer rupiah per komponen; segmen batang
// rincian menutup bruto persis. Hasil = estimasi, bukan ketetapan.
import {
  ambangTerNol, infoStatusPtkp, iuranBpjs, pphTerBulanan,
  rekalkulasiMasaTerakhir,
  type BpjsInput, type RisikoJkk, type StatusPtkp,
} from './index.ts';

export interface GajiBersihInput {
  gajiPokok: number;
  tunjanganTetap?: number;
  tunjanganTidakTetap?: number;
  /** Iuran pensiun dibayar pegawai sebulan: memotong bersih + pengurang neto Desember. */
  iuranPensiunPekerja?: number;
  status: StatusPtkp;
  risikoJkk?: RisikoJkk;
  upahMinimum?: number;
  kustom?: BpjsInput['kustom'];
}

export function hitungGajiBersih(input: GajiBersihInput) {
  const tunjanganTetap = input.tunjanganTetap ?? 0;
  const tunjanganTidakTetap = input.tunjanganTidakTetap ?? 0;
  const iuranPensiun = input.iuranPensiunPekerja ?? 0;
  const bruto = input.gajiPokok + tunjanganTetap + tunjanganTidakTetap;
  // Dasar iuran BPJS = upah sebulan (gaji pokok + tunjangan tetap);
  // tunjangan tidak tetap tidak masuk dasar (dinyatakan di UI).
  const upahDasarBpjs = input.gajiPokok + tunjanganTetap;
  const ter = pphTerBulanan(input.status, bruto);
  const bpjs = iuranBpjs({
    upahDasar: upahDasarBpjs,
    risikoJkk: input.risikoJkk,
    upahMinimum: input.upahMinimum,
    kustom: input.kustom,
  });
  const potonganPekerja = ter.pph + bpjs.totalPekerja + iuranPensiun;
  const bersih = bruto - potonganPekerja;
  const biayaPerusahaan = bruto + bpjs.totalPemberiKerja;
  // Rekalkulasi Desember: bruto tetap 12 bulan; pengurang lain =
  // JHT + JP sisi pekerja + iuran pensiun, setahun (PMK 168/2023
  // Pasal 10). Kredit = TER Jan-Nov pada bruto yang sama.
  const pengurangLainSetahun =
    (bpjs.jht.pekerja + bpjs.jp.pekerja + iuranPensiun) * 12;
  const desember = rekalkulasiMasaTerakhir({
    status: input.status,
    brutoSetahun: bruto * 12,
    pengurangLainSetahun,
    sudahDipotong: ter.pph * 11,
  });
  return {
    bruto,
    upahDasarBpjs,
    status: input.status,
    ptkp: infoStatusPtkp(input.status).ptkp,
    kategoriTer: ter.kategoriTer,
    tarifTerPersen: ter.tarifPersen,
    pph21: ter.pph,
    ambangTerNol: ambangTerNol(ter.kategoriTer),
    bpjs,
    iuranPensiun,
    potonganPekerja,
    bersih,
    biayaPerusahaan,
    desember: { ...desember, pengurangLainSetahun, brutoSetahun: bruto * 12 },
    tarifKustom: bpjs.tarifKustom,
  };
}

export type HasilGajiBersih = ReturnType<typeof hitungGajiBersih>;
