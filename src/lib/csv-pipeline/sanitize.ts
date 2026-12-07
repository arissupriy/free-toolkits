// Sanitasi formula EKSPOR (Jebakan 10 — OWASP CSV Injection).
//
// ATURAN MENGIKAT: fungsi di sini HANYA dipakai pada jalur ekspor.
// Data impor/tampilan TIDAK PERNAH diubah — #91 menampilkan sel apa
// adanya; sanitasi terjadi tepat sebelum serialisasi keluaran.
//
// Bukti cakupan (diuji di tests/csv-tools.test.mjs terhadap paket
// papaparse 5.7.1 terpasang): opsi `escapeFormulae: true` Papa memakai
// regex /^[=+\-@\t\r].*$/ dan memberi awalan `'`. Itu menutup awalan
// ASCII = + - @ Tab CR, TETAPI:
//   - varian full-width ＝＋－＠ TIDAK tertangkap regex Papa;
//   - awalan yang disembunyikan di balik run spasi/kontrol
//     ("  =SUM(...)" — Excel mengabaikan whitespace awal) lolos;
//   - sel STRING numerik sah ("-5") ikut diberi awalan oleh Papa
//     (positif palsu — nilai berubah dari angka menjadi teks).
// Karena itu lapisan ekspor situs adalah sanitasi sendiri di bawah
// (mencakup semua varian di atas + melewatkan numerik sah), dan
// Papa.unparse dipanggil TANPA escapeFormulae agar tidak ada awalan
// ganda. Regex Papa tetap diekspor di sini sebagai bahan uji bukti.

/** Regex bawaan Papa Parse 5.7.1 untuk escapeFormulae:true (sumber:
 *  node_modules/papaparse/papaparse.js — JsonToCsv). */
export const PAPA_ESCAPE_FORMULAE_RE = /^[=+\-@\t\r].*$/;

/** Karakter pemicu formula: ASCII (OWASP) + full-width (Jebakan 10). */
const TRIGGER_CHARS = new Set([
  '=', '+', '-', '@',
  '＝', '＋', '－', '＠', // U+FF1D U+FF0B U+FF0D U+FF20
]);

/**
 * Angka polos yang sah — TIDAK boleh dirusak sanitasi. Mencakup
 * desimal titik/koma, ribuan gaya id-ID (1.234.567,89) dan en-US
 * (1,234,567.89), serta notasi eksponen. Sengaja konservatif: yang
 * tidak cocok pola ini dan berawalan pemicu akan disanitasi.
 */
const PLAIN_NUMBER_RES = [
  /^[+-]?\d+$/,
  /^[+-]?(?:\d+\.\d+|\d+\.|\.\d+)(?:[eE][+-]?\d+)?$/,
  /^[+-]?\d+[eE][+-]?\d+$/,
  /^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/,
  /^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/,
  /^[+-]?\d+,\d+$/,
];

export function isPlainNumber(text: string): boolean {
  return PLAIN_NUMBER_RES.some((re) => re.test(text));
}

/**
 * Apakah sel (string) harus disanitasi sebelum ekspor?
 * - Sel kosong / teks biasa: tidak.
 * - Angka polos (termasuk yang dibungkus spasi awal): tidak.
 * - Berawalan pemicu (= + - @ full-width): ya.
 * - Berawalan Tab/CR (pemicu disembunyikan di balik kontrol): ya.
 * - Run spasi/kontrol diikuti pemicu non-numerik: ya.
 */
export function cellNeedsSanitize(cell: string): boolean {
  if (!cell) return false;
  const body = cell.trim();
  if (!body) return false;
  if (isPlainNumber(body)) return false;
  if (TRIGGER_CHARS.has(body[0])) return true;
  // Awalan Tab/CR mentah: Papa & OWASP memperlakukannya sebagai
  // pemicu tersendiri (kontrol dapat dibuang spreadsheet sebelum
  // sisa sel dievaluasi).
  if (cell[0] === '\t' || cell[0] === '\r') return true;
  return false;
}

/** Netralisasi: awalan apostrof (mekanisme yang sama dengan Papa &
 *  rekomendasi OWASP) — sel menjadi teks, bukan formula. */
export function sanitizeCell(cell: string): string {
  return cellNeedsSanitize(cell) ? `'${cell}` : cell;
}

/** Sanitasi satu baris keluaran (termasuk baris header). */
export function sanitizeRow(row: string[]): string[] {
  return row.map((c) => sanitizeCell(c ?? ''));
}
