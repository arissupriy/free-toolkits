// Kalkulator PPN (Wave F quick): tarif 12% sejak 1 Januari 2025
// (PMK 131/2024). Barang/jasa non-mewah memakai DPP nilai lain
// 11/12 × harga jual sehingga beban efektif 11%; BKP mewah memakai
// DPP harga jual penuh (efektif 12%). Tarif kustom untuk skenario
// lain (mis. tarif lama 10%/11% atau simulasi). Dicek dari sumber
// resmi DJP/JDIH Kemenkeu 19 Desember 2026; bukan nasihat pajak.

export type ModePpn = 'belum' | 'termasuk';
export type KelasPpn = 'non-mewah' | 'mewah' | 'kustom';

export interface HasilPpn {
  hargaJual: number; // sebelum PPN
  dpp: number; // dasar pengenaan pajak
  ppn: number;
  total: number; // harga jual + PPN
  tarif: number; // persen tarif nominal
  faktorDpp: number; // 11/12 atau 1
  efektif: number; // persen beban efektif thd harga jual
  langkah: string[];
}

export const TARIF_PPN_DEFAULT = 12;
export const LABEL_TARIF =
  'Tarif 12% berlaku sejak 1 Januari 2025 (PMK 131/2024); non-mewah DPP nilai lain 11/12 (efektif 11%). Dicek 19 Desember 2026.';

export function faktorDpp(kelas: KelasPpn): number {
  return kelas === 'non-mewah' ? 11 / 12 : 1;
}

export function hitungPpn(
  nilai: number,
  mode: ModePpn,
  kelas: KelasPpn,
  tarif: number = TARIF_PPN_DEFAULT,
): HasilPpn {
  const t = Math.max(0, tarif) / 100;
  const f = faktorDpp(kelas);
  const v = Math.max(0, nilai);
  // Beban efektif per rupiah harga jual.
  const e = t * f;
  const hargaJual = mode === 'belum' ? v : v / (1 + e);
  const dpp = hargaJual * f;
  const ppn = dpp * t;
  const total = hargaJual + ppn;
  const rp = (n: number) => 'Rp' + Math.round(n).toLocaleString('id-ID');
  const langkah = [
    mode === 'belum'
      ? `Harga jual (belum PPN) = ${rp(hargaJual)}`
      : `Harga jual = total ÷ (1 + beban efektif) = ${rp(v)} ÷ ${(1 + e).toFixed(4).replace('.', ',')} = ${rp(hargaJual)}`,
    kelas === 'non-mewah'
      ? `DPP nilai lain = 11/12 × harga jual = ${rp(dpp)}`
      : `DPP = harga jual penuh = ${rp(dpp)}`,
    `PPN = ${tarif}% × DPP = ${rp(ppn)}`,
    `Total bayar = harga jual + PPN = ${rp(total)} (beban efektif ${(e * 100).toFixed(2).replace('.', ',')}% dari harga jual)`,
  ];
  return {
    hargaJual, dpp, ppn, total,
    tarif, faktorDpp: f, efektif: e * 100, langkah,
  };
}

/** Parse masukan rupiah: "1.500.000", "1500000", "1,5jt" tidak didukung. */
export function parseRupiah(teks: string): number {
  const bersih = teks.replace(/[^\d,]/g, '').replace(',', '.');
  const n = Number(bersih);
  return Number.isFinite(n) ? n : 0;
}

export function formatRupiah(n: number): string {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}
