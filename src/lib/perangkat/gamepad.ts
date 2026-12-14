// Logika murni tes-gamepad (PER-7, spec §2.10): pemetaan tombol
// standard Gamepad API, readout sumbu −1…1, deteksi drift terpandu
// berambang panduan (U4 — bukan standar pabrik), ringkasan angka.
// Deadzone TIDAK diatur di sini: tool hanya mengukur apa yang
// diekspos browser; deadzone adalah pengaturan game/OS.

/** Nama tombol pemetaan "standard" (indeks = urutan Gamepad API). */
export const LABEL_TOMBOL_STANDARD: readonly string[] = [
  'A / ✕ (bawah)', 'B / ○ (kanan)', 'X / □ (kiri)', 'Y / △ (atas)',
  'LB / L1', 'RB / R1', 'LT / L2 (trigger kiri)', 'RT / R2 (trigger kanan)',
  'Select / Share', 'Start / Options', 'Klik stik kiri (L3)',
  'Klik stik kanan (R3)', 'D-pad atas', 'D-pad bawah',
  'D-pad kiri', 'D-pad kanan', 'Tombol tengah (Home/Guide)',
];

/**
 * Nama tombol jujur: pemetaan standard -> nama di atas; selain itu
 * indeks mentah berlabel, tidak ditebak namanya (spec §2.10).
 */
export function namaTombol(indeks: number, mapping: string): string {
  if (mapping === 'standard' && LABEL_TOMBOL_STANDARD[indeks]) {
    return LABEL_TOMBOL_STANDARD[indeks];
  }
  return `Tombol ${indeks} (indeks mentah)`;
}

export function labelPemetaan(mapping: string): string {
  return mapping === 'standard'
    ? 'Pemetaan standard — nama tombol mengikuti tata letak umum Xbox/PlayStation.'
    : 'Pemetaan non-standar — tombol ditampilkan sebagai indeks mentah dari browser, namanya tidak ditebak.';
}

/** Sumbu −1…1 diformat koma desimal Indonesia, 2 angka. */
export function formatSumbu(v: number): string {
  if (!Number.isFinite(v)) return '—';
  const klem = Math.min(1, Math.max(-1, v));
  return klem.toFixed(2).replace('.', ',').replace('-', '−');
}

export function magnitudo(x: number, y: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 0;
  return Math.min(1, Math.hypot(x, y));
}

export type ZonaDrift = 'toleransi' | 'pantau' | 'drift';

/**
 * Ambang drift heuristik (U4): dinyatakan di UI sebagai panduan,
 * bukan standar pabrik. <0,05 toleransi umum; 0,05–0,10 pantau;
 * >0,10 indikasi drift.
 */
export const AMBANG_DRIFT_PANTAU = 0.05;
export const AMBANG_DRIFT = 0.1;

export function zonaDrift(simpangan: number): ZonaDrift {
  if (!Number.isFinite(simpangan) || simpangan < AMBANG_DRIFT_PANTAU) {
    return 'toleransi';
  }
  return simpangan <= AMBANG_DRIFT ? 'pantau' : 'drift';
}

export const LABEL_ZONA_DRIFT: Record<ZonaDrift, string> = {
  toleransi: 'dalam toleransi umum (panduan < 0,05)',
  pantau: 'agak menyimpang — pantau (panduan 0,05–0,10)',
  drift: 'indikasi drift (panduan > 0,10)',
};

export interface HasilDriftStik {
  /** Rata-rata posisi diam (x,y) selama pengukuran. */
  rataX: number;
  rataY: number;
  /** Simpangan diam = magnitudo rata-rata. */
  simpangan: number;
  /** Simpangan terbesar sesaat selama pengukuran. */
  maks: number;
  zona: ZonaDrift;
  /** false bila stik tampak tersentuh (rentang gerak terlalu besar). */
  valid: boolean;
  sampel: number;
}

export const RENTANG_SENTUH = 0.3; // rentang sumbu > ini = tersentuh

/**
 * Analisis sampel diam satu stik: rata-rata, simpangan, maksimum,
 * dan validitas. Sampel < 10 -> tidak valid (bukti kurang).
 */
export function analisisDriftStik(
  sampel: readonly { x: number; y: number }[],
): HasilDriftStik {
  const valid = sampel.filter((s) => Number.isFinite(s.x) && Number.isFinite(s.y));
  if (valid.length < 10) {
    return {
      rataX: 0, rataY: 0, simpangan: 0, maks: 0,
      zona: 'toleransi', valid: false, sampel: valid.length,
    };
  }
  let sx = 0; let sy = 0; let maks = 0;
  let minX = Infinity; let maxX = -Infinity;
  let minY = Infinity; let maxY = -Infinity;
  for (const s of valid) {
    sx += s.x; sy += s.y;
    maks = Math.max(maks, magnitudo(s.x, s.y));
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const rataX = sx / valid.length;
  const rataY = sy / valid.length;
  const simpangan = magnitudo(rataX, rataY);
  const tersentuh = (maxX - minX) > RENTANG_SENTUH
    || (maxY - minY) > RENTANG_SENTUH;
  return {
    rataX, rataY, simpangan, maks,
    zona: zonaDrift(simpangan),
    valid: !tersentuh,
    sampel: valid.length,
  };
}

export interface HasilGamepad {
  nama: string; // ID apa adanya dari browser (riwayat per perangkat)
  tombolTeruji: number;
  tombolTotal: number;
  driftKiri: number | null; // simpangan diam, null = belum diuji
  driftKanan: number | null;
}

const teksDrift = (d: number | null): string =>
  d === null ? 'drift belum diuji'
    : `simpangan diam ${formatSumbu(d)} (${LABEL_ZONA_DRIFT[zonaDrift(d)]})`;

/** Ringkasan riwayat/kartu: angka drift + tombol teruji. */
export function ringkasanHasilGamepad(h: HasilGamepad): string {
  return `Tombol teruji ${h.tombolTeruji}/${h.tombolTotal} · ` +
    `stik kiri ${teksDrift(h.driftKiri)} · stik kanan ${teksDrift(h.driftKanan)}`;
}

export function detailHasilGamepad(h: HasilGamepad): string {
  const drift = [h.driftKiri, h.driftKanan]
    .filter((d): d is number => d !== null);
  const vonis = drift.length === 0
    ? 'Uji drift belum dijalankan'
    : drift.some((d) => zonaDrift(d) === 'drift')
      ? 'Indikasi drift terdeteksi (ambang panduan)'
      : 'Tidak ada indikasi drift (ambang panduan)';
  return `${vonis} · ${h.nama}`;
}
