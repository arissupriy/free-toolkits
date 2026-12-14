// Truth-or-dare (ACAK-3, spec §2.6, delta D-6): tipe kartu,
// pagar kurasi kata terlarang, dan permutasi sesi CSPRNG.
// Dataset orisinal Bahasa Indonesia tinggal di
// src/data/truth-or-dare.json (lazy, hanya halaman ini) dan
// diaudit tes Node: skema, jumlah per sel, duplikat
// ternormalisasi, kata terlarang nol temuan. Tingkat hanya
// Keluarga/Teman — tidak ada tingkat dewasa/pasangan (§5
// ditolak permanen). Urutan kartu permutasi CSPRNG per
// tumpukan/tingkat; tidak berulang sampai habis lalu
// dinyatakan + kocok ulang. Tidak ada input jawaban sama
// sekali: tool tidak menilai/menyimpan kata pemain.
import { kocok, type ByteSource } from './acak.ts';
import { teksWhatsApp } from './ekspor.ts';

export type JenisKartu = 'truth' | 'dare';
export type TingkatKartu = 'keluarga' | 'teman';

export interface KartuTod {
  id: string;
  jenis: JenisKartu;
  tingkat: TingkatKartu;
  teks: string;
}

export const LABEL_JENIS: Record<JenisKartu, string> = {
  truth: 'TRUTH',
  dare: 'DARE',
};

export const LABEL_TINGKAT: Record<TingkatKartu, string> = {
  keluarga: 'Keluarga',
  teman: 'Teman',
};

/** Pagar kurasi §2.6 sebagai daftar kata/frasa terlarang yang
 * dites nol temuan di dataset. Daftar ini sendiri bagian dari
 * kurasi yang direview — bukan bukti keamanan mutlak (D-6). */
export const KATA_TERLARANG: readonly string[] = [
  // alkohol / rokok / zat
  'alkohol', 'bir ', 'vodka', 'wiski', 'whisky', 'anggur merah',
  'rokok', 'merokok', 'vape', 'narkoba', 'ganja', 'mabuk',
  // seksual / romantis eksplisit / dewasa-pasangan
  'seks', 'porno', 'telanjang', 'cium', 'pacaran', 'selingkuh',
  'dewasa', 'pasanganmu', 'gebetan', 'mantan',
  // berbahaya fisik / kekerasan
  'bunuh', 'senjata', 'pisau', 'darah', 'berdarah', 'lompat dari',
  'tahan napas', 'makan cabai', 'minum air garam',
  // mempermalukan / merendahkan
  'memalukan', 'dipermalukan', 'bodoh', 'jelek', 'goblok', 'tolol',
  // rahasia pribadi sensitif
  'kata sandi', 'password', 'pin atm', 'nomor rekening',
  'gaji kamu', 'penyakit', 'riwayat kesehatan',
  // judi
  'judi', 'taruhan uang',
];

/** Normalisasi teks untuk cek duplikat: huruf kecil, tanda
 * baca dibuang, spasi dirapikan. */
export function normalisasiTeksKartu(teks: string): string {
  return teks
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kartu satu sel (jenis × tingkat) dari dataset. */
export function saringKartu(
  dataset: readonly KartuTod[], jenis: JenisKartu, tingkat: TingkatKartu,
): KartuTod[] {
  return dataset.filter((k) => k.jenis === jenis && k.tingkat === tingkat);
}

/** Permutasi sesi satu tumpukan: Fisher-Yates CSPRNG, kartu
 * tidak berulang sampai tumpukan habis. */
export function permutasiSesi<T>(kartu: readonly T[], source?: ByteSource): T[] {
  return kocok(kartu, source);
}

export function teksKartuTod(
  kartu: { jenis: JenisKartu; teks: string },
  tingkatLabel: string,
  pemain?: string,
): string {
  const baris = [
    `${LABEL_JENIS[kartu.jenis]} (${tingkatLabel})${pemain ? ` untuk ${pemain}` : ''}:`,
    kartu.teks,
  ];
  return teksWhatsApp('Truth or Dare', baris);
}
