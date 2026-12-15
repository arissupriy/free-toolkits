// LAB-1: progres lokal berversi, sync-ready (keputusan Aris 2026-12-16:
// lokal dulu, skema siap sync tanpa migrasi saat produk akun lahir).
// Envelope sama semangatnya dengan save game: versi + data + cap ukuran.

export interface MissionProgress {
  selesai: boolean; mode: 'terpandu' | 'bebas';
  hintTerpakai: number; skorJalurTerbaik: number;
  langkahSelesai: string[]; terakhir: string; // ISO
}
export interface LabProgress {
  versi: 1; misi: Record<string, MissionProgress>;
}
export const PROGRESS_CAP = 64 * 1024; // selaras cap sync fondasi §8

export const emptyProgress = (): LabProgress => ({ versi: 1, misi: {} });

export function recordMission(p: LabProgress, slug: string, m: MissionProgress): LabProgress {
  const lama = p.misi[slug];
  return { versi: 1, misi: { ...p.misi, [slug]: {
    ...m,
    selesai: m.selesai || (lama?.selesai ?? false),
    skorJalurTerbaik: Math.max(m.skorJalurTerbaik, lama?.skorJalurTerbaik ?? 0),
    langkahSelesai: [...new Set([...(lama?.langkahSelesai ?? []), ...m.langkahSelesai])],
  } } };
}

/** Kode ekspor/impor manual (pindah browser tanpa akun): base64url JSON. */
export function exportCode(p: LabProgress): string {
  const json = JSON.stringify(p);
  if (new TextEncoder().encode(json).length > PROGRESS_CAP) throw new Error('progres melebihi cap 64 KB');
  return 'LAB1.' + btoa(String.fromCharCode(...new TextEncoder().encode(json)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function importCode(code: string): LabProgress {
  if (!code.startsWith('LAB1.')) throw new Error('kode progres tidak dikenal');
  const b64 = code.slice(5).replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (data?.versi !== 1 || typeof data.misi !== 'object' || !data.misi)
    throw new Error('versi progres tidak didukung');
  return data as LabProgress;
}

// IndexedDB tipis (satu store, satu kunci) — tanpa dependensi.
const DB = 'lab-pentest', STORE = 'progres', KEY = 'v1';
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function loadProgress(): Promise<LabProgress> {
  try {
    const db = await idb();
    return await new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(KEY);
      q.onsuccess = () => res((q.result as LabProgress) ?? emptyProgress());
      q.onerror = () => rej(q.error);
    });
  } catch { return emptyProgress(); }
}
export async function saveProgress(p: LabProgress): Promise<void> {
  const db = await idb();
  await new Promise<void>((res, rej) => {
    const q = db.transaction(STORE, 'readwrite').objectStore(STORE).put(p, KEY);
    q.onsuccess = () => res(); q.onerror = () => rej(q.error);
  });
}
