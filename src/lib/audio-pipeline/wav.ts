// wav.ts — encoder WAV tulisan tangan (F22): header RIFF 44 byte +
// PCM 16-bit interleave. Murni, difixture byte-per-byte. Nol library.

export interface WavInput {
  /** Channel data float32 (sampel dalam rentang [-1, 1]; di luar itu dijepit). */
  channels: Float32Array[];
  sampleRate: number;
  /** Kedalaman bit PCM: 8 (unsigned), 16 (bawaan), 24. */
  bitDepth?: 8 | 16 | 24;
}

/** Resample linear antar sample rate (Wave F): cukup untuk konversi
 *  eksplisit; bukan resampler kualitas studio — dinyatakan di UI. */
export function resampleChannels(
  channels: Float32Array[], dariRate: number, keRate: number,
): Float32Array[] {
  if (!dariRate || !keRate || dariRate === keRate) return channels;
  const rasio = keRate / dariRate;
  return channels.map((ch) => {
    const panjang = Math.max(1, Math.round(ch.length * rasio));
    const out = new Float32Array(panjang);
    for (let i = 0; i < panjang; i++) {
      const pos = i / rasio;
      const bawah = Math.floor(pos);
      const atas = Math.min(ch.length - 1, bawah + 1);
      const fraksi = pos - bawah;
      out[i] = ch[bawah] * (1 - fraksi) + ch[atas] * fraksi;
    }
    return out;
  });
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

/**
 * Encode channel data menjadi berkas WAV PCM16 lengkap (ArrayBuffer).
 * Panjang hasil = 44 + frame × channel × 2 byte. Sampel dijepit ke
 * [-1, 1] sebelum kuantisasi (nilai tepat -1 → -32768, +1 → 32767).
 */
export function encodeWav({ channels, sampleRate, bitDepth = 16 }: WavInput): ArrayBuffer {
  if (channels.length === 0) throw new Error('encodeWav: minimal satu channel.');
  const frames = channels[0].length;
  for (const ch of channels) {
    if (ch.length !== frames) throw new Error('encodeWav: semua channel harus sama panjang.');
  }
  const numChannels = channels.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataBytes = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // ukuran subchunk fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < numChannels; c++) {
      const clamped = Math.min(1, Math.max(-1, channels[c][f]));
      if (bitDepth === 8) {
        view.setUint8(offset, Math.round((clamped + 1) * 127.5));
      } else if (bitDepth === 24) {
        const v = clamped < 0 ? Math.round(clamped * 8388608) : Math.round(clamped * 8388607);
        view.setUint8(offset, v & 0xff);
        view.setUint8(offset + 1, (v >> 8) & 0xff);
        view.setUint8(offset + 2, (v >> 16) & 0xff);
      } else {
        view.setInt16(offset, clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767), true);
      }
      offset += bytesPerSample;
    }
  }
  return buffer;
}
