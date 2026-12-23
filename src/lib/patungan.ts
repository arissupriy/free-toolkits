// patungan — mesin patungan + arisan Kategori 14 (Sprint GAJ-8,
// spec §4.13). Tanpa dataset tarif: pembagian integer rupiah
// deterministik (sisa terbesar, urutan orang stabil) sehingga
// jumlah bagian per orang menutup total tagihan persis dan
// penanggung sisa Rp1 terlabel. Nama tidak disimpan tanpa opt-in
// dan tidak pernah dikirim; teks WhatsApp dihasilkan lokal.

const roundIDR = (x: number) => Math.floor(x + 0.5);
const nonNeg = (x: number) => Math.max(0, Number.isFinite(x) ? roundIDR(x) : 0);
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : lo));

/**
 * Bagi `total` integer rupiah menurut bobot dengan metode sisa
 * terbesar: tiap bagian dibulatkan ke bawah, sisa rupiah dibagikan
 * satu-satu ke pecahan terbesar (seri -> urutan awal). Jumlah
 * hasil = total persis; indeks penerima sisa dikembalikan agar UI
 * dapat melabel siapa menanggung Rp1-nya.
 */
export function bagiInteger(total: number, bobot: number[]): { bagian: number[]; penerimaSisa: number[] } {
  const t = nonNeg(total);
  const n = bobot.length;
  if (!n) return { bagian: [], penerimaSisa: [] };
  const bersih = bobot.map((b) => Math.max(0, Number.isFinite(b) ? b : 0));
  const jumlahBobot = bersih.reduce((s, b) => s + b, 0);
  const efektif = jumlahBobot > 0 ? bersih : bersih.map(() => 1);
  const penyebut = jumlahBobot > 0 ? jumlahBobot : n;
  const mentah = efektif.map((b) => (t * b) / penyebut);
  const bagian = mentah.map((v) => Math.floor(v));
  let sisa = t - bagian.reduce((s, b) => s + b, 0);
  const urut = mentah
    .map((v, i) => ({ i, pecahan: v - Math.floor(v) }))
    .sort((a, b) => b.pecahan - a.pecahan || a.i - b.i);
  const penerimaSisa: number[] = [];
  for (const { i } of urut) {
    if (sisa <= 0) break;
    bagian[i] += 1;
    penerimaSisa.push(i);
    sisa -= 1;
  }
  return { bagian, penerimaSisa };
}

export interface ItemPatungan { nama: string; harga: number; peserta: number[]; }

export interface BagianOrang {
  nama: string;
  item: number;
  pajak: number;
  servis: number;
  total: number;
  menanggungSisa: boolean;
}

export interface HasilPatungan {
  subtotal: number;
  pajak: number;
  servis: number;
  totalTagihan: number;
  perOrang: BagianOrang[];
}

/**
 * Patungan per item: harga item dibagi rata ke peserta item itu
 * (integer, sisa terlabel); pajak + servis persen dari subtotal
 * dibagi proporsional terhadap bagian item tiap orang. Mode bagi
 * rata: seluruh subtotal dibagi rata ke semua orang. Jumlah
 * perOrang.total = totalTagihan persis.
 */
export function hitungPatungan(input: {
  orang: string[];
  item: ItemPatungan[];
  pajakPersen: number;
  servisPersen: number;
  bagiRata?: boolean;
}): HasilPatungan {
  const orang = input.orang.length ? input.orang : ['Orang 1'];
  const n = orang.length;
  const itemPerOrang = new Array<number>(n).fill(0);
  const sisaOrang = new Set<number>();
  let subtotal = 0;
  if (input.bagiRata) {
    subtotal = input.item.reduce((s, it) => s + nonNeg(it.harga), 0);
    const { bagian, penerimaSisa } = bagiInteger(subtotal, orang.map(() => 1));
    bagian.forEach((v, i) => { itemPerOrang[i] = v; });
    penerimaSisa.forEach((i) => sisaOrang.add(i));
  } else {
    for (const it of input.item) {
      const harga = nonNeg(it.harga);
      subtotal += harga;
      const peserta = [...new Set(it.peserta.filter((p) => p >= 0 && p < n))];
      const target = peserta.length ? peserta : orang.map((_, i) => i);
      const { bagian, penerimaSisa } = bagiInteger(harga, target.map(() => 1));
      target.forEach((p, j) => { itemPerOrang[p] += bagian[j]; });
      penerimaSisa.forEach((j) => sisaOrang.add(target[j]));
    }
  }
  const pajak = roundIDR(subtotal * clamp(input.pajakPersen, 0, 100) / 100);
  const servis = roundIDR(subtotal * clamp(input.servisPersen, 0, 100) / 100);
  const pajakBagi = bagiInteger(pajak, itemPerOrang);
  const servisBagi = bagiInteger(servis, itemPerOrang);
  pajakBagi.penerimaSisa.forEach((i) => sisaOrang.add(i));
  servisBagi.penerimaSisa.forEach((i) => sisaOrang.add(i));
  const perOrang = orang.map((nama, i) => ({
    nama,
    item: itemPerOrang[i],
    pajak: pajakBagi.bagian[i],
    servis: servisBagi.bagian[i],
    total: itemPerOrang[i] + pajakBagi.bagian[i] + servisBagi.bagian[i],
    menanggungSisa: sisaOrang.has(i),
  }));
  return { subtotal, pajak, servis, totalTagihan: subtotal + pajak + servis, perOrang };
}

export interface PutaranArisan { putaran: number; penerima: string; terkumpul: number; }

/** Jadwal arisan: tiap putaran satu penerima, terkumpul = iuran x peserta. */
export function jadwalArisan(peserta: string[], iuran: number): PutaranArisan[] {
  const terkumpul = nonNeg(iuran) * peserta.length;
  return peserta.map((penerima, i) => ({ putaran: i + 1, penerima, terkumpul }));
}

/** Teks .ics lokal pengingat arisan (tanpa kirim ke mana pun). */
export function icsArisan(peserta: string[], iuran: number, mulai: Date, locale: 'id' | 'en' = 'id'): string {
  const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const baris = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//free-toolkits//patungan//ID'];
  peserta.forEach((penerima, i) => {
    const tgl = new Date(mulai.getFullYear(), mulai.getMonth() + i, mulai.getDate(), 9, 0, 0);
    baris.push(
      'BEGIN:VEVENT',
      `UID:arisan-${i + 1}-${tgl.getTime()}@free-toolkits`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(tgl)}`,
      locale === 'en'
        ? `SUMMARY:Arisan round ${i + 1} — ${penerima} turn (contribution Rp${nonNeg(iuran).toLocaleString('id-ID')})`
        : `SUMMARY:Arisan putaran ${i + 1} — giliran ${penerima} (iuran Rp${nonNeg(iuran).toLocaleString('id-ID')})`,
      'END:VEVENT',
    );
  });
  baris.push('END:VCALENDAR');
  return baris.join('\r\n');
}

export const DISCLAIMER_PATUNGAN =
  'Tool ini menghitung pembagian, bukan menagih pembayaran; tidak ada tautan pembayaran dan tidak ada data yang dikirim ke peserta mana pun. Arisan adalah pencatatan jadwal, bukan pengelolaan dana.';
