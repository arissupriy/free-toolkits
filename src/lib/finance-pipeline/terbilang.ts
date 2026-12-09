// terbilang.ts — ejaan bilangan Bahasa Indonesia TULISAN TANGAN untuk
// #135 (delta 10-07/10-08). Paket npm `terbilang` DILARANG: terbukti
// cacat oleh pengujian riset (F3 konsep) — 1000 dieja "satu ribu"
// (baku: "seribu") dan nilai ≥ 10^9 tidak diimplementasikan.
//
// Kontrak:
// - Input WAJIB bilangan bulat (total dokumen adalah integer rupiah
//   via roundIDR — pecahan tidak dieja di sini).
// - Rentang dukungan DINYATAKAN: |n| < 10^15 (hingga ratusan triliun).
//   Di luar rentang / bukan bulat / bukan finite → RangeError berpesan,
//   TIDAK PERNAH ditebak.
// - Irregulars baku: 10 "sepuluh", 11 "sebelas", 100 "seratus",
//   1.000 "SERIBU" (bukan "satu ribu"). Skala besar memakai gaya
//   formal yang dipilih spek: 10^6 "satu juta" (bukan "sejuta"),
//   10^9 "satu miliar", 10^12 "satu triliun".
// - Negatif dieja dengan awalan "minus" (dinyatakan, bukan ditebak).
// - Keluaran huruf kecil semua; pemanggil mengkapitalkan bila perlu.

const SATUAN = [
  '', 'satu', 'dua', 'tiga', 'empat', 'lima',
  'enam', 'tujuh', 'delapan', 'sembilan',
];

/** Batas rentang dukungan terbilang: |n| < 10^15. */
const TERBILANG_MAX_EXCLUSIVE = 1e15;

/** Eja 1..999 (tanpa nol; pemanggil menangani nol & skala). */
function ejaRibuanKecil(n: number): string {
  const parts: string[] = [];
  const ratus = Math.floor(n / 100);
  const sisa = n % 100;
  if (ratus === 1) parts.push('seratus');
  else if (ratus > 1) parts.push(`${SATUAN[ratus]} ratus`);
  if (sisa === 10) parts.push('sepuluh');
  else if (sisa === 11) parts.push('sebelas');
  else if (sisa > 11 && sisa < 20) parts.push(`${SATUAN[sisa - 10]} belas`);
  else if (sisa >= 20) {
    const puluh = Math.floor(sisa / 10);
    const unit = sisa % 10;
    parts.push(unit === 0 ? `${SATUAN[puluh]} puluh` : `${SATUAN[puluh]} puluh ${SATUAN[unit]}`);
  } else if (sisa > 0) {
    parts.push(SATUAN[sisa]);
  }
  return parts.join(' ');
}

const SKALA: { nilai: number; nama: string; satuKhusus: string | null }[] = [
  { nilai: 1e12, nama: 'triliun', satuKhusus: 'satu triliun' },
  { nilai: 1e9, nama: 'miliar', satuKhusus: 'satu miliar' },
  { nilai: 1e6, nama: 'juta', satuKhusus: 'satu juta' },
  // Ribu adalah satu-satunya skala dengan bentuk "se-": 1000 = "seribu".
  { nilai: 1e3, nama: 'ribu', satuKhusus: 'seribu' },
];

/**
 * Eja bilangan bulat ke kata Bahasa Indonesia (huruf kecil).
 * 0 → "nol". Melempar RangeError berpesan untuk input bukan bulat,
 * bukan finite, atau |n| >= 10^15.
 */
export function terbilang(value: number): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError('Terbilang hanya menerima bilangan finite.');
  }
  if (!Number.isInteger(value)) {
    throw new RangeError(
      'Terbilang hanya mengeja bilangan bulat (total rupiah dibulatkan roundIDR lebih dulu).',
    );
  }
  if (Math.abs(value) >= TERBILANG_MAX_EXCLUSIVE) {
    throw new RangeError(
      'Nilai di luar rentang terbilang (< 10^15); ejaan tidak ditebak.',
    );
  }
  if (value === 0) return 'nol';
  if (value < 0) return `minus ${terbilang(-value)}`;

  const parts: string[] = [];
  let sisa = value;
  for (const skala of SKALA) {
    const chunk = Math.floor(sisa / skala.nilai);
    if (chunk > 0) {
      parts.push(
        chunk === 1
          ? (skala.satuKhusus as string)
          : `${ejaRibuanKecil(chunk)} ${skala.nama}`,
      );
      sisa -= chunk * skala.nilai;
    }
  }
  if (sisa > 0) parts.push(ejaRibuanKecil(sisa));
  return parts.join(' ');
}

/** Kapitalkan huruf pertama (untuk awal kalimat "Terbilang: …"). */
export function kapitalAwal(text: string): string {
  return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
}
