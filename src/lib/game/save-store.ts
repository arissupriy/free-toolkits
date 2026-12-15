// Adaptor store save browser (fondasi §4.2–4.3): IndexedDB utama
// (satu object store KV, putBanyak = satu transaksi atomik),
// fallback localStorage terbatas bila IndexedDB gagal (private
// mode) dengan pesan jujur — bukan crash senyap. localStorage
// berbagi 5 MiB dengan 265 tool, jadi fallback dinyatakan terbatas.

import type { StoreSave } from './save.ts';

const NAMA_DB = 'free-toolkits-game';
const NAMA_STORE = 'kv';

function janji<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class StoreIndexedDb implements StoreSave {
  private dbP: Promise<IDBDatabase>;
  constructor() {
    this.dbP = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAMA_DB, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(NAMA_STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('IndexedDB terblokir tab lain'));
    });
  }
  async ambil(kunci: string): Promise<string | null> {
    const db = await this.dbP;
    const tx = db.transaction(NAMA_STORE, 'readonly');
    const v = await janji(tx.objectStore(NAMA_STORE).get(kunci));
    return typeof v === 'string' ? v : null;
  }
  async putBanyak(entri: [string, string][]): Promise<void> {
    const db = await this.dbP;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(NAMA_STORE, 'readwrite');
      const store = tx.objectStore(NAMA_STORE);
      for (const [k, v] of entri) store.put(v, k);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaksi save dibatalkan'));
    });
  }
  async hapus(kunci: string): Promise<void> {
    const db = await this.dbP;
    const tx = db.transaction(NAMA_STORE, 'readwrite');
    await janji(tx.objectStore(NAMA_STORE).delete(kunci));
  }
}

export class StoreLocalStorage implements StoreSave {
  private storage: Storage;
  constructor(storage: Storage) { this.storage = storage; }
  async ambil(kunci: string) { return this.storage.getItem(`free.game.${kunci}`); }
  async putBanyak(entri: [string, string][]) {
    // Tidak atomik sejati — inilah kenapa ini hanya fallback terbatas.
    for (const [k, v] of entri) this.storage.setItem(`free.game.${k}`, v);
  }
  async hapus(kunci: string) { this.storage.removeItem(`free.game.${kunci}`); }
}

export interface HasilBukaStore {
  store: StoreSave;
  jenis: 'indexeddb' | 'localstorage';
  /** Pesan jujur bila fallback; null bila IndexedDB sehat. */
  pesan: string | null;
}

/** Buka store terbaik yang tersedia; probe tulis IDB sungguhan. */
export async function bukaStoreSave(): Promise<HasilBukaStore> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const store = new StoreIndexedDb();
      await store.putBanyak([['__probe__', '1']]);
      await store.hapus('__probe__');
      return { store, jenis: 'indexeddb', pesan: null };
    } catch { /* jatuh ke fallback */ }
  }
  return {
    store: new StoreLocalStorage(localStorage),
    jenis: 'localstorage',
    pesan: 'Penyimpanan utama browser tidak tersedia (mode privat?). Progres disimpan terbatas di perangkat ini dan bisa hilang saat tab ditutup — gunakan kode cadangan.',
  };
}
