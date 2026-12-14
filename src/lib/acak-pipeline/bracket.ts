// Bracket turnamen (ACAK-4, spec §2.3, delta D-3.5): v1
// ELIMINASI TUNGGAL saja 2-64 peserta — double elimination dan
// round robin BUKAN v1 dan tidak dijanjikan di UI. Bye untuk
// peserta bukan pangkat dua: ukuran bracket = pangkat dua
// berikutnya, bye = ukuran - peserta, diberikan ke unggulan
// teratas lewat urutan seed baku. Satu-satunya keacakan adalah
// seeding acak opsional (CSPRNG Fisher-Yates lewat acak.ts);
// bracket sendiri deterministik dari hasil yang dicatat
// pengguna — tool tidak "mengundi" pemenang. Math.random
// dilarang di sini.
import { kocok, type ByteSource } from './acak.ts';
import { teksWhatsApp } from './ekspor.ts';

export type { ByteSource };

export const MIN_PESERTA = 2;
export const MAKS_PESERTA = 64;

export interface PesertaBracket {
  id: string;
  nama: string;
}

export interface HasilMatch {
  pemenangId: string;
  skor: [number, number] | null;
}

export interface KeadaanBracket {
  /** Urutan daftar = urutan unggulan (seed 1 = indeks 0). */
  peserta: PesertaBracket[];
  /** Hasil per id match "b{babak}m{indeks}" (babak 0 = pertama). */
  hasil: Record<string, HasilMatch>;
}

export interface MatchBracket {
  id: string;
  babak: number;
  indeks: number;
  /** Dua slot peserta; null = belum ada / bye. */
  slot: [PesertaBracket | null, PesertaBracket | null];
  /** True bila satu slot bye: peserta lain maju otomatis. */
  bye: boolean;
  pemenang: PesertaBracket | null;
  skor: [number, number] | null;
  /** Kedua peserta sudah diketahui (match bisa dimainkan). */
  siap: boolean;
}

export interface BracketTerhitung {
  ukuran: number;
  jumlahBye: number;
  babak: MatchBracket[][];
  juara: PesertaBracket | null;
}

/** Ukuran bracket: pangkat dua terkecil >= n (2-64). */
export function ukuranBracket(n: number): number {
  if (!Number.isInteger(n) || n < MIN_PESERTA || n > MAKS_PESERTA) {
    throw new Error(
      `ukuranBracket: peserta harus bilangan bulat ${MIN_PESERTA}-${MAKS_PESERTA}.`,
    );
  }
  let ukuran = 2;
  while (ukuran < n) ukuran *= 2;
  return ukuran;
}

/** Urutan seed baku posisi bracket: ukuran 8 ->
 * [1,8,4,5,2,7,3,6] sehingga pasangan babak pertama
 * (1,8)(4,5)(2,7)(3,6) dan unggulan teratas bertemu
 * unggulan terbawah / bye lebih dulu. */
export function urutanSeed(ukuran: number): number[] {
  let urutan = [1, 2];
  while (urutan.length < ukuran) {
    const total = urutan.length * 2 + 1;
    const berikutnya: number[] = [];
    for (const seed of urutan) berikutnya.push(seed, total - seed);
    urutan = berikutnya;
  }
  return urutan;
}

/** Nama babak dari jumlah match di babak itu. */
export function namaBabak(jumlahMatch: number): string {
  if (jumlahMatch === 1) return 'Final';
  if (jumlahMatch === 2) return 'Semifinal';
  if (jumlahMatch === 4) return 'Perempat Final';
  return `Babak ${jumlahMatch * 2} Besar`;
}

export function idMatch(babak: number, indeks: number): string {
  return `b${babak}m${indeks}`;
}

/** Keadaan awal dari daftar nama (urutan = unggulan). */
export function buatKeadaanBracket(nama: readonly string[]): KeadaanBracket {
  const bersih = nama.map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean);
  ukuranBracket(bersih.length); // validasi 2-64 berpesan
  return {
    peserta: bersih.map((n, i) => ({ id: `p${i}`, nama: n })),
    hasil: {},
  };
}

/** Acak urutan unggulan CSPRNG Fisher-Yates (dinyatakan di UI;
 * hasil lama tidak berlaku untuk seeding baru). */
export function acakSeeding(
  keadaan: KeadaanBracket, source?: ByteSource,
): KeadaanBracket {
  return { peserta: kocok(keadaan.peserta, source), hasil: {} };
}

/** Tukar posisi unggulan (seret / tombol naik-turun setara). */
export function tukarSeeding(
  keadaan: KeadaanBracket, a: number, b: number,
): KeadaanBracket {
  const peserta = [...keadaan.peserta];
  if (!peserta[a] || !peserta[b]) return keadaan;
  [peserta[a], peserta[b]] = [peserta[b], peserta[a]];
  return { peserta, hasil: {} };
}

/**
 * Hitung bracket penuh dari peserta + hasil tercatat.
 * Pemenang match babak r indeks i maju ke babak r+1 match
 * floor(i/2) slot i%2. Match bye: peserta tunggalnya pemenang
 * otomatis. Hasil tercatat yang tidak lagi cocok dengan slot
 * (peserta berubah) diabaikan di sini dan dibersihkan oleh
 * terapkanHasil — bracket tidak pernah memajukan orang yang
 * tidak ada di match itu.
 */
export function hitungBracket(keadaan: KeadaanBracket): BracketTerhitung {
  const n = keadaan.peserta.length;
  const ukuran = ukuranBracket(n);
  const jumlahBabak = Math.log2(ukuran);
  const seed = urutanSeed(ukuran);
  // Slot babak pertama menurut urutan seed; seed > n = bye.
  let slotAwal: (PesertaBracket | null)[] = seed.map(
    (s) => (s <= n ? keadaan.peserta[s - 1] : null),
  );
  const babak: MatchBracket[][] = [];
  for (let r = 0; r < jumlahBabak; r++) {
    const matches: MatchBracket[] = [];
    const pemenangBabak: (PesertaBracket | null)[] = [];
    for (let i = 0; i < slotAwal.length / 2; i++) {
      const slot: [PesertaBracket | null, PesertaBracket | null] = [
        slotAwal[i * 2], slotAwal[i * 2 + 1],
      ];
      const id = idMatch(r, i);
      const bye = r === 0 && (slot[0] === null) !== (slot[1] === null);
      let pemenang: PesertaBracket | null = null;
      let skor: [number, number] | null = null;
      if (bye) {
        pemenang = slot[0] ?? slot[1];
      } else if (slot[0] && slot[1]) {
        const hasil = keadaan.hasil[id];
        if (hasil && (hasil.pemenangId === slot[0].id
          || hasil.pemenangId === slot[1].id)) {
          pemenang = hasil.pemenangId === slot[0].id ? slot[0] : slot[1];
          skor = hasil.skor;
        }
      }
      matches.push({
        id, babak: r, indeks: i, slot, bye, pemenang, skor,
        siap: Boolean(slot[0] && slot[1]),
      });
      pemenangBabak.push(pemenang);
    }
    babak.push(matches);
    slotAwal = pemenangBabak;
  }
  return {
    ukuran,
    jumlahBye: ukuran - n,
    babak,
    juara: babak[babak.length - 1][0].pemenang,
  };
}

/**
 * Catat pemenang sebuah match (ketuk kartu, atau dari skor).
 * Skor seri DITOLAK berpesan — eliminasi tunggal tidak
 * mengenal seri. Mengubah pemenang match yang babak
 * berikutnya sudah dimainkan mereset hasil hilir yang tidak
 * lagi cocok; jumlah reset dikembalikan agar UI menyatakannya.
 */
export function terapkanHasil(
  keadaan: KeadaanBracket,
  matchId: string,
  pemenangId: string,
  skor: [number, number] | null = null,
): { keadaan: KeadaanBracket; direset: number } {
  const bracket = hitungBracket(keadaan);
  const match = bracket.babak.flat().find((m) => m.id === matchId);
  if (!match) throw new Error(`terapkanHasil: match ${matchId} tidak ada.`);
  if (match.bye) {
    throw new Error('terapkanHasil: match bye maju otomatis, tidak dicatat manual.');
  }
  if (!match.siap || !match.slot[0] || !match.slot[1]) {
    throw new Error('terapkanHasil: kedua peserta match belum diketahui.');
  }
  if (pemenangId !== match.slot[0].id && pemenangId !== match.slot[1].id) {
    throw new Error('terapkanHasil: pemenang harus salah satu peserta match.');
  }
  if (skor !== null) {
    const [a, b] = skor;
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) {
      throw new Error('terapkanHasil: skor harus bilangan bulat ≥ 0.');
    }
    if (a === b) {
      throw new Error(
        'Skor seri ditolak: eliminasi tunggal tidak mengenal seri — tentukan pemenang.',
      );
    }
    const pemenangDariSkor = a > b ? match.slot[0].id : match.slot[1].id;
    if (pemenangDariSkor !== pemenangId) {
      throw new Error('terapkanHasil: pemenang tidak cocok dengan skor.');
    }
  }
  const hasilBaru: Record<string, HasilMatch> = {
    ...keadaan.hasil,
    [matchId]: { pemenangId, skor },
  };
  // Bersihkan hasil hilir yang slotnya berubah: hitung ulang
  // berulang sampai semua hasil tercatat cocok dengan slotnya.
  let direset = 0;
  for (;;) {
    const terhitung = hitungBracket({ peserta: keadaan.peserta, hasil: hasilBaru });
    let berubah = false;
    for (const m of terhitung.babak.flat()) {
      const h = hasilBaru[m.id];
      if (!h) continue;
      const cocok = m.siap && m.slot.some((s) => s?.id === h.pemenangId);
      if (!cocok) {
        delete hasilBaru[m.id];
        direset++;
        berubah = true;
      }
    }
    if (!berubah) break;
  }
  return {
    keadaan: { peserta: keadaan.peserta, hasil: hasilBaru },
    direset,
  };
}

/** Ringkasan WhatsApp: juara, hasil tiap babak yang selesai. */
export function teksRingkasanBracket(keadaan: KeadaanBracket): string {
  const bracket = hitungBracket(keadaan);
  const baris: string[] = [
    `Turnamen eliminasi tunggal · ${keadaan.peserta.length} peserta`
    + (bracket.jumlahBye > 0 ? ` · ${bracket.jumlahBye} bye` : ''),
  ];
  for (const matches of bracket.babak) {
    const selesai = matches.filter((m) => m.pemenang && !m.bye);
    if (selesai.length === 0) continue;
    baris.push(`— ${namaBabak(matches.length)} —`);
    for (const m of selesai) {
      const kalah = m.slot.find((s) => s && s.id !== m.pemenang!.id);
      const skor = m.skor ? ` (${m.skor[0]}-${m.skor[1]})` : '';
      baris.push(`${m.pemenang!.nama} mengalahkan ${kalah?.nama ?? '?'}${skor}`);
    }
  }
  baris.push(bracket.juara
    ? `Juara: ${bracket.juara.nama}`
    : 'Juara: belum ditentukan.');
  return teksWhatsApp('Bracket turnamen', baris);
}
