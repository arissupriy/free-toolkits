// stretch.ts — jembatan MURNI ke soundtouchjs 0.3.0 (LGPL-2.1) untuk
// mode independen #145: tempo tanpa pitch / pitch tanpa tempo.
// Terima channel data Float32Array, kembalikan channel data hasil —
// tanpa Web Audio, sehingga dapat difixture di Node (delta 11-07).
//
// PENTING (lazy per halaman): modul ini SENGAJA TIDAK diekspor dari
// barrel index.ts. Tool #143/#144/#150 mengimpor submodul/barrel dan
// tidak boleh ikut memuat soundtouchjs; hanya komponen #145 yang
// mengimpor stretch.ts secara dinamis (import()) saat mode independen
// atau ekspor independen dipakai. Verifikasi dari dist: kode
// soundtouch hanya ada di graf chunk #145.
//
// API soundtouchjs yang dipakai (dibaca dari dist/soundtouch.js
// 0.3.0, bukan ditebak): SoundTouch + SimpleFilter(source, pipe);
// source.extract(target, numFrames, position) mengisi frame STEREO
// interleaved (L,R,L,R…) dan mengembalikan jumlah frame yang
// benar-benar tersedia; filter.extract(target, numFrames) menarik
// hasil. Seluruh DSP internal lib adalah stereo interleaved — mono
// diduplikasi ke dua kanal saat masuk dan satu kanal diambil kembali
// saat keluar (hasil dua kanal identik untuk masukan mono).
import { SoundTouch, SimpleFilter } from 'soundtouchjs';

// Konstanta + validator kebijakan rentang hidup di render.ts (agar
// renderResample memvalidasi tanpa menarik soundtouchjs ke chunk
// tool lain) dan diekspor ulang dari sini.
import { assertSpeedPitchRange } from './render.ts';
export {
  SPEED_MIN, SPEED_MAX, PITCH_MIN_SEMITONES, PITCH_MAX_SEMITONES,
  RANGE_POLICY_LABEL, assertSpeedPitchRange,
} from './render.ts';

export interface StretchInput { channels: Float32Array[]; sampleRate: number; }
export interface StretchOptions { tempo?: number; pitchSemitones?: number; }

/**
 * Time-stretch / pitch-shift independen.
 * - tempo = faktor kecepatan (2 = dua kali lebih cepat, durasi
 *   separuh, pitch dipertahankan).
 * - pitchSemitones = ±12 (durasi dipertahankan).
 * Keduanya dapat digabung. Panjang hasil tepat
 * round(frameMasukan / tempo): sumber diberi ekor hening 1 detik agar
 * SimpleFilter dapat membilas sisa buffer internalnya (tanpa ekor,
 * ±16 ribu frame terakhir tidak pernah diproses), lalu hasil
 * dipangkas ke panjang yang diharapkan itu — ekor hening tidak ikut
 * ke keluaran.
 */
export function stretchBuffer(input: StretchInput, opts: StretchOptions = {}): StretchInput {
  const tempo = opts.tempo ?? 1;
  const pitchSemitones = opts.pitchSemitones ?? 0;
  assertSpeedPitchRange(tempo, pitchSemitones);
  const { channels, sampleRate } = input;
  if (channels.length === 0 || channels[0].length === 0) {
    return { channels: channels.map(() => new Float32Array(0)), sampleRate };
  }
  const frames = channels[0].length;
  const mono = channels.length === 1;
  const left = channels[0];
  const right = mono ? channels[0] : channels[1];
  const totalWithTail = frames + sampleRate; // ekor hening 1 detik

  const source = {
    extract(target: Float32Array, numFrames: number, position: number): number {
      const available = Math.max(0, Math.min(numFrames, totalWithTail - position));
      for (let i = 0; i < numFrames; i++) {
        const p = position + i;
        target[i * 2] = p < frames ? left[p] : 0;
        target[i * 2 + 1] = p < frames ? right[p] : 0;
      }
      return available;
    },
  };

  const pipe = new SoundTouch();
  // Sample rate WAJIB dinyatakan sebelum tempo/pitch: default internal
  // Stretch adalah 44100 dan parameter sekuens/overlap diturunkan
  // darinya. sequenceMs/seekWindowMs 0 = otomatis (default lib).
  pipe.stretch.setParameters(sampleRate, 0, 0, 8);
  pipe.tempo = tempo;
  pipe.pitchSemitones = pitchSemitones;
  const filter = new SimpleFilter(source, pipe);

  const expected = Math.round(frames / tempo);
  const interleaved = new Float32Array(expected * 2);
  const chunk = new Float32Array(8192 * 2);
  let got = 0;
  while (got < expected) {
    const n = filter.extract(chunk, 8192);
    if (n === 0) break;
    const take = Math.min(n, expected - got);
    interleaved.set(chunk.subarray(0, take * 2), got * 2);
    got += take;
  }

  const outChannels: Float32Array[] = [];
  const outCount = mono ? 1 : 2;
  for (let c = 0; c < outCount; c++) {
    const ch = new Float32Array(expected);
    for (let i = 0; i < expected; i++) ch[i] = interleaved[i * 2 + c];
    outChannels.push(ch);
  }
  // Kanal ekstra (>2) tidak didukung DSP stereo lib: dipertahankan
  // apa adanya tidak jujur — tool hanya menerima mono/stereo dari
  // decode browser; kanal di atas 2 dipangkas di sini secara sadar.
  return { channels: outChannels, sampleRate };
}
