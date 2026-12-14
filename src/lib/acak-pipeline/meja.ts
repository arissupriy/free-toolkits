// Meja permainan dadu-koin-kartu (ACAK-3, spec §2.5): logika
// murni dadu d6 visual, koin Kepala/Ekor, dan dek remi 52
// (+2 Joker opsional) yang digambar vektor sendiri oleh
// komponen. Semua hasil ditarik CSPRNG rejection sampling dari
// math-pipeline/random.ts SEBELUM animasi (hasilDulu, delta
// D-4); kocokan kartu Fisher-Yates penuh lewat acak.ts.
// Math.random dilarang di sini. Batas vs random-picker §4.A:
// di sini meja bermain d6 + koin + kartu remi; dadu d4-d100
// dan statistik audit tetap di random-picker.
import { rollDie, flipCoin, type ByteSource } from '../math-pipeline/random.ts';
import { kocok } from './acak.ts';
import { teksWhatsApp } from './ekspor.ts';

export type { ByteSource };

export const MAKS_DADU = 6;

export interface HasilDadu {
  wajah: number[];
  total: number;
}

/** Lempar 1-6 dadu d6. Wajah diputuskan CSPRNG di sini,
 * sebelum animasi berguling apa pun. */
export function lemparDadu(jumlah: number, source?: ByteSource): HasilDadu {
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > MAKS_DADU) {
    throw new Error(`lemparDadu: jumlah dadu harus bilangan bulat 1-${MAKS_DADU}.`);
  }
  const wajah = Array.from({ length: jumlah }, () => rollDie(6, source));
  return { wajah, total: wajah.reduce((s, w) => s + w, 0) };
}

export type SisiKoin = 'kepala' | 'ekor';

/** Lempar koin: sisi diputuskan CSPRNG sebelum animasi putar. */
export function lemparKoin(source?: ByteSource): SisiKoin {
  return flipCoin(source) ? 'kepala' : 'ekor';
}

export const LABEL_KOIN: Record<SisiKoin, string> = {
  kepala: 'Kepala',
  ekor: 'Ekor',
};

// ---------- Dek remi (digambar sendiri, bukan aset pihak ketiga) ----------
export type Lambang = 'sekop' | 'hati' | 'keriting' | 'wajik';

export const SIMBOL_LAMBANG: Record<Lambang, string> = {
  sekop: '♠',
  hati: '♥',
  keriting: '♣',
  wajik: '♦',
};

export const NAMA_LAMBANG: Record<Lambang, string> = {
  sekop: 'Sekop',
  hati: 'Hati',
  keriting: 'Keriting',
  wajik: 'Wajik',
};

export const PERINGKAT = [
  'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K',
] as const;

const NAMA_PERINGKAT: Record<string, string> = {
  A: 'As', J: 'Jack', Q: 'Queen', K: 'King',
};

export interface KartuRemi {
  id: string;
  peringkat: string;
  lambang: Lambang | null;
  simbol: string;
  label: string;
  merah: boolean;
  joker: boolean;
}

/** Dek utuh 52 kartu (urutan baku), opsional +2 Joker = 54.
 * Setiap kartu unik; kocokDek yang mengacak urutannya. */
export function buatDek(sertakanJoker = false): KartuRemi[] {
  const lambang: Lambang[] = ['sekop', 'hati', 'keriting', 'wajik'];
  const dek: KartuRemi[] = [];
  for (const l of lambang) {
    for (const p of PERINGKAT) {
      dek.push({
        id: `${l}-${p.toLowerCase()}`,
        peringkat: p,
        lambang: l,
        simbol: SIMBOL_LAMBANG[l],
        label: `${NAMA_PERINGKAT[p] ?? p} ${NAMA_LAMBANG[l]}`,
        merah: l === 'hati' || l === 'wajik',
        joker: false,
      });
    }
  }
  if (sertakanJoker) {
    for (const n of [1, 2]) {
      dek.push({
        id: `joker-${n}`,
        peringkat: 'Joker',
        lambang: null,
        simbol: '★',
        label: `Joker ${n}`,
        merah: n === 2,
        joker: true,
      });
    }
  }
  return dek;
}

/** Kocok Fisher-Yates CSPRNG: permutasi utuh, tanpa duplikat,
 * tanpa kartu hilang. Urutan diputuskan sebelum animasi
 * riffle; mengambil dari atas tidak pernah mengulang. */
export function kocokDek(dek: readonly KartuRemi[], source?: ByteSource): KartuRemi[] {
  return kocok(dek, source);
}

// ---------- Teks hasil ramah WhatsApp ----------
export function teksHasilDadu(hasil: HasilDadu): string {
  return teksWhatsApp('Hasil lempar dadu', [
    `Dadu: ${hasil.wajah.join(' + ')}`,
    `Total: ${hasil.total}`,
  ]);
}

export function teksHasilKoin(sisi: SisiKoin, kepala: number, ekor: number): string {
  return teksWhatsApp('Hasil lempar koin', [
    `Koin mendarat: ${LABEL_KOIN[sisi]}`,
    `Catatan sesi: Kepala ${kepala}× · Ekor ${ekor}× (frekuensi observasi, bukan prediksi)`,
  ]);
}

export function teksHasilKartu(terambil: readonly KartuRemi[], sisa: number): string {
  return teksWhatsApp('Kartu remi terambil', [
    ...terambil.map((k, i) => `${i + 1}. ${k.label} ${k.simbol}`),
    `Sisa tumpukan: ${sisa} kartu`,
  ]);
}
