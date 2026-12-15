// Rules polos Ular Klasik (spec ular-klasik.md §3): model grid
// 21×21 satu-satunya kebenaran, render Canvas hanya memutar
// events + interpolasi. Deterministik penuh: seed run + state RNG
// (sfc32 shell) bagian dari state, spawn dari daftar sel bebas
// seragam (bukan rejection sampling), buffer arah maks 3 anti-180°,
// tabrakan ekor yang sedang kosong boleh dimasuki. Murni, teruji
// Node, tanpa DOM/waktu dinding — bonus meluruh per tick rules
// (durasi tick = 1000/kecepatan ms) agar resume persis.

import { buatRng, buatRngDariState, clamp } from './rng.ts';

export type ModeUlar = 'klasik' | 'rintangan' | 'kecepatan';
export type Arah = 'atas' | 'bawah' | 'kiri' | 'kanan';
export interface Sel { x: number; y: number }

export const UKURAN_PAPAN = 21;
export const PANJANG_AWAL = 4;
export const TUMBUH_PER_BUAH = 3;
export const TUMBUH_PER_BONUS = 1;
export const SKOR_BUAH = 10;
/** Jenis buah kosmetik (render): apel, jeruk, pisang, semangka, cabai. */
export const JUMLAH_JENIS_BUAH = 5;

export interface DefinisiMode {
  label: string;
  keterangan: string;
  kecepatanAwal: number; // sel/detik
  kecepatanMaks: number;
  naikPerBuah: number;
  bonusTiap: number; // buah biasa
  bonusHidupDetik: number;
}

export const MODE_ULAR: Record<ModeUlar, DefinisiMode> = {
  klasik: {
    label: 'Klasik', keterangan: 'Papan kosong, kecepatan naik bertahap.',
    kecepatanAwal: 7.0, kecepatanMaks: 16, naikPerBuah: 0.15,
    bonusTiap: 5, bonusHidupDetik: 8,
  },
  rintangan: {
    label: 'Rintangan', keterangan: 'Batu dan pagar bambu ikut mematikan.',
    kecepatanAwal: 6.5, kecepatanMaks: 14, naikPerBuah: 0.12,
    bonusTiap: 5, bonusHidupDetik: 8,
  },
  kecepatan: {
    label: 'Kecepatan', keterangan: 'Mulai cepat, naik curam, bonus lebih sering.',
    kecepatanAwal: 11.0, kecepatanMaks: 22, naikPerBuah: 0.25,
    bonusTiap: 4, bonusHidupDetik: 6,
  },
};

export const DELTA: Record<Arah, Sel> = {
  atas: { x: 0, y: -1 }, bawah: { x: 0, y: 1 },
  kiri: { x: -1, y: 0 }, kanan: { x: 1, y: 0 },
};
const LAWAN: Record<Arah, Arah> = {
  atas: 'bawah', bawah: 'atas', kiri: 'kanan', kanan: 'kiri',
};

export function kecepatanDari(mode: ModeUlar, buahDimakan: number): number {
  const d = MODE_ULAR[mode];
  return Math.min(d.kecepatanMaks, d.kecepatanAwal + d.naikPerBuah * buahDimakan);
}
export function levelDari(buahDimakan: number): number {
  return 1 + Math.floor(buahDimakan / 5);
}

// --- Tata letak rintangan (6 pola buatan tangan, spec §3.2) ---
// Semua simetris rotasi 180°, 24–48 sel, koridor spawn (ular awal
// (7..10,10) + buah pertama (16,10)) bebas. Keterhubungan flood-fill
// + tanpa kantong buntu 1 sel diverifikasi tes.

function cermin(benih: Sel[]): Sel[] {
  const set = new Map<string, Sel>();
  const tambah = (x: number, y: number) => set.set(`${x},${y}`, { x, y });
  for (const s of benih) {
    tambah(s.x, s.y);
    tambah(UKURAN_PAPAN - 1 - s.x, s.y);
    tambah(s.x, UKURAN_PAPAN - 1 - s.y);
    tambah(UKURAN_PAPAN - 1 - s.x, UKURAN_PAPAN - 1 - s.y);
  }
  return [...set.values()].sort((a, b) => a.y - b.y || a.x - b.x);
}
const rentang = (dari: number, sampai: number) =>
  Array.from({ length: sampai - dari + 1 }, (_, i) => dari + i);

export const TATA_LETAK: { nama: string; sel: Sel[] }[] = [
  {
    nama: 'Sudut Sawah',
    // L di empat sudut: lengan mendatar + tegak.
    sel: cermin([
      ...rentang(2, 6).map((x) => ({ x, y: 2 })),
      ...rentang(3, 6).map((y) => ({ x: 2, y })),
    ]),
  },
  {
    nama: 'Diagonal Batu',
    sel: cermin(rentang(2, 7).map((i) => ({ x: i, y: i }))),
  },
  {
    nama: 'Koridor S',
    // Dua pagar mendatar bergeser (simetri rotasi 180°).
    sel: (() => {
      const atas = [
        ...rentang(3, 14).map((x) => ({ x, y: 5 })),
        { x: 14, y: 6 }, { x: 14, y: 7 },
      ];
      const bawah = atas.map((s) => ({ x: UKURAN_PAPAN - 1 - s.x, y: UKURAN_PAPAN - 1 - s.y }));
      return [...atas, ...bawah].sort((a, b) => a.y - b.y || a.x - b.x);
    })(),
  },
  {
    nama: 'Pagar Tengah',
    // Pagar tegak tengah bercelah di baris spawn + sayap bambu.
    sel: cermin([
      ...rentang(1, 8).map((y) => ({ x: 10, y })),
      { x: 8, y: 5 }, { x: 9, y: 5 },
    ]),
  },
  {
    nama: 'Cincin Pematang',
    // Cincin persegi bercelah kiri-kanan di baris spawn.
    sel: cermin([
      ...rentang(5, 15).map((x) => ({ x, y: 5 })),
      ...rentang(6, 9).map((y) => ({ x: 5, y })),
    ]),
  },
  {
    nama: 'Tangga Terasering',
    sel: cermin([
      { x: 3, y: 3 }, { x: 4, y: 3 }, { x: 4, y: 4 },
      { x: 5, y: 4 }, { x: 5, y: 5 }, { x: 6, y: 5 },
    ]),
  },
];

// --- State run ---

export interface BuahState extends Sel { jenis: number }
export interface BonusState extends Sel { sisaMs: number; totalMs: number }

export interface StateUlar {
  mode: ModeUlar;
  seed: number;
  rngState: [number, number, number, number];
  /** Kepala di indeks 0. */
  ular: Sel[];
  arah: Arah;
  buffer: Arah[];
  tumbuh: number;
  buah: BuahState;
  bonus: BonusState | null;
  skor: number;
  buahDimakan: number;
  bonusDimakan: number;
  /** Indeks TATA_LETAK, -1 = papan kosong. */
  tataLetak: number;
  tick: number;
  status: 'jalan' | 'mati' | 'penuh';
  sebabMati: 'dinding' | 'rintangan' | 'badan' | null;
}

export type EventUlar =
  | { jenis: 'makan'; sel: Sel; skor: number; levelNaik: boolean }
  | { jenis: 'bonus-muncul'; sel: Sel }
  | { jenis: 'bonus-makan'; sel: Sel; skor: number }
  | { jenis: 'bonus-habis'; sel: Sel }
  | { jenis: 'mati'; sebab: 'dinding' | 'rintangan' | 'badan' }
  | { jenis: 'penuh' };

const kunci = (x: number, y: number) => y * UKURAN_PAPAN + x;

export function selRintangan(state: Pick<StateUlar, 'tataLetak'>): Sel[] {
  return state.tataLetak >= 0 ? TATA_LETAK[state.tataLetak].sel : [];
}

/** Daftar sel bebas untuk spawn (seragam persis, spec §3.4). */
export function selBebas(state: StateUlar): Sel[] {
  const terisi = new Set<number>();
  for (const s of state.ular) terisi.add(kunci(s.x, s.y));
  for (const s of selRintangan(state)) terisi.add(kunci(s.x, s.y));
  terisi.add(kunci(state.buah.x, state.buah.y));
  if (state.bonus) terisi.add(kunci(state.bonus.x, state.bonus.y));
  const bebas: Sel[] = [];
  for (let y = 0; y < UKURAN_PAPAN; y++) {
    for (let x = 0; x < UKURAN_PAPAN; x++) {
      if (!terisi.has(kunci(x, y))) bebas.push({ x, y });
    }
  }
  return bebas;
}

function spawnDariRng(state: StateUlar): Sel | null {
  const bebas = selBebas(state);
  if (!bebas.length) return null;
  const rng = buatRngDariState(state.rngState);
  const sel = bebas[Math.floor(rng.next() * bebas.length)];
  state.rngState = rng.state();
  return sel;
}

function spawnBuah(state: StateUlar): boolean {
  const sel = spawnDariRng(state);
  if (!sel) return false;
  const rng = buatRngDariState(state.rngState);
  const jenis = Math.floor(rng.next() * JUMLAH_JENIS_BUAH);
  state.rngState = rng.state();
  state.buah = { ...sel, jenis };
  return true;
}

/** Run baru: ular tengah menghadap kanan, buah pertama 6 sel di depan. */
export function buatRun(mode: ModeUlar, seed: number): StateUlar {
  const rng = buatRng(seed >>> 0);
  const tataLetak = mode === 'rintangan'
    ? Math.floor(rng.next() * TATA_LETAK.length) : -1;
  const jenisAwal = Math.floor(rng.next() * JUMLAH_JENIS_BUAH);
  const state: StateUlar = {
    mode, seed: seed >>> 0, rngState: rng.state(),
    ular: rentang(0, PANJANG_AWAL - 1).map((i) => ({ x: 10 - i, y: 10 })),
    arah: 'kanan', buffer: [], tumbuh: 0,
    buah: { x: 16, y: 10, jenis: jenisAwal },
    bonus: null, skor: 0, buahDimakan: 0, bonusDimakan: 0,
    tataLetak, tick: 0, status: 'jalan', sebabMati: null,
  };
  return state;
}

/**
 * Antre arah (maks 3, spec §3.3): ditolak bila berlawanan 180°
 * atau sama dengan arah terakhir yang akan dieksekusi, sehingga
 * belokan ganda cepat sah tetapi bunuh diri 180° mustahil.
 */
export function antreArah(state: StateUlar, arah: Arah): boolean {
  if (state.status !== 'jalan' || state.buffer.length >= 3) return false;
  const terakhir = state.buffer[state.buffer.length - 1] ?? state.arah;
  if (arah === terakhir || arah === LAWAN[terakhir]) return false;
  state.buffer.push(arah);
  return true;
}

/** Nilai bonus saat ini: 50 -> 10 linear, kelipatan 5 (spec §3.5). */
export function nilaiBonus(state: StateUlar): number {
  if (!state.bonus) return 0;
  const fraksi = clamp(state.bonus.sisaMs / state.bonus.totalMs, 0, 1);
  return Math.round((10 + 40 * fraksi) / 5) * 5;
}

/** Satu tick rules diskret. Mengubah state, mengembalikan events. */
export function langkah(state: StateUlar): EventUlar[] {
  const events: EventUlar[] = [];
  if (state.status !== 'jalan') return events;
  state.tick++;
  const kecepatan = kecepatanDari(state.mode, state.buahDimakan);
  const durasiTickMs = 1000 / kecepatan;

  // Bonus meluruh di awal tick; kedaluwarsa tanpa penalti.
  if (state.bonus) {
    state.bonus.sisaMs -= durasiTickMs;
    if (state.bonus.sisaMs <= 0) {
      events.push({ jenis: 'bonus-habis', sel: { x: state.bonus.x, y: state.bonus.y } });
      state.bonus = null;
    }
  }

  const arahBaru = state.buffer.shift();
  if (arahBaru && arahBaru !== LAWAN[state.arah]) state.arah = arahBaru;
  const d = DELTA[state.arah];
  const kepala = state.ular[0];
  const berikut = { x: kepala.x + d.x, y: kepala.y + d.y };

  const mati = (sebab: 'dinding' | 'rintangan' | 'badan') => {
    state.status = 'mati';
    state.sebabMati = sebab;
    events.push({ jenis: 'mati', sebab });
    return events;
  };
  if (berikut.x < 0 || berikut.y < 0
    || berikut.x >= UKURAN_PAPAN || berikut.y >= UKURAN_PAPAN) {
    return mati('dinding');
  }
  if (selRintangan(state).some((s) => s.x === berikut.x && s.y === berikut.y)) {
    return mati('rintangan');
  }
  // Badan sesudah ekor bergerak: sel ekor yang kosong tick ini sah,
  // kecuali antrean tumbuh menahan ekor.
  const badan = state.tumbuh > 0 ? state.ular : state.ular.slice(0, -1);
  if (badan.some((s) => s.x === berikut.x && s.y === berikut.y)) {
    return mati('badan');
  }

  state.ular.unshift(berikut);
  if (state.tumbuh > 0) state.tumbuh--;
  else state.ular.pop();

  if (berikut.x === state.buah.x && berikut.y === state.buah.y) {
    const levelLalu = levelDari(state.buahDimakan);
    state.buahDimakan++;
    state.skor += SKOR_BUAH;
    state.tumbuh += TUMBUH_PER_BUAH;
    events.push({
      jenis: 'makan', sel: berikut, skor: SKOR_BUAH,
      levelNaik: levelDari(state.buahDimakan) > levelLalu,
    });
    // Buah pengganti; papan penuh = win terdefinisi, bukan crash.
    state.buah = { x: -1, y: -1, jenis: 0 };
    if (!spawnBuah(state)) {
      state.status = 'penuh';
      events.push({ jenis: 'penuh' });
      return events;
    }
    const def = MODE_ULAR[state.mode];
    if (!state.bonus && state.buahDimakan % def.bonusTiap === 0) {
      const sel = spawnDariRng(state);
      if (sel) {
        const totalMs = def.bonusHidupDetik * 1000;
        state.bonus = { ...sel, sisaMs: totalMs, totalMs };
        events.push({ jenis: 'bonus-muncul', sel });
      }
    }
  } else if (state.bonus && berikut.x === state.bonus.x && berikut.y === state.bonus.y) {
    const nilai = nilaiBonus(state);
    state.skor += nilai;
    state.bonusDimakan++;
    state.tumbuh += TUMBUH_PER_BONUS;
    events.push({ jenis: 'bonus-makan', sel: berikut, skor: nilai });
    state.bonus = null;
  }
  return events;
}

/** Salinan dalam state (snapshot render/resume tanpa alias). */
export function salinState(state: StateUlar): StateUlar {
  return JSON.parse(JSON.stringify(state)) as StateUlar;
}
