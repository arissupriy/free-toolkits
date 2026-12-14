// Logika murni tes-speaker (PER-7, spec §2.9): diagnostik kanal
// stereo kiri/kanan/tengah + sweep dengar terpandu 20 Hz–20 kHz.
// Batas tajam §1.C dengan tone-noise-generator: tool ini TIDAK
// membangkitkan noise/binaural dan tidak mengekspor WAV — nada
// presisi/noise/timer tidur adalah wilayah generator itu.
// Gain awal rendah warisan keamanan dengar generator nada.

export type Kanal = 'kiri' | 'tengah' | 'kanan';
export type JawabanKanal = Kanal | 'tidak-terdengar';

export const LABEL_KANAL: Record<Kanal, string> = {
  kiri: 'Kiri',
  tengah: 'Tengah',
  kanan: 'Kanan',
};

/** Posisi pan StereoPannerNode: -1 kiri penuh, 0 tengah, 1 kanan. */
export function panUntukKanal(k: Kanal): number {
  return k === 'kiri' ? -1 : k === 'kanan' ? 1 : 0;
}

/**
 * Gain kanal untuk fallback ChannelMerger (bila StereoPannerNode
 * tidak diekspos browser, U2): kanal tujuan 1, lawan 0, tengah
 * keduanya 0,707 (−3 dB, daya total sama seperti satu kanal).
 */
export function gainMergerUntukKanal(k: Kanal): { kiri: number; kanan: number } {
  if (k === 'kiri') return { kiri: 1, kanan: 0 };
  if (k === 'kanan') return { kiri: 0, kanan: 1 };
  return { kiri: Math.SQRT1_2, kanan: Math.SQRT1_2 };
}

export const VOLUME_AWAL_PERSEN = 12; // mulai rendah, disengaja
export const VOLUME_MAKS_PERSEN = 60; // langit aman tool diagnostik

/** Slider persen -> gain linear, diklem ke langit aman. */
export function gainDariPersen(persen: number): number {
  if (!Number.isFinite(persen)) return VOLUME_AWAL_PERSEN / 100;
  return Math.min(VOLUME_MAKS_PERSEN, Math.max(0, persen)) / 100;
}

export const SWEEP_MIN_HZ = 20;
export const SWEEP_MAKS_HZ = 20000;
export const SWEEP_DURASI_MS = 20000;

/** Frekuensi sweep logaritmik pada fraksi waktu 0..1 (20→20.000 Hz). */
export function frekuensiSweep(fraksi: number): number {
  const f = Math.min(1, Math.max(0, Number.isFinite(fraksi) ? fraksi : 0));
  return SWEEP_MIN_HZ * Math.pow(SWEEP_MAKS_HZ / SWEEP_MIN_HZ, f);
}

/** Fraksi log sebuah frekuensi pada skala sweep (untuk penunjuk). */
export function fraksiFrekuensi(hz: number): number {
  if (!Number.isFinite(hz) || hz <= SWEEP_MIN_HZ) return 0;
  if (hz >= SWEEP_MAKS_HZ) return 1;
  return Math.log(hz / SWEEP_MIN_HZ) / Math.log(SWEEP_MAKS_HZ / SWEEP_MIN_HZ);
}

export function formatHz(hz: number): string {
  if (!Number.isFinite(hz) || hz <= 0) return '—';
  if (hz >= 1000) {
    const khz = hz / 1000;
    return `${khz.toFixed(khz >= 10 ? 1 : 2).replace('.', ',')} kHz`;
  }
  return `${Math.round(hz)} Hz`;
}

export interface DiagnosisSpeaker {
  judul: string;
  saran: string;
  /** true bila kedua kanal terbukti tertukar dari jawaban pengguna. */
  tertukar: boolean;
}

/**
 * Diagnosis dari jawaban terpandu "bunyi datang dari sisi mana?"
 * per kanal yang dimainkan. Jawaban belum lengkap -> ajakan
 * menyelesaikan, bukan tebakan. Kemungkinan mono browser/OS
 * (aksesibilitas mono, Bluetooth mode panggilan) dinyatakan bila
 * kedua kanal terdengar di tengah.
 */
export function diagnosisSpeaker(
  jawaban: Partial<Record<Kanal, JawabanKanal>>,
): DiagnosisSpeaker {
  const k = jawaban.kiri;
  const t = jawaban.tengah;
  const r = jawaban.kanan;
  const selesai = [k, t, r].filter(Boolean).length;
  if (selesai === 0) {
    return {
      judul: 'Belum ada kanal yang diuji',
      saran: 'Tekan “Kiri saja”, dengarkan, lalu jawab bunyi datang dari sisi mana. Ulangi untuk kanan dan tengah.',
      tertukar: false,
    };
  }
  if (k === 'kanan' && r === 'kiri') {
    return {
      judul: 'Kanal kiri–kanan tertukar',
      saran: 'Nada kiri terdengar dari kanan dan sebaliknya. Periksa apakah headphone terpasang terbalik (tanda L/R), kabel speaker tertukar, atau pengaturan keseimbangan/pembalik kanal di sistem operasi.',
      tertukar: true,
    };
  }
  const mati: string[] = [];
  if (k === 'tidak-terdengar') mati.push('kiri');
  if (r === 'tidak-terdengar') mati.push('kanan');
  if (mati.length === 2 || t === 'tidak-terdengar') {
    return {
      judul: 'Tidak ada bunyi terdengar',
      saran: 'Naikkan volume perlahan dari slider dan volume perangkat, pastikan keluaran audio yang benar dipilih di sistem operasi, dan headphone/speaker tersambung penuh. Di speaker HP mono hasil kanal memang terbatas — ulangi dengan headphone.',
      tertukar: false,
    };
  }
  if (mati.length === 1) {
    return {
      judul: `Kanal ${mati[0]} tidak terdengar`,
      saran: `Kanal ${mati[0]} mati sebelah atau sangat pelan. Periksa colokan kabel (sering hanya masuk separuh), keseimbangan (balance) di pengaturan suara sistem operasi, dan coba perangkat lain untuk memastikan sumber masalahnya.`,
      tertukar: false,
    };
  }
  if (k === 'tengah' && r === 'tengah') {
    return {
      judul: 'Kedua kanal terdengar di tengah — dugaan mono',
      saran: 'Kiri dan kanan sama-sama datang dari tengah. Itu dapat berarti pengaturan mono aktif (aksesibilitas mono audio, Bluetooth mode panggilan/headset hands-free) atau speaker HP mono — belum tentu kerusakan. Matikan mono audio di pengaturan aksesibilitas dan ulangi dengan headphone.',
      tertukar: false,
    };
  }
  if (selesai < 3) {
    return {
      judul: 'Sebagian kanal sudah benar',
      saran: 'Selesaikan kanal yang tersisa agar diagnosis tertukar/mati sebelah dapat dipastikan, bukan ditebak.',
      tertukar: false,
    };
  }
  if (k === 'kiri' && r === 'kanan' && t === 'tengah') {
    return {
      judul: 'Kanal stereo benar',
      saran: 'Kiri, kanan, dan tengah terdengar dari sisi yang benar. Lanjutkan sweep terpandu bila ingin memeriksa rentang frekuensi yang terdengar sesi ini.',
      tertukar: false,
    };
  }
  return {
    judul: 'Hasil kanal tidak konsisten',
    saran: 'Jawaban antar-kanal tidak membentuk pola tertukar/mati/mono yang jelas. Ulangi tes dengan headphone dan volume tetap; bila pola sama berulang, catat sisi tiap nada untuk bahan garansi.',
    tertukar: false,
  };
}

export interface HasilSpeaker {
  jawaban: Partial<Record<Kanal, JawabanKanal>>;
  /** Titik sweep saat pengguna menekan "sudah tidak terdengar". */
  sweepBerhentiHz: number | null;
  sweepSelesai: boolean; // terdengar sampai 20 kHz
}

const teksJawaban = (j: JawabanKanal | undefined): string =>
  j === undefined ? 'belum diuji'
    : j === 'tidak-terdengar' ? 'tidak terdengar' : `terdengar di ${j}`;

/** Ringkasan riwayat/kartu: angka + jawaban saja. */
export function ringkasanHasilSpeaker(h: HasilSpeaker): string {
  const sweep = h.sweepSelesai
    ? 'sweep terdengar s.d. 20 kHz'
    : h.sweepBerhentiHz !== null
      ? `sweep berhenti terdengar ±${formatHz(h.sweepBerhentiHz)}`
      : 'sweep belum dijalankan';
  return `Kiri: ${teksJawaban(h.jawaban.kiri)} · ` +
    `Kanan: ${teksJawaban(h.jawaban.kanan)} · ` +
    `Tengah: ${teksJawaban(h.jawaban.tengah)} · ${sweep}`;
}

export function detailHasilSpeaker(h: HasilSpeaker): string {
  return diagnosisSpeaker(h.jawaban).judul +
    ' · sweep bukan tes pendengaran medis';
}
