// audio-joiner.ts — mesin Audio Joiner & Silence Remover (Wave B2,
// Jellykit §5.10). Operasi kanal MURNI di atas audio-pipeline yang
// ada (caps/decode/export dipakai komponen): gabung banyak klip
// dengan jeda/crossfade, deteksi + buang senyap bervisualisasi
// segmen, fade, reverse, mono/stereo. Resample antar-sample-rate
// memakai interpolasi linear — dinyatakan jujur, bukan resampler
// berkualitas studio.
import { applyFades } from './audio-pipeline/segment.ts';

export { applyFades };

export interface KlipAudio {
  channels: Float32Array[];
  sampleRate: number;
}

export const AUDIO_JOINER_MAX_CLIPS = 20;

/** Interpolasi linear satu kanal ke sample rate tujuan. */
export function resampleLinear(ch: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate) return ch.slice();
  const outLen = Math.max(1, Math.round(ch.length * toRate / fromRate));
  const out = new Float32Array(outLen);
  const ratio = fromRate / toRate;
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const i0 = Math.min(ch.length - 1, Math.floor(pos));
    const i1 = Math.min(ch.length - 1, i0 + 1);
    const frac = pos - i0;
    out[i] = ch[i0] * (1 - frac) + ch[i1] * frac;
  }
  return out;
}

/** Normalisasi jumlah kanal: mono→stereo diduplikasi, stereo→mono dirata-rata. */
export function setChannelCount(channels: Float32Array[], target: 1 | 2): Float32Array[] {
  if (channels.length === target) return channels.map((c) => c.slice());
  if (target === 2) return [channels[0].slice(), channels[0].slice()];
  const [l, r] = channels;
  const out = new Float32Array(l.length);
  for (let i = 0; i < l.length; i++) out[i] = (l[i] + (r?.[i] ?? l[i])) / 2;
  return [out];
}

export function reverseChannels(channels: Float32Array[]): Float32Array[] {
  return channels.map((ch) => ch.slice().reverse());
}

export interface JoinOptions {
  gapSec?: number;
  crossfadeSec?: number;
  targetChannels?: 1 | 2;
}

export interface JoinResult extends KlipAudio {
  durationSec: number;
  /** Posisi mulai tiap klip (detik) pada hasil — untuk penanda timeline. */
  clipStartsSec: number[];
}

/**
 * Gabung klip berurutan. Sample rate hasil = rate klip pertama;
 * klip lain di-resample linear. Crossfade tumpang-tindih memakai
 * kurva equal-power (cos/sin) dan menggantikan jeda pada sambungan
 * itu; jeda senyap hanya berlaku bila crossfade = 0.
 */
export function joinClips(clips: KlipAudio[], opts: JoinOptions = {}): JoinResult {
  if (!clips.length) throw new Error('joinClips: minimal satu klip.');
  if (clips.length > AUDIO_JOINER_MAX_CLIPS) throw new Error(`Maksimal ${AUDIO_JOINER_MAX_CLIPS} klip sekali gabung.`);
  const sampleRate = clips[0].sampleRate;
  const target = opts.targetChannels ?? (clips.some((c) => c.channels.length >= 2) ? 2 : 1);
  const norm = clips.map((c) => setChannelCount(
    c.channels.map((ch) => resampleLinear(ch, c.sampleRate, sampleRate)), target));
  const gapFrames = Math.max(0, Math.round((opts.gapSec ?? 0) * sampleRate));
  const fadeFrames = Math.max(0, Math.round((opts.crossfadeSec ?? 0) * sampleRate));

  let total = norm.reduce((s, c) => s + c[0].length, 0);
  if (fadeFrames > 0) {
    for (let i = 1; i < norm.length; i++) {
      total -= Math.min(fadeFrames, norm[i - 1][0].length, norm[i][0].length);
    }
  } else {
    total += gapFrames * (norm.length - 1);
  }
  const out: Float32Array[] = Array.from({ length: target }, () => new Float32Array(Math.max(0, total)));
  const clipStartsSec: number[] = [];
  let pos = 0;
  norm.forEach((clip, idx) => {
    const len = clip[0].length;
    let start = pos;
    if (idx > 0) {
      if (fadeFrames > 0) {
        const overlap = Math.min(fadeFrames, norm[idx - 1][0].length, len);
        start = pos - overlap;
        for (let c = 0; c < target; c++) {
          for (let i = 0; i < overlap; i++) {
            const t = overlap === 1 ? 1 : i / (overlap - 1);
            const gOut = Math.cos(t * Math.PI / 2);
            const gIn = Math.sin(t * Math.PI / 2);
            out[c][start + i] = out[c][start + i] * gOut + clip[c][i] * gIn;
          }
          out[c].set(clip[c].subarray(overlap), start + overlap);
        }
        pos = start + len;
        clipStartsSec.push(start / sampleRate);
        return;
      }
      start = pos + gapFrames;
    }
    for (let c = 0; c < target; c++) out[c].set(clip[c], start);
    pos = start + len;
    clipStartsSec.push(start / sampleRate);
  });
  return { channels: out, sampleRate, durationSec: out[0].length / sampleRate, clipStartsSec };
}

export interface SegmenSenyap {
  /** Rentang yang DIPERTAHANKAN (bukan senyap), detik. */
  keep: Array<{ startSec: number; endSec: number }>;
  /** Rentang senyap yang dibuang, detik. */
  removed: Array<{ startSec: number; endSec: number }>;
  keptSec: number;
  removedSec: number;
}

export interface SilenceOptions {
  thresholdDb?: number;
  minSilenceSec?: number;
  paddingSec?: number;
}

/**
 * Deteksi senyap: jendela RMS 10 ms di semua kanal; jendela di bawah
 * ambang dBFS = senyap. Rentang senyap lebih pendek dari
 * minSilenceSec dipertahankan (jeda napas alami), padding menjaga
 * napas di tepi segmen yang dipertahankan.
 */
export function detectSilence(channels: Float32Array[], sampleRate: number, opts: SilenceOptions = {}): SegmenSenyap {
  const thresholdDb = opts.thresholdDb ?? -45;
  const minSilence = opts.minSilenceSec ?? 0.6;
  const padding = Math.max(0, opts.paddingSec ?? 0.08);
  const frames = channels[0]?.length ?? 0;
  const duration = frames / sampleRate;
  if (!frames) return { keep: [], removed: [], keptSec: 0, removedSec: 0 };
  const win = Math.max(1, Math.round(sampleRate * 0.01));
  const amp = Math.pow(10, thresholdDb / 20);
  const silentWin: boolean[] = [];
  for (let start = 0; start < frames; start += win) {
    const end = Math.min(frames, start + win);
    let sum = 0;
    let count = 0;
    for (const ch of channels) {
      for (let i = start; i < end; i++) { sum += ch[i] * ch[i]; count++; }
    }
    silentWin.push(Math.sqrt(sum / Math.max(1, count)) < amp);
  }
  // Rentang senyap mentah (detik), saring yang cukup panjang.
  const removedRaw: Array<{ startSec: number; endSec: number }> = [];
  let runStart: number | null = null;
  silentWin.forEach((silent, i) => {
    if (silent && runStart === null) runStart = i;
    if ((!silent || i === silentWin.length - 1) && runStart !== null) {
      const endWin = silent && i === silentWin.length - 1 ? i + 1 : i;
      const s = runStart * win / sampleRate;
      const e = Math.min(duration, endWin * win / sampleRate);
      if (e - s >= minSilence) removedRaw.push({ startSec: s, endSec: e });
      runStart = null;
    }
  });
  // Padding: perkecil rentang buang dari kedua tepi (kecuali tepi berkas
  // tetap boleh dibuang penuh bila senyapnya panjang? padding tetap
  // dijaga agar awal kata tidak terpotong).
  const removed = removedRaw
    .map((r) => ({
      startSec: Math.min(r.endSec, r.startSec + (r.startSec === 0 ? 0 : padding)),
      endSec: Math.max(r.startSec, r.endSec - (r.endSec >= duration ? 0 : padding)),
    }))
    .filter((r) => r.endSec > r.startSec);
  const keep: Array<{ startSec: number; endSec: number }> = [];
  let cursor = 0;
  for (const r of removed) {
    if (r.startSec > cursor) keep.push({ startSec: cursor, endSec: r.startSec });
    cursor = Math.max(cursor, r.endSec);
  }
  if (cursor < duration) keep.push({ startSec: cursor, endSec: duration });
  const keptSec = keep.reduce((s, k) => s + (k.endSec - k.startSec), 0);
  return { keep, removed, keptSec, removedSec: duration - keptSec };
}

/** Buang senyap: sambung segmen keep apa adanya (potong keras per segmen). */
export function removeSilence(channels: Float32Array[], sampleRate: number, opts: SilenceOptions = {}): KlipAudio & { segments: SegmenSenyap } {
  const segments = detectSilence(channels, sampleRate, opts);
  if (!segments.keep.length) {
    return { channels: channels.map(() => new Float32Array(0)), sampleRate, segments };
  }
  const parts = segments.keep.map((k) => ({
    start: Math.floor(k.startSec * sampleRate),
    end: Math.min(channels[0].length, Math.ceil(k.endSec * sampleRate)),
  }));
  const total = parts.reduce((s, p) => s + (p.end - p.start), 0);
  const out = channels.map((ch) => {
    const buf = new Float32Array(total);
    let pos = 0;
    for (const p of parts) { buf.set(ch.subarray(p.start, p.end), pos); pos += p.end - p.start; }
    return buf;
  });
  return { channels: out, sampleRate, segments };
}
