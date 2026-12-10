// tone.ts — matematika nada murni #150: frekuensi ↔ nama nada
// (jangkar A4 = 440 Hz) dan pemetaan slider logaritmik dua arah
// pada rentang kebijakan 20 Hz–20 kHz (rentang dengar berlabel).

export const TONE_MIN_FREQ = 20;
export const TONE_MAX_FREQ = 20000;

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export interface NoteInfo {
  /** Nama nada terdekat, mis. "A4" atau "C#5". */
  name: string;
  /** Deviasi dari nada terdekat dalam cent (−50..+50). */
  cents: number;
}

/** Frekuensi → nama nada terdekat + deviasi cent (equal temperament, A4 = 440 Hz). */
export function freqToNote(freq: number): NoteInfo {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const rounded = Math.round(midi);
  const cents = Math.round((midi - rounded) * 100);
  const name = `${NOTE_NAMES[((rounded % 12) + 12) % 12]}${Math.floor(rounded / 12) - 1}`;
  return { name, cents };
}

/** Nama nada ("A4", "C#5", "Bb3") atau nomor MIDI → frekuensi Hz. */
export function noteToFreq(note: string | number): number {
  if (typeof note === 'number') return 440 * Math.pow(2, (note - 69) / 12);
  const m = /^([A-G])([#b]?)(-?\d+)$/.exec(note.trim());
  if (!m) throw new Error(`noteToFreq: nama nada tidak dikenal: ${note}`);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  const midi = (Number(m[3]) + 1) * 12 + base + acc;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Posisi slider [0, 1] → frekuensi logaritmik pada [min, max]. */
export function sliderPosToFreq(pos: number, min = TONE_MIN_FREQ, max = TONE_MAX_FREQ): number {
  const p = Math.min(1, Math.max(0, pos));
  return min * Math.pow(max / min, p);
}

/** Frekuensi → posisi slider [0, 1] (kebalikan sliderPosToFreq). */
export function freqToSliderPos(freq: number, min = TONE_MIN_FREQ, max = TONE_MAX_FREQ): number {
  const f = Math.min(max, Math.max(min, freq));
  return Math.log(f / min) / Math.log(max / min);
}
