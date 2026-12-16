// Helper teks murni untuk pipeline A4/label (gelombang 2): dipisah dari
// a4.ts agar konsumen pratinjau (label-pengiriman) tidak ikut menarik
// pdf-lib ke muat awal halaman. a4.ts mengekspor ulang keduanya.

/**
 * Font standar PDF hanya mendukung WinAnsi (Latin-1 + tanda baca
 * umum). Petakan tanda baca pintar ke padanan ASCII dan buang
 * karakter yang tidak terdukung (emoji dll) agar pdf-lib tidak
 * melempar error di tengah render.
 */
export function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2022]/g, ''); // • = WinAnsi 0x95
}

/**
 * Pengukur teks perkiraan untuk pratinjau (lebar karakter Helvetica/
 * Times rata-rata). PDF memakai metrik font persis pdf-lib; perkiraan
 * ini sedikit konservatif (lebih lebar) agar indikator halaman tidak
 * menjanjikan lebih ringkas dari hasil PDF. (Dipindah dari cv-ats
 * KAR-4 agar generator-surat-resmi memakai fondasi yang sama.)
 */
export function approxMeasure(text: string, size: number, bold: boolean): number {
  let em = 0;
  for (const ch of text) {
    if (ch === ' ') em += 0.278;
    else if ('ilj.,:;!|\''.includes(ch)) em += 0.30;
    else if ('mwMW'.includes(ch)) em += 0.88;
    else if (ch >= 'A' && ch <= 'Z') em += 0.68;
    else if (ch >= '0' && ch <= '9') em += 0.556;
    else if ('•-–—/()'.includes(ch)) em += 0.38;
    else em += 0.52;
  }
  return em * size * (bold ? 1.03 : 1);
}

