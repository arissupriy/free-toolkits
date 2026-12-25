// Studio Film fase 3 — proyek IndexedDB lokal: simpan/muat/daftar/hapus
// proyek beserta Blob aset (gambar + audio berkas pengguna), plus slot
// autosave tunggal. Semua di perangkat pengguna, tidak pernah diunggah.
//
// Batas dinyatakan jujur dan ditegakkan sebelum menulis: maks 20 proyek
// bernama dan maks 512 MiB total perkiraan payload. Kuota nyata browser
// bisa lebih kecil (terutama Safari/iOS) — kegagalan tulis diteruskan
// sebagai pesan, proyek lama tidak pernah dibuang diam-diam.

import { perkirakanUkuran } from './proyek.ts';
import { parseProject, type FilmProject } from './studio-film.ts';

export const FILM_DB = 'free-toolkits-studio-film';
export const FILM_STORE = 'proyek';
export const AUTOSAVE_ID = '__autosave';
export const MAKS_PROYEK_FILM = 20;
export const MAKS_TOTAL_FILM_BYTES = 512 * 1048576;

export interface FilmProjectRecord {
  id: string;
  nama: string;
  dibuat: number;
  diubah: number;
  /** Perkiraan byte payload (proyek JSON + Blob aset). */
  ukuran: number;
  project: FilmProject;
  /** Blob aset per assetId (gambar + audio), structured-cloneable. */
  assets: Record<string, Blob>;
}
export type FilmProjectMeta = Omit<FilmProjectRecord, 'project' | 'assets'>;

export function ukuranRecord(
  project: FilmProject, assets: Record<string, Blob>,
): number {
  return perkirakanUkuran(project)
    + Object.values(assets).reduce((sum, blob) => sum + blob.size, 0);
}

export type HasilBatasFilm =
  | { ok: true }
  | { ok: false; alasan: 'jumlah' | 'ukuran'; pesanId: string; pesanEn: string };

/** Cek batas sebelum simpan. Mengganti proyek yang sama (id sama)
 *  tidak dihitung dobel; autosave tidak dihitung jumlah proyek. */
export function cekBatasFilm(
  metas: FilmProjectMeta[], idBaru: string, ukuranBaru: number,
): HasilBatasFilm {
  const bernama = metas.filter((m) => m.id !== AUTOSAVE_ID);
  const mengganti = bernama.some((m) => m.id === idBaru);
  if (idBaru !== AUTOSAVE_ID && !mengganti && bernama.length >= MAKS_PROYEK_FILM) {
    return {
      ok: false, alasan: 'jumlah',
      pesanId: `Sudah ${MAKS_PROYEK_FILM} proyek tersimpan (batas lokal). Hapus proyek lama dulu.`,
      pesanEn: `Already ${MAKS_PROYEK_FILM} saved projects (local limit). Delete an old project first.`,
    };
  }
  const totalLain = metas
    .filter((m) => m.id !== idBaru)
    .reduce((sum, m) => sum + m.ukuran, 0);
  if (totalLain + ukuranBaru > MAKS_TOTAL_FILM_BYTES) {
    return {
      ok: false, alasan: 'ukuran',
      pesanId: 'Total proyek lokal akan melewati batas 512 MiB. Hapus proyek/aset besar dulu.',
      pesanEn: 'Local projects would exceed the 512 MiB limit. Delete a large project/asset first.',
    };
  }
  return { ok: true };
}

export function metaFilmValid(x: unknown): x is FilmProjectMeta {
  if (!x || typeof x !== 'object') return false;
  const v = x as Record<string, unknown>;
  return typeof v.id === 'string' && v.id.length > 0
    && typeof v.nama === 'string'
    && typeof v.dibuat === 'number' && typeof v.diubah === 'number'
    && typeof v.ukuran === 'number';
}

/** Validasi record hasil baca: proyek harus lolos parseProject. */
export function recordFilmValid(x: unknown): x is FilmProjectRecord {
  if (!metaFilmValid(x)) return false;
  const v = x as FilmProjectRecord;
  if (!v.assets || typeof v.assets !== 'object') return false;
  try {
    parseProject(JSON.stringify(v.project));
  } catch {
    return false;
  }
  return true;
}

export function urutMetaFilm(metas: FilmProjectMeta[]): FilmProjectMeta[] {
  return [...metas].sort((a, b) => b.diubah - a.diubah);
}

// ---------- IndexedDB ----------

function bukaDb(): Promise<IDBDatabase> {
  return new Promise((selesai, gagal) => {
    const req = indexedDB.open(FILM_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(FILM_STORE)) {
        req.result.createObjectStore(FILM_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => selesai(req.result);
    req.onerror = () => gagal(req.error);
  });
}

async function transaksi<T>(
  mode: IDBTransactionMode,
  jalan: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await bukaDb();
  try {
    return await new Promise<T>((selesai, gagal) => {
      const tx = db.transaction(FILM_STORE, mode);
      const req = jalan(tx.objectStore(FILM_STORE));
      tx.oncomplete = () => selesai(req.result);
      req.onerror = () => gagal(req.error);
      tx.onerror = () => gagal(tx.error);
      tx.onabort = () => gagal(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function daftarProyekFilm(): Promise<FilmProjectMeta[]> {
  try {
    const semua = await transaksi<unknown[]>('readonly', (s) => s.getAll());
    return urutMetaFilm((Array.isArray(semua) ? semua : [])
      .filter(metaFilmValid)
      .map(({ id, nama, dibuat, diubah, ukuran }) => ({ id, nama, dibuat, diubah, ukuran })));
  } catch {
    return [];
  }
}

export async function bacaProyekFilm(id: string): Promise<FilmProjectRecord | null> {
  try {
    const hasil = await transaksi<unknown>('readonly', (s) => s.get(id));
    return recordFilmValid(hasil) ? hasil : null;
  } catch {
    return null;
  }
}

/** Simpan (tulis/timpa) proyek. Melempar Error berpesan jujur bila
 *  batas tercapai atau IndexedDB menolak (kuota browser). */
export async function simpanProyekFilm(
  id: string, nama: string,
  project: FilmProject, assets: Record<string, Blob>,
  locale: 'id' | 'en' = 'id',
): Promise<FilmProjectMeta> {
  const ukuran = ukuranRecord(project, assets);
  const batas = cekBatasFilm(await daftarProyekFilm(), id, ukuran);
  if (!batas.ok) {
    const gagal = batas as Extract<HasilBatasFilm, { ok: false }>;
    throw new Error(locale === 'en' ? gagal.pesanEn : gagal.pesanId);
  }
  const lama = await bacaProyekFilm(id);
  const kini = Date.now();
  const record: FilmProjectRecord = {
    id, nama: nama.replace(/\s+/g, ' ').trim().slice(0, 80) || project.title,
    dibuat: lama?.dibuat ?? kini, diubah: kini, ukuran,
    project: JSON.parse(JSON.stringify(project)) as FilmProject,
    assets,
  };
  try {
    await transaksi('readwrite', (s) => s.put(record));
  } catch {
    throw new Error(locale === 'en'
      ? 'The browser refused to save (local storage quota may be full). Nothing was deleted.'
      : 'Browser menolak menyimpan (kuota penyimpanan lokal mungkin penuh). Tidak ada yang dihapus.');
  }
  const { project: _p, assets: _a, ...meta } = record;
  return meta;
}

export async function hapusProyekFilm(id: string): Promise<void> {
  await transaksi('readwrite', (s) => s.delete(id));
}

/** Autosave: slot tunggal, diam-diam gagal bila IndexedDB absen. */
export async function autosaveFilm(
  project: FilmProject, assets: Record<string, Blob>,
): Promise<FilmProjectMeta | null> {
  try {
    return await simpanProyekFilm(AUTOSAVE_ID, project.title, project, assets);
  } catch {
    return null;
  }
}

export async function bacaAutosaveFilm(): Promise<FilmProjectRecord | null> {
  return bacaProyekFilm(AUTOSAVE_ID);
}
