// video-engine.ts — engine mediabunny 1.66.6 (MPL-2.0,
// sudah di repo sejak Kategori 11) untuk klaster video
// TAM-12. Dimuat lazy hanya di halaman potong-video /
// kompres-video, video-ke-gif, video-ke-mp3 (TAM-13).
// Probe dulu,
// baru tawarkan: codec keluaran yang tidak terprobe
// tidak pernah tampil (spec §1.6). Mode salin-paket
// tidak butuh WebCodecs; re-encode hanya bila
// isConfigSupported browser membuktikan bisa.
import {
  buatAkumulatorPeaks, dimensiGifVideo, labelCodec,
  waktuBingkaiGif, type FormatAudio,
} from './video.ts';

export type FormatKeluaran = 'mp4' | 'webm';

export interface ProbeKeluaran {
  /** WebCodecs VideoEncoder ada sama sekali. */
  webcodecs: boolean;
  /** MP4/H.264 dapat di-encode browser ini. */
  mp4: boolean;
  /** WebM/VP9 dapat di-encode browser ini. */
  webm: boolean;
  /** AAC dapat di-encode (untuk trek audio MP4). */
  aac: boolean;
  /** Opus dapat di-encode (untuk trek audio WebM). */
  opus: boolean;
}

export interface InfoVideo {
  durasi: number;
  lebar: number;
  tinggi: number;
  codecVideo: string | null;
  codecAudio: string | null;
  adaAudio: boolean;
  /** fps rata-rata terukur dari statistik paket; null bila gagal. */
  fps: number | null;
  /** Bitrate rata-rata keseluruhan berkas (bps), dari ukuran/durasi. */
  bitrateRataBps: number;
  /** Browser dapat mendecode trek video sumber. */
  bisaDecodeVideo: boolean;
  /** Browser dapat mendecode trek audio sumber (true bila tak ada audio). */
  bisaDecodeAudio: boolean;
}

export interface HasilKonversi {
  blob: Blob;
  /** Trek yang dibuang + alasan Indonesia (jujur, tampil di UI). */
  dibuang: string[];
}

let mbCache: any = null;
async function mb(): Promise<any> {
  if (!mbCache) mbCache = await import('mediabunny');
  return mbCache;
}

/** Probe kemampuan encode browser ini (gerbang U5). */
export async function probeKeluaran(): Promise<ProbeKeluaran> {
  const m = await mb();
  const ada = typeof (globalThis as any).VideoEncoder !== 'undefined';
  const aman = async (fn: () => Promise<boolean>) => {
    try { return await fn(); } catch { return false; }
  };
  const [mp4, webm, aac, opus] = await Promise.all([
    aman(() => m.canEncodeVideo('avc', { width: 1280, height: 720, bitrate: 2_000_000 })),
    aman(() => m.canEncodeVideo('vp9', { width: 1280, height: 720, bitrate: 2_000_000 })),
    aman(() => m.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
    aman(() => m.canEncodeAudio('opus', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
  ]);
  return { webcodecs: ada, mp4, webm, aac, opus };
}

/** Buka berkas + baca fakta trek utama. Melempar pesan
 *  Indonesia bila berkas bukan media yang dikenali. */
export async function periksaVideo(file: Blob): Promise<InfoVideo> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const trekVideo = await input.getPrimaryVideoTrack();
    if (!trekVideo) {
      throw new Error('Berkas ini tidak punya trek video yang dikenali. '
        + 'Untuk berkas audio saja, pakai Audio Trimmer.');
    }
    const trekAudio = await input.getPrimaryAudioTrack();
    const [durasi, lebar, tinggi, codecVideo, codecAudio, bisaDecodeVideo, bisaDecodeAudio] =
      await Promise.all([
        input.computeDuration(),
        trekVideo.getDisplayWidth(),
        trekVideo.getDisplayHeight(),
        trekVideo.getCodec(),
        trekAudio ? trekAudio.getCodec() : Promise.resolve(null),
        trekVideo.canDecode(),
        trekAudio ? trekAudio.canDecode() : Promise.resolve(true),
      ]);
    let fps: number | null = null;
    try {
      const stats = await trekVideo.computePacketStats(240);
      if (Number.isFinite(stats.averagePacketRate) && stats.averagePacketRate > 0) {
        fps = Math.round(stats.averagePacketRate * 10) / 10;
      }
    } catch { /* fps tetap null, UI menyatakan tidak terukur */ }
    return {
      durasi, lebar, tinggi, codecVideo, codecAudio,
      adaAudio: Boolean(trekAudio), fps,
      bitrateRataBps: durasi > 0 ? Math.round((file.size * 8) / durasi) : 0,
      bisaDecodeVideo, bisaDecodeAudio,
    };
  } finally {
    input.dispose?.();
  }
}

/** Strip thumbnail timeline: n bingkai tersebar merata,
 *  dataURL JPEG kecil. Kosong bila codec tak terdecode. */
export async function stripThumbnail(
  file: Blob, durasi: number, jumlah = 10, lebar = 160,
): Promise<string[]> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const trek = await input.getPrimaryVideoTrack();
    if (!trek || !(await trek.canDecode())) return [];
    const sink = new m.CanvasSink(trek, { width: lebar });
    const waktu = Array.from({ length: jumlah },
      (_, i) => (durasi * (i + 0.5)) / jumlah);
    const hasil: string[] = [];
    for await (const wrapped of sink.canvasesAtTimestamps(waktu)) {
      const kanvas = wrapped?.canvas as HTMLCanvasElement | undefined;
      hasil.push(kanvas ? kanvas.toDataURL('image/jpeg', 0.7) : '');
    }
    return hasil;
  } catch {
    return [];
  } finally {
    input.dispose?.();
  }
}

/** Satu bingkai pada waktu t, dirender selebar `lebar`
 *  (pratinjau resolusi target kompres). null bila gagal. */
export async function bingkaiPada(
  file: Blob, waktu: number, lebar: number,
): Promise<HTMLCanvasElement | null> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const trek = await input.getPrimaryVideoTrack();
    if (!trek || !(await trek.canDecode())) return null;
    const sink = new m.CanvasSink(trek, { width: lebar });
    const wrapped = await sink.getCanvas(waktu);
    return (wrapped?.canvas as HTMLCanvasElement) ?? null;
  } catch {
    return null;
  } finally {
    input.dispose?.();
  }
}

const ALASAN_BUANG: Record<string, string> = {
  unknown_source_codec: 'codec sumber tidak dikenali',
  undecodable_source_codec: 'browser ini tidak dapat mendecode codec sumber',
  no_encodable_target_codec: 'browser ini tidak dapat meng-encode codec target',
  cannot_copy: 'paket tidak dapat disalin apa adanya untuk rentang/format ini',
  max_track_count_of_type_reached: 'format keluaran tidak menampung trek ini',
  max_track_count_reached: 'format keluaran kehabisan ruang trek',
  unknown_maximum_packet_count: 'jumlah paket tidak dapat diperkirakan',
};

export interface OpsiKonversi {
  file: Blob;
  format: FormatKeluaran;
  trim?: { awal: number; akhir: number };
  /** 'salin' = salin paket (keyframe), 'transcode' = re-encode. */
  mode: 'salin' | 'transcode';
  video: { lebar?: number; tinggi?: number; bitrateBps?: number };
  /** Bitrate audio target; trek audio dibuang bila null. */
  bitrateAudioBps: number | null;
  onProgress?: (fraksi: number) => void;
  /** Dipanggil dengan fungsi batal sesudah konversi mulai. */
  onMulai?: (batal: () => void) => void;
}

/** Jalankan konversi mediabunny: potong (salin/presisi)
 *  atau kompres (transcode resize+bitrate). Batal nyata
 *  lewat Conversion.cancel(); hasil parsial dibuang. */
export async function jalankanKonversi(o: OpsiKonversi): Promise<HasilKonversi> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(o.file), formats: m.ALL_FORMATS });
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: o.format === 'mp4' ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(),
    target,
  });
  const codecVideo = o.format === 'mp4' ? 'avc' : 'vp9';
  const codecAudio = o.format === 'mp4' ? 'aac' : 'opus';
  const conversion = await m.Conversion.init({
    input, output, tracks: 'primary', showWarnings: false,
    trim: o.trim ? { start: o.trim.awal, end: o.trim.akhir } : undefined,
    copy: o.mode === 'salin'
      ? { mode: 'forced', boundaryPolicy: 'expand' }
      : false,
    video: o.mode === 'salin' ? {} : {
      codec: codecVideo,
      width: o.video.lebar, height: o.video.tinggi,
      // mediabunny mewajibkan fit bila lebar+tinggi
      // keduanya diberi; dimensi target sudah se-rasio
      // sumber, jadi contain tidak menambah letterbox.
      fit: o.video.lebar && o.video.tinggi ? 'contain' : undefined,
      bitrate: o.video.bitrateBps,
      forceTranscode: true,
    },
    audio: o.bitrateAudioBps === null
      ? { discard: true }
      : o.mode === 'salin'
        ? {}
        : { codec: codecAudio, bitrate: o.bitrateAudioBps, forceTranscode: true },
  });
  const dibuang: string[] = conversion.discardedTracks
    .filter((d: any) => d.reason !== 'discarded_by_user')
    .map((d: any) => {
      const jenis = d.track.type === 'video' ? 'Trek video' : 'Trek audio';
      return `${jenis} dibuang: ${ALASAN_BUANG[d.reason] ?? d.reason}.`;
    });
  const videoDibuang = conversion.discardedTracks
    .some((d: any) => d.track.type === 'video');
  if (!conversion.isValid || videoDibuang) {
    input.dispose?.();
    const sebab = dibuang.join(' ') || 'Konversi tidak valid untuk berkas ini.';
    throw new Error(o.mode === 'salin'
      ? `${sebab} Coba mode re-encode presisi.`
      : sebab);
  }
  if (o.onProgress) {
    conversion.onProgress = (fraksi: number) => o.onProgress!(fraksi);
  }
  o.onMulai?.(() => { void conversion.cancel(); });
  try {
    await conversion.execute();
  } catch (e: any) {
    if (e?.name === 'ConversionCanceledError' || /cancel/i.test(String(e?.message))) {
      throw new Error('Dibatalkan pengguna.');
    }
    throw new Error(`Konversi gagal: ${e?.message ?? String(e)}`);
  } finally {
    input.dispose?.();
  }
  const buf: ArrayBuffer | null = target.buffer;
  if (!buf || buf.byteLength === 0) {
    throw new Error('Konversi tidak menghasilkan berkas.');
  }
  return {
    blob: new Blob([buf], { type: o.format === 'mp4' ? 'video/mp4' : 'video/webm' }),
    dibuang,
  };
}

/** Contoh video 8 detik 640x360 digenerate lokal dengan
 *  encoder browser sendiri (bukan berkas unduhan):
 *  pemandangan animasi + melodi sine. null bila browser
 *  tidak dapat meng-encode video sama sekali. */
export async function buatContohVideo(locale: 'id' | 'en' = 'id'): Promise<File | null> {
  const probe = await probeKeluaran();
  if (!probe.mp4 && !probe.webm) return null;
  const m = await mb();
  const format: FormatKeluaran = probe.webm ? 'webm' : 'mp4';
  const W = 640, H = 360, FPS = 24, DURASI = 8;
  const kanvas = document.createElement('canvas');
  kanvas.width = W; kanvas.height = H;
  const ctx = kanvas.getContext('2d')!;
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: format === 'mp4' ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(),
    target,
  });
  const sumberVideo = new m.CanvasSource(kanvas, {
    codec: format === 'mp4' ? 'avc' : 'vp9', bitrate: 1_200_000,
  });
  output.addVideoTrack(sumberVideo);
  const bisaAudio = format === 'mp4' ? probe.aac : probe.opus;
  let sumberAudio: any = null;
  if (bisaAudio) {
    sumberAudio = new m.AudioBufferSource({
      codec: format === 'mp4' ? 'aac' : 'opus', bitrate: 96_000,
    });
    output.addAudioTrack(sumberAudio);
  }
  await output.start();
  const gambar = (t: number) => {
    const langit = ctx.createLinearGradient(0, 0, 0, H);
    langit.addColorStop(0, '#312e81');
    langit.addColorStop(0.55, '#7c3aed');
    langit.addColorStop(1, '#db2777');
    ctx.fillStyle = langit;
    ctx.fillRect(0, 0, W, H);
    // matahari bergerak melengkung
    const sx = 60 + (t / DURASI) * (W - 120);
    const sy = 250 - Math.sin((t / DURASI) * Math.PI) * 170;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    // bukit
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      ctx.lineTo(x, 300 - Math.sin(x / 90 + 1) * 26);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = '#1e1b4b';
    ctx.fill();
    // bola memantul
    const bx = 80 + ((t * 90) % (W - 160));
    const by = 300 - Math.abs(Math.sin(t * 3.2)) * 110;
    ctx.beginPath();
    ctx.arc(bx, by, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#f472b6';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(locale === 'en' ? `Sample video · ${t.toFixed(1)} s` : `Contoh video · ${t.toFixed(1)} dtk`, 24, 48);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(locale === 'en' ? 'generated locally in your browser' : 'digenerate lokal di browser-mu', 24, 76);
  };
  const totalBingkai = FPS * DURASI;
  for (let i = 0; i < totalBingkai; i++) {
    gambar(i / FPS);
    await sumberVideo.add(i / FPS, 1 / FPS);
  }
  sumberVideo.close();
  if (sumberAudio) {
    const sr = 48000;
    const buf = new AudioBuffer({ length: sr * DURASI, numberOfChannels: 1, sampleRate: sr });
    const data = buf.getChannelData(0);
    const nada = [261.63, 329.63, 392, 523.25, 392, 329.63, 293.66, 261.63];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const f = nada[Math.floor(t) % nada.length];
      const amplop = Math.min(1, (t % 1) * 12) * Math.min(1, (1 - (t % 1)) * 6);
      data[i] = Math.sin(2 * Math.PI * f * t) * 0.22 * amplop;
    }
    await sumberAudio.add(buf);
    sumberAudio.close();
  }
  await output.finalize();
  const buf: ArrayBuffer | null = target.buffer;
  if (!buf) return null;
  return new File([buf], `${locale === 'en' ? 'sample-video' : 'contoh-video'}.${format}`,
    { type: format === 'mp4' ? 'video/mp4' : 'video/webm' });
}

// ---------- TAM-13: video-ke-gif + video-ke-mp3 ----------

export interface ProbeAudio {
  /** Encoder MP3 bawaan browser (WebCodecs) ada. Bila
   *  tidak, MP3 memakai LAME lazy (mp3-engine.ts) —
   *  probe ini WAJIB jalan sebelum registrasi LAME. */
  mp3Native: boolean;
  opus: boolean;
  wav: boolean;
}

export async function probeAudioKeluaran(): Promise<ProbeAudio> {
  const m = await mb();
  const aman = async (fn: () => Promise<boolean>) => {
    try { return await fn(); } catch { return false; }
  };
  const [mp3Native, opus, wav] = await Promise.all([
    aman(() => m.canEncodeAudio('mp3', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
    aman(() => m.canEncodeAudio('opus', { numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 })),
    aman(() => m.canEncodeAudio('pcm-s16', { numberOfChannels: 2, sampleRate: 48000 })),
  ]);
  return { mp3Native, opus, wav };
}

export interface InfoAudio {
  durasi: number;
  adaVideo: boolean;
  lebar: number;
  tinggi: number;
  codecVideo: string | null;
  codecAudio: string | null;
  sampleRate: number;
  kanal: number;
  bisaDecodeAudio: boolean;
  bisaDecodeVideo: boolean;
}

/** Buka berkas untuk ekstrak audio. Berkas tanpa trek
 *  audio ditolak dengan pesan jelas (spec §5.7.5). */
export async function periksaAudio(file: Blob): Promise<InfoAudio> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const trekAudio = await input.getPrimaryAudioTrack();
    if (!trekAudio) {
      throw new Error('Berkas ini tidak punya trek audio yang dikenali — '
        + 'tidak ada suara yang bisa diambil. Periksa berkasnya, atau pakai '
        + 'Inspektur Metadata Media untuk melihat isi treknya.');
    }
    const trekVideo = await input.getPrimaryVideoTrack();
    const [durasi, codecAudio, sampleRate, kanal, bisaDecodeAudio,
      lebar, tinggi, codecVideo, bisaDecodeVideo] = await Promise.all([
      input.computeDuration(),
      trekAudio.getCodec(),
      trekAudio.getSampleRate(),
      trekAudio.getNumberOfChannels(),
      trekAudio.canDecode(),
      trekVideo ? trekVideo.getDisplayWidth() : Promise.resolve(0),
      trekVideo ? trekVideo.getDisplayHeight() : Promise.resolve(0),
      trekVideo ? trekVideo.getCodec() : Promise.resolve(null),
      trekVideo ? trekVideo.canDecode() : Promise.resolve(false),
    ]);
    return {
      durasi, adaVideo: Boolean(trekVideo), lebar, tinggi,
      codecVideo, codecAudio, sampleRate, kanal,
      bisaDecodeAudio, bisaDecodeVideo,
    };
  } finally {
    input.dispose?.();
  }
}

/** Peaks waveform dari dekode streaming (PCM utuh tidak
 *  ditampung). null bila codec audio tak terdecode. */
export async function waveformPeaks(
  file: Blob, durasi: number, buckets = 720,
  onProgress?: (fraksi: number) => void,
): Promise<number[] | null> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  try {
    const trek = await input.getPrimaryAudioTrack();
    if (!trek || !(await trek.canDecode())) return null;
    const sink = new m.AudioBufferSink(trek);
    const akumulator = buatAkumulatorPeaks(durasi, buckets);
    for await (const wrapped of sink.buffers()) {
      const buf = wrapped.buffer as AudioBuffer;
      const kanal = Array.from({ length: buf.numberOfChannels },
        (_, i) => buf.getChannelData(i));
      akumulator.tambah(wrapped.timestamp, kanal, buf.sampleRate);
      onProgress?.(Math.min(1, (wrapped.timestamp + buf.duration) / Math.max(0.001, durasi)));
    }
    return akumulator.hasil();
  } catch {
    return null;
  } finally {
    input.dispose?.();
  }
}

export interface HasilBingkaiGif {
  bingkai: ImageData[];
  lebar: number;
  tinggi: number;
}

/** Ambil bingkai rentang pada fps + lebar terpilih via
 *  CanvasSink (dekode WebCodecs). Batal lewat token:
 *  pemanggil membalik `token.batal`; hasil parsial
 *  dibuang dengan melempar 'Dibatalkan pengguna.'. */
export async function ambilBingkaiGif(o: {
  file: Blob; awal: number; akhir: number; fps: number;
  lebarSumber: number; tinggiSumber: number; chipLebar: number;
  onProgress?: (fraksi: number) => void;
  token?: { batal: boolean };
}): Promise<HasilBingkaiGif> {
  const m = await mb();
  const { lebar, tinggi } = dimensiGifVideo(o.lebarSumber, o.tinggiSumber, o.chipLebar);
  const input = new m.Input({ source: new m.BlobSource(o.file), formats: m.ALL_FORMATS });
  try {
    const trek = await input.getPrimaryVideoTrack();
    if (!trek) throw new Error('Berkas ini tidak punya trek video yang dikenali.');
    if (!(await trek.canDecode())) {
      const codec = await trek.getCodec();
      throw new Error(`Codec video ${labelCodec(codec)} tidak dapat didecode browser ini, `
        + 'jadi bingkai GIF tidak bisa diambil. Coba browser lain di perangkat yang sama, '
        + 'atau konversi dulu codec videonya.');
    }
    const sink = new m.CanvasSink(trek, { width: lebar, height: tinggi, fit: 'fill' });
    const waktu = waktuBingkaiGif(o.awal, o.akhir - o.awal, o.fps);
    const bingkai: ImageData[] = [];
    let i = 0;
    for await (const wrapped of sink.canvasesAtTimestamps(waktu)) {
      if (o.token?.batal) throw new Error('Dibatalkan pengguna.');
      const kanvas = wrapped?.canvas as HTMLCanvasElement | OffscreenCanvas | undefined;
      if (!kanvas) throw new Error(`Bingkai pada ${waktu[i].toFixed(2)} detik gagal didecode.`);
      const salin = document.createElement('canvas');
      salin.width = lebar; salin.height = tinggi;
      const ctx = salin.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(kanvas as HTMLCanvasElement, 0, 0, lebar, tinggi);
      bingkai.push(ctx.getImageData(0, 0, lebar, tinggi));
      i++;
      o.onProgress?.(i / waktu.length);
    }
    if (!bingkai.length) throw new Error('Tidak ada bingkai yang berhasil diambil dari rentang ini.');
    return { bingkai, lebar, tinggi };
  } finally {
    input.dispose?.();
  }
}

const FORMAT_AUDIO: Record<FormatAudio, {
  codec: string; mime: string; ekstensi: string;
}> = {
  mp3: { codec: 'mp3', mime: 'audio/mpeg', ekstensi: 'mp3' },
  wav: { codec: 'pcm-s16', mime: 'audio/wav', ekstensi: 'wav' },
  opus: { codec: 'opus', mime: 'audio/ogg', ekstensi: 'opus' },
};

/** Ekstrak trek audio: encode ulang presisi (MP3/WAV/
 *  Opus) atau salin paket apa adanya bila codec sumber
 *  cocok. Untuk MP3 tanpa encoder native, pemanggil
 *  WAJIB mendaftarkan LAME (mp3-engine.ts) lebih dulu. */
export async function ekstrakAudio(o: {
  file: Blob; format: FormatAudio; mode: 'salin' | 'encode';
  bitrateKbps: number; trim?: { awal: number; akhir: number };
  onProgress?: (fraksi: number) => void;
  onMulai?: (batal: () => void) => void;
}): Promise<HasilKonversi> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(o.file), formats: m.ALL_FORMATS });
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: o.format === 'mp3' ? new m.Mp3OutputFormat()
      : o.format === 'wav' ? new m.WavOutputFormat()
        : new m.OggOutputFormat(),
    target,
  });
  const conversion = await m.Conversion.init({
    input, output, tracks: 'primary', showWarnings: false,
    trim: o.trim ? { start: o.trim.awal, end: o.trim.akhir } : undefined,
    copy: o.mode === 'salin' ? { mode: 'forced', boundaryPolicy: 'expand' } : false,
    video: { discard: true },
    audio: o.mode === 'salin' ? {} : {
      codec: FORMAT_AUDIO[o.format].codec,
      bitrate: o.format === 'wav' ? undefined : o.bitrateKbps * 1000,
      forceTranscode: true,
    },
  });
  const dibuang: string[] = conversion.discardedTracks
    .filter((d: any) => d.reason !== 'discarded_by_user')
    .map((d: any) => {
      const jenis = d.track.type === 'video' ? 'Trek video' : 'Trek audio';
      return `${jenis} dibuang: ${ALASAN_BUANG[d.reason] ?? d.reason}.`;
    });
  const audioDibuang = conversion.discardedTracks
    .some((d: any) => d.track.type === 'audio');
  if (!conversion.isValid || audioDibuang) {
    input.dispose?.();
    const sebab = dibuang.join(' ') || 'Ekstraksi tidak valid untuk berkas ini.';
    throw new Error(o.mode === 'salin'
      ? `${sebab} Coba mode encode ulang.`
      : sebab);
  }
  if (o.onProgress) {
    conversion.onProgress = (fraksi: number) => o.onProgress!(fraksi);
  }
  o.onMulai?.(() => { void conversion.cancel(); });
  try {
    await conversion.execute();
  } catch (e: any) {
    if (e?.name === 'ConversionCanceledError' || /cancel/i.test(String(e?.message))) {
      throw new Error('Dibatalkan pengguna.');
    }
    throw new Error(`Ekstraksi gagal: ${e?.message ?? String(e)}`);
  } finally {
    input.dispose?.();
  }
  const buf: ArrayBuffer | null = target.buffer;
  if (!buf || buf.byteLength === 0) {
    throw new Error('Ekstraksi tidak menghasilkan berkas.');
  }
  return { blob: new Blob([buf], { type: FORMAT_AUDIO[o.format].mime }), dibuang };
}

export { labelCodec };

// ---------- Wave C2: video-crop-mute-rotate ----------

export interface OpsiTransformasi {
  file: Blob;
  format: FormatKeluaran;
  /** Rotasi searah jarum jam, diterapkan sebelum crop (semantik mediabunny). */
  rotasi: 0 | 90 | 180 | 270;
  /** Persegi crop dalam piksel bingkai sesudah rotasi; null = penuh. */
  crop: { left: number; top: number; width: number; height: number } | null;
  /** Dimensi keluaran akhir (genap). */
  lebar: number;
  tinggi: number;
  bitrateBps: number;
  /** 0 = bisu (trek audio dibuang), 1 = volume asli, >1 diperkeras. */
  volume: number;
  adaAudio: boolean;
  onProgress?: (fraksi: number) => void;
  onMulai?: (batal: () => void) => void;
}

/**
 * Crop + putar + skala + mute/volume dalam satu re-encode mediabunny
 * (BUKAN realtime MediaRecorder: WebCodecs meng-encode secepat
 * perangkat mampu, format MP4/WebM sesuai probe). Volume != 1 memakai
 * callback process audio (skala sampel, dijepit -1..1); bila jalur
 * gain gagal, pemanggil dapat mencoba ulang volume 1 dan melabelinya.
 */
export async function konversiTransformasi(o: OpsiTransformasi): Promise<HasilKonversi> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(o.file), formats: m.ALL_FORMATS });
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: o.format === 'mp4' ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(),
    target,
  });
  const codecVideo = o.format === 'mp4' ? 'avc' : 'vp9';
  const codecAudio = o.format === 'mp4' ? 'aac' : 'opus';
  const gain = o.volume;
  const conversion = await m.Conversion.init({
    input, output, tracks: 'primary', showWarnings: false,
    video: {
      codec: codecVideo,
      rotate: o.rotasi === 0 ? undefined : o.rotasi,
      crop: o.crop ?? undefined,
      width: o.lebar, height: o.tinggi, fit: 'fill',
      bitrate: o.bitrateBps,
      forceTranscode: true,
      // Rotasi dibakar ke bingkai, bukan metadata, agar semua
      // pemutar (termasuk yang mengabaikan metadata) benar.
      allowTransformationMetadata: false,
    },
    audio: (!o.adaAudio || gain === 0)
      ? { discard: true }
      : {
        codec: codecAudio, bitrate: 128_000, forceTranscode: true,
        ...(gain !== 1 ? {
          process: (sample: any) => {
            const buf: AudioBuffer = sample.toAudioBuffer();
            for (let ch = 0; ch < buf.numberOfChannels; ch++) {
              const data = buf.getChannelData(ch);
              for (let i = 0; i < data.length; i++) {
                data[i] = Math.max(-1, Math.min(1, data[i] * gain));
              }
            }
            return m.AudioSample.fromAudioBuffer(buf, sample.timestamp);
          },
        } : {}),
      },
  });
  const dibuang: string[] = conversion.discardedTracks
    .filter((d: any) => d.reason !== 'discarded_by_user')
    .map((d: any) => {
      const jenis = d.track.type === 'video' ? 'Trek video' : 'Trek audio';
      return `${jenis} dibuang: ${ALASAN_BUANG[d.reason] ?? d.reason}.`;
    });
  const videoDibuang = conversion.discardedTracks
    .some((d: any) => d.track.type === 'video');
  if (!conversion.isValid || videoDibuang) {
    input.dispose?.();
    throw new Error(dibuang.join(' ')
      || 'Transformasi tidak valid untuk berkas ini (codec sumber mungkin tak terdecode browser ini).');
  }
  if (o.onProgress) {
    conversion.onProgress = (fraksi: number) => o.onProgress!(fraksi);
  }
  o.onMulai?.(() => { void conversion.cancel(); });
  try {
    await conversion.execute();
  } catch (e: any) {
    if (e?.name === 'ConversionCanceledError' || /cancel/i.test(String(e?.message))) {
      throw new Error('Dibatalkan pengguna.');
    }
    throw new Error(`Transformasi gagal: ${e?.message ?? String(e)}`);
  } finally {
    input.dispose?.();
  }
  const buf: ArrayBuffer | null = target.buffer;
  if (!buf || buf.byteLength === 0) {
    throw new Error('Transformasi tidak menghasilkan berkas.');
  }
  return {
    blob: new Blob([buf], { type: o.format === 'mp4' ? 'video/mp4' : 'video/webm' }),
    dibuang,
  };
}

// ---------- Wave E: video-suite-lanjutan ----------

export interface OpsiSuite {
  file: Blob;
  format: FormatKeluaran;
  /** Faktor kecepatan 0,25..4 (1 = normal). */
  kecepatan: number;
  /** true: pitch dipertahankan (audio di-time-stretch dulu oleh
   *  pemanggil dan diserahkan lewat audioStretch); false: pitch
   *  ikut berubah (resample implisit lewat timestamp). */
  pitchDipertahankan: boolean;
  audioStretch?: { channels: Float32Array[]; sampleRate: number } | null;
  lebar: number;
  tinggi: number;
  bitrateBps: number;
  adaAudio: boolean;
  onProgress?: (fraksi: number) => void;
  onMulai?: (batal: () => void) => void;
}

/**
 * Kecepatan + resize + konversi format dalam satu re-encode.
 * Video: timestamp/durasi tiap bingkai diskalakan 1/kecepatan.
 * Audio pitch-dipertahankan: sampel diganti irisan buffer hasil
 * time-stretch (soundtouch, disiapkan pemanggil) dengan timestamp
 * diskalakan. Audio pitch-ikut: timestamp diskalakan, durasi
 * sampel ikut diskalakan lewat sampleRate keluaran yang digeser
 * (resample) — nada naik/turun mengikuti kecepatan.
 */
export async function konversiSuite(o: OpsiSuite): Promise<HasilKonversi> {
  const m = await mb();
  const input = new m.Input({ source: new m.BlobSource(o.file), formats: m.ALL_FORMATS });
  const target = new m.BufferTarget();
  const output = new m.Output({
    format: o.format === 'mp4' ? new m.Mp4OutputFormat() : new m.WebMOutputFormat(),
    target,
  });
  const k = o.kecepatan;
  let kursorAudio = 0;
  const conversion = await m.Conversion.init({
    input, output, tracks: 'primary', showWarnings: false,
    video: {
      codec: o.format === 'mp4' ? 'avc' : 'vp9',
      width: o.lebar, height: o.tinggi, fit: 'fill',
      bitrate: o.bitrateBps, forceTranscode: true,
      ...(k !== 1 ? {
        process: (sample: any) => {
          sample.setTimestamp(sample.timestamp / k);
          sample.setDuration(sample.duration / k);
          return sample;
        },
      } : {}),
    },
    audio: !o.adaAudio ? { discard: true } : {
      codec: o.format === 'mp4' ? 'aac' : 'opus',
      bitrate: 128_000, forceTranscode: true,
      ...(k !== 1 && o.pitchDipertahankan && o.audioStretch ? {
        process: (sample: any) => {
          const stretch = o.audioStretch!;
          const jumlahFrame = Math.max(1, Math.round(sample.numberOfFrames / k));
          const buf = new AudioBuffer({
            length: jumlahFrame,
            numberOfChannels: stretch.channels.length,
            sampleRate: stretch.sampleRate,
          });
          for (let ch = 0; ch < stretch.channels.length; ch++) {
            const sumber = stretch.channels[ch];
            const tujuan = buf.getChannelData(ch);
            for (let i = 0; i < jumlahFrame; i++) {
              tujuan[i] = sumber[kursorAudio + i] ?? 0;
            }
          }
          kursorAudio += jumlahFrame;
          return m.AudioSample.fromAudioBuffer(buf, sample.timestamp / k);
        },
      } : k !== 1 ? {
        // Pitch ikut berubah: deklarasikan sampleRate digeser
        // sehingga encoder memutar sampel lebih cepat/lambat.
        process: (sample: any) => {
          const buf: AudioBuffer = sample.toAudioBuffer();
          const hasil = new AudioBuffer({
            length: buf.length,
            numberOfChannels: buf.numberOfChannels,
            sampleRate: Math.round(buf.sampleRate * k),
          });
          for (let ch = 0; ch < buf.numberOfChannels; ch++) {
            hasil.copyToChannel(buf.getChannelData(ch), ch);
          }
          return m.AudioSample.fromAudioBuffer(hasil, sample.timestamp / k);
        },
      } : {}),
    },
  });
  const dibuang: string[] = conversion.discardedTracks
    .filter((d: any) => d.reason !== 'discarded_by_user')
    .map((d: any) => `Trek ${d.track.type === 'video' ? 'video' : 'audio'} dibuang: ${ALASAN_BUANG[d.reason] ?? d.reason}.`);
  if (!conversion.isValid || conversion.discardedTracks.some((d: any) => d.track.type === 'video')) {
    input.dispose?.();
    throw new Error(dibuang.join(' ') || 'Konversi tidak valid untuk berkas ini.');
  }
  if (o.onProgress) conversion.onProgress = (f: number) => o.onProgress!(f);
  o.onMulai?.(() => { void conversion.cancel(); });
  try {
    await conversion.execute();
  } catch (e: any) {
    if (e?.name === 'ConversionCanceledError' || /cancel/i.test(String(e?.message))) {
      throw new Error('Dibatalkan pengguna.');
    }
    throw new Error(`Konversi gagal: ${e?.message ?? String(e)}`);
  } finally {
    input.dispose?.();
  }
  const buf: ArrayBuffer | null = target.buffer;
  if (!buf || buf.byteLength === 0) throw new Error('Konversi tidak menghasilkan berkas.');
  return {
    blob: new Blob([buf], { type: o.format === 'mp4' ? 'video/mp4' : 'video/webm' }),
    dibuang,
  };
}
