// Proyek tersimpan eksplisit (Gelombang G chunk 2): pengguna menamai
// dan menyimpan keadaan studio ke IndexedDB perangkatnya sendiri.
// BUKAN keep-copies berkas terakhir dan bukan autosave — hanya
// tindakan eksplisit tombol "Simpan proyek". Tidak pernah diunggah.
// Logika murni (nama, ukuran, urutan) terpisah dari IndexedDB agar
// teruji Node; pola transaksi mengikuti pdf-autosave.ts.
// Fase 10 Studio 3D Advanced menambah riwayat versi bercabang di store
// 'versi' pada DB yang sama (upgrade v1->v2, proyek lama utuh): versi
// adalah snapshot eksplisit atas klik pengguna, induknya versi asal
// cabang. Batas jumlah/ukuran dinyatakan jujur dan penolakan tidak
// pernah membuang versi lama diam-diam.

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

export const VERSI_STORE = 'versi';
/** Batas jujur riwayat versi per studio (dinyatakan di UI). */
export const MAKS_VERSI = 30;
export const MAKS_TOTAL_VERSI_BYTES = 256 * 1048576;

export interface VersiProyek {
  id: string;
  slug: string;
  nama: string;
  dibuat: number;
  /** Perkiraan byte payload (lihat perkirakanUkuran). */
  ukuran: number;
  /** Versi asal cabang; null = akar. Nama induk disimpan agar label
      tetap jujur sesudah induk dihapus. */
  indukId: string | null;
  indukNama: string | null;
  data: unknown;
}

export type MetaVersi = Omit<VersiProyek, 'data'>;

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

// ---------- Riwayat versi bercabang (logika murni) ----------

/** Nama bawaan bebas tabrakan: "Versi 1", "Versi 2", … (celah diisi). */
export function namaVersiBawaan(terpakai: string[], locale: 'id' | 'en' = 'id'): string {
  const set = new Set(terpakai.map((n) => n.toLocaleLowerCase('id-ID')));
  const kata = locale === 'en' ? 'Version' : 'Versi';
  for (let i = 1; ; i++) {
    const calon = `${kata} ${i}`;
    if (!set.has(calon.toLocaleLowerCase('id-ID'))) return calon;
  }
}

export type HasilBatasVersi =
  | { ok: true }
  | { ok: false; alasan: 'jumlah' | 'ukuran' };

/** Batas jumlah + total ukuran; menolak, tidak membuang yang lama. */
export function cekBatasVersi(metas: MetaVersi[], ukuranBaru: number): HasilBatasVersi {
  if (metas.length >= MAKS_VERSI) return { ok: false, alasan: 'jumlah' };
  const total = metas.reduce((a, m) => a + m.ukuran, 0);
  if (total + Math.max(0, ukuranBaru) > MAKS_TOTAL_VERSI_BYTES) {
    return { ok: false, alasan: 'ukuran' };
  }
  return { ok: true };
}

/**
 * Urutan pohon cabang untuk daftar: DFS, saudara kronologis (dibuat
 * menaik). Induk hilang/siklus rusak menjadi akar — tidak ada versi
 * yang hilang dari daftar dan tidak berputar selamanya.
 */
export function urutVersiPohon(
  metas: MetaVersi[],
): { meta: MetaVersi; kedalaman: number }[] {
  const ids = new Set(metas.map((m) => m.id));
  const anak = new Map<string, MetaVersi[]>();
  const akar: MetaVersi[] = [];
  for (const m of metas) {
    if (m.indukId && m.indukId !== m.id && ids.has(m.indukId)) {
      const list = anak.get(m.indukId) ?? [];
      list.push(m);
      anak.set(m.indukId, list);
    } else {
      akar.push(m);
    }
  }
  const kronologis = (a: MetaVersi, b: MetaVersi) =>
    a.dibuat - b.dibuat || a.nama.localeCompare(b.nama, 'id-ID');
  akar.sort(kronologis);
  for (const list of anak.values()) list.sort(kronologis);
  const out: { meta: MetaVersi; kedalaman: number }[] = [];
  const terlihat = new Set<string>();
  const jalan = (m: MetaVersi, kedalaman: number) => {
    if (terlihat.has(m.id)) return;
    terlihat.add(m.id);
    out.push({ meta: m, kedalaman });
    for (const c of anak.get(m.id) ?? []) jalan(c, kedalaman + 1);
  };
  for (const m of akar) jalan(m, 0);
  // Sisa yang hanya terhubung lewat siklus: tampil sebagai akar.
  for (const m of [...metas].sort(kronologis)) jalan(m, 0);
  return out;
}

export function metaVersiValid(x: unknown): x is MetaVersi {
  if (!x || typeof x !== 'object') return false;
  const v = x as Record<string, unknown>;
  return typeof v.id === 'string' && v.id.length > 0
    && typeof v.slug === 'string' && v.slug.length > 0
    && typeof v.nama === 'string' && v.nama.length > 0
    && typeof v.dibuat === 'number' && typeof v.ukuran === 'number'
    && (v.indukId === null || typeof v.indukId === 'string')
    && (v.indukNama === null || typeof v.indukNama === 'string');
}

// ---------- IndexedDB ----------

function bukaDb(): Promise<IDBDatabase> {
  return new Promise((selesai, gagal) => {
    const req = indexedDB.open(PROYEK_DB, 2);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(PROYEK_STORE)) {
        req.result.createObjectStore(PROYEK_STORE, { keyPath: 'id' });
      }
      if (!req.result.objectStoreNames.contains(VERSI_STORE)) {
        req.result.createObjectStore(VERSI_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => selesai(req.result);
    req.onerror = () => gagal(req.error);
  });
}

async function transaksi<T>(
  mode: IDBTransactionMode,
  jalan: (store: IDBObjectStore) => IDBRequest<T>,
  store: string = PROYEK_STORE,
): Promise<T> {
  const db = await bukaDb();
  try {
    return await new Promise<T>((selesai, gagal) => {
      const tx = db.transaction(store, mode);
      const req = jalan(tx.objectStore(store));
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
    await transaksi('readwrite', (s) => s.clear(), VERSI_STORE);
  } catch { /* IndexedDB tidak tersedia: tidak ada yang dihapus */ }
}

// ---------- Riwayat versi bercabang (IndexedDB) ----------

/** Semua versi satu studio (atau semua slug), meta saja. */
export async function daftarVersi(slug?: string): Promise<MetaVersi[]> {
  try {
    const semua = await transaksi<unknown[]>('readonly', (s) => s.getAll(), VERSI_STORE);
    return (Array.isArray(semua) ? semua : [])
      .filter(metaVersiValid)
      .filter((v) => !slug || v.slug === slug)
      .map(({ id, slug: s, nama, dibuat, ukuran, indukId, indukNama }) =>
        ({ id, slug: s, nama, dibuat, ukuran, indukId, indukNama }))
      .sort((a, b) => a.dibuat - b.dibuat);
  } catch {
    return [];
  }
}

/**
 * Simpan snapshot sebagai versi baru. Induk = versi asal cabang (null
 * untuk akar). Melempar Error berpesan jujur bila batas tercapai —
 * versi lama tidak pernah dibuang diam-diam.
 */
export async function simpanVersi(
  slug: string, nama: string, data: unknown,
  induk: { id: string; nama: string } | null,
  locale: 'id' | 'en' = 'id',
): Promise<MetaVersi> {
  const bersih = normalisasiNamaProyek(nama);
  if (!bersih) throw new Error(locale === 'en' ? 'Version name is empty.' : 'Nama versi kosong.');
  const ukuran = perkirakanUkuran(data);
  const ada = await daftarVersi(slug);
  const batas = cekBatasVersi(ada, ukuran);
  if (!batas.ok) {
    throw new Error(batas.alasan === 'jumlah'
      ? (locale === 'en'
        ? `Version limit reached (${MAKS_VERSI} per studio) — delete an old version first. Nothing was removed automatically.`
        : `Batas versi tercapai (${MAKS_VERSI} per studio) — hapus versi lama dulu. Tidak ada yang dibuang otomatis.`)
      : (locale === 'en'
        ? `Version storage limit reached (about ${formatUkuranProyek(MAKS_TOTAL_VERSI_BYTES)} per studio) — delete an old version first. Nothing was removed automatically.`
        : `Batas ukuran versi tercapai (sekitar ${formatUkuranProyek(MAKS_TOTAL_VERSI_BYTES)} per studio) — hapus versi lama dulu. Tidak ada yang dibuang otomatis.`));
  }
  const versi: VersiProyek = {
    id: idProyekBaru(), slug, nama: bersih, dibuat: Date.now(), ukuran,
    indukId: induk?.id ?? null, indukNama: induk?.nama ?? null, data,
  };
  await transaksi('readwrite', (s) => s.put(versi), VERSI_STORE);
  const { data: _data, ...meta } = versi;
  return meta;
}

export async function bacaVersi(id: string): Promise<VersiProyek | null> {
  try {
    const hasil = await transaksi<unknown>('readonly', (s) => s.get(id), VERSI_STORE);
    return metaVersiValid(hasil) ? (hasil as VersiProyek) : null;
  } catch {
    return null;
  }
}

export async function hapusVersi(id: string): Promise<void> {
  await transaksi('readwrite', (s) => s.delete(id), VERSI_STORE);
}
