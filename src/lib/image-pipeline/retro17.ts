// RETRO-17: model murni sprite-sheet-generator. Geometri frame di sini
// adalah cermin persis worker JS image-sprite-pack (src/workers/
// image-worker.ts): strip horizontal rata atas (y=0), padding hanya di
// antara sprite, tinggi sheet = sprite tertinggi. Overlay outline +
// readout dimensi ekspor + daftar frame memakai model ini agar tidak
// pernah berbohong terhadap sheet/atlas hasil resolusi penuh — chip lama
// menampilkan dimensi pratinjau diperkecil berlabel "Sheet".
// Worker menerima padding yang sudah dijepit readOptions.

export interface SpriteFrame { name: string; x: number; y: number; w: number; h: number }
export interface SpriteGeometry {
  width: number; height: number;
  padding: number;
  frames: SpriteFrame[];
}

/** Padding antar sprite 0..64 px (chip preset 0/4/8/16 di dalam rentang;
 *  ThumbSlider memakai rentang yang sama). Negatif lama menggeser frame
 *  bertumpuk dan atlas x menurun — sekarang dijepit. */
export function clampSpritePadding(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(64, Math.max(0, Math.round(value)));
}

/** Geometri sheet persis worker: x berjalan selebar sprite + padding,
 *  tanpa padding sesudah sprite terakhir. */
export function spriteGeometry(
  sizes: Array<{ w: number; h: number }>,
  padding: number,
): SpriteGeometry {
  const p = clampSpritePadding(padding);
  if (!sizes.length) return { width: 0, height: 0, padding: p, frames: [] };
  let x = 0;
  const frames = sizes.map((s, i) => {
    const frame = { name: `sprite-${i + 1}`, x, y: 0, w: s.w, h: s.h };
    x += s.w + p;
    return frame;
  });
  return {
    width: x - p,
    height: Math.max(...sizes.map((s) => s.h)),
    padding: p,
    frames,
  };
}

/** Atlas JSON persis bentuk keluaran worker (atlas.json). */
export function spriteAtlas(frames: SpriteFrame[]): Record<string, { x: number; y: number; w: number; h: number }> {
  const atlas: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const f of frames) atlas[f.name] = { x: f.x, y: f.y, w: f.w, h: f.h };
  return atlas;
}

/** CSS sprite siap tempel: background-position negatif dari koordinat atlas. */
export function spriteCss(frames: SpriteFrame[]): string {
  return frames
    .map((f) => `.${f.name} { width: ${f.w}px; height: ${f.h}px; background-position: -${f.x}px -${f.y}px; }`)
    .join('\n');
}
