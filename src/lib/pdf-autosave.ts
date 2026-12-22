// Autosave pemulihan Edit PDF (Wave F): draft disimpan lokal di
// IndexedDB perangkat pengguna — TIDAK diunggah. Isi draft:
// salinan berkas PDF sumber, elemen overlay, bytes gambar tempel,
// nilai formulir, dan halaman aktif. Pengguna bisa mematikan
// autosave (draft dihapus) dan menghapus draft kapan pun; tombol
// "Hapus riwayat" di beranda juga menghapusnya.

export const AUTOSAVE_DB = 'free-toolkits-autosave';
export const AUTOSAVE_STORE = 'draft';
export const AUTOSAVE_KEY_EDIT_PDF = 'edit-pdf';
export const AUTOSAVE_PREF_KEY = 'free.autosave-edit-pdf';

export interface DraftEditPdf {
  versi: 1;
  nama: string;
  /** Salinan berkas PDF sumber. */
  buffer: ArrayBuffer;
  elemen: unknown[];
  /** [id elemen, bytes gambar] */
  gambar: Array<[number, Uint8Array]>;
  nilaiForm: Record<string, string | boolean>;
  ratakan: boolean;
  halamanAktif: number;
  disimpanPada: number;
}

/** Validasi bentuk draft dari IndexedDB (data lama/rusak ditolak). */
export function draftValid(x: unknown): x is DraftEditPdf {
  if (!x || typeof x !== 'object') return false;
  const d = x as Record<string, unknown>;
  return d.versi === 1
    && typeof d.nama === 'string'
    && d.buffer instanceof ArrayBuffer
    && d.buffer.byteLength > 5
    && Array.isArray(d.elemen)
    && Array.isArray(d.gambar)
    && typeof d.nilaiForm === 'object' && d.nilaiForm !== null
    && typeof d.disimpanPada === 'number';
}

export function ringkasanDraft(d: DraftEditPdf, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const tgl = new Date(d.disimpanPada);
  const waktu = tgl.toLocaleString(en ? 'en-GB' : 'id-ID', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });
  const mbRaw = (d.buffer.byteLength / 1048576).toFixed(2);
  const mb = en ? mbRaw : mbRaw.replace('.', ',');
  return en
    ? `${d.nama} · ${mb} MB · ${d.elemen.length} elements · saved ${waktu}`
    : `${d.nama} · ${mb} MB · ${d.elemen.length} elemen · tersimpan ${waktu}`;
}

function bukaDb(): Promise<IDBDatabase> {
  return new Promise((selesai, gagal) => {
    const req = indexedDB.open(AUTOSAVE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(AUTOSAVE_STORE)) {
        req.result.createObjectStore(AUTOSAVE_STORE);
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
      const tx = db.transaction(AUTOSAVE_STORE, mode);
      const req = jalan(tx.objectStore(AUTOSAVE_STORE));
      req.onsuccess = () => selesai(req.result);
      req.onerror = () => gagal(req.error);
    });
  } finally {
    db.close();
  }
}

export async function simpanDraftEditPdf(d: DraftEditPdf): Promise<void> {
  await transaksi('readwrite', (s) => s.put(d, AUTOSAVE_KEY_EDIT_PDF));
}

export async function bacaDraftEditPdf(): Promise<DraftEditPdf | null> {
  try {
    const hasil = await transaksi<unknown>('readonly',
      (s) => s.get(AUTOSAVE_KEY_EDIT_PDF));
    return draftValid(hasil) ? hasil : null;
  } catch {
    return null;
  }
}

export async function hapusDraftEditPdf(): Promise<void> {
  try {
    await transaksi('readwrite', (s) => s.delete(AUTOSAVE_KEY_EDIT_PDF));
  } catch { /* IndexedDB tidak tersedia: tidak ada yang dihapus */ }
}
