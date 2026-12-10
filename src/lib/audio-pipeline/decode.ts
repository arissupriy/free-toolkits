// decode.ts — lapisan browser decode bercap (delta 11-13/11-15).
import { checkDecodeCaps, AUDIO_MAX_DECODE_SECONDS, estimatePcmBytes } from './caps.ts';

export interface AudioBufferLike { duration: number; sampleRate: number; numberOfChannels: number; length: number; getChannelData(c: number): Float32Array; }

export async function decodeWithCaps<T extends AudioBufferLike>(fileSizeBytes: number, decodeFn: () => Promise<T>): Promise<T> {
  const cap = checkDecodeCaps(fileSizeBytes);
  if (!cap.ok) throw new Error(cap.reason);
  const buf = await decodeFn();
  if (buf.duration > AUDIO_MAX_DECODE_SECONDS) {
    const pcm = estimatePcmBytes(buf.sampleRate, buf.numberOfChannels, buf.duration);
    throw new Error(`Durasi audio ${(buf.duration/60).toFixed(1).replace('.',',')} menit melebihi batas ${AUDIO_MAX_DECODE_SECONDS/60} menit untuk tool ini. Audio terdecode menjadi PCM float32 di memori (≈ ${(pcm/1024/1024).toFixed(1).replace('.',',')} MB) — potong berkasnya terlebih dahulu.`);
  }
  return buf;
}

let sharedCtx: OfflineAudioContext | null = null;
export async function decodeFile(file: File | Blob, ctx?: BaseAudioContext): Promise<AudioBuffer> {
  const decodeFn = async () => {
    const ab = await file.arrayBuffer();
    const c: BaseAudioContext = ctx ?? (sharedCtx ??= new OfflineAudioContext(1, 1, 44100));
    // decodeAudioData detaches ab; use slice copy not needed since fresh
    return c.decodeAudioData(ab);
  };
  return decodeWithCaps(file.size, decodeFn);
}
