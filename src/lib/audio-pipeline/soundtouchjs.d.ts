// Deklarasi tipe subset soundtouchjs 0.3.0 yang dipakai stretch.ts
// (paket tidak membawa tipe; permukaan API di bawah dibaca dari
// node_modules/soundtouchjs/dist/soundtouch.js yang sebenarnya).
declare module 'soundtouchjs' {
  export class SoundTouch {
    constructor();
    tempo: number;
    pitch: number;
    pitchSemitones: number;
    rate: number;
    stretch: {
      setParameters(sampleRate: number, sequenceMs: number, seekWindowMs: number, overlapMs: number): void;
    };
  }
  export interface SoundTouchSource {
    extract(target: Float32Array, numFrames: number, position: number): number;
  }
  export class SimpleFilter {
    constructor(source: SoundTouchSource, pipe: SoundTouch);
    extract(target: Float32Array, numFrames: number): number;
  }
}
