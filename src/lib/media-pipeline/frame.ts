// frame.ts — helper ekstraksi frame #147 (MED-6, delta 11-08).
// Bagian murni (filmstripTimes, scaledDimensions) difixture Node;
// bagian browser (resolveDuration, captureFrameAt) memakai elemen
// <video> + canvas dan diverifikasi CDP. Jebakan utama: menggambar
// sebelum event 'seeked' = frame SEBELUMNYA — captureFrameAt selalu
// menunggu seeked sebelum drawImage.

/** Cap kebijakan filmstrip (delta 11-13): maks 60 frame sekali jalan. */
export const FILMSTRIP_MAX = 60;
/** Cap kebijakan berkas video #147 (delta 11-13): 500 MB. */
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024;

/**
 * N waktu merata di (i+0,5)/N × durasi — titik tengah tiap segmen,
 * bukan ujung (frame di t=durasi sering tidak dapat ditampilkan).
 * count dijepit 1..60; durasi tak valid → daftar kosong.
 */
export function filmstripTimes(durationSec: number, count: number): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return [];
  const n = Math.max(1, Math.min(FILMSTRIP_MAX, Math.floor(count) || 1));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * durationSec);
}

/**
 * Dimensi keluaran mempertahankan rasio aspek; targetHeight null =
 * asli. Tidak pernah upscale melebihi native; hasil dibulatkan ke
 * bilangan bulat ≥1 (dimensi ganjil dipertahankan apa adanya —
 * canvas tidak menuntut genap).
 */
export function scaledDimensions(
  videoW: number,
  videoH: number,
  targetHeight: number | null,
): { w: number; h: number } {
  const w = Math.max(1, Math.round(videoW) || 1);
  const h = Math.max(1, Math.round(videoH) || 1);
  if (targetHeight === null || targetHeight >= h) return { w, h };
  const th = Math.max(1, Math.round(targetHeight));
  return { w: Math.max(1, Math.round((w * th) / h)), h: th };
}

/**
 * Durasi video; WebM hasil MediaRecorder (termasuk keluaran #146)
 * melaporkan duration = Infinity karena metadata durasi tidak
 * ditulis. Teknik yang dikenal: seek jauh (1e7) memaksa browser
 * menghitung durasi sebenarnya dan menembakkan 'durationchange';
 * sesudah terbaca, kembali ke 0. Mengembalikan null bila tetap
 * tidak finite (UI menampilkan pesan jujur; tangkap manual tetap
 * bisa). Timeout ~3 dtk agar tidak menggantung.
 */
export async function resolveDuration(video: HTMLVideoElement): Promise<number | null> {
  if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;
  const resolved = await new Promise<number | null>((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve(Number.isFinite(video.duration) && video.duration > 0 ? video.duration : null);
    }, 3000);
    const onChange = () => {
      if (Number.isFinite(video.duration) && video.duration > 0) {
        cleanup();
        resolve(video.duration);
      }
    };
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener('durationchange', onChange);
    };
    video.addEventListener('durationchange', onChange);
    try {
      video.currentTime = 1e7;
    } catch {
      cleanup();
      resolve(null);
    }
  });
  // Kembali ke awal apa pun hasilnya (seek 1e7 meninggalkan playhead
  // di ujung); tunggu seeked singkat agar frame pertama siap digambar.
  try {
    video.currentTime = 0;
  } catch { /* elemen mungkin sudah dilepas */ }
  return resolved;
}

export interface CaptureOptions {
  width: number;
  height: number;
  type: string; // 'image/png' | 'image/jpeg' | 'image/webp'
  quality?: number; // 0..1 untuk JPEG/WebP
}

/**
 * Seek ke timeSec, TUNGGU 'seeked', baru drawImage → Blob.
 * Bila playhead sudah persis di timeSec dan frame siap
 * (readyState ≥ 2), seek ulang ke nilai sama tidak selalu
 * menembakkan 'seeked' — dalam kasus itu gambar langsung dari
 * frame yang sedang ditampilkan (itu memang frame di waktu itu).
 * Selain itu siklus seek penuh wajib. Timeout 5 dtk + error →
 * reject berpesan, tidak menggantung.
 */
export async function captureFrameAt(
  video: HTMLVideoElement,
  timeSec: number,
  opts: CaptureOptions,
): Promise<Blob> {
  const target = Math.max(0, timeSec);
  const alreadyThere = Math.abs(video.currentTime - target) < 0.001 && video.readyState >= 2 && !video.seeking;
  if (!alreadyThere) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Seek ke ${target.toFixed(3)} dtk tidak selesai (timeout).`));
      }, 5000);
      const onSeeked = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error('Video gagal seek ke waktu tersebut.')); };
      const cleanup = () => {
        clearTimeout(timer);
        video.removeEventListener('seeked', onSeeked);
        video.removeEventListener('error', onError);
      };
      video.addEventListener('seeked', onSeeked);
      video.addEventListener('error', onError);
      video.currentTime = target;
    });
  }
  const canvas = document.createElement('canvas');
  canvas.width = opts.width;
  canvas.height = opts.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');
  ctx.drawImage(video, 0, 0, opts.width, opts.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, opts.type, opts.quality),
  );
  if (!blob) throw new Error(`Browser gagal mengenkode frame sebagai ${opts.type}.`);
  return blob;
}
