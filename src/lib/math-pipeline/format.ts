// Konvensi tampilan angka satu situs Kategori 9 (MAT-1, delta 09-14):
// dipakai #125/#128/#129/#130 agar hasil float tampil konsisten — digit
// signifikan dibatasi, trailing zero dipangkas, dan konvensi penanda "≈"
// berlaku untuk hasil yang merupakan aproksimasi floating-point (Jebakan 1:
// hasil float tidak pernah disajikan seolah eksak tanpa penanda).
//
// Fungsi di sini MURNI pemformatan tampilan untuk nilai Number (float64).
// Nilai eksak BigInt TIDAK melewati modul ini — ia dirender sebagai
// string digit apa adanya oleh bigint-base.ts (Jebakan 12).

/**
 * Format float dengan `sigDigits` digit signifikan (default 12),
 * trailing zero dipangkas. Notasi eksponen dipakai untuk nilai sangat
 * besar/kecil (|eksponen desimal| di luar rentang wajar) mengikuti
 * perilaku Number#toPrecision. NaN/Infinity tampil apa adanya.
 */
export function formatFloat(value: number, sigDigits = 12): string {
  if (Number.isNaN(value)) return 'NaN';
  if (!Number.isFinite(value)) return value > 0 ? 'Infinity' : '-Infinity';
  if (value === 0) return '0';
  let s = value.toPrecision(sigDigits);
  if (s.includes('e')) {
    const [mant, exp] = s.split('e');
    const trimmed = mant.includes('.') ? mant.replace(/0+$/, '').replace(/\.$/, '') : mant;
    return `${trimmed}e${exp}`;
  }
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
}

