// Juice fondasi §3.5 (skill game-feel): tier cue dari event state
// nyata, trauma shake (shake = trauma²), hit-stop satu pemilik
// time-scale <0,15 detik, easing baku, pembatas flash ≤3×/detik,
// dan kebijakan reduced-motion. Semua murni/teruji; efek visual
// saja — tidak pernah mengubah outcome simulasi, dan outcome tetap
// terbaca dalam mode muted + reduced-motion.

import { clamp } from './rng.ts';

export type TierCue = 'kecil' | 'sedang' | 'besar';
export const TRAUMA_TIER: Record<TierCue, number> = { kecil: 0.18, sedang: 0.38, besar: 0.65 };

/**
 * Trauma shake: tambah trauma per event, luruh linear; offset
 * guncangan = trauma² × amplitudo maks, arah dari noise halus
 * deterministik (sinus beda frekuensi) agar tidak bergetar acak
 * kasar. Kembali persis ke (0,0) saat trauma habis.
 */
export class Guncangan {
  trauma = 0;
  private maksPx: number;
  private luruhPerDetik: number;
  constructor(maksPx = 14, luruhPerDetik = 1.6) {
    this.maksPx = maksPx; this.luruhPerDetik = luruhPerDetik;
  }
  tambah(tier: TierCue | number): void {
    const t = typeof tier === 'number' ? tier : TRAUMA_TIER[tier];
    this.trauma = clamp(this.trauma + t, 0, 1);
  }
  /** Majukan waktu; kembalikan offset render (px). */
  langkah(dtDetik: number, waktuDetik: number, kurangi = false): { x: number; y: number; rotasi: number } {
    this.trauma = Math.max(0, this.trauma - this.luruhPerDetik * dtDetik);
    if (kurangi || this.trauma === 0) return { x: 0, y: 0, rotasi: 0 };
    const s = this.trauma * this.trauma * this.maksPx;
    return {
      x: s * Math.sin(waktuDetik * 91.7),
      y: s * Math.cos(waktuDetik * 113.3),
      rotasi: (s / this.maksPx) * 0.02 * Math.sin(waktuDetik * 79.1),
    };
  }
}

/**
 * Hit-stop: bekukan time-scale sesaat. Satu pemilik — permintaan
 * baru hanya memperpanjang, tidak menumpuk; durasi total dibatasi
 * <0,15 detik per fondasi. Loop membaca skala() tiap frame.
 */
export class HitStop {
  private sisaMs = 0;
  minta(durasiMs: number): void {
    this.sisaMs = Math.min(140, Math.max(this.sisaMs, durasiMs));
  }
  /** Majukan jam nyata; kembalikan skala waktu simulasi. */
  skala(dtNyataMs: number): number {
    if (this.sisaMs <= 0) return 1;
    this.sisaMs -= dtNyataMs;
    return this.sisaMs > 0 ? 0.05 : 1;
  }
  get aktif(): boolean { return this.sisaMs > 0; }
}

/** Pembatas flash besar ≤3×/detik (aksesibilitas fotosensitif). */
export class PembatasFlash {
  private riwayat: number[] = [];
  boleh(sekarangMs: number): boolean {
    this.riwayat = this.riwayat.filter((t) => sekarangMs - t < 1000);
    if (this.riwayat.length >= 3) return false;
    this.riwayat.push(sekarangMs);
    return true;
  }
}

export interface KebijakanGerak {
  kurangiGerak: boolean;
  kurangiGuncangan: boolean;
  kurangiFlash: boolean;
}
/** prefers-reduced-motion menyalakan ketiganya; setting pemain bisa menambah. */
export function kebijakanGerak(
  prefersReduced: boolean,
  setting: Partial<KebijakanGerak> = {},
): KebijakanGerak {
  return {
    kurangiGerak: prefersReduced || Boolean(setting.kurangiGerak),
    kurangiGuncangan: prefersReduced || Boolean(setting.kurangiGuncangan),
    kurangiFlash: prefersReduced || Boolean(setting.kurangiFlash),
  };
}

// Easing baku shell (t di [0,1], hasil persis 0 di 0 dan 1 di 1).
export const easing = {
  linear: (t: number) => t,
  keluarKubik: (t: number) => 1 - Math.pow(1 - t, 3),
  masukKeluarKubik: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  keluarElastis: (t: number) => (t === 0 || t === 1 ? t
    : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  keluarBalik: (t: number) => { if (t === 0 || t === 1) return t; const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
};

/** Tween nilai visual saja; selesai persis di target. */
export class Tween {
  private mulaiMs: number | null = null;
  private dari: number; private ke: number;
  private durasiMs: number; private ease: (t: number) => number;
  constructor(dari: number, ke: number, durasiMs: number,
    ease: (t: number) => number = easing.keluarKubik) {
    this.dari = dari; this.ke = ke; this.durasiMs = durasiMs; this.ease = ease;
  }
  nilai(sekarangMs: number): { nilai: number; selesai: boolean } {
    if (this.mulaiMs === null) this.mulaiMs = sekarangMs;
    const t = this.durasiMs <= 0 ? 1 : clamp((sekarangMs - this.mulaiMs) / this.durasiMs, 0, 1);
    return { nilai: this.dari + (this.ke - this.dari) * this.ease(t), selesai: t >= 1 };
  }
}
