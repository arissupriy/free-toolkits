// Resep SFX Ular Klasik (spec §4.4): sintesis penuh lewat bus
// shell, nol aset. Makan berpitch naik per buah beruntun (tangga
// pentatonik agar selalu enak), bonus denting/arpeggio, mati nada
// turun + ketuk rendah, rekor fanfare pendek. Belok tick sangat
// lembut dan default mati (pengaturan pemain).

import type { ResepSfx, NadaSfx } from './audio.ts';

const n = (
  dariHz: number, keHz: number, mulaiDetik: number, durasiDetik: number,
  gelombang: OscillatorType, gain: number, serangDetik = 0.005,
): NadaSfx => ({ dariHz, keHz, mulaiDetik, durasiDetik, gelombang, gain, serangDetik });

// Tangga pentatonik mayor dari C5: buah beruntun naik tangga.
const TANGGA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const hz = (semitone: number) => 523.25 * Math.pow(2, semitone / 12);

export function resepMakan(beruntun: number): ResepSfx {
  const langkah = TANGGA[Math.min(beruntun, TANGGA.length - 1)];
  const dasar = hz(langkah);
  return {
    bus: 'sfx',
    nada: [
      n(dasar * 0.75, dasar * 1.5, 0, 0.14, 'sine', 0.42, 0.006),
      n(dasar * 2, dasar * 3, 0.015, 0.09, 'sine', 0.13),
      n(dasar * 0.5, dasar * 0.5, 0, 0.07, 'triangle', 0.16),
    ],
  };
}

export const RESEP_ULAR: Record<string, ResepSfx> = {
  bonusMuncul: {
    bus: 'sfx',
    nada: [n(1318.5, 1318.5, 0, 0.12, 'sine', 0.22), n(1760, 1760, 0.1, 0.2, 'sine', 0.22)],
  },
  bonusMakan: {
    bus: 'sfx',
    nada: [0, 4, 7, 12].map((s, i) => n(hz(s + 12), hz(s + 12), i * 0.07, 0.22, 'triangle', 0.3)),
  },
  bonusHabis: {
    bus: 'sfx',
    nada: [n(587, 392, 0, 0.3, 'sine', 0.1, 0.02)],
  },
  levelNaik: {
    bus: 'sfx',
    nada: [0, 7, 12].map((s, i) => n(hz(s), hz(s), i * 0.08, 0.24, 'triangle', 0.3)),
  },
  belok: {
    bus: 'sfx',
    nada: [n(1200, 900, 0, 0.03, 'sine', 0.05, 0.002)],
  },
  mati: {
    bus: 'sfx', duckMusik: true,
    nada: [
      n(392, 98, 0, 0.55, 'triangle', 0.42, 0.008),
      n(110, 49, 0.05, 0.5, 'sine', 0.5, 0.004),
      n(196, 147, 0.18, 0.4, 'sawtooth', 0.1, 0.01),
    ],
  },
  rekor: {
    bus: 'sfx', duckMusik: true,
    nada: [0, 4, 7, 12, 16, 19].map((s, i) =>
      n(hz(s), hz(s), i * 0.09, 0.34, 'triangle', 0.32)),
  },
  siap: {
    bus: 'ui',
    nada: [n(659.25, 659.25, 0, 0.1, 'sine', 0.22), n(987.77, 987.77, 0.12, 0.18, 'sine', 0.26)],
  },
};
