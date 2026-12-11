// Model presentasi murni RETRO-8 (eliminasi C PDF + sisa B PDF).
// Tanpa DOM, tanpa storage — sandi hanya dihitung di memori pemanggil,
// tidak pernah disimpan/dilog di sini. Kontrak engine PDF beku.

export interface PasswordStrength {
  /** 0 kosong .. 4 sangat kuat. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  /** Perkiraan entropi bit (kasar, untuk label UI). */
  bits: number;
}

/** Estimator kekuatan sandi ringan: panjang x kelas karakter, dihukum
 * pengulangan & urutan. Perkiraan kasar — UI menyatakannya. */
export function passwordStrength(pw: string): PasswordStrength {
  if (!pw) return { score: 0, label: 'Belum diisi', bits: 0 };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 33;
  const unique = new Set(pw).size;
  const effectiveLen = Math.min(pw.length, unique * 1.6);
  let bits = effectiveLen * Math.log2(Math.max(pool, 2));
  if (/(.)\1{2,}/.test(pw)) bits *= 0.7; // aaa, 111, ...
  if (/(?:abc|bcd|cde|123|234|345|456|567|678|789|qwerty|password|sandi)/i.test(pw)) bits *= 0.75;
  bits = Math.round(bits);
  const score = (bits < 28 ? 1 : bits < 45 ? 2 : bits < 65 ? 3 : 4) as PasswordStrength['score'];
  const label = ['', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][score];
  return { score, label, bits };
}

export type MatchState = 'kosong' | 'samakan' | 'sama' | 'berbeda';

/** Keadaan sandi buka vs pemilik. Owner kosong sah (disamakan engine UI). */
export function matchState(user: string, owner: string): MatchState {
  if (!user && !owner) return 'kosong';
  if (!owner) return 'samakan';
  return user === owner ? 'sama' : 'berbeda';
}

export interface Permissions { print: boolean; copy: boolean; modify: boolean }

export const PERMISSION_PRESETS: Record<string, Permissions> = {
  'hanya-baca': { print: false, copy: false, modify: false },
  'cetak': { print: true, copy: false, modify: false },
  'standar': { print: true, copy: true, modify: false },
  'bebas': { print: true, copy: true, modify: true },
};

export function presetForPermissions(p: Permissions): string | null {
  for (const [name, v] of Object.entries(PERMISSION_PRESETS)) {
    if (v.print === p.print && v.copy === p.copy && v.modify === p.modify) return name;
  }
  return null;
}

export interface StampStyle {
  left?: string; right?: string; top?: string; bottom?: string; transform?: string;
}

/** Posisi cap nomor halaman sebagai % halaman — cermin geometri
 * addPageNumbers (margin pt dari tepi; atas: y = tinggi-margin-ukuran). */
export function stampStyle(
  position: 'bl' | 'bc' | 'br' | 'tl' | 'tc' | 'tr',
  marginPt: number, pageWPt: number, pageHPt: number, _fontPt: number,
): StampStyle {
  const mx = `${(marginPt / pageWPt) * 100}%`;
  const my = `${(marginPt / pageHPt) * 100}%`;
  const style: StampStyle = {};
  if (position[0] === 't') style.top = my; else style.bottom = my;
  if (position[1] === 'l') style.left = mx;
  else if (position[1] === 'r') style.right = mx;
  else { style.left = '50%'; style.transform = 'translateX(-50%)'; }
  return style;
}

export interface Segment { text: string; hit: boolean }

/** Pecah teks menjadi segmen sorot pencarian (case-insensitive, harfiah). */
export function highlightSegments(text: string, query: string): Segment[] {
  const q = query.trim().toLowerCase();
  if (!q) return [{ text, hit: false }];
  const hay = text.toLowerCase();
  const out: Segment[] = [];
  let i = 0;
  for (;;) {
    const at = hay.indexOf(q, i);
    if (at < 0) break;
    if (at > i) out.push({ text: text.slice(i, at), hit: false });
    out.push({ text: text.slice(at, at + q.length), hit: true });
    i = at + q.length;
  }
  if (i < text.length) out.push({ text: text.slice(i), hit: false });
  return out.length ? out : [{ text, hit: false }];
}

export function countHits(text: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const hay = text.toLowerCase();
  let n = 0; let i = 0;
  for (;;) {
    const at = hay.indexOf(q, i);
    if (at < 0) return n;
    n++; i = at + q.length;
  }
}

/** Perkiraan kasar ukuran Mode Kuat: JPEG halaman-1 x jumlah halaman. */
export function compressEstimateBytes(page1JpegBytes: number, pages: number): number {
  if (page1JpegBytes <= 0) return 0;
  return page1JpegBytes * Math.max(1, pages);
}
