// Klien katalog eksternal /katalog.json (gelombang 2): fetch sekali per
// dokumen, di-cache browser (Cache-Control di _headers) + SW network-first
// dengan fallback cache untuk offline. Gagal fetch = array kosong dan
// cache janji dibuang agar panggilan berikutnya mencoba lagi.
import type { CatalogEntry } from './catalog';

export type { CatalogEntry };

const win = window as unknown as { __freeCatalog?: Promise<CatalogEntry[]> };

export function loadCatalog(): Promise<CatalogEntry[]> {
  if (!win.__freeCatalog) {
    win.__freeCatalog = fetch('/katalog.json')
      .then((r) => {
        if (!r.ok) throw new Error(`katalog ${r.status}`);
        return r.json() as Promise<CatalogEntry[]>;
      })
      .catch(() => {
        win.__freeCatalog = undefined;
        return [];
      });
  }
  return win.__freeCatalog;
}
