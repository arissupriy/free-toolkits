// segment.ts — operasi rentang sampel murni atas channel data:
// salin rentang BIT-EXACT (potong murni tidak menyentuh
// OfflineAudioContext) + ramp fade linear per tepi.

/**
 * Salin rentang [startFrame, endFrame) dari setiap channel — hasil
 * adalah Float32Array baru yang bit-exact sama dengan sumber pada
 * rentang itu (slice TypedArray menyalin bit per bit).
 */
export function copySegment(
  channels: Float32Array[],
  startFrame: number,
  endFrame: number,
): Float32Array[] {
  return channels.map((ch) => ch.slice(startFrame, endFrame));
}

/**
 * Terapkan fade linear per tepi. PILIHAN TERCATAT: fungsi ini
 * mengembalikan SALINAN (input tidak diubah) agar pemanggil dapat
 * mempertahankan buffer asli untuk audisi A/B; ramp: sampel ke-i
 * pada fade-in dikali i/fadeInFrames, sampel pada fade-out dikali
 * (frames-1-i)/fadeOutFrames — monoton naik/turun secara linear.
 * Panjang fade dijepit ke panjang buffer.
 */
export function applyFades(
  channels: Float32Array[],
  fadeInFrames: number,
  fadeOutFrames: number,
): Float32Array[] {
  return channels.map((ch) => {
    const out = ch.slice();
    const frames = out.length;
    const fi = Math.min(Math.max(0, Math.floor(fadeInFrames)), frames);
    const fo = Math.min(Math.max(0, Math.floor(fadeOutFrames)), frames);
    for (let i = 0; i < fi; i++) out[i] *= i / fi;
    for (let i = 0; i < fo; i++) {
      const idx = frames - 1 - i;
      out[idx] *= i / fo;
    }
    return out;
  });
}
