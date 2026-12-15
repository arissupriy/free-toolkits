// Bus audio game (fondasi §3.4, skill audio-design): music/sfx/ui
// -> master -> compressor (limiter) -> destination. AudioContext
// HANYA lahir dari gesture asli pemain (tombol Main) — konstruktor
// dan setting tidak menyentuh WebAudio sama sekali (dibuktikan
// smoke: 0 AudioContext sebelum gesture). SFX sintesis prosedural
// berkualitas: resep nada berlapis (fundamental + harmonik),
// envelope ADSR yang dipertimbangkan, variasi pitch/volume kecil
// agar pengulangan tidak melelahkan, ducking musik di bawah
// stinger. Setting persisten; mute sejati (gain 0 di master).

export interface SettingAudio {
  master: number; // 0..1 slider
  musik: number;
  sfx: number;
  bisu: boolean;
}
export const SETTING_AUDIO_BAKU: SettingAudio = { master: 0.9, musik: 0.7, sfx: 1, bisu: false };
export const KUNCI_SETTING_AUDIO = 'free.game.audio.v1';

/** Pemetaan slider -> gain kuadrat (persepsi volume lebih linear). */
export function gainSlider(v: number): number {
  const c = Math.min(1, Math.max(0, v));
  return c * c;
}

export function normalisasiSettingAudio(raw: unknown): SettingAudio {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const angka = (v: unknown, baku: number) =>
    (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : baku);
  return {
    master: angka(o.master, SETTING_AUDIO_BAKU.master),
    musik: angka(o.musik, SETTING_AUDIO_BAKU.musik),
    sfx: angka(o.sfx, SETTING_AUDIO_BAKU.sfx),
    bisu: o.bisu === true,
  };
}

export interface NadaSfx {
  /** Frekuensi awal -> akhir (Hz), glide eksponensial. */
  dariHz: number;
  keHz: number;
  mulaiDetik: number;
  durasiDetik: number;
  gelombang: OscillatorType;
  /** Gain puncak nada ini (sebelum bus). */
  gain: number;
  /** Serangan envelope (detik). */
  serangDetik: number;
}
export interface ResepSfx { nada: NadaSfx[]; bus: 'sfx' | 'ui'; duckMusik?: boolean }

const n = (dariHz: number, keHz: number, mulaiDetik: number, durasiDetik: number,
  gelombang: OscillatorType, gain: number, serangDetik = 0.005): NadaSfx =>
  ({ dariHz, keHz, mulaiDetik, durasiDetik, gelombang, gain, serangDetik });

/**
 * Resep SFX baku shell — karakter dipertimbangkan per bunyi:
 * klik kayu (segitiga pendek + ketukan), konfirmasi dua nada naik
 * mayor, batal turun lembut, makan "pop" sine glide naik dengan
 * harmonik, tabrak noise-like sawtooth turun, menang arpeggio
 * pentatonik pelog-ish (1-2-3-5-6) khas Nusantara, kalah turun.
 * Game menambah resepnya sendiri lewat mainkanResep().
 */
export const RESEP_SFX: Record<string, ResepSfx> = {
  klik: { bus: 'ui', nada: [n(880, 660, 0, 0.07, 'triangle', 0.25), n(1760, 1320, 0, 0.04, 'sine', 0.08)] },
  konfirmasi: { bus: 'ui', nada: [n(523.25, 523.25, 0, 0.12, 'triangle', 0.3), n(783.99, 783.99, 0.09, 0.18, 'triangle', 0.3)] },
  batal: { bus: 'ui', nada: [n(392, 329.63, 0, 0.16, 'triangle', 0.25)] },
  jeda: { bus: 'ui', nada: [n(659.25, 659.25, 0, 0.1, 'sine', 0.25), n(659.25, 659.25, 0.13, 0.1, 'sine', 0.25)] },
  makan: { bus: 'sfx', nada: [n(420, 840, 0, 0.13, 'sine', 0.45, 0.008), n(1260, 1680, 0.02, 0.09, 'sine', 0.12)] },
  lompat: { bus: 'sfx', nada: [n(300, 620, 0, 0.16, 'sine', 0.3, 0.01)] },
  tabrak: { bus: 'sfx', duckMusik: true, nada: [n(180, 55, 0, 0.35, 'sawtooth', 0.4, 0.003), n(90, 40, 0, 0.4, 'triangle', 0.5, 0.003)] },
  menang: {
    bus: 'sfx', duckMusik: true,
    nada: [523.25, 587.33, 659.25, 783.99, 880].map((f, i) =>
      n(f, f, i * 0.11, 0.34, 'triangle', 0.32, 0.008)),
  },
  kalah: {
    bus: 'sfx', duckMusik: true,
    nada: [392, 349.23, 293.66, 261.63].map((f, i) =>
      n(f, f * 0.98, i * 0.16, 0.3, 'triangle', 0.3, 0.01)),
  },
  koin: { bus: 'sfx', nada: [n(1318.5, 1318.5, 0, 0.08, 'square', 0.1), n(1760, 1760, 0.07, 0.22, 'square', 0.1)] },
};

export interface StorageSetting {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export class BusAudio {
  setting: SettingAudio;
  private ctx: AudioContext | null = null;
  private gainMaster: GainNode | null = null;
  private gainMusik: GainNode | null = null;
  private gainSfx: GainNode | null = null;
  private gainUi: GainNode | null = null;
  private duckSampai = 0;
  private storage: StorageSetting | null;

  constructor(storage: StorageSetting | null = null) {
    this.storage = storage;
    let raw: unknown = null;
    try { raw = storage ? JSON.parse(storage.getItem(KUNCI_SETTING_AUDIO) ?? 'null') : null; } catch { raw = null; }
    this.setting = normalisasiSettingAudio(raw);
    // Sengaja TIDAK membuat AudioContext di sini (gesture-gated).
  }

  /** True bila AudioContext sudah lahir (untuk smoke/bukti). */
  get konteksLahir(): boolean { return this.ctx !== null; }
  get keadaanKonteks(): string { return this.ctx?.state ?? 'belum-lahir'; }

  /**
   * Lahirkan/resume konteks — WAJIB dipanggil langsung dari handler
   * gesture (klik Main), tanpa await jaringan sebelumnya (Safari).
   */
  bukaDariGesture(): boolean {
    if (typeof AudioContext === 'undefined') return false;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const kompresor = this.ctx.createDynamicsCompressor();
      kompresor.threshold.value = -12;
      kompresor.knee.value = 18;
      kompresor.ratio.value = 12;
      kompresor.attack.value = 0.003;
      kompresor.release.value = 0.18;
      kompresor.connect(this.ctx.destination);
      this.gainMaster = this.ctx.createGain();
      this.gainMaster.connect(kompresor);
      const buat = () => { const g = this.ctx!.createGain(); g.connect(this.gainMaster!); return g; };
      this.gainMusik = buat(); this.gainSfx = buat(); this.gainUi = buat();
      this.terapkanSetting();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    return true;
  }

  /** Tab kembali terlihat: resume lagi bila browser men-suspend. */
  saatTerlihat(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  ubahSetting(sebagian: Partial<SettingAudio>): void {
    this.setting = normalisasiSettingAudio({ ...this.setting, ...sebagian });
    try { this.storage?.setItem(KUNCI_SETTING_AUDIO, JSON.stringify(this.setting)); } catch { /* penuh/private */ }
    this.terapkanSetting();
  }

  private terapkanSetting(): void {
    if (!this.ctx || !this.gainMaster || !this.gainMusik || !this.gainSfx || !this.gainUi) return;
    const t = this.ctx.currentTime;
    const master = this.setting.bisu ? 0 : gainSlider(this.setting.master);
    this.gainMaster.gain.setTargetAtTime(master, t, 0.02);
    this.gainSfx.gain.setTargetAtTime(gainSlider(this.setting.sfx), t, 0.02);
    this.gainUi.gain.setTargetAtTime(gainSlider(this.setting.sfx), t, 0.02);
    if (t >= this.duckSampai) {
      this.gainMusik.gain.setTargetAtTime(gainSlider(this.setting.musik), t, 0.05);
    }
  }

  /** Ducking: turunkan musik sesaat di bawah stinger besar. */
  private duck(durasiDetik: number): void {
    if (!this.ctx || !this.gainMusik) return;
    const t = this.ctx.currentTime;
    this.duckSampai = t + durasiDetik;
    const g = this.gainMusik.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(gainSlider(this.setting.musik) * 0.25, t, 0.03);
    g.setTargetAtTime(gainSlider(this.setting.musik), t + durasiDetik, 0.12);
  }

  /**
   * Mainkan resep dengan variasi pitch/volume kecil (acakVisual
   * 0..1 dari pemanggil agar tes deterministik bisa menyuplai 0,5
   * = tanpa variasi). Tanpa konteks (belum gesture) = diam jujur.
   */
  mainkanResep(resep: ResepSfx, acakVisual = Math.random()): boolean {
    if (!this.ctx || !this.gainSfx || !this.gainUi) return false;
    const bus = resep.bus === 'ui' ? this.gainUi : this.gainSfx;
    const t0 = this.ctx.currentTime + 0.001;
    const faktorPitch = 1 + (acakVisual - 0.5) * 0.06; // ±3%
    const faktorGain = 1 + (acakVisual - 0.5) * 0.16; // ±8%
    let akhir = 0;
    for (const nada of resep.nada) {
      const osc = this.ctx.createOscillator();
      osc.type = nada.gelombang;
      const mulai = t0 + nada.mulaiDetik;
      osc.frequency.setValueAtTime(Math.max(20, nada.dariHz * faktorPitch), mulai);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, nada.keHz * faktorPitch), mulai + nada.durasiDetik);
      const g = this.ctx.createGain();
      const puncak = nada.gain * faktorGain;
      g.gain.setValueAtTime(0, mulai);
      g.gain.linearRampToValueAtTime(puncak, mulai + nada.serangDetik);
      // Peluruhan eksponensial ke nyaris nol: ekor alami, tanpa klik.
      g.gain.exponentialRampToValueAtTime(0.0001, mulai + nada.durasiDetik);
      osc.connect(g); g.connect(bus);
      osc.start(mulai); osc.stop(mulai + nada.durasiDetik + 0.02);
      akhir = Math.max(akhir, nada.mulaiDetik + nada.durasiDetik);
    }
    if (resep.duckMusik) this.duck(akhir + 0.15);
    return true;
  }

  mainkan(nama: string, acakVisual?: number): boolean {
    const resep = RESEP_SFX[nama];
    return resep ? this.mainkanResep(resep, acakVisual) : false;
  }
}
