// Preset jendela KB portal (Sprint KAR-2, spec §2.2 + UNVERIFIED U-6).
// Hanya SSCASN 80-200 KB yang terverifikasi riset konsep; preset lain
// yang belum dicek ke sumber resmi TIDAK dimuat sebagai ketentuan
// portal — yang ada contoh umum berlabel jujur + kustom. Semua angka
// selalu bisa diedit manual: preset tidak pernah mengunci pengguna.

export interface PortalPreset {
  id: string;
  label: string;
  minKb: number;
  maxKb: number;
  /** Label provenance yang tampil di UI (bertanggal/bersumber). */
  note: string;
}

export const PORTAL_PRESETS: PortalPreset[] = [
  {
    id: 'sscasn',
    label: 'SSCASN pas foto',
    minKb: 80,
    maxKb: 200,
    note: '80–200 KB, dicek dari riset 12 Des 2026 — selalu cocokkan pengumuman resmi seleksi berjalan.',
  },
  {
    id: 'email',
    label: 'Lamaran email',
    minKb: 10,
    maxKb: 500,
    note: 'Contoh umum ≤500 KB, bukan ketentuan resmi instansi mana pun — sesuaikan permintaan lowongan.',
  },
  {
    id: 'kustom',
    label: 'Kustom',
    minKb: 10,
    maxKb: 200,
    note: 'Atur sendiri batas min–maks sesuai pengumuman yang kamu ikuti.',
  },
];

/** Preset hanya mengisi nilai awal; edit manual selalu menang. */
export function applyPreset(preset: PortalPreset): { minKb: number; maxKb: number } {
  return { minKb: preset.minKb, maxKb: preset.maxKb };
}

export function windowState(sizeKb: number, minKb: number, maxKb: number): 'in' | 'near' | 'out' {
  if (sizeKb >= minKb && sizeKb <= maxKb) {
    const span = Math.max(1, maxKb - minKb);
    return sizeKb - minKb < span * 0.08 || maxKb - sizeKb < span * 0.08 ? 'near' : 'in';
  }
  return 'out';
}
