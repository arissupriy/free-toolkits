// Klien sinkronisasi Game Nusantara GAM-3 (fondasi §5.2/§6.2-6.3):
// local-first — IndexedDB tetap otoritas, sync efek samping.
// Anggaran otomatis ≤6 request/sesi halaman, debounce batas aman,
// antrean offline (tanda kotor persisten, kirim sekali saat
// online), konflik 409 tidak pernah ditimpa diam-diam: pemain
// memilih. Tanpa petunjuk login lokal, nol request API (kuota +
// privasi pemain tanpa akun tidak tersentuh).

import {
  eksporKode, imporKode, type EnvelopeSave, type StoreSave,
} from './save.ts';

export class GalatApi extends Error {
  status: number; code: string; server: MetaSaveCloud | null;
  constructor(status: number, code: string, message: string, server: MetaSaveCloud | null = null) {
    super(message);
    this.status = status; this.code = code; this.server = server;
  }
}

export interface MetaSaveCloud {
  gameId: string; saveVersion: number; clientSavedAtMs: number;
  serverVersion: number; serverUpdatedAt: number;
  deviceId: string; blobBytes: number;
}

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

/** Panggilan API akun; semua mutasi JSON + header klien (CSRF). */
export async function panggilApi<T>(
  path: string, method: string, body?: unknown, fetchFn: FetchFn = fetch,
): Promise<T> {
  const res = await fetchFn(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'x-gn-client': '1',
      ...(method !== 'GET' ? { 'content-type': 'application/json' } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null) as
    { error?: { code: string; message: string }; server?: MetaSaveCloud | null } | null;
  if (!res.ok) {
    throw new GalatApi(res.status, data?.error?.code ?? 'galat',
      data?.error?.message ?? 'Permintaan gagal. Coba lagi nanti.',
      data?.server ?? null);
  }
  return data as T;
}

export interface InfoSesi {
  masuk: boolean;
  akun: { dibuatPada: number } | null;
  turnstileSiteKey: string | null;
}
export const cekSesi = (fetchFn?: FetchFn) =>
  panggilApi<InfoSesi>('/api/auth/session', 'GET', undefined, fetchFn);
export const buatAkun = (turnstileToken: string, fetchFn?: FetchFn) =>
  panggilApi<{ syncCode: string; peringatan: string }>(
    '/api/auth/create', 'POST', { turnstileToken }, fetchFn);
export const masukKode = (code: string, turnstileToken: string, fetchFn?: FetchFn) =>
  panggilApi('/api/auth/redeem', 'POST', { code, turnstileToken }, fetchFn);
export const buatPair = (turnstileToken: string, fetchFn?: FetchFn) =>
  panggilApi<{ pairCode: string; expiresAt: number; peringatan: string }>(
    '/api/auth/pair', 'POST', { turnstileToken }, fetchFn);
export const masukPair = (pairCode: string, turnstileToken: string, fetchFn?: FetchFn) =>
  panggilApi('/api/auth/pair/redeem', 'POST', { pairCode, turnstileToken }, fetchFn);
export const keluarAkun = (fetchFn?: FetchFn) =>
  panggilApi('/api/auth/logout', 'POST', {}, fetchFn);
export const daftarSaveCloud = (fetchFn?: FetchFn) =>
  panggilApi<{ saves: MetaSaveCloud[] }>('/api/saves', 'GET', undefined, fetchFn);
export const hapusSaveCloud = (gameId: string, fetchFn?: FetchFn) =>
  panggilApi<{ terhapus: boolean }>(`/api/saves/${gameId}`, 'DELETE', undefined, fetchFn);
export const eksporAkun = (fetchFn?: FetchFn) =>
  panggilApi<unknown>('/api/account/export', 'GET', undefined, fetchFn);
export const hapusSemuaSave = (fetchFn?: FetchFn) =>
  panggilApi<{ terhapus: number }>('/api/account/delete-saves', 'POST',
    { confirm: 'HAPUS SAVE' }, fetchFn);
export const hapusAkun = (code: string, fetchFn?: FetchFn) =>
  panggilApi<{ terhapus: boolean; catatan: string }>(
    '/api/account/delete', 'POST', { code }, fetchFn);

/** Petunjuk lokal "pernah masuk" agar pemain tanpa akun nol request. */
export const KUNCI_PETUNJUK_MASUK = 'free.game.sync.masuk';
export function petunjukMasuk(
  storage: { getItem(k: string): string | null },
): boolean {
  try { return storage.getItem(KUNCI_PETUNJUK_MASUK) === '1'; } catch { return false; }
}
export function setPetunjukMasuk(
  storage: { setItem(k: string, v: string): void; removeItem(k: string): void },
  masuk: boolean,
): void {
  try {
    if (masuk) storage.setItem(KUNCI_PETUNJUK_MASUK, '1');
    else storage.removeItem(KUNCI_PETUNJUK_MASUK);
  } catch { /* abaikan */ }
}

interface MetaSync {
  baseVersion: number;
  dirty: boolean;
  akunDibuatPada: number | null;
  terakhirSyncMs: number | null;
}
const META_AWAL: MetaSync = {
  baseVersion: 0, dirty: false, akunDibuatPada: null, terakhirSyncMs: null,
};

export type HasilSync =
  | { jenis: 'belum-masuk' }
  | { jenis: 'tersinkron'; serverVersion: number }
  | { jenis: 'diterapkan-dari-cloud'; serverVersion: number }
  | { jenis: 'terkirim'; serverVersion: number }
  | { jenis: 'antre-offline' }
  | { jenis: 'anggaran-habis' }
  | { jenis: 'konflik'; cloud: MetaSaveCloud }
  | { jenis: 'galat'; pesan: string };

export interface OpsiKlienSync<T> {
  gameId: string;
  versiKini: number;
  store: StoreSave;
  deviceId: string;
  fetchFn?: FetchFn;
  sekarang?: () => number;
  /** Envelope lokal terkini (null bila belum ada progres). */
  ambilEnvelope: () => Promise<EnvelopeSave<T> | null>;
  /** Terapkan envelope cloud ke save lokal + state game. */
  terapkanEnvelope: (env: EnvelopeSave<T>) => Promise<void>;
  /** Anggaran request otomatis per sesi halaman (fondasi: ≤6). */
  anggaranOtomatis?: number;
  /** Jeda minimum antar-kirim otomatis (debounce). */
  jedaOtomatisMs?: number;
}

export class KlienSync<T> {
  private opsi: OpsiKlienSync<T>;
  private fetchFn: FetchFn;
  private sekarang: () => number;
  private anggaran: number;
  private terpakaiOtomatis = 0;
  private kirimTerakhirMs = -Infinity;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Konflik menunggu pilihan pemain (tidak pernah ditimpa diam-diam). */
  konflik: MetaSaveCloud | null = null;
  statusTerakhir: HasilSync = { jenis: 'belum-masuk' };

  constructor(opsi: OpsiKlienSync<T>) {
    this.opsi = opsi;
    this.fetchFn = opsi.fetchFn ?? fetch;
    this.sekarang = opsi.sekarang ?? Date.now;
    this.anggaran = opsi.anggaranOtomatis ?? 6;
  }
  get permintaanOtomatisTerpakai(): number { return this.terpakaiOtomatis; }
  private kunciMeta(): string { return `sync:${this.opsi.gameId}:meta`; }

  async muatMeta(): Promise<MetaSync> {
    try {
      const raw = await this.opsi.store.ambil(this.kunciMeta());
      const o = raw ? JSON.parse(raw) : null;
      if (o && Number.isInteger(o.baseVersion)) return { ...META_AWAL, ...o };
    } catch { /* meta rusak = mulai dari awal, konflik menjaga keamanan */ }
    return { ...META_AWAL };
  }
  private async adaCatatanMeta(): Promise<boolean> {
    try { return (await this.opsi.store.ambil(this.kunciMeta())) !== null; }
    catch { return false; }
  }
  private async simpanMeta(meta: MetaSync): Promise<void> {
    await this.opsi.store.putBanyak([[this.kunciMeta(), JSON.stringify(meta)]]);
  }
  /** Tandai progres lokal berubah (antrean offline persisten). */
  async tandaiKotor(): Promise<void> {
    const meta = await this.muatMeta();
    if (!meta.dirty) { meta.dirty = true; await this.simpanMeta(meta); }
  }
  async adaKotor(): Promise<boolean> { return (await this.muatMeta()).dirty; }

  private pakaiAnggaran(manual: boolean): boolean {
    if (manual) return true;
    if (this.terpakaiOtomatis >= this.anggaran) return false;
    this.terpakaiOtomatis++;
    return true;
  }
  private catat(hasil: HasilSync): HasilSync {
    this.statusTerakhir = hasil;
    return hasil;
  }

  /**
   * Rekonsiliasi saat game dibuka / sesudah masuk: sesi -> tarik
   * cloud -> terapkan / kirim / konflik. Tanpa petunjuk login dan
   * tanpa paksaan manual, tidak ada request sama sekali.
   */
  async rekonsiliasi(opts: { manual?: boolean; adaPetunjuk: boolean }): Promise<HasilSync> {
    const manual = opts.manual ?? false;
    if (!manual && !opts.adaPetunjuk) return this.catat({ jenis: 'belum-masuk' });
    if (!this.pakaiAnggaran(manual)) return this.catat({ jenis: 'anggaran-habis' });
    let sesi: InfoSesi;
    try {
      sesi = await cekSesi(this.fetchFn);
    } catch { return this.catat({ jenis: 'antre-offline' }); }
    if (!sesi.masuk) return this.catat({ jenis: 'belum-masuk' });
    if (!this.pakaiAnggaran(manual)) return this.catat({ jenis: 'anggaran-habis' });
    let cloud: (MetaSaveCloud & { blob: string }) | null;
    try {
      const r = await panggilApi<{ save: (MetaSaveCloud & { blob: string }) | null }>(
        `/api/saves/${this.opsi.gameId}`, 'GET', undefined, this.fetchFn);
      cloud = r.save;
    } catch (e) {
      return this.catat(e instanceof GalatApi
        ? { jenis: 'galat', pesan: e.message } : { jenis: 'antre-offline' });
    }
    const meta = await this.muatMeta();
    const akunBerubah = meta.akunDibuatPada !== null
      && sesi.akun !== null && meta.akunDibuatPada !== sesi.akun.dibuatPada;
    meta.akunDibuatPada = sesi.akun?.dibuatPada ?? meta.akunDibuatPada;

    if (!cloud) {
      // Akun belum punya save game ini: adopsi progres perangkat
      // (tindakan masuk eksplisit pemain) bila ada.
      meta.baseVersion = 0;
      await this.simpanMeta(meta);
      const env = await this.opsi.ambilEnvelope();
      if (env) return this.kirim(env, meta, manual);
      return this.catat({ jenis: 'tersinkron', serverVersion: 0 });
    }
    // Progres lokal dari sebelum era sync (belum ada catatan meta)
    // diperlakukan kotor: tidak boleh tertimpa cloud diam-diam.
    const kotorEfektif = meta.dirty
      || (!(await this.adaCatatanMeta()) && (await this.opsi.ambilEnvelope()) !== null);
    if (akunBerubah || meta.baseVersion !== cloud.serverVersion) {
      if (kotorEfektif || akunBerubah || meta.baseVersion > cloud.serverVersion) {
        await this.simpanMeta(meta);
        this.konflik = cloud;
        return this.catat({ jenis: 'konflik', cloud });
      }
      // Cloud lebih baru, lokal bersih: terapkan.
      try {
        const env = await imporKode<T>(`GN1.${cloud.blob}`,
          this.opsi.gameId, this.opsi.versiKini);
        await this.opsi.terapkanEnvelope(env);
      } catch (e) {
        return this.catat({ jenis: 'galat',
          pesan: e instanceof Error ? e.message : 'Save tersinkron tidak terbaca.' });
      }
      meta.baseVersion = cloud.serverVersion;
      meta.dirty = false;
      meta.terakhirSyncMs = this.sekarang();
      await this.simpanMeta(meta);
      return this.catat({ jenis: 'diterapkan-dari-cloud', serverVersion: cloud.serverVersion });
    }
    // Versi sama: kirim bila kotor, selain itu tersinkron.
    await this.simpanMeta(meta);
    if (meta.dirty) {
      const env = await this.opsi.ambilEnvelope();
      if (env) return this.kirim(env, meta, manual);
    }
    return this.catat({ jenis: 'tersinkron', serverVersion: cloud.serverVersion });
  }

  private async kirim(
    env: EnvelopeSave<T>, meta: MetaSync, manual: boolean, basePaksa?: number,
  ): Promise<HasilSync> {
    if (!this.pakaiAnggaran(manual)) return this.catat({ jenis: 'anggaran-habis' });
    const blob = (await eksporKode(env)).slice('GN1.'.length);
    try {
      const r = await panggilApi<{ serverVersion: number }>(
        `/api/saves/${this.opsi.gameId}`, 'PUT', {
          blob, saveVersion: env.version, clientSavedAtMs: env.savedAtMs,
          deviceId: this.opsi.deviceId, baseVersion: basePaksa ?? meta.baseVersion,
        }, this.fetchFn);
      meta.baseVersion = r.serverVersion;
      meta.dirty = false;
      meta.terakhirSyncMs = this.sekarang();
      this.kirimTerakhirMs = this.sekarang();
      this.konflik = null;
      await this.simpanMeta(meta);
      return this.catat({ jenis: 'terkirim', serverVersion: r.serverVersion });
    } catch (e) {
      if (e instanceof GalatApi && e.status === 409 && e.server) {
        this.konflik = e.server;
        return this.catat({ jenis: 'konflik', cloud: e.server });
      }
      if (e instanceof GalatApi) return this.catat({ jenis: 'galat', pesan: e.message });
      // Jaringan gagal: antrean offline tetap kotor, coba lagi nanti.
      meta.dirty = true;
      await this.simpanMeta(meta);
      return this.catat({ jenis: 'antre-offline' });
    }
  }

  /**
   * Kirim di batas aman (checkpoint/jeda/pagehide/manual).
   * Otomatis ter-debounce + ter-anggaran; manual selalu jalan.
   */
  async dorong(opts: { manual?: boolean; adaPetunjuk: boolean }): Promise<HasilSync> {
    const manual = opts.manual ?? false;
    if (!manual && !opts.adaPetunjuk) return this.catat({ jenis: 'belum-masuk' });
    const meta = await this.muatMeta();
    if (!meta.dirty && !manual) {
      return this.catat({ jenis: 'tersinkron', serverVersion: meta.baseVersion });
    }
    const jeda = this.opsi.jedaOtomatisMs ?? 60_000;
    if (!manual && this.sekarang() - this.kirimTerakhirMs < jeda) {
      this.jadwalkan(opts.adaPetunjuk);
      return this.catat({ jenis: 'antre-offline' });
    }
    const env = await this.opsi.ambilEnvelope();
    if (!env) return this.catat({ jenis: 'tersinkron', serverVersion: meta.baseVersion });
    return this.kirim(env, meta, manual);
  }

  private jadwalkan(adaPetunjuk: boolean): void {
    if (this.timer) return;
    const jeda = this.opsi.jedaOtomatisMs ?? 60_000;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.dorong({ adaPetunjuk });
    }, jeda);
    (this.timer as { unref?: () => void }).unref?.();
  }

  /** Pilihan pemain atas konflik — satu-satunya jalan menimpa. */
  async selesaikanKonflik(pilihan: 'lokal' | 'cloud'): Promise<HasilSync> {
    const cloud = this.konflik;
    if (!cloud) return this.catat({ jenis: 'galat', pesan: 'Tidak ada konflik menunggu.' });
    const meta = await this.muatMeta();
    if (pilihan === 'lokal') {
      const env = await this.opsi.ambilEnvelope();
      if (!env) return this.catat({ jenis: 'galat', pesan: 'Tidak ada progres lokal.' });
      return this.kirim(env, meta, true, cloud.serverVersion);
    }
    try {
      const r = await panggilApi<{ save: (MetaSaveCloud & { blob: string }) | null }>(
        `/api/saves/${this.opsi.gameId}`, 'GET', undefined, this.fetchFn);
      if (!r.save) return this.catat({ jenis: 'galat', pesan: 'Save tersinkron sudah tidak ada.' });
      const env = await imporKode<T>(`GN1.${r.save.blob}`,
        this.opsi.gameId, this.opsi.versiKini);
      await this.opsi.terapkanEnvelope(env);
      meta.baseVersion = r.save.serverVersion;
      meta.dirty = false;
      meta.terakhirSyncMs = this.sekarang();
      this.konflik = null;
      await this.simpanMeta(meta);
      return this.catat({ jenis: 'diterapkan-dari-cloud', serverVersion: r.save.serverVersion });
    } catch (e) {
      return this.catat(e instanceof GalatApi
        ? { jenis: 'galat', pesan: e.message } : { jenis: 'antre-offline' });
    }
  }

  /** Lupakan meta lokal (keluar akun / hapus akun). */
  async lupakan(): Promise<void> {
    this.konflik = null;
    await this.opsi.store.hapus(this.kunciMeta());
  }
}
