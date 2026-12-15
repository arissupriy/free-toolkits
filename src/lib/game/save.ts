// Save lokal Game Nusantara (fondasi §4): envelope berversi,
// IndexedDB dua slot A/B + pointer meta dalam SATU transaksi
// (crash di tengah = slot lama utuh), load defensif (tolak versi
// lebih baru, migrasi berantai, validasi, pulih dari slot
// cadangan), cap 64 KB/game ditegakkan klien, ekspor/impor kode
// cadangan GN1. gzip+base64url+checksum, persist() sesudah progres
// bermakna, settle offline cap 8 jam @50% sebagai titik awal.
// Inti di atas antarmuka store async agar teruji Node; adaptor
// IndexedDB/localStorage di save-store.ts.

export const CAP_SAVE_BYTES = 64 * 1024;
export const PESAN_PROGRES_LOKAL = 'Progres tersimpan di perangkat ini';

export interface EnvelopeSave<T = unknown> {
  version: number;
  gameId: string;
  savedAtMs: number;
  lastSeenMs: number;
  deviceId: string;
  data: T;
  checksum: string;
}

/** Store KV async; putBanyak WAJIB atomik (satu transaksi IDB). */
export interface StoreSave {
  ambil(kunci: string): Promise<string | null>;
  putBanyak(entri: [string, string][]): Promise<void>;
  hapus(kunci: string): Promise<void>;
}

/** Store memori untuk tes/fallback terakhir. */
export class StoreMemori implements StoreSave {
  peta = new Map<string, string>();
  async ambil(k: string) { return this.peta.get(k) ?? null; }
  async putBanyak(entri: [string, string][]) { for (const [k, v] of entri) this.peta.set(k, v); }
  async hapus(k: string) { this.peta.delete(k); }
}

/** FNV-1a 32-bit hex — deteksi korupsi salin-tempel, bukan anti-cheat. */
export function checksumTeks(teks: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function intiEnvelope<T>(e: Omit<EnvelopeSave<T>, 'checksum'>): string {
  return JSON.stringify([e.version, e.gameId, e.savedAtMs, e.lastSeenMs, e.deviceId, e.data]);
}

export function buatEnvelope<T>(
  gameId: string, version: number, data: T, deviceId: string, sekarangMs: number,
): EnvelopeSave<T> {
  const inti = { version, gameId, savedAtMs: sekarangMs, lastSeenMs: sekarangMs, deviceId, data };
  return { ...inti, checksum: checksumTeks(intiEnvelope(inti)) };
}

export function envelopeUtuh(e: unknown): e is EnvelopeSave {
  if (!e || typeof e !== 'object') return false;
  const o = e as Record<string, unknown>;
  if (!Number.isInteger(o.version) || (o.version as number) < 1) return false;
  if (typeof o.gameId !== 'string' || !o.gameId) return false;
  if (typeof o.savedAtMs !== 'number' || typeof o.lastSeenMs !== 'number') return false;
  if (typeof o.deviceId !== 'string' || typeof o.checksum !== 'string') return false;
  if (!('data' in o)) return false;
  return o.checksum === checksumTeks(intiEnvelope(o as Omit<EnvelopeSave, 'checksum'>));
}

export class SaveTerlaluBesar extends Error {
  bytes: number; cap: number;
  constructor(bytes: number, cap: number) {
    super(`Save ${bytes} byte melebihi cap ${cap} byte per game`);
    this.bytes = bytes; this.cap = cap;
  }
}

export type HasilMuat<T> =
  | { status: 'ok' | 'pulih-dari-cadangan'; data: T; envelope: EnvelopeSave<T>; pesan?: string }
  | { status: 'kosong' | 'rusak' | 'versi-lebih-baru'; data: null; pesan: string };

export interface OpsiSave<T> {
  versiKini: number;
  /** Migrasi data v -> v+1, fungsi murni, disimpan selamanya. */
  migrasi?: Record<number, (data: never) => unknown>;
  /** Validasi range/kunci data sesudah migrasi. */
  validasi?: (data: T) => boolean;
  capBytes?: number;
  deviceId: string;
  sekarang?: () => number;
}

export class PengelolaSave<T> {
  private gameId: string;
  private store: StoreSave;
  private opsi: OpsiSave<T>;
  constructor(gameId: string, store: StoreSave, opsi: OpsiSave<T>) {
    this.gameId = gameId; this.store = store; this.opsi = opsi;
  }
  private kunci(slot: 'a' | 'b' | 'meta'): string { return `save:${this.gameId}:${slot}`; }
  private sekarang(): number { return this.opsi.sekarang?.() ?? Date.now(); }
  private cap(): number { return this.opsi.capBytes ?? CAP_SAVE_BYTES; }

  /** Tulis slot non-aktif + flip pointer dalam satu transaksi. */
  async simpan(data: T): Promise<EnvelopeSave<T>> {
    const env = buatEnvelope(this.gameId, this.opsi.versiKini, data, this.opsi.deviceId, this.sekarang());
    await this.tulisEnvelope(env);
    return env;
  }

  async tulisEnvelope(env: EnvelopeSave<T>): Promise<void> {
    const teks = JSON.stringify(env);
    const bytes = new TextEncoder().encode(teks).length;
    if (bytes > this.cap()) throw new SaveTerlaluBesar(bytes, this.cap());
    const meta = await this.bacaMeta();
    const tujuan: 'a' | 'b' = meta?.aktif === 'a' ? 'b' : 'a';
    await this.store.putBanyak([
      [this.kunci(tujuan), teks],
      [this.kunci('meta'), JSON.stringify({ aktif: tujuan, savedAtMs: env.savedAtMs })],
    ]);
  }

  private async bacaMeta(): Promise<{ aktif: 'a' | 'b' } | null> {
    try {
      const raw = await this.store.ambil(this.kunci('meta'));
      const o = raw ? JSON.parse(raw) : null;
      return o && (o.aktif === 'a' || o.aktif === 'b') ? o : null;
    } catch { return null; }
  }

  private proses(teks: string | null): HasilMuat<T> | null {
    if (!teks) return null;
    let parsed: unknown;
    try { parsed = JSON.parse(teks); } catch { return null; }
    if (!envelopeUtuh(parsed) || parsed.gameId !== this.gameId) return null;
    if (parsed.version > this.opsi.versiKini) {
      return {
        status: 'versi-lebih-baru', data: null,
        pesan: 'Progres ini dibuat versi game yang lebih baru. Perbarui halaman (muat ulang) untuk memainkannya — progresmu tidak dihapus.',
      };
    }
    let data: unknown = parsed.data;
    for (let v = parsed.version; v < this.opsi.versiKini; v++) {
      const langkah = this.opsi.migrasi?.[v];
      if (!langkah) return null;
      data = langkah(data as never);
    }
    if (this.opsi.validasi && !this.opsi.validasi(data as T)) return null;
    return {
      status: 'ok', data: data as T,
      envelope: { ...parsed, version: this.opsi.versiKini, data: data as T },
    };
  }

  /** Load defensif: slot aktif dulu, gagal -> slot cadangan + pesan. */
  async muat(): Promise<HasilMuat<T>> {
    const meta = await this.bacaMeta();
    const urutan: ('a' | 'b')[] = meta?.aktif === 'b' ? ['b', 'a'] : ['a', 'b'];
    let adaIsi = false;
    for (let i = 0; i < urutan.length; i++) {
      const teks = await this.store.ambil(this.kunci(urutan[i]));
      if (teks) adaIsi = true;
      const hasil = this.proses(teks);
      if (hasil?.status === 'versi-lebih-baru') return hasil;
      if (hasil && hasil.status === 'ok') {
        return i === 0 ? hasil : {
          status: 'pulih-dari-cadangan', data: hasil.data, envelope: hasil.envelope,
          pesan: 'Save terakhir rusak, progres dipulihkan dari cadangan sebelumnya.',
        };
      }
    }
    return adaIsi
      ? { status: 'rusak', data: null, pesan: 'Progres tersimpan rusak dan tidak bisa dipulihkan. Kamu bisa mulai baru atau mengimpor kode cadangan.' }
      : { status: 'kosong', data: null, pesan: 'Belum ada progres tersimpan di perangkat ini.' };
  }

  async hapus(): Promise<void> {
    await this.store.hapus(this.kunci('a'));
    await this.store.hapus(this.kunci('b'));
    await this.store.hapus(this.kunci('meta'));
  }
}

// --- Ekspor/impor kode cadangan GN1. (fondasi §4.5) ---

function base64UrlEncode(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function base64UrlDecode(teks: string): Uint8Array {
  const b64 = teks.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function gzip(bytes: Uint8Array, mode: 'gzip' | 'gunzip'): Promise<Uint8Array> {
  const Stream = mode === 'gzip' ? CompressionStream : DecompressionStream;
  if (typeof Stream === 'undefined') {
    throw new Error('Browser ini belum mendukung kode cadangan terkompresi (butuh Safari 16.4+/Chrome 80+/Firefox 113+).');
  }
  const aliran = new Blob([bytes as BlobPart]).stream()
    .pipeThrough(new Stream('gzip') as TransformStream);
  return new Uint8Array(await new Response(aliran).arrayBuffer());
}

export async function eksporKode<T>(env: EnvelopeSave<T>): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(env));
  return 'GN1.' + base64UrlEncode(await gzip(bytes, 'gzip'));
}

/** Dekode + validasi penuh; melempar Error berpesan Indonesia. */
export async function imporKode<T>(
  kode: string, gameId: string, versiKini: number,
): Promise<EnvelopeSave<T>> {
  const bersih = kode.trim().replace(/\s+/g, '');
  if (!bersih.startsWith('GN1.')) throw new Error('Kode cadangan harus diawali GN1. — periksa salinanmu.');
  let parsed: unknown;
  try {
    const bytes = await gzip(base64UrlDecode(bersih.slice(4)), 'gunzip');
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) {
    if (e instanceof Error && e.message.includes('belum mendukung')) throw e;
    throw new Error('Kode cadangan rusak atau tidak lengkap — salin ulang seluruh kodenya.');
  }
  if (!envelopeUtuh(parsed)) throw new Error('Kode cadangan rusak (checksum tidak cocok) — salin ulang seluruh kodenya.');
  if (parsed.gameId !== gameId) throw new Error('Kode cadangan ini untuk game lain.');
  if (parsed.version > versiKini) throw new Error('Kode cadangan dari versi game yang lebih baru — muat ulang halaman dulu.');
  const bytes = new TextEncoder().encode(JSON.stringify(parsed)).length;
  if (bytes > CAP_SAVE_BYTES) throw new SaveTerlaluBesar(bytes, CAP_SAVE_BYTES);
  return parsed as EnvelopeSave<T>;
}

// --- Autosave, penanda darurat, persist, settle offline ---

/**
 * Autosave di batas aman ter-throttle: minta() menandai kotor,
 * batasAman() (checkpoint/pause/pagehide) menulis bila sudah
 * lewat interval minimum atau dipaksa.
 */
export class Autosave {
  private kotor = false;
  private terakhirMs = -Infinity;
  private tulis: () => Promise<void>;
  private intervalMs: number;
  private sekarang: () => number;
  constructor(tulis: () => Promise<void>, intervalMs = 5000, sekarang: () => number = Date.now) {
    this.tulis = tulis; this.intervalMs = intervalMs; this.sekarang = sekarang;
  }
  minta(): void { this.kotor = true; }
  async batasAman(paksa = false): Promise<boolean> {
    if (!this.kotor) return false;
    const kini = this.sekarang();
    if (!paksa && kini - this.terakhirMs < this.intervalMs) return false;
    this.kotor = false;
    this.terakhirMs = kini;
    await this.tulis();
    return true;
  }
  get adaKotor(): boolean { return this.kotor; }
}

/** Penanda lastSeen sinkron darurat (pagehide; IDB async bisa tak commit). */
export function tulisPenandaDarurat(
  storage: { setItem(k: string, v: string): void }, gameId: string, ms: number,
): void {
  try { storage.setItem(`free.game.${gameId}.lastSeen`, String(ms)); } catch { /* abaikan */ }
}
export function bacaPenandaDarurat(
  storage: { getItem(k: string): string | null }, gameId: string,
): number | null {
  try {
    const v = Number(storage.getItem(`free.game.${gameId}.lastSeen`));
    return Number.isFinite(v) && v > 0 ? v : null;
  } catch { return null; }
}

/** Minta storage persisten — panggil HANYA sesudah progres bermakna. */
export async function mintaPersist(
  sm: { persist?: () => Promise<boolean>; persisted?: () => Promise<boolean> } | undefined,
): Promise<boolean> {
  try {
    if (!sm?.persist) return false;
    if (sm.persisted && await sm.persisted()) return true;
    return await sm.persist();
  } catch { return false; }
}

/** Id perangkat acak per browser (deteksi konflik kelak). */
export function idPerangkat(
  storage: { getItem(k: string): string | null; setItem(k: string, v: string): void },
  acak: () => string = () => [...crypto.getRandomValues(new Uint8Array(8))]
    .map((b) => b.toString(16).padStart(2, '0')).join(''),
): string {
  try {
    const ada = storage.getItem('free.game.deviceId');
    if (ada) return ada;
    const baru = acak();
    storage.setItem('free.game.deviceId', baru);
    return baru;
  } catch { return acak(); }
}

/**
 * Settle offline titik awal fondasi §4.4: cap 8 jam, efisiensi
 * 50%, dinyatakan terbuka ke pemain. Jam mundur -> bayar 0, tanpa
 * hukuman. Pecahan dipertahankan; pembulatan urusan tampilan.
 */
export function hitungOffline(opsi: {
  lastSeenMs: number; sekarangMs: number; ratePerJam: number;
  capJam?: number; efisiensi?: number;
}): { elapsedMs: number; dibayarMs: number; hasil: number; terpotongCap: boolean } {
  const capMs = (opsi.capJam ?? 8) * 3600_000;
  const elapsedMs = Math.max(0, opsi.sekarangMs - opsi.lastSeenMs);
  const dibayarMs = Math.min(elapsedMs, capMs);
  return {
    elapsedMs, dibayarMs,
    hasil: (dibayarMs / 3600_000) * opsi.ratePerJam * (opsi.efisiensi ?? 0.5),
    terpotongCap: elapsedMs > capMs,
  };
}
