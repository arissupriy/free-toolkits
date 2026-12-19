// export.ts — ekspor WAV/MP3/WebCodecs (delta 11-06/11-12).
// mediabunny API dipakai (dari dist/mediabunny.d.ts 1.66.6):
// Output({format, target: BufferTarget}), EncodedAudioPacketSource(codec),
// output.addAudioTrack(source), EncodedPacket.fromEncodedChunk(chunk, meta?),
// source.add(packet, meta), output.start()/finalize(), target.buffer.
import { encodeWav, resampleChannels } from './wav.ts';
import type { AudioBufferLike } from './decode.ts';

export class WebCodecsExportError extends Error { constructor(m: string){ super(m); this.name='WebCodecsExportError'; } }

export function bufferToWavBlob(
  buffer: AudioBufferLike,
  opts: { bitDepth?: 8 | 16 | 24; sampleRate?: number } = {},
): Blob {
  let channels: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) channels.push(buffer.getChannelData(c));
  const sampleRate = opts.sampleRate && opts.sampleRate > 0
    ? opts.sampleRate : buffer.sampleRate;
  channels = resampleChannels(channels, buffer.sampleRate, sampleRate);
  return new Blob([encodeWav({
    channels, sampleRate, bitDepth: opts.bitDepth ?? 16,
  })], { type: 'audio/wav' });
}
function floatToInt16(v: number): number { const c = Math.max(-1, Math.min(1, v)); return c < 0 ? Math.round(c*32768) : Math.round(c*32767); }

export async function encodeMp3(buffer: AudioBufferLike, opts: { bitrateKbps?: number } = {}): Promise<Blob> {
  const bitrate = opts.bitrateKbps ?? 192;
  // lamejs 1.2.1: entri CJS-nya RUSAK di bundel apa pun (terbukti di
  // Node murni juga): Lame.js/Encoder.js merujuk variabel bebas
  // (MPEGMode, Lame, …) yang hanya terikat di dalam berkas gabungan
  // resmi lame.all.js (satu scope fungsi). Jadi jalur yang bekerja =
  // muat lame.all.js sebagai skrip klasik malas (?url, bukan bundel
  // modul) lalu pakai window.lamejs.Mp3Encoder.
  const g = globalThis as any;
  if (!g.lamejs?.Mp3Encoder) {
    // @ts-ignore ?url asset
    const urlMod: any = await import('lamejs/lame.all.js?url');
    const url: string = urlMod.default ?? urlMod;
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url; s.onload = () => resolve(); s.onerror = () => reject(new Error('Gagal memuat encoder MP3 (lamejs).'));
      document.head.appendChild(s);
    });
  }
  const Mp3Encoder = g.lamejs?.Mp3Encoder;
  if (!Mp3Encoder) throw new Error('lamejs Mp3Encoder tidak tersedia sesudah memuat lame.all.js.');
  const ch = Math.min(2, buffer.numberOfChannels);
  const enc = new Mp3Encoder(ch, buffer.sampleRate, bitrate);
  const left = buffer.getChannelData(0);
  const right = ch > 1 ? buffer.getChannelData(1) : left;
  const parts: Uint8Array[] = [];
  const BLOCK = 1152;
  for (let i = 0; i < left.length; i += BLOCK) {
    const n = Math.min(BLOCK, left.length - i);
    const l = new Int16Array(n); const r = new Int16Array(n);
    for (let j = 0; j < n; j++) { l[j] = floatToInt16(left[i+j]); r[j] = floatToInt16(right[i+j]); }
    const data = ch > 1 ? enc.encodeBuffer(l, r) : enc.encodeBuffer(l);
    if (data.length) parts.push(new Uint8Array(data));
  }
  const end = enc.flush();
  if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts as BlobPart[], { type: 'audio/mpeg' });
}

export interface WebCodecsOption { id: 'opus'|'aac'; codec: string; label: string; extension: string; }

export async function probeWebCodecsExport(
  info: { sampleRate: number; numberOfChannels: number },
  audioEncoderCtor: any = (globalThis as any).AudioEncoder,
): Promise<WebCodecsOption[]> {
  if (!audioEncoderCtor || typeof audioEncoderCtor.isConfigSupported !== 'function') return [];
  const candidates: WebCodecsOption[] = [
    { id: 'opus', codec: 'opus', label: 'Opus (WebCodecs)', extension: 'webm' },
    { id: 'aac', codec: 'mp4a.40.2', label: 'AAC (WebCodecs)', extension: 'm4a' },
  ];
  const out: WebCodecsOption[] = [];
  for (const cand of candidates) {
    try {
      const res = await audioEncoderCtor.isConfigSupported({ codec: cand.codec, sampleRate: info.sampleRate, numberOfChannels: info.numberOfChannels, bitrate: 128000 });
      if (res?.supported) out.push(cand);
    } catch { /* not supported */ }
  }
  return out;
}

export async function encodeWebCodecs(buffer: AudioBufferLike, config: WebCodecsOption & { sampleRate?: number; numberOfChannels?: number }): Promise<Blob> {
  try {
    const Ctor: any = (globalThis as any).AudioEncoder;
    if (!Ctor) throw new WebCodecsExportError('AudioEncoder tidak tersedia di browser ini.');
    const mb: any = await import('mediabunny');
    const isAac = config.id === 'aac';
    const format = isAac ? new mb.Mp4OutputFormat() : new mb.WebMOutputFormat();
    const target = new mb.BufferTarget();
    const output = new mb.Output({ format, target });
    const mbCodec = isAac ? 'aac' : 'opus';
    const source = new mb.EncodedAudioPacketSource(mbCodec);
    output.addAudioTrack(source);
    await output.start();
    let firstMeta: any = undefined;
    const pending: Promise<void>[] = [];
    const encoder = new Ctor({
      output: (chunk: any, meta: any) => {
        if (!firstMeta && meta) firstMeta = meta;
        const packet = mb.EncodedPacket.fromEncodedChunk(chunk);
        pending.push(source.add(packet, firstMeta === meta || pending.length===0 ? meta : undefined));
        // simplify: pass meta only first time handled by mediabunny requiring first call meta
      },
      error: (e: any) => { throw new WebCodecsExportError(String(e?.message ?? e)); },
    });
    encoder.configure({ codec: config.codec, sampleRate: buffer.sampleRate, numberOfChannels: buffer.numberOfChannels, bitrate: 128000 });
    const frameSize = 1024;
    const total = buffer.length;
    for (let offset = 0; offset < total; offset += frameSize) {
      const n = Math.min(frameSize, total - offset);
      const dataSize = n * buffer.numberOfChannels * 4;
      const data = new ArrayBuffer(dataSize);
      const view = new DataView(data);
      // planar f32: channel planes sequential
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const chData = buffer.getChannelData(c);
        for (let i = 0; i < n; i++) view.setFloat32((c*n + i)*4, chData[offset+i], true);
      }
      const audioData = new (globalThis as any).AudioData({
        format: 'f32-planar', sampleRate: buffer.sampleRate, numberOfFrames: n, numberOfChannels: buffer.numberOfChannels,
        timestamp: Math.round((offset / buffer.sampleRate) * 1e6), data,
      });
      encoder.encode(audioData);
      audioData.close();
      while (encoder.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 5));
    }
    await encoder.flush();
    encoder.close();
    await Promise.all(pending);
    await output.finalize();
    const buf: ArrayBuffer = target.buffer;
    if (!buf) throw new WebCodecsExportError('Muxer tidak menghasilkan berkas.');
    return new Blob([buf], { type: isAac ? 'audio/mp4' : 'audio/webm' });
  } catch (e) {
    if (e instanceof WebCodecsExportError) throw e;
    throw new WebCodecsExportError(`Ekspor WebCodecs gagal: ${(e as Error)?.message ?? String(e)}`);
  }
}
