// Lapisan penyimpanan #142 Scratchpad (FIN-7, delta 10-14/10-20).
//
// Kontrak quick-capture yang dijaga modul ini:
// - Satu objek localStorage `free.scratchpad.v1` berisi array catatan.
// - Judul TIDAK disimpan — selalu diturunkan dari baris pertama isi
//   pada saat render (deriveTitle), jadi judul tidak pernah basi.
// - saveNotes mengembalikan hasil eksplisit: indikator "tersimpan"
//   di UI HANYA boleh berubah pada { ok: true }. Kegagalan kuota
//   (QuotaExceededError) ditangkap dan dikembalikan sebagai pesan —
//   tidak pernah crash, tidak pernah menandai isi sebagai tersimpan.
// - Kuota ±5 MB adalah ASUMSI konservatif berlabel (U8 konsep),
//   bukan angka terukur per browser.
//
// Modul murni terhadap StorageLike agar dapat difixture di Node
// dengan stub storage (pola yang sama dengan pomodoro.ts).

export const SCRATCHPAD_KEY = 'free.scratchpad.v1';

/** Asumsi kuota konservatif (U8) — untuk label indikator pemakaian. */
export const SCRATCHPAD_QUOTA_ASSUMPTION_BYTES = 5 * 1024 * 1024;

export interface ScratchpadNote {
  id: string;
  /** Isi catatan (teks Markdown apa adanya). */
  isi: string;
  /** Cap waktu dibuat (ms epoch). */
  dibuat: number;
  /** Cap waktu terakhir diubah (ms epoch). */
  diubah: number;
  pin: boolean;
  arsip: boolean;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ScratchpadSaveResult =
  | { ok: true; savedAt: number }
  | { ok: false; quota: boolean; message: string };

export const TANPA_JUDUL = 'Catatan tanpa judul';

/** ID catatan dari cap waktu + sufiks acak (bukan data sensitif). */
function newNoteId(now: number): string {
  return `n-${now.toString(36)}-${Math.floor(Math.random() * 0xffffff).toString(36)}`;
}

export function createNote(now: number, id: string = newNoteId(now)): ScratchpadNote {
  return { id, isi: '', dibuat: now, diubah: now, pin: false, arsip: false };
}

function isNote(v: unknown): v is ScratchpadNote {
  if (typeof v !== 'object' || v === null) return false;
  const n = v as Record<string, unknown>;
  return typeof n.id === 'string' && typeof n.isi === 'string'
    && typeof n.dibuat === 'number' && typeof n.diubah === 'number';
}

/** Baca semua catatan; data rusak/asing diperlakukan sebagai kosong. */
export function loadNotes(storage: StorageLike): ScratchpadNote[] {
  try {
    const raw = storage.getItem(SCRATCHPAD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isNote).map((n) => ({ ...n, pin: n.pin === true, arsip: n.arsip === true }));
  } catch {
    return [];
  }
}

function isQuotaError(e: unknown): boolean {
  if (typeof e !== 'object' || e === null) return false;
  const err = e as { name?: unknown; code?: unknown };
  return err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014;
}

/**
 * Tulis semua catatan. Hasil eksplisit: pemanggil hanya boleh
 * memperbarui indikator "tersimpan" bila ok === true. Pada kegagalan,
 * nilai lama di storage TIDAK berubah (setItem yang gagal tidak
 * menulis sebagian), jadi isi tidak pernah tertanda tersimpan palsu.
 */
export function saveNotes(storage: StorageLike, notes: ScratchpadNote[], now: number): ScratchpadSaveResult {
  try {
    storage.setItem(SCRATCHPAD_KEY, JSON.stringify(notes));
    return { ok: true, savedAt: now };
  } catch (e) {
    if (isQuotaError(e)) {
      return { ok: false, quota: true, message: 'Penyimpanan perangkat penuh — catatan terakhir belum tersimpan. Ekspor catatan sebagai .md lalu hapus sebagian.' };
    }
    return { ok: false, quota: false, message: 'Gagal menyimpan ke perangkat ini — perubahan terakhir belum tersimpan.' };
  }
}

export function clearNotes(storage: StorageLike): void {
  try { storage.removeItem(SCRATCHPAD_KEY); } catch { /* abaikan */ }
}

/** Judul turunan: baris non-kosong pertama, tanpa penanda heading Markdown. */
export function deriveTitle(isi: string): string {
  for (const line of isi.split('\n')) {
    const clean = line.replace(/^\s{0,3}#{1,6}\s+/, '').trim();
    if (clean) return clean.length > 60 ? `${clean.slice(0, 59).trimEnd()}…` : clean;
  }
  return TANPA_JUDUL;
}

/** Urutan tampil: pin dulu, lalu terakhir diubah paling atas. */
export function sortNotes(notes: ScratchpadNote[]): ScratchpadNote[] {
  return [...notes].sort((a, b) => Number(b.pin) - Number(a.pin) || b.diubah - a.diubah);
}

/** Pencarian judul (turunan) + isi, tanpa peka huruf besar/kecil. */
export function searchNotes(notes: ScratchpadNote[], query: string): ScratchpadNote[] {
  const q = query.trim().toLowerCase();
  if (!q) return notes;
  return notes.filter((n) => deriveTitle(n.isi).toLowerCase().includes(q) || n.isi.toLowerCase().includes(q));
}

export function countWords(text: string): { kata: number; karakter: number } {
  const kata = text.trim() ? text.trim().split(/\s+/).length : 0;
  return { kata, karakter: text.length };
}

/** Ukuran payload tersimpan saat ini (byte UTF-8). */
export function storageUsageBytes(storage: StorageLike): number {
  try {
    const raw = storage.getItem(SCRATCHPAD_KEY);
    return raw ? new TextEncoder().encode(raw).length : 0;
  } catch {
    return 0;
  }
}

/** Nama berkas unduhan .md dari judul turunan. */
export function exportFilename(note: ScratchpadNote): string {
  const title = deriveTitle(note.isi);
  if (title === TANPA_JUDUL) return 'catatan.md';
  const slug = title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return `${slug || 'catatan'}.md`;
}

/** "HH:MM:SS" lokal untuk indikator tersimpan. */
export function formatSavedTime(ms: number): string {
  const d = new Date(ms);
  const p = (v: number) => String(v).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
