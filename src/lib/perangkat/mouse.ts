// Mesin tes-mouse (PER-4, spec §2.2): CPS arena berwaktu,
// panel tombol + roda gulir, dugaan double-click heuristik,
// dan estimasi polling rate dari event browser.
// Kejujuran pengukuran (spec §2.2 batas + delta D-7):
// - Polling adalah ESTIMASI dari interval antar-event gerak
//   yang benar-benar dikirim browser (dibatasi refresh layar,
//   coalescing event, dan getCoalescedEvents() bila tersedia).
//   Browser tidak mengekspos polling USB; angka sebenarnya
//   bisa lebih tinggi. Tidak pernah "terverifikasi".
// - Ambang double-click <25 ms adalah heuristik berlabel
//   dugaan (U4), bukan vonis kerusakan.
// - Peringkat CPS deskriptif "perkiraan kasar", tanpa
//   persentil karangan. Skor sentuh tak sebanding mouse.
// Logika murni teruji Node.
import type { EntriRiwayat } from './riwayat.ts';

export type SumberMouse = 'mouse' | 'sentuh';

export const DURASI_CPS = [1, 5, 10, 30, 60];

/** CPS = klik ÷ detik; detik <= 0 tidak diklaim (0). */
export function cpsDari(klik: number, detik: number): number {
  if (!Number.isFinite(klik) || klik <= 0 || detik <= 0) return 0;
  return klik / detik;
}

/**
 * Klik per detik sesi: cap waktu relatif (ms sejak klik
 * pertama) dikelompokkan per detik berjalan. Durasi 1 detik
 * menghasilkan satu batang; klik di luar jendela dibuang.
 */
export function cpsPerDetik(capMs: number[], durasiDetik: number): number[] {
  const batang = new Array(Math.max(1, Math.ceil(durasiDetik))).fill(0);
  for (const t of capMs) {
    if (!Number.isFinite(t) || t < 0) continue;
    const i = Math.floor(t / 1000);
    if (i < batang.length) batang[i]++;
  }
  return batang;
}

/** Format CPS Indonesia: satu desimal koma, mis. "8,4". */
export function formatCps(cps: number): string {
  return (Math.round(cps * 10) / 10).toFixed(1).replace('.', ',');
}

/**
 * Peringkat deskriptif perkiraan kasar dari besar CPS saja —
 * bukan persentil populasi. Teknik klik (butterfly, drag,
 * jitter) mengubah angka besar-besaran, jadi labelnya selalu
 * ditemani "perkiraan kasar" di UI.
 */
export function peringkatCps(cps: number): string {
  if (cps < 5) return 'klik santai';
  if (cps < 7) return 'klik cepat';
  if (cps < 10) return 'klik sangat cepat';
  return 'klik ekstrem (biasanya teknik khusus)';
}

/** Ambang heuristik dugaan double-click (ms, spec §2.2/U4). */
export const AMBANG_DOUBLE_MS = 25;

export interface KejadianDouble {
  padaMs: number; // cap waktu klik kedua (relatif sesi panel)
  jedaMs: number; // jarak dari klik kiri sebelumnya
}

/**
 * Dugaan double-click: dua klik kiri berurutan berjarak
 * < AMBANG_DOUBLE_MS — di luar pola klik manusiawi yang
 * disengaja. Heuristik berlabel dugaan, bukan vonis.
 */
export function deteksiDoubleClick(
  capKlikKiriMs: number[],
  ambangMs = AMBANG_DOUBLE_MS,
): KejadianDouble[] {
  const urut = capKlikKiriMs
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);
  const hasil: KejadianDouble[] = [];
  for (let i = 1; i < urut.length; i++) {
    const jeda = urut[i] - urut[i - 1];
    if (jeda > 0 && jeda < ambangMs) {
      hasil.push({ padaMs: urut[i], jedaMs: jeda });
    }
  }
  return hasil;
}

/** Nama tombol PointerEvent.button (0 kiri … 4 samping 5). */
export function namaTombol(button: number): string {
  switch (button) {
    case 0: return 'kiri';
    case 1: return 'tengah (roda)';
    case 2: return 'kanan';
    case 3: return 'samping 4 (mundur)';
    case 4: return 'samping 5 (maju)';
    default: return `tombol ${button}`;
  }
}

export interface EstimasiPolling {
  hz: number; // 1000 ÷ median interval
  medianIntervalMs: number;
  sampel: number; // jumlah interval yang dipakai
}

/**
 * Estimasi polling dari cap waktu event gerak (ms): interval
 * antar-event berurutan, jeda berhenti (>100 ms) dan interval
 * nol/negatif dibuang, lalu Hz = 1000 ÷ median interval.
 * Median tahan lonjakan. Kurang dari 10 interval = belum
 * cukup data, tidak diklaim (null). Ini estimasi event
 * browser — bukan polling USB terverifikasi.
 */
export function estimasiPolling(capMs: number[]): EstimasiPolling | null {
  const urut = capMs.filter((t) => Number.isFinite(t)).sort((a, b) => a - b);
  const interval: number[] = [];
  for (let i = 1; i < urut.length; i++) {
    const d = urut[i] - urut[i - 1];
    if (d > 0 && d <= 100) interval.push(d);
  }
  if (interval.length < 10) return null;
  const s = [...interval].sort((a, b) => a - b);
  const tengah = Math.floor(s.length / 2);
  const median = s.length % 2 === 1
    ? s[tengah]
    : (s[tengah - 1] + s[tengah]) / 2;
  if (median <= 0) return null;
  return { hz: 1000 / median, medianIntervalMs: median, sampel: interval.length };
}

export interface HasilMouse {
  cps: number;
  klik: number;
  durasi: number;
  sumber: SumberMouse;
}

export function ringkasanHasilMouse(h: HasilMouse): string {
  return `${formatCps(h.cps)} CPS · ${h.klik} klik`;
}

export function detailHasilMouse(h: HasilMouse): string {
  return h.sumber === 'sentuh'
    ? `${h.durasi} detik · sentuh (tak sebanding mouse)`
    : `${h.durasi} detik · mouse`;
}

export interface EntriMouse {
  cps: number;
  klik: number;
  durasi: number;
  sumber: SumberMouse;
}

/** Urai entri riwayat; null bila bukan format tes-mouse. */
export function uraiEntriMouse(e: EntriRiwayat): EntriMouse | null {
  const r = /^(\d+,\d) CPS · (\d+) klik$/.exec(e.ringkasan.trim());
  const d = /^(\d+) detik · (mouse|sentuh \(tak sebanding mouse\))$/
    .exec((e.detail ?? '').trim());
  if (!r || !d) return null;
  return {
    cps: Number(r[1].replace(',', '.')),
    klik: Number(r[2]),
    durasi: Number(d[1]),
    sumber: d[2] === 'mouse' ? 'mouse' : 'sentuh',
  };
}

/** Entri sekelas durasi + sumber yang sama saja. */
export function entriSekelasMouse(
  list: EntriRiwayat[], durasi: number, sumber: SumberMouse,
): EntriMouse[] {
  return list
    .map(uraiEntriMouse)
    .filter((e): e is EntriMouse => e !== null
      && e.durasi === durasi && e.sumber === sumber);
}

/** Terbaik pribadi = CPS tertinggi pada durasi+sumber sama. */
export function terbaikPribadiMouse(
  list: EntriRiwayat[], durasi: number, sumber: SumberMouse,
): EntriMouse | null {
  const sekelas = entriSekelasMouse(list, durasi, sumber);
  if (sekelas.length === 0) return null;
  return sekelas.reduce((a, b) => (b.cps > a.cps ? b : a));
}
