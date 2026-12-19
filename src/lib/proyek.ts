// Proyek tersimpan eksplisit (Gelombang G chunk 2): pengguna menamai
// dan menyimpan keadaan studio ke IndexedDB perangkatnya sendiri.
// BUKAN keep-copies berkas terakhir dan bukan autosave — hanya
// tindakan eksplisit tombol "Simpan proyek". Tidak pernah diunggah.
// Logika murni (nama, ukuran, urutan) terpisah dari IndexedDB agar
// teruji Node; pola transaksi mengikuti pdf-autosave.ts.

export const PROYEK_DB = 'free-toolkits-proyek';
export const PROYEK_STORE = 'proyek';
export const MAKS_NAMA_PROYEK = 80;

export interface Proyek {
  id: string;
  slug: string;
  nama: string;
  dibuat: number;
  diubah: number;
  /** Perkiraan byte payload (lihat perkirakanUkuran). */
  ukuran: number;
  /** Keadaan studio, structured-cloneable (Blob/ArrayBuffer/objek). */
  data: unknown;
}

export type MetaProyek = Omit<Proyek, 'data'>;

/** Nama proyek: rapikan spasi, potong 80; kosong -> null (ditolak). */
export function normalisasiNamaProyek(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const nama = raw.replace(/\s+/g, ' ').trim().slice(0, MAKS_NAMA_PROYEK).trim();
  return nama ? nama : null;
}

/** Nama duplikat yang belum dipakai: "X (salinan)", "X (salinan 2)", … */
export function namaDuplikatProyek(nama: string, terpakai: string[]): string {
  const set = new Set(terpakai.map((n) => n.toLocaleLowerCase('id-ID')));
  const dasar = `${nama} (salinan)`;
  if (!set.has(dasar.toLocaleLowerCase('id-ID'))) return dasar;
  for (let i = 2; ; i++) {
    const calon = `${nama} (salinan ${i})`;
    if (!set.has(calon.toLocaleLowerCase('id-ID'))) return calon;
  }
}

/**
 * Perkiraan ukuran payload dalam byte. Blob/ArrayBuffer/TypedArray
 * persis; string dihitung UTF-8; objek/array rekursif (kunci ikut
 * dihitung). Siklus dijaga agar tidak berputar selamanya.
 */
export function perkirakanUkuran(data: unknown, terlihat = new Set<unknown>()): number {
  if (data === null || data === undefined) return 0;
  if (typeof data === 'string') return new TextEncoder().encode(data).length;
  if (typeof data === 'number' || typeof data === 'boolean') return 8;
  if (typeof Blob !== 'undefined' && data instanceof Blob) return data.size;
  if (data instanceof ArrayBuffer) return data.byteLength;
  if (ArrayBuffer.isView(data)) return data.byteLength;
  if (typeof data === 'object') {
    if (terlihat.has(data)) return 0;
    terlihat.add(data);
    let total = 0;
    if (Array.isArray(data)) {
      for (const item of data) total += perkirakanUkuran(item, terlihat);
    } else {
      for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
        total += k.length + perkirakanUkuran(v, terlihat);
      }
    }
    return total;
  }
  return 0;
}

export function formatUkuranProyek(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / 1048576).toFixed(2).replace('.', ',')} MB`;
}

/** Terbaru diubah dulu; seri -> nama A–Z agar stabil. */
export function urutProyek<T extends MetaProyek>(list: T[]): T[] {
  return [...list].sort((a, b) =>
    b.diubah - a.diubah || a.nama.localeCompare(b.nama, 'id-ID'));
}

export function metaProyekValid(x: unknown): x is MetaProyek {
  if (!x || typeof x !== 'object') return false;
  const p = x as Record<string, unknown>;
  return typeof p.id === 'string' && p.id.length > 0
    && typeof p.slug === 'string' && p.slug.length > 0
    && typeof p.nama === 'string' && p.nama.length > 0
    && typeof p.dibuat === 'number' && typeof p.diubah === 'number'
    && typeof p.ukuran === 'number';
}

export function idProyekBaru(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------- IndexedDB ----------

function bukaDb(): Promise<IDBDatabase> {
  return new Promise((selesai, gagal) => {
    const req = indexedDB.open(PROYEK_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(PROYEK_STORE)) {
        req.result.createObjectStore(PROYEK_STORE, { keyPath: 'id' });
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
      const tx = db.transaction(PROYEK_STORE, mode);
      const req = jalan(tx.objectStore(PROYEK_STORE));
      // Selesai pada commit transaksi, bukan sukses request: pembaca
      // berikutnya (daftar sesudah hapus) tidak boleh melihat data lama.
      tx.oncomplete = () => selesai(req.result);
      req.onerror = () => gagal(req.error);
      tx.onerror = () => gagal(tx.error);
      tx.onabort = () => gagal(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Semua proyek (atau satu slug), meta saja — payload tidak dimuat. */
export async function daftarProyek(slug?: string): Promise<MetaProyek[]> {
  try {
    const semua = await transaksi<unknown[]>('readonly', (s) => s.getAll());
    const meta = (Array.isArray(semua) ? semua : [])
      .filter(metaProyekValid)
      .filter((p) => !slug || p.slug === slug)
      .map(({ id, slug: s, nama, dibuat, diubah, ukuran }) =>
        ({ id, slug: s, nama, dibuat, diubah, ukuran }));
    return urutProyek(meta);
  } catch {
    return [];
  }
}

export async function simpanProyek(
  slug: string, nama: string, data: unknown,
): Promise<MetaProyek> {
  const bersih = normalisasiNamaProyek(nama);
  if (!bersih) throw new Error('Nama proyek kosong.');
  const kini = Date.now();
  const proyek: Proyek = {
    id: idProyekBaru(), slug, nama: bersih,
    dibuat: kini, diubah: kini,
    ukuran: perkirakanUkuran(data), data,
  };
  await transaksi('readwrite', (s) => s.put(proyek));
  const { data: _data, ...meta } = proyek;
  return meta;
}

export async function bacaProyek(id: string): Promise<Proyek | null> {
  try {
    const hasil = await transaksi<unknown>('readonly', (s) => s.get(id));
    return metaProyekValid(hasil) ? (hasil as Proyek) : null;
  } catch {
    return null;
  }
}

export async function hapusProyek(id: string): Promise<void> {
  await transaksi('readwrite', (s) => s.delete(id));
}

/** Duplikat payload apa adanya dengan nama "(salinan)" yang bebas. */
export async function duplikatProyek(id: string): Promise<MetaProyek | null> {
  const asal = await bacaProyek(id);
  if (!asal) return null;
  const sejawat = await daftarProyek(asal.slug);
  const nama = namaDuplikatProyek(asal.nama, sejawat.map((p) => p.nama));
  return simpanProyek(asal.slug, nama, asal.data);
}

export async function hapusSemuaProyek(): Promise<void> {
  try {
    await transaksi('readwrite', (s) => s.clear());
  } catch { /* IndexedDB tidak tersedia: tidak ada yang dihapus */ }
}
