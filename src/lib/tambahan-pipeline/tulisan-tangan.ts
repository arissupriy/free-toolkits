// teks-tulisan-tangan (TAM-3, spec §5.4.2): teks -> tulisan
// tangan di kertas untuk kartu ucapan, catatan kreator, konten.
// Framing kreator/kartu ucapan mengikat: halaman tidak
// memasarkan diri untuk memalsukan tugas/dokumen; font adalah
// gaya, bukan tulisan tangan pengguna sendiri. Font OFL
// existing dipakai ulang (delta D-10): Caveat, Dancing Script,
// Great Vibes — nol font baru. Cakupan glyph probe TAM-3 (U7):
// ketiganya subset latin (huruf Latin + diakritik Latin-1 +
// tanda baca umum); karakter di luar itu ditandai di UI.

export interface GayaTulisan {
  id: string; label: string; family: string; file: string;
  weight: number; lisensi: string; skala: number;
}
export const GAYA_TULISAN: GayaTulisan[] = [
  { id: 'caveat', label: 'Kasual', family: 'Caveat', file: '/fonts/caveat-600-latin.woff2', weight: 600, lisensi: '/fonts/OFL-Caveat.txt', skala: 1 },
  { id: 'dancing', label: 'Elegan', family: 'Dancing Script', file: '/fonts/dancing-script-600-latin.woff2', weight: 600, lisensi: '/fonts/OFL-DancingScript.txt', skala: 0.92 },
  { id: 'greatvibes', label: 'Kaligrafi', family: 'Great Vibes', file: '/fonts/great-vibes-latin.woff2', weight: 400, lisensi: '/fonts/OFL-GreatVibes.txt', skala: 0.95 },
];

export const KERTAS = [
  { id: 'bergaris', label: 'Bergaris' },
  { id: 'kotak', label: 'Kotak' },
  { id: 'buku', label: 'Buku tulis' },
  { id: 'polos', label: 'Polos' },
] as const;
export type KertasId = typeof KERTAS[number]['id'];

export const PULPEN = [
  { id: 'biru', label: 'Pulpen biru', warna: '#1e3a8a' },
  { id: 'hitam', label: 'Pulpen hitam', warna: '#1a1d24' },
  { id: 'pensil', label: 'Pensil', warna: '#4b5563' },
  { id: 'merah', label: 'Pulpen merah', warna: '#b91c1c' },
] as const;
export type PulpenId = typeof PULPEN[number]['id'];

/** Karakter di luar cakupan latin font OFL existing (probe U7). */
export function karakterTakDidukung(teks: string): string[] {
  const hasil = new Set<string>();
  for (const ch of teks) {
    const cp = ch.codePointAt(0)!;
    const didukung = cp < 0x250 || '—–“”‘’…•€'.includes(ch);
    if (!didukung && !/\s/.test(ch)) hasil.add(ch);
  }
  return [...hasil];
}

/** RNG deterministik (mulberry32) agar variasi stabil per teks. */
export function rngDari(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function seedTeks(teks: string): number {
  let h = 2166136261;
  for (let i = 0; i < teks.length; i++) { h ^= teks.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export interface KataLetak { kata: string; x: number; y: number; rotasi: number; }
export interface BarisLetak { kata: KataLetak[]; }
export interface HalamanLetak { baris: BarisLetak[]; }

export interface OpsiLetak {
  lebarIsi: number;      // px area tulis
  barisPerHalaman: number;
  jarakBaris: number;    // px
  ukur: (kata: string) => number; // lebar kata px
  spasi: number;
}

/**
 * Tata letak kata per halaman dengan variasi baseline/rotasi
 * halus per kata (deterministik dari seed teks). Paragraf baru
 * (baris kosong) = baris kosong; teks panjang dipaginasi.
 */
export function tataLetak(teks: string, opsi: OpsiLetak): HalamanLetak[] {
  const rng = rngDari(seedTeks(teks));
  const halaman: HalamanLetak[] = [{ baris: [] }];
  let baris: BarisLetak = { kata: [] };
  let x = 0;
  const barisBaru = () => {
    halaman[halaman.length - 1].baris.push(baris);
    baris = { kata: [] }; x = 0;
    if (halaman[halaman.length - 1].baris.length >= opsi.barisPerHalaman) {
      halaman.push({ baris: [] });
    }
  };
  const paragraf = teks.split('\n');
  paragraf.forEach((p, pi) => {
    if (pi > 0) barisBaru();
    for (const kata of p.split(/\s+/).filter(Boolean)) {
      const lebar = opsi.ukur(kata);
      if (x > 0 && x + lebar > opsi.lebarIsi) barisBaru();
      baris.kata.push({
        kata, x,
        y: (rng() - 0.5) * opsi.jarakBaris * 0.09,
        rotasi: (rng() - 0.5) * 0.035,
      });
      x += lebar + opsi.spasi;
    }
  });
  halaman[halaman.length - 1].baris.push(baris);
  // Buang halaman ekor kosong dari paginasi persis.
  while (halaman.length > 1
    && halaman[halaman.length - 1].baris.every((b) => b.kata.length === 0)) {
    halaman.pop();
  }
  return halaman;
}

export const CONTOH_TULISAN = `Selamat ulang tahun, Ibu!

Terima kasih untuk setiap doa yang tidak pernah putus, untuk masakan hangat di meja makan, dan untuk pelukan yang selalu jadi rumah.

Semoga sehat selalu, panjang umur, dan dikelilingi orang-orang yang menyayangimu.

Dengan cinta,
Anakmu`;
