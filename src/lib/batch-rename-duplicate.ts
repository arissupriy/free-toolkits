// batch-rename-duplicate (Wave C2): logika murni pola nama massal
// ({nama} {nomor} {nomor:3} {tanggal} {ext}), transformasi
// cari-ganti/kapitalisasi/prefix-suffix, penyelesaian tabrakan nama,
// dan pengelompokan duplikat berdasarkan hash. Berkas asli tidak
// pernah diubah di tempat — hasil selalu ZIP salinan bernama baru.

export function pisahNama(nama: string): { dasar: string; ext: string } {
  const titik = nama.lastIndexOf('.');
  if (titik <= 0 || titik === nama.length - 1) return { dasar: nama, ext: '' };
  return { dasar: nama.slice(0, titik), ext: nama.slice(titik + 1) };
}

const KARAKTER_TERLARANG = /[/\\:*?"<>|]/g;

export function bersihkanNama(nama: string): string {
  return nama.replace(KARAKTER_TERLARANG, '-').replace(/\s+/g, ' ').trim()
    .replace(/[. ]+$/, '') || 'berkas';
}

export type ModeKapital = 'tetap' | 'kecil' | 'besar' | 'judul' | 'kebab' | 'snake';

export function ubahKapital(teks: string, mode: ModeKapital): string {
  switch (mode) {
    case 'kecil': return teks.toLowerCase();
    case 'besar': return teks.toUpperCase();
    case 'judul': return teks.toLowerCase().replace(/(^|[\s_-])(\p{L})/gu,
      (_m, awalan: string, huruf: string) => awalan + huruf.toUpperCase());
    case 'kebab': return teks.toLowerCase().replace(/[\s_]+/g, '-');
    case 'snake': return teks.toLowerCase().replace(/[\s-]+/g, '_');
    default: return teks;
  }
}

export interface OpsiRename {
  pola: string; // kosong = pakai nama dasar asli
  cari: string;
  ganti: string;
  kapital: ModeKapital;
  prefix: string;
  suffix: string;
  mulaiNomor: number;
  tanggal: string; // ISO yyyy-mm-dd untuk {tanggal}
}

/** Token dikenal: {nama} {nomor} {nomor:N} {tanggal} {ext}. */
export function tokenTakDikenal(pola: string): string[] {
  const dikenal = /^\{(nama|nomor(:\d+)?|tanggal|ext)\}$/;
  return [...pola.matchAll(/\{[^}]*\}/g)].map((m) => m[0]).filter((t) => !dikenal.test(t));
}

export function namaBaru(namaAsli: string, indeks: number, opsi: OpsiRename): string {
  const { dasar, ext } = pisahNama(namaAsli);
  const nomor = opsi.mulaiNomor + indeks;
  let hasil: string;
  if (opsi.pola.trim()) {
    hasil = opsi.pola
      .replace(/\{nomor:(\d+)\}/g, (_m, lebar: string) =>
        String(nomor).padStart(Math.min(10, Number(lebar)), '0'))
      .replace(/\{nomor\}/g, String(nomor))
      .replace(/\{nama\}/g, dasar)
      .replace(/\{tanggal\}/g, opsi.tanggal)
      .replace(/\{ext\}/g, ext);
    // Pola tanpa {ext}: ekstensi asli dipertahankan agar berkas
    // tetap terbuka di aplikasi yang benar.
    if (!opsi.pola.includes('{ext}') && ext && !hasil.toLowerCase().endsWith(`.${ext.toLowerCase()}`)) {
      hasil = `${hasil}.${ext}`;
    }
  } else {
    hasil = ext ? `${dasar}.${ext}` : dasar;
  }
  const bagian = pisahNama(hasil);
  let dasarBaru = bagian.dasar;
  if (opsi.cari) dasarBaru = dasarBaru.split(opsi.cari).join(opsi.ganti);
  dasarBaru = ubahKapital(dasarBaru, opsi.kapital);
  dasarBaru = `${opsi.prefix}${dasarBaru}${opsi.suffix}`;
  const extBaru = opsi.kapital === 'kecil' || opsi.kapital === 'kebab' || opsi.kapital === 'snake'
    ? bagian.ext.toLowerCase()
    : opsi.kapital === 'besar' ? bagian.ext.toUpperCase() : bagian.ext;
  return bersihkanNama(extBaru ? `${dasarBaru}.${extBaru}` : dasarBaru);
}

/**
 * Selesaikan tabrakan nama dalam satu ZIP: nama kedua dan seterusnya
 * diberi akhiran " (2)", " (3)", … Perbandingan tidak peka kapital
 * (sistem berkas Windows/macOS umumnya begitu).
 */
export function selesaikanTabrakan(nama: string[]): { final: string[]; tabrakan: number } {
  const terlihat = new Map<string, number>();
  let tabrakan = 0;
  const final = nama.map((n) => {
    const kunci = n.toLowerCase();
    const kali = (terlihat.get(kunci) ?? 0) + 1;
    terlihat.set(kunci, kali);
    if (kali === 1) return n;
    tabrakan++;
    const { dasar, ext } = pisahNama(n);
    let calon = ext ? `${dasar} (${kali}).${ext}` : `${dasar} (${kali})`;
    // Calon hasil akhiran bisa ikut bertabrakan dengan nama asli lain.
    let ekstra = kali;
    while (terlihat.has(calon.toLowerCase())) {
      ekstra++;
      calon = ext ? `${dasar} (${ekstra}).${ext}` : `${dasar} (${ekstra})`;
    }
    terlihat.set(calon.toLowerCase(), 1);
    return calon;
  });
  return { final, tabrakan };
}

export interface BerkasHash { nama: string; ukuran: number; hash: string }
export interface GrupDuplikat {
  hash: string;
  ukuran: number;
  berkas: BerkasHash[]; // urutan masuk; [0] yang disimpan
  terbuang: number; // ukuran * (jumlah - 1)
}

export function kelompokDuplikat(berkas: BerkasHash[]): {
  grup: GrupDuplikat[]; totalTerbuang: number; jumlahDuplikat: number;
} {
  const perHash = new Map<string, BerkasHash[]>();
  for (const b of berkas) {
    if (!b.hash) continue;
    const daftar = perHash.get(b.hash) ?? [];
    daftar.push(b);
    perHash.set(b.hash, daftar);
  }
  const grup: GrupDuplikat[] = [];
  for (const [hash, daftar] of perHash) {
    if (daftar.length < 2) continue;
    grup.push({
      hash,
      ukuran: daftar[0].ukuran,
      berkas: daftar,
      terbuang: daftar[0].ukuran * (daftar.length - 1),
    });
  }
  grup.sort((a, b) => b.terbuang - a.terbuang);
  return {
    grup,
    totalTerbuang: grup.reduce((s, g) => s + g.terbuang, 0),
    jumlahDuplikat: grup.reduce((s, g) => s + g.berkas.length - 1, 0),
  };
}

export function formatUkuran(byte: number, locale: 'id' | 'en' = 'id'): string {
  if (byte < 1024) return `${byte} B`;
  const satuan = ['KB', 'MB', 'GB'];
  let nilai = byte;
  let i = -1;
  while (nilai >= 1024 && i < satuan.length - 1) { nilai /= 1024; i++; }
  return `${nilai.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: nilai >= 100 ? 0 : 1 })} ${satuan[i]}`;
}
