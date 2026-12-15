// Data save Ular Klasik (spec §5) di atas envelope shell
// PengelolaSave (A/B IndexedDB, cap 64 KB, kode cadangan GN1.).
// Isi v1: terbaik per mode, total, snapshot run berjalan persis
// (termasuk state RNG -> spawn resume identik), pengaturan game.
// Normalisasi defensif: data lama/kurang field dilengkapi, data
// mustahil ditolak jujur (bukan crash, bukan skor karangan).

import { PengelolaSave, type StoreSave } from './save.ts';
import {
  MODE_ULAR, UKURAN_PAPAN, type ModeUlar, type StateUlar,
} from './ular-rules.ts';

export const ID_GAME_ULAR = 'ular-klasik';
export const VERSI_SAVE_ULAR = 1;

export interface TerbaikMode {
  skor: number; panjang: number; buah: number; tanggal: string | null;
}
export interface PengaturanUlar {
  suaraBelok: boolean;
  gerakDiskret: boolean;
  dpadSelalu: boolean;
  kontrasTinggi: boolean;
}
export interface DataUlar {
  v: 1;
  terbaik: Record<ModeUlar, TerbaikMode>;
  total: { main: number; buah: number; bonus: number };
  run: StateUlar | null;
  pengaturan: PengaturanUlar;
}

const terbaikKosong = (): TerbaikMode => ({ skor: 0, panjang: 0, buah: 0, tanggal: null });

export function dataUlarKosong(): DataUlar {
  return {
    v: 1,
    terbaik: { klasik: terbaikKosong(), rintangan: terbaikKosong(), kecepatan: terbaikKosong() },
    total: { main: 0, buah: 0, bonus: 0 },
    run: null,
    pengaturan: {
      suaraBelok: false, gerakDiskret: false, dpadSelalu: false, kontrasTinggi: false,
    },
  };
}

const angkaAman = (v: unknown, maks = 10_000_000): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), maks) : 0;

function runSah(run: unknown): run is StateUlar {
  if (!run || typeof run !== 'object') return false;
  const r = run as StateUlar;
  if (!(r.mode in MODE_ULAR) || r.status !== 'jalan') return false;
  if (!Array.isArray(r.ular) || r.ular.length < 1 || r.ular.length > UKURAN_PAPAN ** 2) return false;
  const selSah = (s: unknown) => {
    const c = s as { x: unknown; y: unknown };
    return Number.isInteger(c?.x) && Number.isInteger(c?.y)
      && (c.x as number) >= 0 && (c.x as number) < UKURAN_PAPAN
      && (c.y as number) >= 0 && (c.y as number) < UKURAN_PAPAN;
  };
  if (!r.ular.every(selSah) || !selSah(r.buah)) return false;
  if (new Set(r.ular.map((s) => `${s.x},${s.y}`)).size !== r.ular.length) return false;
  if (!['atas', 'bawah', 'kiri', 'kanan'].includes(r.arah)) return false;
  if (!Array.isArray(r.buffer) || r.buffer.length > 3) return false;
  if (!Array.isArray(r.rngState) || r.rngState.length !== 4
    || !r.rngState.every((n) => Number.isInteger(n))) return false;
  if (r.tataLetak < -1 || r.tataLetak > 5) return false;
  if (r.bonus !== null && (!selSah(r.bonus)
    || typeof r.bonus.sisaMs !== 'number' || typeof r.bonus.totalMs !== 'number')) return false;
  return [r.skor, r.buahDimakan, r.bonusDimakan, r.tumbuh, r.tick]
    .every((n) => Number.isFinite(n) && n >= 0);
}

/**
 * Normalisasi/migrasi data mentah -> DataUlar v1. Fixture lama
 * (tanpa total/pengaturan/run) dilengkapi; run mustahil dibuang
 * (terbaik dipertahankan); bukan objek sama sekali -> null.
 */
export function normalisasiDataUlar(raw: unknown): DataUlar | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const data = dataUlarKosong();
  const terbaik = (o.terbaik ?? {}) as Record<string, Record<string, unknown>>;
  for (const mode of Object.keys(MODE_ULAR) as ModeUlar[]) {
    const t = terbaik[mode];
    if (t && typeof t === 'object') {
      data.terbaik[mode] = {
        skor: angkaAman(t.skor), panjang: angkaAman(t.panjang, 441),
        buah: angkaAman(t.buah),
        tanggal: typeof t.tanggal === 'string' ? t.tanggal : null,
      };
    }
  }
  const total = (o.total ?? {}) as Record<string, unknown>;
  data.total = {
    main: angkaAman(total.main), buah: angkaAman(total.buah), bonus: angkaAman(total.bonus),
  };
  data.run = runSah(o.run) ? (o.run as StateUlar) : null;
  const p = (o.pengaturan ?? {}) as Record<string, unknown>;
  data.pengaturan = {
    suaraBelok: p.suaraBelok === true,
    gerakDiskret: p.gerakDiskret === true,
    dpadSelalu: p.dpadSelalu === true,
    kontrasTinggi: p.kontrasTinggi === true,
  };
  return data;
}

/**
 * Catat akhir run: terbaik per mode + total diperbarui dan snapshot
 * run dihapus dalam data yang sama (satu tulis A/B atomik shell).
 * Kembalikan true bila rekor baru.
 */
export function catatHasilRun(
  data: DataUlar, run: StateUlar, tanggalIso: string,
): boolean {
  const t = data.terbaik[run.mode];
  const rekor = run.skor > t.skor;
  if (rekor) {
    data.terbaik[run.mode] = {
      skor: run.skor, panjang: run.ular.length,
      buah: run.buahDimakan, tanggal: tanggalIso,
    };
  } else if (run.ular.length > t.panjang) {
    t.panjang = run.ular.length;
  }
  data.total.main++;
  data.total.buah += run.buahDimakan;
  data.total.bonus += run.bonusDimakan;
  data.run = null;
  return rekor;
}

export function buatPengelolaUlar(
  store: StoreSave, deviceId: string,
): PengelolaSave<DataUlar> {
  return new PengelolaSave<DataUlar>(ID_GAME_ULAR, store, {
    versiKini: VERSI_SAVE_ULAR,
    deviceId,
    validasi: (d) => normalisasiDataUlar(d) !== null,
  });
}

/** Ukuran save ter-serialisasi (bukti jauh di bawah cap 64 KB). */
export function ukuranDataUlar(data: DataUlar): number {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}
