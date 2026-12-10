// caps.ts — SATU-SATUNYA sumber angka cap audio Kategori 11
// (delta 11-07/11-13). Komponen DILARANG menanam angka cap sendiri;
// semua penolakan menyebut estimasi memori PCM agar jujur (bukan
// penolakan generik). Aritmetika F13: PCM float32 stereo 48 kHz =
// 384.000 B/detik ≈ 23 MB/menit.

/** Cap ukuran berkas untuk tool berbasis decode (#143–#145): 100 MB. */
export const AUDIO_MAX_FILE_BYTES = 100 * 1024 * 1024;

/** Cap durasi terdecode untuk #143–#145: 20 menit (≈460 MB PCM worst-case). */
export const AUDIO_MAX_DECODE_SECONDS = 1200;

/** Cap durasi render ekspor #150: 10 menit. */
export const TONE_MAX_RENDER_SECONDS = 600;

/**
 * Estimasi byte PCM float32 untuk audio terdecode:
 * sampleRate × channels × seconds × 4 byte (float32 per sampel).
 */
export function estimatePcmBytes(sampleRate: number, channels: number, seconds: number): number {
  return Math.round(sampleRate * channels * seconds * 4);
}

export type DecodeCapResult =
  | { ok: true }
  | { ok: false; reason: string };

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

/**
 * Penjaga cap SEBELUM decodeAudioData (delta 11-13): berkas di atas
 * 100 MB ditolak dengan pesan yang menyebut estimasi memori PCM —
 * decode menuntut seluruh berkas sebagai satu ArrayBuffer lalu
 * mengembang menjadi PCM float32 stereo (±384 KB per detik).
 */
export function checkDecodeCaps(fileSizeBytes: number): DecodeCapResult {
  if (!Number.isFinite(fileSizeBytes) || fileSizeBytes < 0) {
    return { ok: false, reason: 'Ukuran berkas tidak valid — berkas tidak dapat diperiksa terhadap batas tool ini.' };
  }
  if (fileSizeBytes > AUDIO_MAX_FILE_BYTES) {
    // Estimasi kasar worst-case: berkas terkompresi mengembang jauh;
    // patokan kebijakan memakai PCM stereo 48 kHz pada cap durasi.
    const pcmWorst = estimatePcmBytes(48000, 2, AUDIO_MAX_DECODE_SECONDS);
    return {
      ok: false,
      reason:
        `Berkas ${formatMb(fileSizeBytes)} melebihi batas ${formatMb(AUDIO_MAX_FILE_BYTES)} untuk tool audio ini. ` +
        `Audio terdecode menjadi PCM float32 di memori (stereo 48 kHz ≈ 384 KB per detik; ` +
        `durasi maksimum ${AUDIO_MAX_DECODE_SECONDS / 60} menit ≈ ${formatMb(pcmWorst)} PCM) — ` +
        `berkas yang lebih besar berisiko menghabiskan memori tab, terutama di HP. Potong berkasnya terlebih dahulu di perangkatmu.`,
    };
  }
  return { ok: true };
}
