// Loop simulasi fixed-timestep terpisah dari render (fondasi §3.2,
// bar kualitas fisika/data real-time): akumulator langkah tetap,
// alpha interpolasi untuk render mulus di refresh rate berapa pun,
// delta ter-clamp (tab tersembunyi tidak melompatkan simulasi),
// satu pemilik time-scale untuk hit-stop/pause, dan statistik
// frame p50/p95/p99 untuk bukti budget 16,67 ms — bukan FPS sesaat.
// Murni & teruji Node: pemanggil menyuplai waktu frame (rAF di
// browser, angka palsu di tes). Fisika game berjalan di tick()
// dengan dt tetap; render membaca state + alpha, tidak memilikinya.

export interface HasilFrame {
  /** Jumlah tick simulasi yang harus dijalankan frame ini. */
  langkah: number;
  /** Fraksi menuju tick berikutnya [0,1) untuk interpolasi render. */
  alpha: number;
  /** Waktu yang dibuang clamp/spiral-guard frame ini (ms). */
  dibuangMs: number;
}

export interface OpsiLoop {
  /** Langkah simulasi tetap (ms). Default 1000/60. */
  langkahMs?: number;
  /** Batas langkah per frame (spiral of death guard). Default 5. */
  maksLangkah?: number;
  /** Delta frame maksimum yang diakui (ms). Default 250. */
  maksDeltaMs?: number;
}

export class LoopTetap {
  readonly langkahMs: number;
  private maksLangkah: number;
  private maksDeltaMs: number;
  private akumulator = 0;
  private terakhir: number | null = null;
  /** Satu-satunya pemilik time-scale (hit-stop/pause/slow-mo). */
  skalaWaktu = 1;
  dijeda = false;
  /** Total tick simulasi sejak dibuat (jam game deterministik). */
  tickKe = 0;

  constructor(opsi: OpsiLoop = {}) {
    this.langkahMs = opsi.langkahMs ?? 1000 / 60;
    this.maksLangkah = opsi.maksLangkah ?? 5;
    this.maksDeltaMs = opsi.maksDeltaMs ?? 250;
  }

  /** Waktu simulasi terakumulasi (ms) = tickKe × langkah. */
  get waktuSimMs(): number { return this.tickKe * this.langkahMs; }

  jeda(): void { this.dijeda = true; }
  lanjut(): void { this.dijeda = false; this.terakhir = null; }
  /** Buang delta berikutnya (resume dari tab tersembunyi). */
  resetJam(): void { this.terakhir = null; this.akumulator = 0; }

  /**
   * Majukan jam ke `sekarangMs` (performance.now). Kembalikan berapa
   * tick yang harus dijalankan pemanggil + alpha interpolasi.
   */
  maju(sekarangMs: number): HasilFrame {
    if (this.terakhir === null) {
      this.terakhir = sekarangMs;
      return { langkah: 0, alpha: this.akumulator / this.langkahMs, dibuangMs: 0 };
    }
    let delta = sekarangMs - this.terakhir;
    this.terakhir = sekarangMs;
    if (delta < 0) delta = 0;
    let dibuang = 0;
    if (delta > this.maksDeltaMs) { dibuang += delta - this.maksDeltaMs; delta = this.maksDeltaMs; }
    if (this.dijeda || this.skalaWaktu === 0) {
      return { langkah: 0, alpha: this.akumulator / this.langkahMs, dibuangMs: dibuang + delta };
    }
    this.akumulator += delta * this.skalaWaktu;
    let langkah = Math.floor(this.akumulator / this.langkahMs);
    if (langkah > this.maksLangkah) {
      dibuang += (langkah - this.maksLangkah) * this.langkahMs;
      langkah = this.maksLangkah;
      this.akumulator = 0;
    } else {
      this.akumulator -= langkah * this.langkahMs;
    }
    this.tickKe += langkah;
    return { langkah, alpha: this.akumulator / this.langkahMs, dibuangMs: dibuang };
  }
}

/** Statistik frame time ring-buffer: p50/p95/p99 + maks (ms). */
export class StatistikFrame {
  private sampel: number[];
  private idx = 0;
  private terisi = 0;
  constructor(kapasitas = 240) { this.sampel = new Array(kapasitas).fill(0); }
  catat(ms: number): void {
    this.sampel[this.idx] = ms;
    this.idx = (this.idx + 1) % this.sampel.length;
    if (this.terisi < this.sampel.length) this.terisi++;
  }
  private persentil(p: number): number {
    if (!this.terisi) return 0;
    const urut = this.sampel.slice(0, this.terisi).sort((x, y) => x - y);
    return urut[Math.min(urut.length - 1, Math.floor(p * urut.length))];
  }
  ringkasan(): { n: number; p50: number; p95: number; p99: number; maks: number } {
    return {
      n: this.terisi, p50: this.persentil(0.5), p95: this.persentil(0.95),
      p99: this.persentil(0.99), maks: this.terisi ? Math.max(...this.sampel.slice(0, this.terisi)) : 0,
    };
  }
}

/** Cap DPR fondasi §3.2: min(dpr, 2), 1,5 untuk fill-heavy. */
export function capDpr(dpr: number, fillHeavy = false): number {
  const batas = fillHeavy ? 1.5 : 2;
  return Math.min(Math.max(dpr || 1, 1), batas);
}

/**
 * Jam real-time tycoon: event terjadwal di waktu-simulasi yang
 * ditembakkan tepat saat tick melewatinya (bukan polling per
 * frame). Untuk settle offline, pemanggil memajukan jam sekaligus
 * dan menerima semua event yang jatuh tempo berurutan.
 */
export interface EventTerjadwal<T> { padaMs: number; data: T }
export class JamEvent<T> {
  private antre: EventTerjadwal<T>[] = [];
  jadwalkan(padaMs: number, data: T): void {
    let i = this.antre.length;
    while (i > 0 && this.antre[i - 1].padaMs > padaMs) i--;
    this.antre.splice(i, 0, { padaMs, data });
  }
  /** Ambil semua event dengan padaMs ≤ sekarangMs, berurutan. */
  jatuhTempo(sekarangMs: number): EventTerjadwal<T>[] {
    const out: EventTerjadwal<T>[] = [];
    while (this.antre.length && this.antre[0].padaMs <= sekarangMs) out.push(this.antre.shift()!);
    return out;
  }
  get berikutnyaMs(): number | null { return this.antre[0]?.padaMs ?? null; }
  get jumlah(): number { return this.antre.length; }
  kosongkan(): void { this.antre = []; }
}
