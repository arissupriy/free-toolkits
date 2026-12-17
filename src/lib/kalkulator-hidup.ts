// kalkulator-hidup (Wave E): matematika hidup sehari-hari murni.

export function diskonBertumpuk(harga: number, persen: number[]): { akhir: number; hemat: number; efektifPersen: number; langkah: number[] } {
  let kini = harga;
  const langkah: number[] = [];
  for (const p of persen) {
    kini *= 1 - Math.min(100, Math.max(0, p)) / 100;
    langkah.push(kini);
  }
  return {
    akhir: kini, hemat: harga - kini,
    efektifPersen: harga > 0 ? (1 - kini / harga) * 100 : 0, langkah,
  };
}
export function cagr(awal: number, akhir: number, tahun: number): number {
  if (awal <= 0 || akhir < 0 || tahun <= 0) return NaN;
  return (Math.pow(akhir / awal, 1 / tahun) - 1) * 100;
}
export interface TitikInvestasi { tahun: number; nominal: number; riil: number; modal: number }
export function proyeksiInvestasi(
  awal: number, bulanan: number, imbalTahunanPersen: number, inflasiPersen: number, tahun: number,
): TitikInvestasi[] {
  const r = Math.pow(1 + imbalTahunanPersen / 100, 1 / 12) - 1;
  const titik: TitikInvestasi[] = [{ tahun: 0, nominal: awal, riil: awal, modal: awal }];
  let saldo = awal;
  for (let t = 1; t <= tahun; t++) {
    for (let b = 0; b < 12; b++) saldo = saldo * (1 + r) + bulanan;
    titik.push({
      tahun: t, nominal: saldo,
      riil: saldo / Math.pow(1 + inflasiPersen / 100, t),
      modal: awal + bulanan * 12 * t,
    });
  }
  return titik;
}
export function bulanCapaiTarget(
  awal: number, bulanan: number, imbalTahunanPersen: number, target: number,
): number | null {
  const r = Math.pow(1 + imbalTahunanPersen / 100, 1 / 12) - 1;
  let saldo = awal;
  if (saldo >= target) return 0;
  for (let b = 1; b <= 12 * 60; b++) {
    saldo = saldo * (1 + r) + bulanan;
    if (saldo >= target) return b;
  }
  return null;
}
export function hargaSatuan(harga: number, jumlah: number): number {
  return jumlah > 0 ? harga / jumlah : NaN;
}
export function bmi(kg: number, cm: number): { nilai: number; kategori: string } {
  const m = cm / 100;
  const nilai = m > 0 ? kg / (m * m) : NaN;
  const kategori = nilai < 18.5 ? 'Kurus' : nilai < 25 ? 'Normal' : nilai < 30 ? 'Gemuk' : 'Obesitas';
  return { nilai, kategori };
}
/** Mifflin-St Jeor. aktivitas: pengali 1.2..1.9. */
export function tdee(kg: number, cm: number, umur: number, pria: boolean, aktivitas: number): { bmr: number; tdee: number } {
  const bmr = 10 * kg + 6.25 * cm - 5 * umur + (pria ? 5 : -161);
  return { bmr, tdee: bmr * aktivitas };
}
export function umurDari(tanggalLahir: Date, kini: Date): { tahun: number; bulan: number; hari: number; totalHari: number } {
  let tahun = kini.getFullYear() - tanggalLahir.getFullYear();
  let bulan = kini.getMonth() - tanggalLahir.getMonth();
  let hari = kini.getDate() - tanggalLahir.getDate();
  if (hari < 0) {
    bulan--;
    hari += new Date(kini.getFullYear(), kini.getMonth(), 0).getDate();
  }
  if (bulan < 0) { tahun--; bulan += 12; }
  return {
    tahun, bulan, hari,
    totalHari: Math.floor((kini.getTime() - tanggalLahir.getTime()) / 86_400_000),
  };
}
export function paceLari(jarakKm: number, detik: number): { detikPerKm: number; kecepatanKmh: number } {
  return {
    detikPerKm: jarakKm > 0 ? detik / jarakKm : NaN,
    kecepatanKmh: detik > 0 ? jarakKm / (detik / 3600) : NaN,
  };
}
export function prediksiWaktu(jarakKm: number, detikPerKm: number): number {
  return jarakKm * detikPerKm;
}
export function biayaBbm(jarakKm: number, kmPerLiter: number, hargaPerLiter: number): { liter: number; biaya: number } {
  const liter = kmPerLiter > 0 ? jarakKm / kmPerLiter : NaN;
  return { liter, biaya: liter * hargaPerLiter };
}
export function biayaListrik(watt: number, jamPerHari: number, hari: number, tarifPerKwh: number): { kwh: number; biaya: number } {
  const kwh = (watt * jamPerHari * hari) / 1000;
  return { kwh, biaya: kwh * tarifPerKwh };
}
export function mingguIso(tanggal: Date): { minggu: number; tahunIso: number } {
  const d = new Date(Date.UTC(tanggal.getFullYear(), tanggal.getMonth(), tanggal.getDate()));
  const hari = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - hari);
  const tahunIso = d.getUTCFullYear();
  const awalTahun = new Date(Date.UTC(tahunIso, 0, 1));
  const minggu = Math.ceil(((d.getTime() - awalTahun.getTime()) / 86_400_000 + 1) / 7);
  return { minggu, tahunIso };
}
export function formatRupiah(n: number): string {
  return 'Rp' + Math.round(n).toLocaleString('id-ID');
}
export function formatDurasi(detik: number): string {
  const s = Math.max(0, Math.round(detik));
  const j = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = s % 60;
  return j > 0
    ? `${j}:${String(m).padStart(2, '0')}:${String(d).padStart(2, '0')}`
    : `${m}:${String(d).padStart(2, '0')}`;
}
