// Resep SFX Warung Tycoon (spec §4.5): sintesis penuh lewat bus
// shell, nol berkas audio, musik ditunda (default mati). Bel pintu
// dua nada, sendok nasi thump rendah, lauk plop turun, ka-ching
// koin, ding batch matang, pelanggan pergi nada turun lembut,
// stempel laporan thump + kertas. Bus shell hanya osilator —
// desis wajan didekati sawtooth tinggi bergain sangat rendah,
// bukan loop noise (dicatat sebagai deviasi jujur sub-sprint 2).

import type { ResepSfx, NadaSfx } from './audio.ts';

const n = (
  dariHz: number, keHz: number, mulaiDetik: number, durasiDetik: number,
  gelombang: OscillatorType, gain: number, serangDetik = 0.005,
): NadaSfx => ({ dariHz, keHz, mulaiDetik, durasiDetik, gelombang, gain, serangDetik });

export const RESEP_WARUNG: Record<string, ResepSfx> = {
  // Bel pintu pelanggan masuk: E6 -> C6 sine pendek.
  bel: {
    bus: 'sfx',
    nada: [n(1318.5, 1318.5, 0, 0.14, 'sine', 0.2), n(1046.5, 1046.5, 0.11, 0.22, 'sine', 0.2)],
  },
  // Sendok nasi: thump rendah + gesekan pendek.
  sendok: {
    bus: 'sfx',
    nada: [n(180, 90, 0, 0.13, 'sine', 0.42, 0.004), n(720, 420, 0.01, 0.07, 'triangle', 0.1)],
  },
  // Lauk masuk piring: plop sine turun pitch.
  plop: {
    bus: 'sfx',
    nada: [n(640, 260, 0, 0.13, 'sine', 0.38, 0.006), n(1280, 760, 0.01, 0.07, 'sine', 0.1)],
  },
  // Minuman dituang: glide naik berbuih.
  tuang: {
    bus: 'sfx',
    nada: [n(420, 880, 0, 0.2, 'sine', 0.16, 0.02), n(840, 1320, 0.06, 0.16, 'sine', 0.08, 0.02)],
  },
  // Ka-ching sajikan: dua nada persegi + koin tinggi.
  kaching: {
    bus: 'sfx',
    nada: [
      n(1318.5, 1318.5, 0, 0.09, 'square', 0.11),
      n(1760, 1760, 0.08, 0.24, 'square', 0.11),
      n(2637, 2637, 0.1, 0.18, 'sine', 0.08),
    ],
  },
  // Batch mulai masak: desis pendekatan + ketuk wajan.
  masak: {
    bus: 'sfx',
    nada: [
      n(5200, 3800, 0, 0.32, 'sawtooth', 0.022, 0.03),
      n(340, 210, 0, 0.1, 'triangle', 0.2, 0.003),
    ],
  },
  // Batch matang: ding segitiga.
  matang: {
    bus: 'sfx',
    nada: [n(1568, 1568, 0, 0.3, 'triangle', 0.26), n(2093, 2093, 0.09, 0.34, 'triangle', 0.2)],
  },
  // Pelanggan pergi kesal: sawtooth turun lembut.
  pergi: {
    bus: 'sfx',
    nada: [n(392, 233, 0, 0.34, 'sawtooth', 0.1, 0.015), n(196, 147, 0.05, 0.3, 'triangle', 0.14)],
  },
  // Stempel laporan hari: thump + kertas.
  stempel: {
    bus: 'ui', duckMusik: true,
    nada: [
      n(140, 62, 0, 0.22, 'sine', 0.5, 0.003),
      n(2400, 1500, 0.01, 0.09, 'sawtooth', 0.03, 0.002),
      n(523.25, 523.25, 0.14, 0.2, 'triangle', 0.2),
    ],
  },
  // Warung dibuka: fanfare pagi pendek pentatonik.
  buka: {
    bus: 'ui', duckMusik: true,
    nada: [523.25, 587.33, 783.99, 1046.5].map((f, i) =>
      n(f, f, i * 0.1, 0.3, 'triangle', 0.28, 0.008)),
  },
  // Upgrade dibeli: arpeggio naik 3 nada (spec §4.5).
  upgrade: {
    bus: 'ui', duckMusik: true,
    nada: [659.25, 783.99, 1046.5].map((f, i) =>
      n(f, f, i * 0.09, 0.32, 'triangle', 0.3, 0.008)),
  },
  // Pindah lokasi / cabang pertama: stinger besar.
  pindah: {
    bus: 'ui', duckMusik: true,
    nada: [523.25, 659.25, 783.99, 1046.5, 1318.5].map((f, i) =>
      n(f, f, i * 0.11, 0.45, 'triangle', 0.32, 0.01)),
  },
  // Error lembut (stok habis/tungku penuh): buzz rendah singkat.
  error: {
    bus: 'ui',
    nada: [n(196, 185, 0, 0.16, 'square', 0.07, 0.004)],
  },
};
