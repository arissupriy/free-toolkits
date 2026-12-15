// Lapisan input aksi bernama (fondasi §3.3, skill input-systems):
// gameplay membaca aksi ('geser-kiri', 'konfirmasi', 'jeda'),
// binding sentuh/keyboard/mouse/gamepad adalah data. Edge vs held
// dibedakan, aksi diskret ter-buffer 0,1–0,2 detik game-time agar
// ketukan di antara tick tidak hilang, deadzone radial + rescale
// untuk analog. Inti murni teruji Node (waktu disuplai pemanggil);
// pemasangan listener DOM ada di shell.ts.

export type PerangkatInput = 'sentuh' | 'keyboard' | 'mouse' | 'gamepad';

export interface BindingAksi {
  /** Kode KeyboardEvent.code, mis. 'ArrowLeft', 'KeyA', 'Space'. */
  tombol?: string[];
  /** Indeks tombol gamepad standar (0=A,1=B,9=Start,12-15=dpad). */
  gamepad?: number[];
}

export type PetaBinding = Record<string, BindingAksi>;

/** Binding baku gelombang-1; game menimpa/menambah per kebutuhan. */
export const BINDING_BAKU: PetaBinding = {
  'geser-kiri': { tombol: ['ArrowLeft', 'KeyA'], gamepad: [14] },
  'geser-kanan': { tombol: ['ArrowRight', 'KeyD'], gamepad: [15] },
  'geser-atas': { tombol: ['ArrowUp', 'KeyW'], gamepad: [12] },
  'geser-bawah': { tombol: ['ArrowDown', 'KeyS'], gamepad: [13] },
  konfirmasi: { tombol: ['Enter', 'Space'], gamepad: [0] },
  batal: { tombol: ['Escape', 'Backspace'], gamepad: [1] },
  jeda: { tombol: ['KeyP', 'Escape'], gamepad: [9] },
};

interface KeadaanAksi {
  /** Sumber yang sedang menahan aksi ini (kode tombol/'sentuh'/'pad0'). */
  penahan: Set<string>;
  /** Waktu tekan terakhir (ms game-time) untuk buffer. */
  tekanPadaMs: number;
  /** Edge belum dikonsumsi simulasi. */
  edge: boolean;
}

export class InputAksi {
  private keadaan = new Map<string, KeadaanAksi>();
  private binding: PetaBinding;
  /** Jendela buffer aksi diskret (ms). Fondasi: 100–200. */
  readonly bufferMs: number;
  perangkatTerakhir: PerangkatInput = 'sentuh';

  constructor(binding: PetaBinding = BINDING_BAKU, bufferMs = 150) {
    this.binding = binding;
    this.bufferMs = bufferMs;
    for (const aksi of Object.keys(binding)) {
      this.keadaan.set(aksi, { penahan: new Set(), tekanPadaMs: -Infinity, edge: false });
    }
  }

  private aksiUntukKode(kode: string): string[] {
    return Object.entries(this.binding)
      .filter(([, b]) => b.tombol?.includes(kode)).map(([a]) => a);
  }
  private aksiUntukPad(indeks: number): string[] {
    return Object.entries(this.binding)
      .filter(([, b]) => b.gamepad?.includes(indeks)).map(([a]) => a);
  }

  /** Tekan dari sumber mana pun; id sumber membedakan penahan. */
  tekan(aksi: string, sumber: string, sekarangMs: number, perangkat: PerangkatInput): void {
    const k = this.keadaan.get(aksi);
    if (!k) return;
    this.perangkatTerakhir = perangkat;
    if (!k.penahan.has(sumber)) {
      if (k.penahan.size === 0) { k.edge = true; k.tekanPadaMs = sekarangMs; }
      k.penahan.add(sumber);
    }
  }
  lepas(aksi: string, sumber: string): void {
    this.keadaan.get(aksi)?.penahan.delete(sumber);
  }
  tekanKode(kode: string, sekarangMs: number): boolean {
    const aksi = this.aksiUntukKode(kode);
    for (const a of aksi) this.tekan(a, `kb:${kode}`, sekarangMs, 'keyboard');
    return aksi.length > 0;
  }
  lepasKode(kode: string): void {
    for (const a of this.aksiUntukKode(kode)) this.lepas(a, `kb:${kode}`);
  }
  /** Poll gamepad: daftar indeks tombol yang sedang tertekan. */
  pollGamepad(tertekan: readonly number[], sekarangMs: number): void {
    const set = new Set(tertekan);
    for (const [aksi, b] of Object.entries(this.binding)) {
      for (const i of b.gamepad ?? []) {
        if (set.has(i)) this.tekan(aksi, `pad:${i}`, sekarangMs, 'gamepad');
        else this.lepas(aksi, `pad:${i}`);
      }
    }
  }
  /** Lepas semua (blur/pause): tidak ada aksi nyangkut. */
  lepasSemua(): void {
    for (const k of this.keadaan.values()) { k.penahan.clear(); k.edge = false; }
  }

  /** Sedang ditahan? */
  ditahan(aksi: string): boolean {
    return (this.keadaan.get(aksi)?.penahan.size ?? 0) > 0;
  }
  /**
   * Konsumsi edge ter-buffer: true sekali bila aksi ditekan dalam
   * jendela buffer sebelum `sekarangMs` (game-time). Inilah yang
   * dibaca tick simulasi agar input antar-tick tidak hilang dan
   * tidak dobel.
   */
  konsumsi(aksi: string, sekarangMs: number): boolean {
    const k = this.keadaan.get(aksi);
    if (!k || !k.edge) return false;
    k.edge = false;
    return sekarangMs - k.tekanPadaMs <= this.bufferMs;
  }
  /** Intip edge tanpa mengonsumsi. */
  adaEdge(aksi: string, sekarangMs: number): boolean {
    const k = this.keadaan.get(aksi);
    return Boolean(k?.edge && sekarangMs - k.tekanPadaMs <= this.bufferMs);
  }
}

/**
 * Deadzone radial + rescale analog (stick virtual/fisik): di dalam
 * deadzone = (0,0); di luar, magnitudo dipetakan ulang [dz,1]->[0,1]
 * agar gerak halus mulai dari nol, arah dipertahankan.
 */
export function deadzoneRadial(
  x: number, y: number, deadzone = 0.18,
): { x: number; y: number; magnitudo: number } {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone || mag === 0) return { x: 0, y: 0, magnitudo: 0 };
  const skala = Math.min(1, (mag - deadzone) / (1 - deadzone)) / mag;
  return { x: x * skala, y: y * skala, magnitudo: Math.min(1, (mag - deadzone) / (1 - deadzone)) };
}

/** Arah dominan dari vektor (swipe/dpad analog) -> aksi geser. */
export function arahDominan(x: number, y: number, ambang = 0.35): string | null {
  if (Math.hypot(x, y) < ambang) return null;
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'geser-kanan' : 'geser-kiri';
  return y > 0 ? 'geser-bawah' : 'geser-atas';
}
