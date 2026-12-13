// masa-kerja — masa kerja bulan kalender bersama Kategori 14
// (diekstrak GAJ-5 dari thr-lembur.ts agar kalkulator-pesangon tidak
// ikut menarik dataset THR/lembur; thr-lembur me-re-export nama yang
// sama persis).

/**
 * Masa kerja dalam bulan kalender: bulan penuh + pecahan bulan
 * berjalan (hari sejak ulang-bulan terakhir / hari menuju ulang-bulan
 * berikutnya). Konvensi tool yang dinyatakan di UI — peraturan
 * menyebut masa kerja tanpa rincian hari pecahan.
 */
export function masaKerjaBulan(masuk: Date, sampai: Date): number {
  if (sampai.getTime() < masuk.getTime()) return 0;
  let bulan = (sampai.getFullYear() - masuk.getFullYear()) * 12
    + (sampai.getMonth() - masuk.getMonth());
  const ulangBulan = (n: number) => {
    const d = new Date(masuk.getFullYear(), masuk.getMonth() + n, 1);
    const hariTerakhir = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(masuk.getDate(), hariTerakhir));
    return d;
  };
  if (ulangBulan(bulan).getTime() > sampai.getTime()) bulan -= 1;
  const awal = ulangBulan(bulan).getTime();
  const berikut = ulangBulan(bulan + 1).getTime();
  return bulan + (sampai.getTime() - awal) / (berikut - awal);
}
