// pdf-inspector-pro (Wave D): ringkasan struktur PDF murni dari
// deskriptor objek yang diekstrak komponen via pdf-lib — klasifikasi
// font/gambar/stream, ruang warna, label ukuran halaman, hitung kata.
// Beda dari pdf-metadata (sunting judul/penulis): di sini bedah
// struktur, font, lampiran, warna, dan komposisi ukuran berkas.
export interface DeskriptorObjek {
  tipe: string; subtipe: string; filter: string; ruangWarna: string;
  byteStream: number; fontDasar: string; lebar: number; tinggi: number;
}
export interface RingkasanStruktur {
  totalObjek: number; totalStream: number; byteStreamTotal: number;
  font: Array<{ nama: string; subtipe: string }>;
  gambar: Array<{ lebar: number; tinggi: number; ruangWarna: string; filter: string; byteStream: number }>;
  ruangWarna: string[];
  perFilter: Array<{ filter: string; jumlah: number; byteStream: number }>;
  perTipe: Array<{ tipe: string; jumlah: number }>;
}
export function ringkasStruktur(objek: DeskriptorObjek[]): RingkasanStruktur {
  const fontMap = new Map<string, { nama: string; subtipe: string }>();
  const gambar: RingkasanStruktur['gambar'] = [];
  const warna = new Set<string>();
  const filterMap = new Map<string, { filter: string; jumlah: number; byteStream: number }>();
  const tipeMap = new Map<string, number>();
  let totalStream = 0, byteStreamTotal = 0;
  for (const o of objek) {
    if (o.tipe) tipeMap.set(o.tipe, (tipeMap.get(o.tipe) ?? 0) + 1);
    if (o.byteStream > 0) { totalStream++; byteStreamTotal += o.byteStream; }
    if (o.filter) {
      const f = filterMap.get(o.filter) ?? { filter: o.filter, jumlah: 0, byteStream: 0 };
      f.jumlah++; f.byteStream += o.byteStream;
      filterMap.set(o.filter, f);
    }
    if (o.ruangWarna) warna.add(o.ruangWarna);
    if (o.tipe === 'Font' && o.fontDasar) fontMap.set(o.fontDasar, { nama: o.fontDasar, subtipe: o.subtipe });
    if (o.subtipe === 'Image') gambar.push({ lebar: o.lebar, tinggi: o.tinggi, ruangWarna: o.ruangWarna, filter: o.filter, byteStream: o.byteStream });
  }
  return {
    totalObjek: objek.length, totalStream, byteStreamTotal,
    font: [...fontMap.values()].sort((a, b) => a.nama.localeCompare(b.nama)),
    gambar: gambar.sort((a, b) => b.byteStream - a.byteStream),
    ruangWarna: [...warna].sort(),
    perFilter: [...filterMap.values()].sort((a, b) => b.byteStream - a.byteStream),
    perTipe: [...tipeMap.entries()].map(([tipe, jumlah]) => ({ tipe, jumlah })).sort((a, b) => b.jumlah - a.jumlah),
  };
}
const UKURAN_KERTAS: Array<[string, number, number]> = [
  ['A5', 420, 595], ['A4', 595, 842], ['A3', 842, 1191],
  ['Letter', 612, 792], ['Legal', 612, 1008], ['Tabloid', 792, 1224],
];
export function labelUkuranHalaman(lebarPt: number, tinggiPt: number): string {
  const [a, b] = [Math.min(lebarPt, tinggiPt), Math.max(lebarPt, tinggiPt)];
  for (const [nama, w, h] of UKURAN_KERTAS) {
    if (Math.abs(a - w) <= 4 && Math.abs(b - h) <= 4) {
      return `${nama} ${lebarPt > tinggiPt ? 'landscape' : 'portrait'}`;
    }
  }
  return `${Math.round(lebarPt)}×${Math.round(tinggiPt)} pt`;
}
export function hitungKata(teks: string): number {
  const cocok = teks.trim().match(/\S+/g);
  return cocok ? cocok.length : 0;
}
export function formatBytesPdf(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(n / 1024 / 1024).toFixed(2).replace('.', ',')} MB`;
}
/** Nama font subset "ABCDEF+Helvetica-Bold" -> tampilkan apa adanya + tandai subset. */
export function infoFont(nama: string): { tampil: string; subset: boolean } {
  const m = /^[A-Z]{6}\+(.+)$/.exec(nama);
  return m ? { tampil: m[1], subset: true } : { tampil: nama, subset: false };
}
