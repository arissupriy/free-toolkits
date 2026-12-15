// Deklarasi tipe subset gifenc 1.0.3 yang dipakai
// gif.worker.ts (paket tidak membawa tipe; permukaan
// API dibaca dari src/index.js tarball + probe TAM-12:
// quantize PNN + applyPalette + GIFEncoder.writeFrame).
declare module 'gifenc' {
  export type PaletGif = number[][];
  export function quantize(
    rgba: Uint8ClampedArray | Uint8Array, maxColors: number,
    options?: { format?: string; oneBitAlpha?: boolean | number; clearAlpha?: boolean },
  ): PaletGif;
  export function applyPalette(
    rgba: Uint8ClampedArray | Uint8Array, palette: PaletGif,
    format?: string,
  ): Uint8Array;
  export interface GifEncoder {
    writeFrame(
      index: Uint8Array, width: number, height: number,
      options?: {
        palette?: PaletGif; first?: boolean; repeat?: number;
        delay?: number; transparent?: boolean; transparentIndex?: number;
        dispose?: number;
      },
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(options?: { auto?: boolean }): GifEncoder;
}
