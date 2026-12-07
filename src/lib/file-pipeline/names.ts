// Nama file/entri adalah data TAK TEPECAYA (delta 06-17, Jebakan 6):
// validasi path anti zip-slip + sanitasi nama unduhan + isolasi bidi.
// Semua fungsi murni — diuji langsung di Node.

// Karakter kontrol C0 + DEL: tidak pernah sah di nama entri.
const CONTROL_RE = /[\u0000-\u001f\u007f]/;
// Kontrol bidi yang dapat membalik tampilan ekstensi (U+202E dsb.) +
// penanda arah: dibuang dari nama unduhan, ditolak di nama entri.
const BIDI_RE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/;

export type PathVerdict = { ok: true } | { ok: false; reason: string };

/**
 * Validasi path entri arsip (ZIP/TAR) sebelum ekstraksi. Menolak:
 * path absolut, drive letter Windows, segmen `..` (pemisah / ATAU \),
 * backslash sebagai pemisah lolos, karakter kontrol, dan nama kosong.
 * Backslash diperlakukan sebagai pemisah untuk validasi karena ekstraktor
 * di Windows akan menafsirkannya begitu.
 */
export function validateEntryPath(name: string): PathVerdict {
  if (!name) return { ok: false, reason: 'Nama entri kosong' };
  if (CONTROL_RE.test(name)) return { ok: false, reason: 'Nama mengandung karakter kontrol' };
  if (BIDI_RE.test(name)) return { ok: false, reason: 'Nama mengandung karakter kontrol bidi (U+202E dsb.)' };
  if (name.startsWith('/') || name.startsWith('\\')) return { ok: false, reason: 'Path absolut' };
  if (/^[a-zA-Z]:/.test(name)) return { ok: false, reason: 'Path drive letter Windows' };
  if (name.includes(':') && name.split(/[\\/]/)[0].includes(':')) {
    return { ok: false, reason: 'Path mengandung titik dua mencurigakan' };
  }
  const segments = name.split(/[\\/]+/);
  if (segments.some((s) => s === '..')) return { ok: false, reason: 'Mengandung segmen .. (keluar dari folder tujuan)' };
  if (segments.some((s) => s === '')) {
    // Segmen kosong di tengah (a//b) janggal; di akhir (folder/) sah.
    const inner = segments.slice(0, -1);
    if (inner.some((s) => s === '')) return { ok: false, reason: 'Path mengandung segmen kosong' };
  }
  return { ok: true };
}

/**
 * Sanitasi nama untuk file unduhan: basename saja, tanpa karakter kontrol,
 * tanpa kontrol bidi, tanpa pemisah path. Fallback 'file' bila kosong.
 */
export function sanitizeDownloadName(name: string): string {
  const base = name.split(/[\\/]+/).filter(Boolean).pop() ?? '';
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, '').replace(BIDI_RE, '').trim();
  return cleaned || 'file';
}
