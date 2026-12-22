// folder-archive-analyzer (Wave D): ringkasan folder/arsip murni —
// komposisi per ekstensi/kategori, berkas terbesar, duplikat ukuran,
// parser daftar TAR (tanpa ekstrak), dan banding byte dua berkas.
// Beda dari zip-creator-extractor (buat/bongkar) dan
// batch-rename-duplicate (rename+hash): di sini overview & audit isi.
export interface EntriBerkas { path: string; ukuran: number }
export const KATEGORI: Array<[string, string[]]> = [
  ['Gambar', ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg', 'heic', 'bmp', 'ico']],
  ['Dokumen', ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'txt', 'md', 'csv', 'rtf']],
  ['Video', ['mp4', 'mov', 'mkv', 'webm', 'avi']],
  ['Audio', ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac']],
  ['Arsip', ['zip', 'tar', 'gz', '7z', 'rar', 'xz', 'bz2']],
  ['Kode/Data', ['js', 'ts', 'json', 'html', 'css', 'py', 'go', 'rs', 'java', 'xml', 'yml', 'yaml', 'sql']],
  ['Lainnya', []],
];
export function ekstensi(path: string): string {
  const nama = path.split('/').pop() ?? '';
  const titik = nama.lastIndexOf('.');
  return titik > 0 ? nama.slice(titik + 1).toLowerCase() : '(tanpa ekstensi)';
}
export function kategoriDari(path: string): string {
  const ext = ekstensi(path);
  for (const [nama, daftar] of KATEGORI) if (daftar.includes(ext)) return nama;
  return 'Lainnya';
}
export interface RingkasanFolder {
  totalBerkas: number; totalByte: number; totalFolder: number;
  perKategori: Array<{ kategori: string; jumlah: number; byte: number; persen: number }>;
  perEkstensi: Array<{ ext: string; jumlah: number; byte: number }>;
  terbesar: EntriBerkas[];
  kosong: number;
  calonDuplikat: Array<{ ukuran: number; path: string[] }>;
}
export function ringkasFolder(entri: EntriBerkas[]): RingkasanFolder {
  const totalByte = entri.reduce((a, e) => a + e.ukuran, 0);
  const folder = new Set<string>();
  const katMap = new Map<string, { jumlah: number; byte: number }>();
  const extMap = new Map<string, { jumlah: number; byte: number }>();
  const ukuranMap = new Map<number, string[]>();
  let kosong = 0;
  for (const e of entri) {
    const bagian = e.path.split('/');
    for (let i = 1; i < bagian.length; i++) folder.add(bagian.slice(0, i).join('/'));
    const kat = kategoriDari(e.path);
    const k = katMap.get(kat) ?? { jumlah: 0, byte: 0 };
    k.jumlah++; k.byte += e.ukuran; katMap.set(kat, k);
    const ext = ekstensi(e.path);
    const x = extMap.get(ext) ?? { jumlah: 0, byte: 0 };
    x.jumlah++; x.byte += e.ukuran; extMap.set(ext, x);
    if (e.ukuran === 0) kosong++;
    if (e.ukuran > 0) {
      const daftar = ukuranMap.get(e.ukuran) ?? [];
      daftar.push(e.path); ukuranMap.set(e.ukuran, daftar);
    }
  }
  return {
    totalBerkas: entri.length, totalByte, totalFolder: folder.size,
    perKategori: [...katMap.entries()]
      .map(([kategori, v]) => ({ kategori, ...v, persen: totalByte ? (v.byte / totalByte) * 100 : 0 }))
      .sort((a, b) => b.byte - a.byte),
    perEkstensi: [...extMap.entries()].map(([ext, v]) => ({ ext, ...v })).sort((a, b) => b.byte - a.byte),
    terbesar: [...entri].sort((a, b) => b.ukuran - a.ukuran).slice(0, 10),
    kosong,
    calonDuplikat: [...ukuranMap.entries()]
      .filter(([, p]) => p.length > 1)
      .map(([ukuran, path]) => ({ ukuran, path }))
      .sort((a, b) => b.ukuran * (b.path.length - 1) - a.ukuran * (a.path.length - 1))
      .slice(0, 10),
  };
}
/** Daftar isi TAR (ustar/pax nama panjang dasar) tanpa mengekstrak. */
export function daftarTar(data: Uint8Array): EntriBerkas[] {
  const hasil: EntriBerkas[] = [];
  const teks = (dari: number, panjang: number) =>
    new TextDecoder().decode(data.subarray(dari, dari + panjang)).replace(/\0.*$/, '').trim();
  let offset = 0;
  let namaPanjang = '';
  while (offset + 512 <= data.length) {
    const blok = data.subarray(offset, offset + 512);
    if (blok.every(b => b === 0)) break;
    const nama = teks(offset, 100);
    const prefix = teks(offset + 345, 155);
    const ukuran = parseInt(teks(offset + 124, 12).trim() || '0', 8) || 0;
    const tipe = String.fromCharCode(data[offset + 156] || 48);
    const pathPenuh = namaPanjang || (prefix ? `${prefix}/${nama}` : nama);
    if (tipe === 'L') {
      namaPanjang = teks(offset + 512, ukuran);
    } else {
      if (tipe !== '5' && pathPenuh) hasil.push({ path: pathPenuh, ukuran });
      namaPanjang = '';
    }
    offset += 512 + Math.ceil(ukuran / 512) * 512;
  }
  return hasil;
}
export interface BandingByte {
  sama: boolean; ukuranA: number; ukuranB: number;
  bedaPertama: number; // -1 bila identik sejauh yang dibandingkan
  byteSama: number; persenSama: number;
}
export function bandingByte(a: Uint8Array, b: Uint8Array): BandingByte {
  const maks = Math.max(a.length, b.length);
  const min = Math.min(a.length, b.length);
  let bedaPertama = -1, byteSama = 0;
  for (let i = 0; i < min; i++) {
    if (a[i] === b[i]) byteSama++;
    else if (bedaPertama === -1) bedaPertama = i;
  }
  if (bedaPertama === -1 && a.length !== b.length) bedaPertama = min;
  return {
    sama: a.length === b.length && bedaPertama === -1,
    ukuranA: a.length, ukuranB: b.length, bedaPertama, byteSama,
    persenSama: maks ? (byteSama / maks) * 100 : 100,
  };
}
export function formatBytesFolder(n: number, locale: 'id' | 'en' = 'id'): string {
  const dec = (x: string) => (locale === 'en' ? x : x.replace('.', ','));
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${dec((n / 1024).toFixed(1))} KB`;
  if (n < 1024 ** 3) return `${dec((n / 1024 / 1024).toFixed(2))} MB`;
  return `${dec((n / 1024 ** 3).toFixed(2))} GB`;
}
