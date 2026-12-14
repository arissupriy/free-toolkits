// Matematika roda putar spin-wheel (ACAK-2, spec §2.1, delta
// D-4): segmen SAMA BESAR = peluang sama. Pemenang diputuskan
// CSPRNG (acak.ts pilihPemenang) SEBELUM roda bergerak; modul
// ini hanya menghitung sudut berhenti agar jarum mendarat tepat
// di segmen pemenang itu (+ jitter kecil di DALAM segmen, juga
// ditarik CSPRNG agar tidak ada Math.random di jalur hasil).
// Ketuk-lewati dan prefers-reduced-motion hanya melompat ke
// rotasi akhir yang sama — hasil tidak pernah berubah.
//
// Konvensi sudut: radian, 0 = jarum di atas, positif searah
// jarum jam (arah putar canvas). Segmen i menempati sudut lokal
// roda [i*seg, (i+1)*seg). Saat roda berotasi R, sudut lokal di
// bawah jarum adalah (-R mod 2π).
import { randomIntBelow, type ByteSource } from '../math-pipeline/random.ts';
import { teksWhatsApp } from './ekspor.ts';

/** Maks. segmen terbaca (spec §2.1); di atas ini arahkan ke
 * acak-nama yang tidak menggambar segmen. */
export const MAKS_SEGMEN = 100;

/** Palet segmen keluarga kategori pink→amber (spec §1.B). */
export const PALET_RODA = [
  '#db2777', '#f59e0b', '#e11d48', '#f97316',
  '#c026d3', '#eab308', '#ec4899', '#fb923c',
] as const;

/** Teks segmen: gelap di atas warna terang (amber/kuning/oranye
 * muda), putih di atas pink/merah/fuchsia — kontras terbaca di
 * proyektor kelas. */
export function warnaTeksSegmen(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  // Luminansi relatif sRGB pendekatan (cukup untuk memilih teks).
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.55 ? '#2a1030' : '#ffffff';
}

const TAU = 2 * Math.PI;

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

/** Lebar sudut satu segmen (semua segmen sama besar). */
export function sudutSegmen(jumlah: number): number {
  if (!Number.isInteger(jumlah) || jumlah < 1) {
    throw new Error('sudutSegmen: jumlah harus bilangan bulat ≥ 1.');
  }
  return TAU / jumlah;
}

/** Indeks segmen yang sedang berada di bawah jarum atas. */
export function indeksDiJarum(rotasi: number, jumlah: number): number {
  const seg = sudutSegmen(jumlah);
  return Math.floor(mod(-rotasi, TAU) / seg) % jumlah;
}

/**
 * Rotasi akhir putaran: dari rotasiAwal, maju putaranPenuh
 * putaran penuh + sisa sudut hingga jarum berhenti di dalam
 * segmen pemenang (tengah segmen + jitter fraksi segmen,
 * dijepit ±0,38 agar tak pernah menyeberang batas). Selalu
 * lebih besar dari rotasiAwal + putaranPenuh*2π dan kurang
 * dari satu putaran di atasnya.
 */
export function rotasiAkhir(opts: {
  rotasiAwal: number;
  indeksPemenang: number;
  jumlah: number;
  jitter: number;
  putaranPenuh: number;
}): number {
  const { rotasiAwal, indeksPemenang, jumlah, putaranPenuh } = opts;
  if (!Number.isInteger(jumlah) || jumlah < 2) {
    throw new Error('rotasiAkhir: jumlah segmen harus bilangan bulat ≥ 2.');
  }
  if (!Number.isInteger(indeksPemenang)
    || indeksPemenang < 0 || indeksPemenang >= jumlah) {
    throw new Error('rotasiAkhir: indeks pemenang di luar daftar segmen.');
  }
  const seg = sudutSegmen(jumlah);
  const jitter = Math.max(-0.38, Math.min(0.38, opts.jitter));
  // Sudut lokal yang harus berada di bawah jarum saat berhenti.
  const targetLokal = (indeksPemenang + 0.5 + jitter) * seg;
  // Rotasi R memenuhi -R ≡ targetLokal (mod 2π).
  const sisa = mod(-targetLokal - rotasiAwal, TAU);
  return rotasiAwal + Math.max(0, Math.floor(putaranPenuh)) * TAU + sisa;
}

/** Jitter berhenti di dalam segmen, ditarik CSPRNG (±0,35
 * fraksi segmen) — visual, tidak menentukan pemenang. */
export function tarikJitter(source?: ByteSource): number {
  return (randomIntBelow(701, source) - 350) / 1000;
}

/** Kurva perlambatan fisika roda: ease-out kubik. */
export function easingKeluarKubik(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

/** Rotasi roda pada fraksi waktu t (0..1) satu putaran. */
export function rotasiPada(t: number, awal: number, akhir: number): number {
  return awal + (akhir - awal) * easingKeluarKubik(t);
}

/** Mode eliminasi: buang tepat entri pemenang (indeksnya),
 * duplikat nama yang sama di posisi lain tetap utuh. */
export function hapusPemenang<T>(nama: readonly T[], indeks: number): T[] {
  if (!Number.isInteger(indeks) || indeks < 0 || indeks >= nama.length) {
    throw new Error('hapusPemenang: indeks pemenang di luar daftar.');
  }
  return nama.filter((_, i) => i !== indeks);
}

/** Teks salin pemenang roda (format WhatsApp). */
export function teksPemenangRoda(nama: string): string {
  return teksWhatsApp('Pemenang roda putar', [`🏆 ${nama}`]);
}
