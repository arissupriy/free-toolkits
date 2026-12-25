// Studio Film fase 3 — ekspor video bertangga jujur per perangkat.
//
// Satu kompositor deterministik (renderFrame) + satu campuran audio PCM
// (mixProjectAudio) untuk semua jalur; yang berganti hanya encoder:
//   1. WebCodecs MP4 (AVC + AAC bila ada, selain itu Opus) — Mediabunny
//   2. WebCodecs WebM (VP9 + Opus) — Mediabunny
//   3. Wasm libav.js VP8 + Opus (lazy ±623 KB gzip, hanya saat dipilih/
//      dibutuhkan; LGPL-2.1, berkas library utuh terpisah di /libav/)
//   4. MediaRecorder WebM/MP4 real-time (terakhir; tidak frame-perfect)
// UI memprobe perangkat dulu dan menyebut format yang benar-benar akan
// dihasilkan sebelum render. Semua chunk lazy: nol di homepage, nol
// sampai panel Ekspor dibuka/dipakai.

import {
  ASPECT_DIMENSIONS, clamp, renderFrame,
  type AspectRatio, type DrawableImage, type FilmFps, type FilmProject,
} from './studio-film.ts';
import type { PcmStereo } from './studio-film-audio.ts';

export type ExportRungId = 'mp4' | 'webm' | 'wasm-webm' | 'mediarecorder';
export type ExportPreference = 'auto' | ExportRungId;

export interface ExportProbe {
  webcodecs: boolean;
  avc: boolean;
  vp9: boolean;
  aac: boolean;
  opus: boolean;
  wasm: boolean;
  mediaRecorderMime: string | null;
}

export interface ExportRung {
  id: ExportRungId;
  available: boolean;
  /** Codec persis yang akan dihasilkan rung ini di perangkat ini. */
  videoCodec: string;
  audioCodec: string | null;
  container: 'mp4' | 'webm';
  realtime: boolean;
  labelId: string;
  labelEn: string;
  noteId: string;
  noteEn: string;
}

/** Tangga ekspor dari hasil probe — murni, teruji Node. Urutan = prioritas. */
export function exportLadder(probe: ExportProbe): ExportRung[] {
  const rungs: ExportRung[] = [
    {
      id: 'mp4', container: 'mp4', realtime: false,
      available: probe.webcodecs && probe.avc,
      videoCodec: 'H.264 (AVC)',
      audioCodec: probe.aac ? 'AAC' : probe.opus ? 'Opus' : null,
      labelId: 'MP4 · WebCodecs', labelEn: 'MP4 · WebCodecs',
      noteId: probe.aac
        ? 'Paling kompatibel (WhatsApp/TikTok/Reels).'
        : 'Encoder AAC tidak ada di browser ini; audio Opus di dalam MP4 (pemutar tertentu mungkin tanpa suara).',
      noteEn: probe.aac
        ? 'Most compatible (WhatsApp/TikTok/Reels).'
        : 'No AAC encoder in this browser; Opus audio inside MP4 (some players may be silent).',
    },
    {
      id: 'webm', container: 'webm', realtime: false,
      available: probe.webcodecs && probe.vp9 && probe.opus,
      videoCodec: 'VP9', audioCodec: 'Opus',
      labelId: 'WebM · WebCodecs', labelEn: 'WebM · WebCodecs',
      noteId: 'Kualitas bagus, bebas paten; sebagian aplikasi chat tidak memutar WebM.',
      noteEn: 'Good quality, patent-free; some chat apps cannot play WebM.',
    },
    {
      id: 'wasm-webm', container: 'webm', realtime: false,
      available: probe.wasm,
      videoCodec: 'VP8', audioCodec: 'Opus',
      labelId: 'WebM · Wasm (libav.js)', labelEn: 'WebM · Wasm (libav.js)',
      noteId: 'Encoder perangkat lunak (±623 KB diunduh sekali saat dipakai); lebih lambat, tanpa WebCodecs.',
      noteEn: 'Software encoder (±623 KB downloaded once when used); slower, no WebCodecs needed.',
    },
    {
      id: 'mediarecorder', container: probe.mediaRecorderMime?.includes('mp4') ? 'mp4' : 'webm',
      realtime: true,
      available: probe.mediaRecorderMime !== null,
      videoCodec: probe.mediaRecorderMime?.includes('mp4') ? 'H.264 (browser)' : 'VP8/VP9 (browser)',
      audioCodec: probe.mediaRecorderMime?.includes('mp4') ? 'AAC (browser)' : 'Opus (browser)',
      labelId: 'Rekam real-time · MediaRecorder', labelEn: 'Real-time record · MediaRecorder',
      noteId: 'Direkam secepat durasi film; frame tidak persis per frame.',
      noteEn: 'Recorded in real time; not frame-perfect.',
    },
  ];
  return rungs;
}

/** Pilih rung: preferensi pengguna bila tersedia, selain itu rung
 *  tersedia pertama. Null bila tidak ada jalur sama sekali. */
export function chooseRung(
  ladder: ExportRung[], preference: ExportPreference,
): ExportRung | null {
  if (preference !== 'auto') {
    const picked = ladder.find((r) => r.id === preference);
    if (picked?.available) return picked;
  }
  return ladder.find((r) => r.available) ?? null;
}

export type ResolutionId = 'rendah' | 'sedang' | 'tinggi';
export const RESOLUTIONS: { id: ResolutionId; labelId: string; labelEn: string }[] = [
  { id: 'rendah', labelId: 'Rendah (±480p)', labelEn: 'Low (±480p)' },
  { id: 'sedang', labelId: 'Sedang (±720p)', labelEn: 'Medium (±720p)' },
  { id: 'tinggi', labelId: 'Tinggi (±1080p)', labelEn: 'High (±1080p)' },
];

export function exportDimensions(
  aspect: AspectRatio, resolution: ResolutionId,
): { width: number; height: number } {
  const table: Record<ResolutionId, Record<AspectRatio, { width: number; height: number }>> = {
    rendah: {
      '9:16': { width: 480, height: 854 },
      '16:9': { width: 854, height: 480 },
      '1:1': { width: 640, height: 640 },
    },
    sedang: { ...ASPECT_DIMENSIONS },
    tinggi: {
      '9:16': { width: 1080, height: 1920 },
      '16:9': { width: 1920, height: 1080 },
      '1:1': { width: 1440, height: 1440 },
    },
  };
  return table[resolution][aspect];
}

export function exportBitrate(width: number, height: number, fps: number): number {
  return Math.round(clamp(width * height * fps * 0.11, 600_000, 16_000_000));
}

export interface ExportSettings {
  resolution: ResolutionId;
  fps: FilmFps;
  preference: ExportPreference;
}

export interface ExportResult {
  blob: Blob;
  rung: ExportRung;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
}

export type ExportProgress = (done: number, total: number, stage: string) => void;

function abortError(): Error {
  const err = new Error('Ekspor dibatalkan.');
  err.name = 'AbortError';
  return err;
}

/** Deteksi SIMD Wasm (libav.js wasm build membutuhkannya untuk kecepatan;
 *  tanpa SIMD rung wasm dinyatakan tidak tersedia secara jujur). */
export function wasmSimdSupported(): boolean {
  try {
    return WebAssembly.validate(new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0,
      10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
    ]));
  } catch {
    return false;
  }
}

export function mediaRecorderMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus',
    'video/webm', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4',
  ];
  return candidates.find((m) => {
    try { return MediaRecorder.isTypeSupported(m); } catch { return false; }
  }) ?? null;
}

let mediabunnyCache: any = null;
async function mediabunny(): Promise<any> {
  if (!mediabunnyCache) mediabunnyCache = await import('mediabunny');
  return mediabunnyCache;
}

/** Probe encoder perangkat ini (memuat chunk Mediabunny lazy). */
export async function probeExport(): Promise<ExportProbe> {
  const probe: ExportProbe = {
    webcodecs: typeof (globalThis as any).VideoEncoder !== 'undefined',
    avc: false, vp9: false, aac: false, opus: false,
    wasm: typeof WebAssembly !== 'undefined' && wasmSimdSupported(),
    mediaRecorderMime: mediaRecorderMime(),
  };
  if (!probe.webcodecs) return probe;
  try {
    const m = await mediabunny();
    const aman = async (fn: () => Promise<boolean>) => {
      try { return await fn(); } catch { return false; }
    };
    [probe.avc, probe.vp9, probe.aac, probe.opus] = await Promise.all([
      aman(() => m.canEncodeVideo('avc', { width: 720, height: 1280, bitrate: 2_500_000 })),
      aman(() => m.canEncodeVideo('vp9', { width: 720, height: 1280, bitrate: 2_500_000 })),
      aman(() => m.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
      aman(() => m.canEncodeAudio('opus', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
    ]);
  } catch { /* probe gagal = WebCodecs dinyatakan tidak tersedia */ }
  return probe;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function exportMediabunny(
  project: FilmProject, assets: ReadonlyMap<string, DrawableImage>,
  pcm: PcmStereo, settings: ExportSettings, rung: ExportRung,
  onProgress: ExportProgress, signal: AbortSignal,
): Promise<ExportResult> {
  const m = await mediabunny();
  const { width, height } = exportDimensions(project.aspect, settings.resolution);
  const fps = settings.fps;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: rung.container === 'mp4' ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(),
    target,
  });
  const videoSource = new m.CanvasSource(canvas, {
    codec: rung.id === 'mp4' ? 'avc' : 'vp9',
    bitrate: exportBitrate(width, height, fps),
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource, { frameRate: fps });
  let audioSource: any = null;
  if (rung.audioCodec) {
    audioSource = new m.AudioBufferSource({
      codec: rung.audioCodec === 'AAC' ? 'aac' : 'opus',
      bitrate: 128_000,
    });
    output.addAudioTrack(audioSource);
  }
  await output.start();
  try {
    const totalFrames = Math.max(1, Math.round((project.durationMs / 1000) * fps));
    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal.aborted) throw abortError();
      const timeMs = (frame / fps) * 1000;
      renderFrame(ctx as never, project, timeMs, assets);
      await videoSource.add(frame / fps, 1 / fps);
      if (frame % 5 === 0 || frame === totalFrames - 1) {
        onProgress(frame + 1, totalFrames, 'video');
      }
    }
    if (audioSource) {
      onProgress(totalFrames, totalFrames, 'audio');
      const audioCtx = new OfflineAudioContext(2, pcm.left.length, pcm.sampleRate);
      const buffer = audioCtx.createBuffer(2, pcm.left.length, pcm.sampleRate);
      buffer.copyToChannel(pcm.left as Float32Array<ArrayBuffer>, 0);
      buffer.copyToChannel(pcm.right as Float32Array<ArrayBuffer>, 1);
      await audioSource.add(buffer);
    }
    await output.finalize();
  } catch (err) {
    try { await output.cancel(); } catch { /* sudah batal */ }
    throw err;
  }
  const blob = new Blob([target.buffer], {
    type: rung.container === 'mp4' ? 'video/mp4' : 'video/webm',
  });
  return { blob, rung, width, height, fps, durationMs: project.durationMs };
}

/** RGBA (ImageData) -> YUV420P planar BT.601 terbatas, murni teruji. */
export function rgbaToYuv420(
  rgba: Uint8ClampedArray, width: number, height: number,
): Uint8Array {
  const ySize = width * height;
  const uvW = width / 2;
  const uvH = height / 2;
  const out = new Uint8Array(ySize + uvW * uvH * 2);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = rgba[i]; const g = rgba[i + 1]; const b = rgba[i + 2];
      out[y * width + x] = clamp(
        Math.round(16 + (65.481 * r + 128.553 * g + 24.966 * b) / 255), 0, 255);
    }
  }
  for (let y = 0; y < uvH; y++) {
    for (let x = 0; x < uvW; x++) {
      let r = 0; let g = 0; let b = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const i = ((y * 2 + dy) * width + x * 2 + dx) * 4;
        r += rgba[i]; g += rgba[i + 1]; b += rgba[i + 2];
      }
      r /= 4; g /= 4; b /= 4;
      out[ySize + y * uvW + x] = clamp(
        Math.round(128 + (-37.797 * r - 74.203 * g + 112 * b) / 255), 0, 255);
      out[ySize + uvW * uvH + y * uvW + x] = clamp(
        Math.round(128 + (112 * r - 93.786 * g - 18.214 * b) / 255), 0, 255);
    }
  }
  return out;
}

async function exportLibav(
  project: FilmProject, assets: ReadonlyMap<string, DrawableImage>,
  pcm: PcmStereo, settings: ExportSettings, rung: ExportRung,
  onProgress: ExportProgress, signal: AbortSignal,
): Promise<ExportResult> {
  const { width, height } = exportDimensions(project.aspect, settings.resolution);
  const fps = settings.fps;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  // Berkas library utuh same-origin (prepare-libav.mjs), dimuat hanya
  // di jalur ini. Worker modul libav.js di bawah worker-src 'self'.
  // @ts-expect-error berkas library same-origin, tanpa deklarasi tipe
  const mod = await import(/* @vite-ignore */ '/libav/libav-vp8-opus.mjs');
  const la = await mod.default.LibAV({ base: '/libav' });
  const filename = `studio-film-${Date.now()}.webm`;
  let oc = 0;
  try {
    const [, vctx, vframe, vpkt] = await la.ff_init_encoder('libvpx', {
      ctx: {
        width, height, pix_fmt: la.AV_PIX_FMT_YUV420P,
        bit_rate: exportBitrate(width, height, fps), gop_size: fps * 2,
        framerate_num: fps, framerate_den: 1,
      },
      time_base: [1, fps],
      options: { deadline: 'realtime', 'cpu-used': '8' },
    });
    const [, actx, aframe, apkt, aframeSize] = await la.ff_init_encoder('libopus', {
      ctx: {
        sample_fmt: la.AV_SAMPLE_FMT_FLT, sample_rate: pcm.sampleRate,
        channels: 2, channel_layout: 3, bit_rate: 128_000,
      },
      time_base: [1, pcm.sampleRate],
    });
    const [muxOc, , pb] = await la.ff_init_muxer(
      { format_name: 'webm', filename, open: true },
      [[vctx, 1, fps], [actx, 1, pcm.sampleRate]],
    );
    oc = muxOc;
    await la.avformat_write_header(oc, 0);
    const totalFrames = Math.max(1, Math.round((project.durationMs / 1000) * fps));
    const ySize = width * height;
    const uvSize = (width / 2) * (height / 2);
    let audioPts = 0;
    const writeAudioUntil = async (untilSample: number) => {
      while (audioPts < Math.min(untilSample, pcm.left.length)) {
        const n = Math.min(aframeSize || 960, pcm.left.length - audioPts);
        const inter = new Float32Array(n * 2);
        for (let s = 0; s < n; s++) {
          inter[s * 2] = pcm.left[audioPts + s];
          inter[s * 2 + 1] = pcm.right[audioPts + s];
        }
        const pkts = await la.ff_encode_multi(actx, aframe, apkt, [{
          data: inter, format: la.AV_SAMPLE_FMT_FLT, channels: 2,
          channel_layout: 3, nb_samples: n, sample_rate: pcm.sampleRate,
          pts: audioPts,
        }]);
        for (const p of pkts) p.stream_index = 1;
        if (pkts.length) await la.ff_write_multi(oc, apkt, pkts, true);
        audioPts += n;
      }
    };
    for (let frame = 0; frame < totalFrames; frame++) {
      if (signal.aborted) throw abortError();
      renderFrame(ctx as never, project, (frame / fps) * 1000, assets);
      const image = ctx.getImageData(0, 0, width, height);
      const yuv = rgbaToYuv420(image.data, width, height);
      const pkts = await la.ff_encode_multi(vctx, vframe, vpkt, [{
        data: yuv, format: la.AV_PIX_FMT_YUV420P, width, height, pts: frame,
        layout: [
          { offset: 0, stride: width },
          { offset: ySize, stride: width / 2 },
          { offset: ySize + uvSize, stride: width / 2 },
        ],
      }]);
      for (const p of pkts) p.stream_index = 0;
      if (pkts.length) await la.ff_write_multi(oc, vpkt, pkts, true);
      await writeAudioUntil(Math.round(((frame + 1) / fps) * pcm.sampleRate));
      if (frame % 3 === 0 || frame === totalFrames - 1) {
        onProgress(frame + 1, totalFrames, 'video');
      }
    }
    await writeAudioUntil(pcm.left.length);
    const vtail = await la.ff_encode_multi(vctx, vframe, vpkt, [], { fin: true });
    for (const p of vtail) p.stream_index = 0;
    if (vtail.length) await la.ff_write_multi(oc, vpkt, vtail, true);
    const atail = await la.ff_encode_multi(actx, aframe, apkt, [], { fin: true });
    for (const p of atail) p.stream_index = 1;
    if (atail.length) await la.ff_write_multi(oc, apkt, atail, true);
    await la.av_write_trailer(oc);
    const bytes = await la.readFile(filename);
    await la.ff_free_muxer(oc, pb);
    oc = 0;
    const blob = new Blob([bytes as BlobPart], { type: 'video/webm' });
    return { blob, rung, width, height, fps, durationMs: project.durationMs };
  } finally {
    try { await la.unlink(filename); } catch { /* berkas mungkin belum ada */ }
    void oc;
  }
}

async function exportMediaRecorder(
  project: FilmProject, assets: ReadonlyMap<string, DrawableImage>,
  pcm: PcmStereo, settings: ExportSettings, rung: ExportRung,
  onProgress: ExportProgress, signal: AbortSignal,
): Promise<ExportResult> {
  const mime = mediaRecorderMime();
  if (!mime) throw new Error('MediaRecorder tidak tersedia di browser ini.');
  const { width, height } = exportDimensions(project.aspect, settings.resolution);
  const fps = settings.fps;
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  const stream = canvas.captureStream(fps);
  const audioCtx = new AudioContext();
  const buffer = audioCtx.createBuffer(2, pcm.left.length, pcm.sampleRate);
  buffer.copyToChannel(pcm.left as Float32Array<ArrayBuffer>, 0);
  buffer.copyToChannel(pcm.right as Float32Array<ArrayBuffer>, 1);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const dest = audioCtx.createMediaStreamDestination();
  source.connect(dest);
  for (const track of dest.stream.getAudioTracks()) stream.addTrack(track);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: exportBitrate(width, height, fps),
    audioBitsPerSecond: 128_000,
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
  renderFrame(ctx as never, project, 0, assets);
  recorder.start(250);
  source.start();
  const startedAt = performance.now();
  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (signal.aborted) { reject(abortError()); return; }
        const elapsed = performance.now() - startedAt;
        renderFrame(ctx as never, project, Math.min(elapsed, project.durationMs), assets);
        onProgress(Math.min(elapsed, project.durationMs), project.durationMs, 'video');
        if (elapsed >= project.durationMs) { resolve(); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  } finally {
    try { source.stop(); } catch { /* sudah berhenti */ }
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    await audioCtx.close().catch(() => {});
  }
  if (signal.aborted) throw abortError();
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  return { blob, rung, width, height, fps, durationMs: project.durationMs };
}

/** Ekspor lewat rung terpilih. Melempar AbortError bila dibatalkan. */
export async function exportFilm(
  project: FilmProject, assets: ReadonlyMap<string, DrawableImage>,
  pcm: PcmStereo, settings: ExportSettings, rung: ExportRung,
  onProgress: ExportProgress, signal: AbortSignal,
): Promise<ExportResult> {
  if (rung.id === 'wasm-webm') {
    return exportLibav(project, assets, pcm, settings, rung, onProgress, signal);
  }
  if (rung.id === 'mediarecorder') {
    return exportMediaRecorder(project, assets, pcm, settings, rung, onProgress, signal);
  }
  return exportMediabunny(project, assets, pcm, settings, rung, onProgress, signal);
}

export interface ExportedProbe {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
}

/** Probe berkas hasil ekspor (verifikasi metadata/durasi nyata). */
export async function probeExported(blob: Blob): Promise<ExportedProbe> {
  const m = await mediabunny();
  const input = new m.Input({ source: new m.BlobSource(blob), formats: m.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    return {
      durationSec: await input.computeDuration().catch(() => null),
      width: video ? await video.getDisplayWidth().catch(() => null) : null,
      height: video ? await video.getDisplayHeight().catch(() => null) : null,
      videoCodec: video ? await video.getCodec().catch(() => null) : null,
      audioCodec: audio ? await audio.getCodec().catch(() => null) : null,
    };
  } finally {
    input.dispose?.();
  }
}
