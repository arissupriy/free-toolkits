// video-suite (Wave E): perhitungan murni suite video lanjutan.
export function dimensiResize(
  lebarAsli: number, tinggiAsli: number, tinggiTarget: number,
): { lebar: number; tinggi: number } {
  const skala = Math.min(1, tinggiTarget / tinggiAsli);
  const genap = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return { lebar: genap(lebarAsli * skala), tinggi: genap(tinggiAsli * skala) };
}
export function bitrateSaran(lebar: number, tinggi: number, fps = 30): number {
  // ±0,1 bit per piksel per frame, dijepit 400 kbps..20 Mbps.
  return Math.round(Math.min(20_000_000, Math.max(400_000, lebar * tinggi * fps * 0.1)));
}
export function estimasiUkuranMB(durasiDetik: number, bitrateBps: number, audioBps = 128_000): number {
  return ((bitrateBps + audioBps) * durasiDetik) / 8 / 1_000_000;
}
export function durasiSesudahKecepatan(durasi: number, kecepatan: number): number {
  return kecepatan > 0 ? durasi / kecepatan : durasi;
}
export function gridThumbnail(jumlah: number): { kolom: number; baris: number } {
  const kolom = jumlah <= 4 ? 2 : jumlah <= 9 ? 3 : jumlah <= 16 ? 4 : 5;
  return { kolom, baris: Math.ceil(jumlah / kolom) };
}
export function formatUkuran(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2).replace('.', ',')} MB`;
}
