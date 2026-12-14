// Logika murni tes-mic (PER-6, spec §2.3): RMS/peak sampel
// AnalyserNode -> dBFS, zona level heuristik berlabel panduan (U4),
// noise floor dari sampel diam, diagnosis berambang dinyatakan,
// readout pengaturan aktual (kosong = tidak dilaporkan browser),
// ringkasan angka saja. Tanpa rekaman: tidak ada jalur simpan audio.

export const LANTAI_DBFS = -100; // di bawah ini dibaca senyap

/** RMS sampel time-domain -1..1. Kosong/invalid -> 0. */
export function rmsDariSampel(sampel: ArrayLike<number>): number {
  if (!sampel.length) return 0;
  let jumlah = 0;
  let n = 0;
  for (let i = 0; i < sampel.length; i++) {
    const v = sampel[i];
    if (Number.isFinite(v)) { jumlah += v * v; n++; }
  }
  return n ? Math.sqrt(jumlah / n) : 0;
}

/** Peak absolut sampel 0..1 (dapat >1 hanya bila data rusak). */
export function peakDariSampel(sampel: ArrayLike<number>): number {
  let p = 0;
  for (let i = 0; i < sampel.length; i++) {
    const v = Math.abs(sampel[i]);
    if (Number.isFinite(v) && v > p) p = v;
  }
  return p;
}

/** Amplitudo linear -> dBFS; 0/senyap -> LANTAI_DBFS. */
export function dbfsDariAmplitudo(a: number): number {
  if (!Number.isFinite(a) || a <= 0) return LANTAI_DBFS;
  return Math.max(LANTAI_DBFS, 20 * Math.log10(a));
}

export function formatDbfs(db: number): string {
  if (!Number.isFinite(db) || db <= LANTAI_DBFS) return 'senyap';
  return `${db.toFixed(1).replace('.', ',').replace('-', '−')} dBFS`;
}

/** Posisi meter 0..100% dari skala −60..0 dBFS. */
export function persenMeter(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.min(100, Math.max(0, ((db + 60) / 60) * 100));
}

export type ZonaLevel = 'senyap' | 'pelan' | 'baik' | 'keras' | 'clipping';

/**
 * Zona level heuristik (U4 — panduan, bukan vonis): ambang dinyatakan
 * di UI persis seperti di sini. Clipping dinilai dari peak, bukan RMS.
 */
export function zonaLevel(rmsDbfs: number, peakLinear: number): ZonaLevel {
  if (peakLinear >= 0.99) return 'clipping';
  if (rmsDbfs <= -50) return 'senyap';
  if (rmsDbfs < -24) return 'pelan';
  if (rmsDbfs <= -6) return 'baik';
  return 'keras';
}

export const LABEL_ZONA: Record<ZonaLevel, string> = {
  senyap: 'Senyap',
  pelan: 'Terlalu pelan',
  baik: 'Baik untuk rapat',
  keras: 'Sangat keras',
  clipping: 'Clipping!',
};

/**
 * Noise floor = persentil-10 dBFS sampel saat pengguna diam.
 * Kurang dari 10 sampel -> null (belum cukup bukti, tidak ditebak).
 */
export function noiseFloorDariDb(daftarDb: number[]): number | null {
  const valid = daftarDb.filter((d) => Number.isFinite(d)).sort((a, b) => a - b);
  if (valid.length < 10) return null;
  return valid[Math.floor(valid.length * 0.1)];
}

export interface DiagnosisMic {
  judul: string;
  saran: string;
}

/** Diagnosis berambang dinyatakan (spec §2.3) dari ringkasan sesi. */
export function diagnosisMic(s: {
  peakDbfsSesi: number;
  noiseFloorDbfs: number | null;
  clipping: boolean;
  pernahBicara: boolean;
}): DiagnosisMic {
  if (s.clipping) {
    return {
      judul: 'Clipping terdeteksi',
      saran: 'Level menyentuh langit dan suara dapat pecah. Jauhkan mic sedikit atau turunkan gain/volume masukan di sistem operasi, lalu bicara lagi.',
    };
  }
  if (!s.pernahBicara) {
    return {
      judul: 'Belum ada suara terdeteksi',
      saran: 'Bicara dengan volume rapat biasa. Bila meter tetap senyap, periksa tombol mute fisik dan perangkat masukan yang dipilih.',
    };
  }
  if (s.noiseFloorDbfs !== null && s.noiseFloorDbfs > -40) {
    return {
      judul: 'Ruangan cenderung bising',
      saran: `Noise floor terukur ${formatDbfs(s.noiseFloorDbfs)} saat diam (panduan: di bawah −40 dBFS lebih nyaman). Dekatkan mic ke mulut, jauhkan dari kipas/AC, dan tutup jendela bila bisa.`,
    };
  }
  if (s.peakDbfsSesi < -24) {
    return {
      judul: 'Suara terdeteksi, tetapi pelan',
      saran: 'Dekatkan mic ke mulut atau naikkan gain/volume masukan di sistem operasi sampai bicara biasa masuk zona hijau (−24 s.d. −6 dBFS, panduan).',
    };
  }
  return {
    judul: 'Suara terdeteksi, level sehat',
    saran: 'Bicara biasa berada di zona panduan rapat. Pertahankan jarak dan gain ini untuk rapat/streaming.',
  };
}

export interface PengaturanAudio {
  sampleRate?: number;
  channelCount?: number;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
}

const yaTidak = (v: boolean | undefined): string =>
  v === undefined ? 'tidak dilaporkan browser' : v ? 'aktif' : 'nonaktif';

/** Readout dari nilai aktual track.getSettings()/AudioContext. */
export function readoutAudio(s: PengaturanAudio): { label: string; nilai: string }[] {
  return [
    {
      label: 'Sample rate',
      nilai: s.sampleRate
        ? `${s.sampleRate.toLocaleString('id-ID')} Hz`
        : 'tidak dilaporkan browser',
    },
    {
      label: 'Kanal',
      nilai: s.channelCount
        ? s.channelCount === 1 ? '1 (mono)' : `${s.channelCount}`
        : 'tidak dilaporkan browser',
    },
    { label: 'Echo cancellation', nilai: yaTidak(s.echoCancellation) },
    { label: 'Noise suppression', nilai: yaTidak(s.noiseSuppression) },
    { label: 'Auto gain control', nilai: yaTidak(s.autoGainControl) },
  ];
}

export interface HasilMic {
  peakDbfsSesi: number;
  noiseFloorDbfs: number | null;
  clipping: boolean;
}

/** Ringkasan riwayat: angka saja, tanpa suara/nama perangkat. */
export function ringkasanHasilMic(h: HasilMic): string {
  const noise = h.noiseFloorDbfs === null
    ? 'noise floor belum terukur'
    : `noise floor ${formatDbfs(h.noiseFloorDbfs)}`;
  return `Peak ${formatDbfs(h.peakDbfsSesi)} · ${noise} · ` +
    (h.clipping ? 'clipping terdeteksi' : 'tanpa clipping');
}

export function detailHasilMic(h: HasilMic): string {
  return diagnosisMic({ ...h, pernahBicara: h.peakDbfsSesi > -50 }).judul +
    ' · angka ringkasan saja, suara tidak disimpan';
}
