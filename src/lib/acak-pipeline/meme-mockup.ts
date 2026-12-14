// Meme + mockup postingan Kategori 17 (ACAK-6, spec §2.9/
// §2.10, anti-penipuan §1.D.7 + delta D-3.3/D-10): logika
// murni layout teks meme (wrap/auto-fit), dimensi ekspor,
// stiker buatan sendiri, dan model lapisan mockup generik.
// INTEGRITAS: label mockup adalah lapisan WAJIB model —
// fungsi model tidak menerima parameter apa pun untuk
// meniadakannya, dan renderer menggambar lapisan itu
// terakhir tanpa syarat, di pratinjau maupun berkas ekspor
// (satu jalur gambar, tidak ada keadaan "bersih"). Bingkai
// generik digambar sendiri: tanpa logo platform, tanpa
// lencana terverifikasi, bukan fake-chat. Meme hanya gambar
// pengguna + latar/stiker buatan sendiri — tanpa pustaka
// template meme terkenal (lisensi, dinyatakan di UI).
import { autoFitTeks, bungkusTeks } from './kreator.ts';

export { bungkusTeks, autoFitTeks };

/** Label yang terbakar permanen ke gambar hasil mockup. */
export const LABEL_MOCKUP = 'MOCKUP — contoh tampilan';
export const PIL_MOCKUP = 'MOCKUP';
export const MAKS_BERKAS_MB = 20;
/** Sisi terpanjang ekspor meme rasio asli (penurunan skala
 * dinyatakan di UI bila gambar lebih besar). */
export const MAKS_SISI_MEME = 1600;
export const MAKS_TEKS_MOCKUP = 280;
export const MAKS_BARIS_MOCKUP = 6;

export interface Rasio { id: string; label: string; w: number; h: number }
export const RASIO_MEME: Rasio[] = [
  { id: 'asli', label: 'Asli', w: 0, h: 0 },
  { id: '1-1', label: '1:1 · 1080×1080', w: 1080, h: 1080 },
  { id: '4-5', label: '4:5 · 1080×1350', w: 1080, h: 1350 },
  { id: '9-16', label: '9:16 · 1080×1920', w: 1080, h: 1920 },
];
export const RASIO_MOCKUP: Rasio[] = [
  { id: '1-1', label: '1:1 · 1080×1080', w: 1080, h: 1080 },
  { id: '4-5', label: '4:5 · 1080×1350', w: 1080, h: 1350 },
  { id: '9-16', label: '9:16 · 1080×1920', w: 1080, h: 1920 },
];

/** Dimensi ekspor meme persis: rasio tetap 1080 lebar;
 * rasio asli = ukuran gambar, sisi terpanjang dijepit
 * MAKS_SISI_MEME (diturunkan dinyatakan, tidak diam-diam);
 * tanpa gambar latar gradien 1080×1080. */
export function dimensiMeme(
  rasioId: string, gambar?: { w: number; h: number } | null,
): { w: number; h: number; diturunkan: boolean } {
  const r = RASIO_MEME.find((x) => x.id === rasioId) ?? RASIO_MEME[0];
  if (r.id !== 'asli') return { w: r.w, h: r.h, diturunkan: false };
  if (!gambar || gambar.w < 1 || gambar.h < 1) {
    return { w: 1080, h: 1080, diturunkan: false };
  }
  const skala = Math.min(1, MAKS_SISI_MEME / Math.max(gambar.w, gambar.h));
  return {
    w: Math.max(2, Math.round(gambar.w * skala)),
    h: Math.max(2, Math.round(gambar.h * skala)),
    diturunkan: skala < 1,
  };
}

/** Layout satu blok teks meme: huruf besar klasik untuk
 * atas/bawah, wrap ke lebar aman, auto-fit dari ukuran
 * pilihan pengguna turun ke minimum terbaca; meluber
 * dinyatakan (tidak mengecil diam-diam). */
export function layoutTeksMeme(opts: {
  teks: string; lebarKanvas: number; tinggiKanvas: number;
  ukuranPilihan: number; // px pada lebar 1080, diskalakan
  hurufBesar: boolean;
  ukurPada: (s: string, ukuran: number) => number;
}): { teks: string; ukuran: number; baris: string[]; meluber: boolean } {
  const teks = opts.hurufBesar ? opts.teks.toUpperCase() : opts.teks;
  const skala = opts.lebarKanvas / 1080;
  const awal = Math.max(18, Math.round(opts.ukuranPilihan * skala));
  const minimum = Math.max(16, Math.round(30 * skala));
  const fit = autoFitTeks({
    teks, lebarMaks: opts.lebarKanvas * 0.92,
    tinggiMaks: opts.tinggiKanvas * 0.34,
    ukurPada: opts.ukurPada, awal, minimum, tinggiBaris: 1.08,
  });
  return { teks, ...fit };
}

/** Jepit posisi relatif elemen ke dalam kanvas (terlihat). */
export function jepitPosisi(x: number, y: number): { x: number; y: number } {
  return {
    x: Math.min(0.96, Math.max(0.04, x)),
    y: Math.min(0.96, Math.max(0.04, y)),
  };
}

/** Stiker bentuk buatan sendiri (digambar vektor di
 * komponen) — bukan aset/emoji pihak ketiga. */
export const STIKER_MEME = [
  { id: 'bintang', label: 'Bintang', warna: '#f59e0b' },
  { id: 'hati', label: 'Hati', warna: '#e11d48' },
  { id: 'ledakan', label: 'Ledakan', warna: '#f97316' },
  { id: 'panah', label: 'Panah', warna: '#2563eb' },
  { id: 'gelembung', label: 'Gelembung', warna: '#ffffff' },
] as const;
export type IdStiker = typeof STIKER_MEME[number]['id'];

/** Latar gradien buatan sendiri bila belum ada gambar. */
export const LATAR_MEME = [
  { id: 'senja', label: 'Senja', dari: '#f97316', ke: '#a21caf' },
  { id: 'laut', label: 'Laut', dari: '#0ea5e9', ke: '#1e3a8a' },
  { id: 'hutan', label: 'Hutan', dari: '#16a34a', ke: '#14532d' },
  { id: 'bara', label: 'Bara', dari: '#dc2626', ke: '#7c2d12' },
  { id: 'polos', label: 'Polos gelap', dari: '#334155', ke: '#0f172a' },
];

// ---------- Mockup postingan generik ----------
export type TemaMockup = 'terang' | 'gelap';
export interface IsiMockup {
  nama: string; handle: string; teks: string;
  suka: number; komentar: number; bagikan: number;
  tema: TemaMockup; rasioId: string;
  adaFoto: boolean; adaAvatar: boolean;
}
export interface LapisanMockup {
  jenis: 'latar' | 'kartu' | 'avatar' | 'nama' | 'pil-mockup'
    | 'teks' | 'foto' | 'aksi' | 'label-mockup';
  teks?: string;
}

/** Model lapisan mockup: pil "MOCKUP" di bingkai DAN pita
 * "MOCKUP — contoh tampilan" selalu lapisan terakhir.
 * Sengaja TIDAK ada opsi untuk meniadakan keduanya —
 * anti-penipuan adalah desainnya (spec §2.10). */
export function modelMockup(isi: IsiMockup): {
  w: number; h: number; lapisan: LapisanMockup[];
  teksTampil: string; teksDijepit: boolean; handleTampil: string;
} {
  const r = RASIO_MOCKUP.find((x) => x.id === isi.rasioId) ?? RASIO_MOCKUP[0];
  const jepit = jepitTeksMockup(isi.teks);
  const handle = isi.handle.trim().replace(/^@+/, '').replace(/\s+/g, '') || 'namakamu';
  const lapisan: LapisanMockup[] = [
    { jenis: 'latar' },
    { jenis: 'kartu' },
    { jenis: 'avatar', teks: inisialAvatar(isi.nama) },
    { jenis: 'nama', teks: isi.nama.trim() || 'Nama Kamu' },
    { jenis: 'pil-mockup', teks: PIL_MOCKUP },
    { jenis: 'teks', teks: jepit.teks },
    ...(isi.adaFoto ? [{ jenis: 'foto' as const }] : []),
    { jenis: 'aksi', teks: `${formatAngka(isi.suka)} suka · `
      + `${formatAngka(isi.komentar)} komentar · `
      + `${formatAngka(isi.bagikan)} dibagikan` },
    { jenis: 'label-mockup', teks: LABEL_MOCKUP },
  ];
  return {
    w: r.w, h: r.h, lapisan,
    teksTampil: jepit.teks, teksDijepit: jepit.dijepit,
    handleTampil: `@${handle}`,
  };
}

/** Teks panjang dijepit berperingatan, tidak meluber diam. */
export function jepitTeksMockup(teks: string): { teks: string; dijepit: boolean } {
  const bersih = teks.trim();
  if (bersih.length <= MAKS_TEKS_MOCKUP) return { teks: bersih, dijepit: false };
  return { teks: `${bersih.slice(0, MAKS_TEKS_MOCKUP - 1).trimEnd()}…`, dijepit: true };
}

/** Inisial avatar fiktif dari nama (maks 2 huruf). */
export function inisialAvatar(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (!kata.length) return 'NK';
  return kata.slice(0, 2).map((k) => k[0]!.toUpperCase()).join('');
}

/** Angka ringkas Indonesia: 950, 1,2 rb, 3,4 jt. */
export function formatAngka(n: number): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  if (v < 1000) return String(v);
  const ringkas = (x: number, satuan: string) =>
    `${(x).toFixed(1).replace(/\.0$/, '').replace('.', ',')} ${satuan}`;
  if (v < 1_000_000) return ringkas(v / 1000, 'rb');
  return ringkas(v / 1_000_000, 'jt');
}

/** Geometri pita label terbakar: strip bawah selebar penuh
 * kanvas — bagian dari gambar hasil, bukan overlay UI. */
export function geometriLabelMockup(w: number, h: number): {
  x: number; y: number; w: number; h: number; ukuranFont: number;
} {
  const tinggi = Math.max(56, Math.round(h * 0.062));
  return {
    x: 0, y: h - tinggi, w, h: tinggi,
    ukuranFont: Math.max(26, Math.round(w * 0.037)),
  };
}
