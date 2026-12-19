// GIF Frame Extractor (Wave F quick): komposit frame GIF hasil
// decode gifuct-js menjadi frame RGBA penuh, menghormati disposal
// method (1=biarkan, 2=bersihkan area, 3=pulihkan sebelumnya).
// Delay GIF dalam satuan 10 ms di berkas; gifuct-js memberi ms.

export interface FrameMentah {
  dims: { width: number; height: number; top: number; left: number };
  delay: number; // ms
  disposalType: number;
  patch: Uint8ClampedArray; // RGBA seukuran dims
}

export interface FramePenuh {
  rgba: Uint8ClampedArray; // RGBA seukuran kanvas GIF
  delayMs: number;
}

export function kompositFrame(
  lebar: number, tinggi: number, frames: FrameMentah[],
): FramePenuh[] {
  const kanvas = new Uint8ClampedArray(lebar * tinggi * 4);
  let cadangan: Uint8ClampedArray | null = null;
  const hasil: FramePenuh[] = [];
  for (const f of frames) {
    if (f.disposalType === 3) cadangan = new Uint8ClampedArray(kanvas);
    const { width: w, height: h, top, left } = f.dims;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const si = (y * w + x) * 4;
        if (f.patch[si + 3] === 0) continue; // piksel transparan: lewati
        const dx = left + x, dy = top + y;
        if (dx < 0 || dy < 0 || dx >= lebar || dy >= tinggi) continue;
        const di = (dy * lebar + dx) * 4;
        kanvas[di] = f.patch[si];
        kanvas[di + 1] = f.patch[si + 1];
        kanvas[di + 2] = f.patch[si + 2];
        kanvas[di + 3] = f.patch[si + 3];
      }
    }
    hasil.push({ rgba: new Uint8ClampedArray(kanvas), delayMs: f.delay });
    if (f.disposalType === 2) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const dx = left + x, dy = top + y;
          if (dx < 0 || dy < 0 || dx >= lebar || dy >= tinggi) continue;
          const di = (dy * lebar + dx) * 4;
          kanvas[di + 3] = 0;
        }
      }
    } else if (f.disposalType === 3 && cadangan) {
      kanvas.set(cadangan);
    }
  }
  return hasil;
}

export function totalDurasiMs(frames: { delayMs: number }[]): number {
  return frames.reduce((a, f) => a + f.delayMs, 0);
}
