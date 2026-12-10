// recorder.ts — logika murni #146 Perekam Layar, Webcam & Audio
// Lokal (MED-7, delta 11-08/11-13/11-18): daftar preferensi mime,
// pemilihan mime dari probe isTypeSupported, ekstensi dari mime
// AKTUAL recorder.mimeType (Jebakan 4 — hardcode video/webm adalah
// jebakannya: hasil Safari MP4 berlabel WebM), deteksi UA mobile
// untuk kartu Layar, dan cap durasi kebijakan tool. Tanpa DOM:
// komponen menyuntikkan isTypeSupported/UA agar dapat difixture Node.

/** Urutan = preferensi hasil paling kompatibel; keputusan selalu
 *  MediaRecorder.isTypeSupported di perangkat pengguna (§1.B.3). */
export const VIDEO_MIME_PREFERENCES: readonly string[] = [
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
];

export const AUDIO_MIME_PREFERENCES: readonly string[] = [
  'audio/mp4',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
];

/** Cap durasi rekam (kebijakan tool berlabel, delta 11-13):
 *  MediaRecorder menahan chunk Blob di memori — 60 menit berhenti
 *  keras berpesan, 30 menit peringatan ambang. */
export const RECORDER_MAX_SECONDS = 3600;
export const RECORDER_WARN_SECONDS = 1800;

/**
 * Kandidat pertama yang didukung probe; null bila tidak ada satu pun
 * (komponen menampilkan pesan jujur, bukan menebak mime).
 */
export function pickMimeType(
  candidates: readonly string[],
  isTypeSupported: (mime: string) => boolean,
): string | null {
  for (const candidate of candidates) {
    let supported = false;
    try {
      supported = isTypeSupported(candidate);
    } catch {
      supported = false; // probe yang melempar = tidak didukung
    }
    if (supported) return candidate;
  }
  return null;
}

/**
 * Ekstensi berkas dari mime AKTUAL recorder.mimeType (parameter
 * codecs dibuang). Nama/tipe Blob SELALU dari nilai aktual ini —
 * bukan dari string yang diminta (Jebakan 4). Tak dikenal → 'webm'
 * berlabel: fallback terdokumentasi, mime aktual tetap ditampilkan
 * apa adanya di panel hasil.
 */
export function extensionForMime(mimeType: string, mode: 'video' | 'audio'): string {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  switch (base) {
    case 'video/mp4':
      return 'mp4';
    case 'audio/mp4':
      return 'm4a';
    case 'video/webm':
    case 'audio/webm':
      return 'webm';
    case 'video/ogg':
    case 'audio/ogg':
      return 'ogg';
    case 'audio/mpeg':
      return 'mp3';
    case 'video/quicktime':
      return 'mov';
    default:
      return 'webm';
  }
}

/**
 * UA mobile untuk keadaan kartu Layar (getDisplayMedia tidak ada di
 * iOS Safari maupun Chrome/Firefox Android — fakta F12). Batasan
 * terdokumentasi: iPadOS modern melaporkan diri sebagai MacIntel
 * (desktop) dengan sentuh, jadi UA saja tidak menangkapnya;
 * komponen menggabungkan ini dengan probe keberadaan
 * navigator.mediaDevices.getDisplayMedia — di iPad fungsi itu tidak
 * ada, jadi kartu tetap nonaktif jujur lewat jalur probe.
 */
export function isMobileUA(ua: string): boolean {
  return /iPhone|iPad|iPod|Android/i.test(ua || '');
}

/** Estimasi ukuran hidup: bitrate terpilih × durasi (byte). */
export function estimateBytes(bitrateBps: number, seconds: number): number {
  if (!Number.isFinite(bitrateBps) || !Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.round((bitrateBps * seconds) / 8));
}
