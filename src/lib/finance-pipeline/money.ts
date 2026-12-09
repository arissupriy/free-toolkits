// money.ts — SATU-SATUNYA jalur tampilan rupiah Kategori 10 (delta
// 10-07). Semua tool keuangan menampilkan uang lewat modul ini:
// pembungkus Intl.NumberFormat('id-ID', IDR) (F16 konsep: 1234567.89 →
// "Rp 1.234.568") + varian tanpa simbol untuk sel tabel/input +
// roundIDR untuk dokumen & jadwal integer rupiah.
//
// Modul ini SENGAJA tidak digabung dengan math-pipeline/format.ts
// (Kategori 9): format.ts adalah konvensi tampilan float umum (digit
// signifikan, penanda ≈), modul ini adalah konvensi MATA UANG — dua
// kontrak berbeda (delta 10-07). Formatter tangan per tool DILARANG.

const idrCurrency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
});

const idrPlain = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const idrCompact = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Format rupiah penuh dengan simbol: 1234567.89 → "Rp 1.234.568". */
export function formatIDR(value: number): string {
  return idrCurrency.format(value);
}

/**
 * Format rupiah TANPA simbol ("1.234.568") — untuk sel tabel dan nilai
 * yang ditampilkan di samping label "Rp" tersendiri. Dibulatkan ke
 * integer oleh formatter (maximumFractionDigits: 0).
 */
export function formatIDRPlain(value: number): string {
  return idrPlain.format(value);
}

/** Format ringkas untuk label sumbu grafik: "Rp 593 jt", "Rp 1,2 M". */
export function formatIDRCompact(value: number): string {
  return idrCompact.format(value);
}

/**
 * Bulatkan ke integer rupiah. Perilaku setengah DINYATAKAN: mengikuti
 * Math.round — nilai x,5 dibulatkan ke atas (menjauhi nol untuk nilai
 * positif; Math.round(-2.5) = -2, yaitu menuju +∞). Dokumen & jadwal
 * Kategori 10 memakai nilai tak-negatif, jadi konvensinya: setengah
 * ke atas. NaN/Infinity diteruskan apa adanya oleh Math.round.
 */
export function roundIDR(value: number): number {
  return Math.round(value);
}

const GROUPED_ID = /^\d{1,3}(\.\d{3})+(,\d+)?$/;
const COMMA_DECIMAL = /^\d+(,\d+)?$/;
const DOT_DECIMAL = /^\d+(\.\d+)?$/;

/**
 * Parse input uang dari pengguna Indonesia. Bentuk yang diterima:
 * - digit polos: "10000000"
 * - grup ribuan id-ID: "10.000.000" atau "10.000.000,50" (titik =
 *   pemisah ribuan, koma = desimal)
 * - desimal koma: "1500,5"
 * - desimal titik: "1500.5" (hanya bila BUKAN pola grup ribuan —
 *   "1.234" dibaca sebagai grup ribuan = 1234, konvensi id-ID)
 * Tanda minus di depan diperbolehkan. Selain itu → null (bukan angka
 * uang yang sah); pemanggil yang menampilkan pesan kesalahan.
 */
export function parseMoneyInput(raw: string): number | null {
  let s = raw.trim().replace(/[\s ]/g, '');
  if (!s) return null;
  let sign = 1;
  if (s.startsWith('-')) { sign = -1; s = s.slice(1); }
  else if (s.startsWith('+')) { s = s.slice(1); }
  if (!s) return null;
  let normalized: string;
  if (GROUPED_ID.test(s)) normalized = s.replace(/\./g, '').replace(',', '.');
  else if (COMMA_DECIMAL.test(s)) normalized = s.replace(',', '.');
  else if (DOT_DECIMAL.test(s)) normalized = s;
  else return null;
  const value = sign * Number(normalized);
  return Number.isFinite(value) ? value : null;
}
