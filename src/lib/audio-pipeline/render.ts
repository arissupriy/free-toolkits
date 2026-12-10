// render.ts — render segmen offline. PILIHAN: fade diterapkan via
// segment.ts pada salinan channel (bit-predictable, tanpa
// OfflineAudioContext) — potong murni pun jalur yang sama.
import { copySegment, applyFades } from './segment.ts';
import { dbToGain } from './levels.ts';
import type { AudioBufferLike } from './decode.ts';

export class RenderToken {
  #gen = 0;
  begin(): number { return ++this.#gen; }
  invalidate(): void { this.#gen++; }
  isCurrent(n: number): boolean { return n === this.#gen; }
  get current(): number { return this.#gen; }
}

export interface SegmentParams { startSec: number; endSec: number; fadeInSec?: number; fadeOutSec?: number; }

export interface RenderedChannels { channels: Float32Array[]; sampleRate: number; duration: number; numberOfChannels: number; length: number; getChannelData(c:number): Float32Array; }

export function renderSegmentChannels(source: AudioBufferLike, p: SegmentParams): RenderedChannels {
  const sr = source.sampleRate;
  const start = Math.max(0, Math.floor(p.startSec * sr));
  const end = Math.min(source.length, Math.ceil(p.endSec * sr));
  if (end <= start) throw new Error('Rentang segmen kosong — akhir harus setelah awal.');
  const chans: Float32Array[] = [];
  for (let c = 0; c < source.numberOfChannels; c++) chans.push(source.getChannelData(c));
  let out = copySegment(chans, start, end);
  const fi = Math.round((p.fadeInSec ?? 0) * sr);
  const fo = Math.round((p.fadeOutSec ?? 0) * sr);
  if (fi > 0 || fo > 0) out = applyFades(out, fi, fo);
  return { channels: out, sampleRate: sr, duration: out[0].length / sr, numberOfChannels: out.length, length: out[0].length, getChannelData(c:number){ return out[c]; } };
}

// ── MED-3 (#144): render gain + limiter offline ─────────────────────

/**
 * Parameter limiter tool (pilihan berlabel, bukan klaim standar):
 * DynamicsCompressorNode threshold −1 dB, ratio 20, attack 0,003,
 * release 0,25, knee 0. Dipakai render offline DAN audisi A/B agar
 * yang didengar = yang diekspor.
 */
export const LIMITER_PARAMS = {
  threshold: -1,
  ratio: 20,
  attack: 0.003,
  release: 0.25,
  knee: 0,
} as const;

export function applyLimiterParams(node: DynamicsCompressorNode): void {
  node.threshold.value = LIMITER_PARAMS.threshold;
  node.ratio.value = LIMITER_PARAMS.ratio;
  node.attack.value = LIMITER_PARAMS.attack;
  node.release.value = LIMITER_PARAMS.release;
  node.knee.value = LIMITER_PARAMS.knee;
}

/** Bypass limiter tanpa memutus graf: ratio 1 = tanpa kompresi. */
export function bypassLimiter(node: DynamicsCompressorNode): void {
  node.threshold.value = 0;
  node.ratio.value = 1;
  node.knee.value = 0;
}

export interface GainParams { gainDb: number; limiter: boolean; }

/**
 * Render seluruh buffer dengan gain dB (+ limiter opsional) via
 * OfflineAudioContext: BufferSource → GainNode → [DynamicsCompressor]
 * → destination. OfflineAudioContext tidak dapat dibatalkan di tengah
 * render — pembatalan bg-jobs membuang hasil via RenderToken (delta
 * 11-15), dinyatakan apa adanya di UI.
 */
export async function renderGain(source: AudioBuffer, p: GainParams): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(source.numberOfChannels, source.length, source.sampleRate);
  const src = ctx.createBufferSource();
  src.buffer = source;
  const gain = ctx.createGain();
  gain.gain.value = dbToGain(p.gainDb);
  src.connect(gain);
  if (p.limiter) {
    const comp = ctx.createDynamicsCompressor();
    applyLimiterParams(comp);
    gain.connect(comp);
    comp.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }
  src.start();
  return ctx.startRendering();
}

// ── MED-4 (#145): mode terkait (resample) + kebijakan rentang ────────

/** Rentang kebijakan tool #145 (spec §7.8 — judgement produk berlabel,
 *  bukan batas platform). Konstanta hidup di render.ts, BUKAN di
 *  stretch.ts, agar renderResample dapat memvalidasi tanpa menarik
 *  soundtouchjs ke chunk #143/#144 (keduanya mengimpor render.ts);
 *  stretch.ts mengimpor + mengekspor ulang konstanta ini. */
export const SPEED_MIN = 0.25;
export const SPEED_MAX = 4;
export const PITCH_MIN_SEMITONES = -12;
export const PITCH_MAX_SEMITONES = 12;
export const RANGE_POLICY_LABEL =
  'Rentang 0,25×–4× dan ±12 semitone adalah kebijakan tool ini';

/** Validator rentang kebijakan: melempar Error berpesan kebijakan bila
 *  tempo/pitch di luar rentang atau bukan angka berhingga. */
export function assertSpeedPitchRange(tempo: number, pitchSemitones: number): void {
  if (!Number.isFinite(tempo) || tempo < SPEED_MIN || tempo > SPEED_MAX) {
    throw new Error(
      `Kecepatan ${tempo}× di luar rentang yang ditawarkan. ${RANGE_POLICY_LABEL} — ` +
      'di luar rentang ini artefak time-stretch JavaScript mendominasi hasil.',
    );
  }
  if (!Number.isFinite(pitchSemitones) || pitchSemitones < PITCH_MIN_SEMITONES || pitchSemitones > PITCH_MAX_SEMITONES) {
    throw new Error(
      `Pitch ${pitchSemitones} semitone di luar rentang yang ditawarkan. ${RANGE_POLICY_LABEL} — ` +
      'di luar rentang ini artefak time-stretch JavaScript mendominasi hasil.',
    );
  }
}

/** Fisika resample: speed 2× = pitch naik tepat 12 semitone. */
export function speedToSemitones(speed: number): number {
  return 12 * Math.log2(speed);
}
export function semitonesToSpeed(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

/**
 * Resample murni (interpolasi linear) atas Float32Array — pasangan
 * deterministik renderResample untuk fixture Node. Maksud matematikanya
 * sama dengan playbackRate: keluaran frame i membaca masukan pada
 * posisi i × speed, sehingga durasi terbagi speed dan fundamental
 * terkalikan speed (pitch ikut bergerak — fisika resample).
 */
export function resampleChannels(
  channels: Float32Array[],
  sampleRate: number,
  speed: number,
): { channels: Float32Array[]; sampleRate: number } {
  assertSpeedPitchRange(speed, 0);
  const frames = channels[0]?.length ?? 0;
  const outFrames = Math.round(frames / speed);
  const out = channels.map((ch) => {
    const o = new Float32Array(outFrames);
    for (let i = 0; i < outFrames; i++) {
      const pos = i * speed;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = ch[Math.min(idx, frames - 1)] ?? 0;
      const b = ch[Math.min(idx + 1, frames - 1)] ?? 0;
      o[i] = a + (b - a) * frac;
    }
    return o;
  });
  return { channels: out, sampleRate };
}

/**
 * Render mode terkait via OfflineAudioContext: BufferSource
 * playbackRate = speed, panjang keluaran = durasi / speed. Pitch
 * bergeser bersama speed (fisika resample, ditampilkan di UI, bukan
 * disembunyikan). Pembatalan bg-jobs membuang hasil via RenderToken
 * (delta 11-15).
 */
export async function renderResample(source: AudioBuffer, speed: number): Promise<AudioBuffer> {
  assertSpeedPitchRange(speed, 0);
  const outLength = Math.max(1, Math.round(source.length / speed));
  const ctx = new OfflineAudioContext(source.numberOfChannels, outLength, source.sampleRate);
  const src = ctx.createBufferSource();
  src.buffer = source;
  src.playbackRate.value = speed;
  src.connect(ctx.destination);
  src.start();
  return ctx.startRendering();
}
