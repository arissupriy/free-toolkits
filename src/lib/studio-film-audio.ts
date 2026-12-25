// Studio Film fase 3 — audio lokal deterministik.
//
// Musik prosedural disintesis sebagai PCM murni (bukan WebAudio graph
// yang bergantung jam perangkat): fungsi yang sama menghasilkan sampel
// yang sama persis untuk pratinjau, waveform, dan ekspor, dan bisa
// diuji di Node. Audio berkas pengguna didekode browser (decodeAudioData)
// lalu dicampur di sini dengan trim/volume/fade/loop yang sama.
// Tidak ada aset musik eksternal dan tidak ada unggahan.

import {
  audioClips, clamp, seededRandom,
  type AudioProps, type FilmClip, type FilmProject, type MoodId,
} from './studio-film.ts';

export interface MoodInfo {
  id: MoodId;
  labelId: string;
  labelEn: string;
  descId: string;
  descEn: string;
  bpm: number;
}
export const MOODS: MoodInfo[] = [
  { id: 'ceria', labelId: 'Ceria', labelEn: 'Cheerful', bpm: 112,
    descId: 'Mayor cerah, petikan ringan — promo & katalog',
    descEn: 'Bright major, light plucks — promos & catalogues' },
  { id: 'tenang', labelId: 'Tenang', labelEn: 'Calm', bpm: 72,
    descId: 'Pad lembut lambat — undangan & ucapan',
    descEn: 'Slow soft pads — invitations & greetings' },
  { id: 'semangat', labelId: 'Semangat', labelEn: 'Upbeat', bpm: 128,
    descId: 'Denyut cepat, bass tegas — presentasi & iklan',
    descEn: 'Fast pulse, firm bass — presentations & ads' },
  { id: 'haru', labelId: 'Haru', labelEn: 'Emotive', bpm: 84,
    descId: 'Minor melankolis — video lirik & kenangan',
    descEn: 'Melancholic minor — lyric videos & memories' },
];

interface MoodDef {
  bpm: number;
  rootMidi: number;
  /** Progresi akor: offset semitone akar + kualitas (interval akor). */
  chords: { root: number; intervals: number[] }[];
  scale: number[]; // tangga nada melodi (semitone dari akar akor)
  padGain: number;
  bassGain: number;
  pluckGain: number;
  pluckPerBeat: number; // kepadatan melodi per ketuk
  hatGain: number;
}
const MAJ = [0, 4, 7, 11];
const MIN = [0, 3, 7, 10];
const MOOD_DEFS: Record<MoodId, MoodDef> = {
  ceria: {
    bpm: 112, rootMidi: 60,
    chords: [
      { root: 0, intervals: MAJ }, { root: 7, intervals: MAJ },
      { root: 9, intervals: MIN }, { root: 5, intervals: MAJ },
    ],
    scale: [0, 2, 4, 7, 9, 12, 14], padGain: 0.16, bassGain: 0.34,
    pluckGain: 0.3, pluckPerBeat: 1, hatGain: 0.05,
  },
  tenang: {
    bpm: 72, rootMidi: 57,
    chords: [
      { root: 0, intervals: MAJ }, { root: 5, intervals: MAJ },
      { root: 9, intervals: MIN }, { root: 7, intervals: MAJ },
    ],
    scale: [0, 2, 4, 7, 9, 12], padGain: 0.3, bassGain: 0.22,
    pluckGain: 0.16, pluckPerBeat: 0.5, hatGain: 0,
  },
  semangat: {
    bpm: 128, rootMidi: 55,
    chords: [
      { root: 0, intervals: MIN }, { root: 0, intervals: MIN },
      { root: 8, intervals: MAJ }, { root: 10, intervals: MAJ },
    ],
    scale: [0, 3, 5, 7, 10, 12, 15], padGain: 0.12, bassGain: 0.42,
    pluckGain: 0.26, pluckPerBeat: 2, hatGain: 0.09,
  },
  haru: {
    bpm: 84, rootMidi: 59,
    chords: [
      { root: 0, intervals: MIN }, { root: 8, intervals: MAJ },
      { root: 3, intervals: MAJ }, { root: 10, intervals: MAJ },
    ],
    scale: [0, 2, 3, 7, 9, 12, 14], padGain: 0.26, bassGain: 0.24,
    pluckGain: 0.24, pluckPerBeat: 0.5, hatGain: 0,
  },
};

export interface NoteEvent {
  startMs: number;
  durMs: number;
  midi: number;
  velocity: number;
  voice: 'pad' | 'bass' | 'pluck' | 'hat';
  pan: number; // -1..1
}

/** Jadwal nada deterministik dari (mood, durasi, seed) — murni. */
export function scheduleNotes(mood: MoodId, durationMs: number, seed: number): NoteEvent[] {
  const def = MOOD_DEFS[mood];
  const beatMs = 60000 / def.bpm;
  const barMs = beatMs * 4;
  const rand = seededRandom(seed * 31 + mood.length * 977);
  const notes: NoteEvent[] = [];
  let melodyStep = 3;
  for (let bar = 0; bar * barMs < durationMs; bar++) {
    const chord = def.chords[bar % def.chords.length];
    const barStart = bar * barMs;
    for (const interval of chord.intervals) {
      notes.push({
        startMs: barStart, durMs: Math.min(barMs, durationMs - barStart),
        midi: def.rootMidi + chord.root + interval, velocity: def.padGain,
        voice: 'pad', pan: (interval % 3 - 1) * 0.35,
      });
    }
    for (let beat = 0; beat < 4; beat++) {
      const t = barStart + beat * beatMs;
      if (t >= durationMs) break;
      notes.push({
        startMs: t, durMs: beatMs * 0.92,
        midi: def.rootMidi - 12 + chord.root, velocity: def.bassGain,
        voice: 'bass', pan: 0,
      });
      if (def.hatGain > 0) {
        notes.push({
          startMs: t + beatMs / 2, durMs: 60, midi: 0,
          velocity: def.hatGain, voice: 'hat', pan: beat % 2 ? 0.25 : -0.25,
        });
      }
      const slots = Math.max(1, Math.round(def.pluckPerBeat));
      for (let s = 0; s < slots; s++) {
        if (def.pluckPerBeat < 1 && rand() > def.pluckPerBeat * 2) continue;
        if (rand() < 0.18) continue; // napas melodi, tetap berbenih
        melodyStep = clamp(melodyStep + Math.floor(rand() * 5) - 2, 0, def.scale.length - 1);
        notes.push({
          startMs: t + (s * beatMs) / slots,
          durMs: Math.min(beatMs * 1.4, durationMs - t),
          midi: def.rootMidi + 12 + chord.root + def.scale[melodyStep],
          velocity: def.pluckGain * (0.75 + rand() * 0.4),
          voice: 'pluck', pan: (rand() - 0.5) * 0.5,
        });
      }
    }
  }
  return notes.filter((n) => n.startMs < durationMs && n.durMs > 0);
}

export interface PcmStereo {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

const midiHz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Sintesis PCM stereo musik prosedural. Deterministik penuh. */
export function synthProcedural(
  mood: MoodId, durationMs: number, seed: number, sampleRate = 48000,
): PcmStereo {
  const total = Math.max(1, Math.round((durationMs / 1000) * sampleRate));
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const noise = seededRandom(seed * 131 + 7);
  const noiseBuf = new Float32Array(Math.min(total, sampleRate));
  for (let i = 0; i < noiseBuf.length; i++) noiseBuf[i] = noise() * 2 - 1;
  for (const note of scheduleNotes(mood, durationMs, seed)) {
    const start = Math.floor((note.startMs / 1000) * sampleRate);
    const len = Math.min(total - start, Math.ceil((note.durMs / 1000) * sampleRate));
    if (len <= 0) continue;
    const freq = midiHz(note.midi);
    const gl = note.velocity * Math.sqrt((1 - note.pan) / 2) * Math.SQRT2;
    const gr = note.velocity * Math.sqrt((1 + note.pan) / 2) * Math.SQRT2;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const frac = i / len;
      let v: number;
      if (note.voice === 'pad') {
        const env = Math.min(1, frac * 6) * Math.min(1, (1 - frac) * 4);
        v = env * (Math.sin(2 * Math.PI * freq * t) * 0.7
          + Math.sin(2 * Math.PI * freq * 2.001 * t) * 0.22
          + Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.3);
      } else if (note.voice === 'bass') {
        const env = Math.exp(-t * 5.5);
        v = env * (Math.sin(2 * Math.PI * freq * t) * 0.9
          + Math.sin(2 * Math.PI * freq * 2 * t) * 0.25);
      } else if (note.voice === 'hat') {
        v = Math.exp(-t * 90) * noiseBuf[(start + i) % noiseBuf.length] * 0.7;
      } else {
        const env = Math.exp(-t * 4.2);
        v = env * (Math.sin(2 * Math.PI * freq * t) * 0.75
          + Math.sin(2 * Math.PI * freq * 2 * t) * 0.32
          + Math.sin(2 * Math.PI * freq * 3.01 * t) * 0.12);
      }
      left[start + i] += v * gl;
      right[start + i] += v * gr;
    }
  }
  softClip(left);
  softClip(right);
  return { left, right, sampleRate };
}

function softClip(buf: Float32Array): void {
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * 0.9);
}

/** Peaks waveform nyata 0..1 dari PCM (maks abs per ember, dinormalisasi). */
export function computePeaks(pcm: PcmStereo, count = 96): number[] {
  const total = pcm.left.length;
  const peaks: number[] = [];
  let max = 0.0001;
  for (let i = 0; i < count; i++) {
    const from = Math.floor((i / count) * total);
    const to = Math.max(from + 1, Math.floor(((i + 1) / count) * total));
    let peak = 0;
    for (let s = from; s < to && s < total; s++) {
      peak = Math.max(peak, Math.abs(pcm.left[s]), Math.abs(pcm.right[s]));
    }
    peaks.push(peak);
    if (peak > max) max = peak;
  }
  return peaks.map((p) => Math.round(clamp(p / max, 0, 1) * 1000) / 1000);
}

/** Gain klip audio pada waktu lokal: volume × ramp fade masuk/keluar. */
export function audioGainAt(props: AudioProps, localMs: number, durationMs: number): number {
  let gain = props.volume;
  if (props.fadeInMs > 0 && localMs < props.fadeInMs) {
    const p = clamp(localMs / props.fadeInMs, 0, 1);
    gain *= p * p * (3 - 2 * p);
  }
  const remaining = durationMs - localMs;
  if (props.fadeOutMs > 0 && remaining < props.fadeOutMs) {
    const p = clamp(remaining / props.fadeOutMs, 0, 1);
    gain *= p * p * (3 - 2 * p);
  }
  return gain;
}

/** PCM sumber satu klip audio (prosedural disintesis, berkas dari peta
 *  buffer terdekode). Null bila berkas belum terdekode/tidak ada. */
export function clipSourcePcm(
  project: FilmProject, clip: FilmClip,
  fileBuffers: ReadonlyMap<string, PcmStereo>, sampleRate = 48000,
): PcmStereo | null {
  const props = clip.props as AudioProps;
  if (props.source === 'procedural') {
    return synthProcedural(props.mood, clip.durationMs, project.seed, sampleRate);
  }
  if (!props.assetId) return null;
  return fileBuffers.get(props.assetId) ?? null;
}

/**
 * Campur seluruh track audio proyek menjadi satu PCM stereo sepanjang
 * durasi proyek. Satu jalur untuk pratinjau sinkron dan semua ekspor.
 * Klip berkas yang belum terdekode dilewati dan dilaporkan di missing.
 */
export function mixProjectAudio(
  project: FilmProject,
  fileBuffers: ReadonlyMap<string, PcmStereo> = new Map(),
  sampleRate = 48000,
): { pcm: PcmStereo; missingAssetIds: string[] } {
  const total = Math.max(1, Math.round((project.durationMs / 1000) * sampleRate));
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const missing: string[] = [];
  for (const clip of audioClips(project)) {
    const props = clip.props as AudioProps;
    const src = clipSourcePcm(project, clip, fileBuffers, sampleRate);
    if (!src) {
      if (props.assetId) missing.push(props.assetId);
      continue;
    }
    const startSample = Math.floor((clip.startMs / 1000) * sampleRate);
    const clipSamples = Math.floor((clip.durationMs / 1000) * sampleRate);
    const trimSample = Math.floor((props.trimStartMs / 1000) * src.sampleRate);
    const ratio = src.sampleRate / sampleRate;
    for (let i = 0; i < clipSamples; i++) {
      const outIdx = startSample + i;
      if (outIdx >= total) break;
      let srcPos = trimSample + i * ratio;
      if (srcPos >= src.left.length) {
        if (!props.loop || src.left.length <= trimSample) break;
        srcPos = trimSample + ((srcPos - trimSample) % (src.left.length - trimSample));
      }
      const s0 = Math.floor(srcPos);
      const s1 = Math.min(src.left.length - 1, s0 + 1);
      const f = srcPos - s0;
      const gain = audioGainAt(props, (i / sampleRate) * 1000, clip.durationMs);
      left[outIdx] += (src.left[s0] * (1 - f) + src.left[s1] * f) * gain;
      right[outIdx] += (src.right[s0] * (1 - f) + src.right[s1] * f) * gain;
    }
  }
  softClip(left);
  softClip(right);
  return { pcm: { left, right, sampleRate }, missingAssetIds: missing };
}

/** Peaks nyata untuk satu klip (untuk timeline + komponen waveform). */
export function peaksForClip(
  project: FilmProject, clip: FilmClip,
  fileBuffers: ReadonlyMap<string, PcmStereo> = new Map(), count = 96,
): number[] {
  const props = clip.props as AudioProps;
  const src = clipSourcePcm(project, clip, fileBuffers);
  if (!src) return [];
  if (props.source === 'procedural') return computePeaks(src, count);
  // Berkas: peaks jendela trim..trim+durasi (loop diabaikan, jujur visual).
  const from = Math.floor((props.trimStartMs / 1000) * src.sampleRate);
  const len = Math.floor((clip.durationMs / 1000) * src.sampleRate);
  const slice: PcmStereo = {
    left: src.left.subarray(from, Math.min(src.left.length, from + len)),
    right: src.right.subarray(from, Math.min(src.right.length, from + len)),
    sampleRate: src.sampleRate,
  };
  return slice.left.length ? computePeaks(slice, count) : [];
}

/** WAV PCM16 stereo — untuk lampiran ekspor HyperFrames/Remotion. */
export function encodeWavPcm16(pcm: PcmStereo): Uint8Array {
  const n = pcm.left.length;
  const bytes = new Uint8Array(44 + n * 4);
  const view = new DataView(bytes.buffer);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + n * 4, true);
  writeStr(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, pcm.sampleRate, true);
  view.setUint32(28, pcm.sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    view.setInt16(44 + i * 4, Math.round(clamp(pcm.left[i], -1, 1) * 32767), true);
    view.setInt16(46 + i * 4, Math.round(clamp(pcm.right[i], -1, 1) * 32767), true);
  }
  return bytes;
}
