// Riwayat sesi lokal Kategori 16 (spec §2 konvensi bersama):
// maks. 20 entri ringkasan angka per tool di localStorage kunci
// free.<slug>.history.v1, dapat dihapus dari UI. Tidak pernah
// menyimpan gambar, suara, atau ketikan mentah — hanya ringkasan.
// Logika murni + storage disuntik agar teruji Node.
export interface EntriRiwayat {
  t: number; // epoch ms
  ringkasan: string; // mis. "87/101 tombol teruji (86%)"
  detail?: string; // mis. "Layout Full-size · keyboard fisik"
}

export const MAKS_RIWAYAT = 20;

export function kunciRiwayat(slug: string): string {
  return `free.${slug}.history.v1`;
}

function entriValid(x: unknown): EntriRiwayat | null {
  if (!x || typeof x !== 'object') return null;
  const e = x as Record<string, unknown>;
  if (typeof e.t !== 'number' || !Number.isFinite(e.t)) return null;
  if (typeof e.ringkasan !== 'string' || !e.ringkasan.trim()) return null;
  const out: EntriRiwayat = { t: e.t, ringkasan: e.ringkasan };
  if (typeof e.detail === 'string' && e.detail.trim()) out.detail = e.detail;
  return out;
}

export function normalisasiRiwayat(raw: unknown): EntriRiwayat[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(entriValid)
    .filter((e): e is EntriRiwayat => e !== null)
    .slice(0, MAKS_RIWAYAT);
}

/** Entri baru di depan (terbaru dulu), dipotong maks. 20. */
export function tambahRiwayat(
  list: EntriRiwayat[], entri: EntriRiwayat, maks = MAKS_RIWAYAT,
): EntriRiwayat[] {
  const valid = entriValid(entri);
  if (!valid) return normalisasiRiwayat(list);
  return [valid, ...normalisasiRiwayat(list)].slice(0, maks);
}

export interface StorageRiwayat {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export function bacaRiwayat(
  storage: StorageRiwayat, slug: string,
): EntriRiwayat[] {
  try {
    return normalisasiRiwayat(JSON.parse(storage.getItem(kunciRiwayat(slug)) ?? 'null'));
  } catch {
    return []; // storage diblokir/data rusak -> kosong, bukan gagal
  }
}

export function simpanRiwayat(
  storage: StorageRiwayat, slug: string, list: EntriRiwayat[],
): void {
  try {
    storage.setItem(kunciRiwayat(slug), JSON.stringify(normalisasiRiwayat(list)));
  } catch { /* penuh/diblokir: tool tetap jalan tanpa riwayat */ }
}

export function hapusRiwayat(storage: StorageRiwayat, slug: string): void {
  try { storage.removeItem(kunciRiwayat(slug)); } catch { /* abaikan */ }
}
