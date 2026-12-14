// Bingo (ACAK-4, spec §2.4): kartu 5x5 B-I-N-G-O tengah bebas
// (angka 75 rentang kolom klasik atau kata kustom) + pemanggil
// nomor permutasi CSPRNG penuh. Keunikan kartu DIJAMIN ter-hash:
// tiap kartu baru di-hash dan ditolak bila sama dengan kartu
// yang sudah dibuat dalam set yang sama — dinyatakan sebagai
// jaminan yang diperiksa, bukan klaim. Semua keacakan lewat
// acak.ts (CSPRNG rejection sampling, delta D-4); urutan
// panggilan ditarik utuh di awal permainan, animasi bola hanya
// presentasi nomor berikutnya yang sudah ditentukan.
// Math.random dilarang di sini.
import { kocok, pilihBanyak, type ByteSource } from './acak.ts';
import { deteksiDuplikat, hapusDuplikat } from './daftar-nama.ts';
import { teksWhatsApp } from './ekspor.ts';

export type { ByteSource };

export const HURUF_BINGO = ['B', 'I', 'N', 'G', 'O'] as const;
/** Rentang kolom klasik bingo 75: B 1-15 ... O 61-75. */
export const RENTANG_KOLOM: readonly (readonly [number, number])[] = [
  [1, 15], [16, 30], [31, 45], [46, 60], [61, 75],
];
export const SEL_BEBAS = 'BEBAS';
export const MAKS_KARTU_BINGO = 60;
export const MIN_KATA_BINGO = 24;

/** Kartu 5x5 baris-mayor: 25 sel, indeks 12 = tengah bebas. */
export interface KartuBingo {
  sel: string[];
  hash: string;
}

/** Huruf kolom untuk nomor 1-75 (B=1-15 ... O=61-75). */
export function hurufNomor(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 75) {
    throw new Error(`hurufNomor: nomor harus bilangan bulat 1-75, bukan ${n}.`);
  }
  return HURUF_BINGO[Math.floor((n - 1) / 15)];
}

/** Hash kartu (FNV-1a atas isi sel) untuk jaminan keunikan. */
export function hashKartuBingo(sel: readonly string[]): string {
  let h = 0x811c9dc5;
  const teks = sel.join('');
  for (let i = 0; i < teks.length; i++) {
    h ^= teks.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function kartuDariSel(sel: string[]): KartuBingo {
  return { sel, hash: hashKartuBingo(sel) };
}

/** Satu kartu angka: sampling CSPRNG tanpa pengulangan per
 * kolom dari rentang klasiknya; kolom N empat angka + bebas. */
export function buatKartuAngka(source?: ByteSource): KartuBingo {
  const sel: string[] = new Array(25).fill('');
  RENTANG_KOLOM.forEach(([awal, akhir], kolom) => {
    const pool = Array.from({ length: akhir - awal + 1 }, (_, i) => awal + i);
    const ambil = kolom === 2 ? 4 : 5;
    const terpilih = pilihBanyak(pool, ambil, source);
    let k = 0;
    for (let baris = 0; baris < 5; baris++) {
      if (kolom === 2 && baris === 2) {
        sel[baris * 5 + kolom] = SEL_BEBAS;
      } else {
        sel[baris * 5 + kolom] = String(terpilih[k++]);
      }
    }
  });
  return kartuDariSel(sel);
}

/** Kata kustom siap pakai: duplikat (tak peka huruf/spasi)
 * dibuang dari pool, jumlah unik dilaporkan jujur. */
export function siapkanKata(kata: readonly string[]): {
  unik: string[];
  duplikat: { nama: string; jumlah: number }[];
  cukup: boolean;
  kurang: number;
} {
  const bersih = kata.map((k) => k.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const unik = hapusDuplikat(bersih);
  return {
    unik,
    duplikat: deteksiDuplikat(bersih),
    cukup: unik.length >= MIN_KATA_BINGO,
    kurang: Math.max(0, MIN_KATA_BINGO - unik.length),
  };
}

/** Satu kartu kata: 24 kata unik terpilih CSPRNG tanpa
 * pengulangan, tengah bebas. <24 unik ditolak menyebut
 * kekurangan persisnya (spec §2.4). */
export function buatKartuKata(
  kata: readonly string[], source?: ByteSource,
): KartuBingo {
  const { unik, cukup } = siapkanKata(kata);
  if (!cukup) {
    throw new Error(
      `butuh minimal ${MIN_KATA_BINGO} kata unik, kamu punya ${unik.length}`,
    );
  }
  const terpilih = pilihBanyak(unik, MIN_KATA_BINGO, source);
  const sel: string[] = [];
  let k = 0;
  for (let i = 0; i < 25; i++) {
    sel.push(i === 12 ? SEL_BEBAS : terpilih[k++]);
  }
  return kartuDariSel(sel);
}

const MAKS_PERCOBAAN_UNIK = 500;

/** Set kartu yang DIJAMIN unik satu sama lain: kartu yang
 * hash-nya sudah ada di set dibuang dan dibuat ulang. Batas
 * percobaan jujur: sumber byte degenerat (stub konstan) gagal
 * berpesan, bukan berputar selamanya. */
export function buatSetKartu(
  jumlah: number,
  buatSatu: (source?: ByteSource) => KartuBingo,
  source?: ByteSource,
): KartuBingo[] {
  if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > MAKS_KARTU_BINGO) {
    throw new Error(
      `buatSetKartu: jumlah kartu harus bilangan bulat 1-${MAKS_KARTU_BINGO}.`,
    );
  }
  const set: KartuBingo[] = [];
  const hashTerlihat = new Set<string>();
  while (set.length < jumlah) {
    let kartu: KartuBingo | null = null;
    for (let coba = 0; coba < MAKS_PERCOBAAN_UNIK; coba++) {
      const calon = buatSatu(source);
      if (!hashTerlihat.has(calon.hash)) { kartu = calon; break; }
    }
    if (!kartu) {
      throw new Error(
        'buatSetKartu: tidak berhasil membuat kartu unik berikutnya '
        + `sesudah ${MAKS_PERCOBAAN_UNIK} percobaan.`,
      );
    }
    hashTerlihat.add(kartu.hash);
    set.push(kartu);
  }
  return set;
}

export function buatSetKartuAngka(
  jumlah: number, source?: ByteSource,
): KartuBingo[] {
  return buatSetKartu(jumlah, (s) => buatKartuAngka(s), source);
}

export function buatSetKartuKata(
  jumlah: number, kata: readonly string[], source?: ByteSource,
): KartuBingo[] {
  return buatSetKartu(jumlah, (s) => buatKartuKata(kata, s), source);
}

// ---------- Pemanggil nomor: permutasi utuh di awal ----------
export interface KeadaanPanggil {
  /** Sisa urutan panggilan (permutasi CSPRNG dari awal). */
  sisa: number[];
  /** Nomor sudah terpanggil, urut waktu panggil/koreksi. */
  terpanggil: number[];
}

/** Permainan baru: permutasi CSPRNG penuh 1-75 ditarik di awal
 * (tanpa pengulangan secara konstruksi, delta D-4). */
export function permainanBaru(source?: ByteSource): KeadaanPanggil {
  return {
    sisa: kocok(Array.from({ length: 75 }, (_, i) => i + 1), source),
    terpanggil: [],
  };
}

/** Panggil nomor berikutnya dari permutasi yang sudah
 * ditentukan. Null bila habis — keadaan akhir dinyatakan,
 * tidak pernah mengundi ulang diam-diam. */
export function panggilBerikutnya(
  keadaan: KeadaanPanggil,
): { keadaan: KeadaanPanggil; nomor: number | null } {
  if (keadaan.sisa.length === 0) return { keadaan, nomor: null };
  const [nomor, ...sisa] = keadaan.sisa;
  return {
    keadaan: { sisa, terpanggil: [...keadaan.terpanggil, nomor] },
    nomor,
  };
}

/** Koreksi manual ketuk papan: nomor belum terpanggil ditandai
 * terpanggil (dikeluarkan dari sisa urutan); nomor terpanggil
 * dibatalkan (kembali ke akhir sisa). Invarian: sisa +
 * terpanggil selalu permutasi utuh 1-75 tanpa duplikat. */
export function koreksiManual(
  keadaan: KeadaanPanggil, nomor: number,
): KeadaanPanggil {
  hurufNomor(nomor); // validasi 1-75
  if (keadaan.terpanggil.includes(nomor)) {
    return {
      sisa: [...keadaan.sisa, nomor],
      terpanggil: keadaan.terpanggil.filter((n) => n !== nomor),
    };
  }
  return {
    sisa: keadaan.sisa.filter((n) => n !== nomor),
    terpanggil: [...keadaan.terpanggil, nomor],
  };
}

// ---------- Deteksi menang jujur ----------
export const GARIS_BINGO: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19], [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20], [1, 6, 11, 16, 21], [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23], [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24], [4, 8, 12, 16, 20],
];

export interface HasilDeteksi {
  /** Garis yang semua selnya ditandai pemain. */
  garisDitandai: number[][];
  /** Garis ditandai yang semua angkanya benar-benar terpanggil
   * (tengah bebas selalu sah). Inilah bingo yang sah. */
  garisSah: number[][];
  /** Sel ditandai yang angkanya belum terpanggil (jujur). */
  belumTerpanggil: string[];
  penuh: boolean;
  bingo: boolean;
}

/** Deteksi menang kartu digital: tanda pemain tidak cukup —
 * garis hanya sah bila angkanya memang sudah terpanggil
 * (mode kata: terpanggil = null, tanda saja yang dinilai dan
 * dinyatakan begitu di UI). */
export function deteksiBingo(
  kartu: KartuBingo,
  ditandai: ReadonlySet<number>,
  terpanggil: ReadonlySet<number> | null,
): HasilDeteksi {
  const tanda = new Set(ditandai);
  tanda.add(12); // tengah bebas selalu terhitung
  const garisDitandai = GARIS_BINGO
    .filter((g) => g.every((i) => tanda.has(i)))
    .map((g) => [...g]);
  const sah = (i: number): boolean => i === 12 || terpanggil === null
    || terpanggil.has(Number(kartu.sel[i]));
  const garisSah = garisDitandai.filter((g) => g.every(sah));
  const belumTerpanggil = [...tanda]
    .filter((i) => i !== 12 && terpanggil !== null
      && !terpanggil.has(Number(kartu.sel[i])))
    .map((i) => kartu.sel[i]);
  return {
    garisDitandai,
    garisSah,
    belumTerpanggil,
    penuh: tanda.size >= 25,
    bingo: garisSah.length > 0,
  };
}

export function teksRiwayatBingo(terpanggil: readonly number[]): string {
  return teksWhatsApp('Riwayat panggilan bingo', [
    terpanggil.length === 0
      ? 'Belum ada nomor terpanggil.'
      : terpanggil.map((n) => `${hurufNomor(n)}-${n}`).join(', '),
    `Terpanggil ${terpanggil.length} dari 75 nomor.`,
  ]);
}
