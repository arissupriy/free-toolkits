// wav.ts — encoder WAV tulisan tangan (F22): header RIFF 44 byte +
// PCM 16-bit interleave. Murni, difixture byte-per-byte. Nol library.

export interface WavInput {
  /** Channel data float32 (sampel dalam rentang [-1, 1]; di luar itu dijepit). */
  channels: Float32Array[];
  sampleRate: number;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

/**
 * Encode channel data menjadi berkas WAV PCM16 lengkap (ArrayBuffer).
 * Panjang hasil = 44 + frame × channel × 2 byte. Sampel dijepit ke
 * [-1, 1] sebelum kuantisasi (nilai tepat -1 → -32768, +1 → 32767).
 */
export function encodeWav({ channels, sampleRate }: WavInput): ArrayBuffer {
  if (channels.length === 0) throw new Error('encodeWav: minimal satu channel.');
  const frames = channels[0].length;
  for (const ch of channels) {
    if (ch.length !== frames) throw new Error('encodeWav: semua channel harus sama panjang.');
  }
  const numChannels = channels.length;
  const bytesPerSample = 2;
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
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < numChannels; c++) {
      const clamped = Math.min(1, Math.max(-1, channels[c][f]));
      view.setInt16(offset, clamped < 0 ? Math.round(clamped * 32768) : Math.round(clamped * 32767), true);
      offset += 2;
    }
  }
  return buffer;
}
