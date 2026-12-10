// format.ts — format/parse waktu dua arah untuk tool media:
// formatClock → "mm:ss.mmm" (atau "hh:mm:ss.mmm" lewat formatHms),
// parseClock menerima kedua bentuk itu kembali.

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

/** Detik → "mm:ss.mmm" (menit dapat melebihi 59). */
export function formatClock(seconds: number): string {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  const sInt = Math.floor(s);
  const ms = Math.round((s - sInt) * 1000);
  if (ms === 1000) return `${pad(m, 2)}:${pad(sInt + 1, 2)}.000`;
  return `${pad(m, 2)}:${pad(sInt, 2)}.${pad(ms, 3)}`;
}

/** Detik → "hh:mm:ss.mmm". */
export function formatHms(seconds: number): string {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const rem = total - h * 3600;
  const m = Math.floor(rem / 60);
  const s = rem - m * 60;
  const sInt = Math.floor(s);
  const ms = Math.round((s - sInt) * 1000);
  if (ms === 1000) return `${pad(h, 2)}:${pad(m, 2)}:${pad(sInt + 1, 2)}.000`;
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(sInt, 2)}.${pad(ms, 3)}`;
}

/**
 * Parse "mm:ss.mmm" / "hh:mm:ss.mmm" / "ss.mmm" / "ss,mmm" → detik.
 * Mengembalikan null untuk teks yang tidak cocok pola.
 */
export function parseClock(str: string): number | null {
  const t = str.trim().replace(',', '.');
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(t) ?? /^(\d+(?:\.\d+)?)$/.exec(t);
  if (!m) return null;
  if (m.length === 2) {
    const v = Number(m[1]);
    return Number.isFinite(v) ? v : null;
  }
  const hours = m[1] === undefined ? 0 : Number(m[1]);
  const minutes = Number(m[2]);
  const secs = Number(m[3]);
  // Menit ≥ 60 sah pada bentuk mm:ss (formatClock menghasilkannya);
  // yang wajib < 60 adalah detik, dan menit bila ada bagian jam.
  if (secs >= 60 || (m[1] !== undefined && minutes >= 60)) return null;
  return hours * 3600 + minutes * 60 + secs;
}
