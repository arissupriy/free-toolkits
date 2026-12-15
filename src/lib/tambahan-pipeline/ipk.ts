// kalkulator-ipk (TAM-1, spec §5.8.1): IPS/IPK dari mata kuliah
// + SKS, preset skala kampus + kustom, parse tempel transkrip,
// simulasi target. Alat hitung mengikuti skala terpilih — bukan
// transkrip resmi; skala tiap kampus bisa berbeda.

export interface BarisKuliah {
  nama: string;
  sks: number;
  /** Label nilai, mis. "A", "AB", "B+". Kosong = belum diisi. */
  nilai: string;
}

export interface SkalaNilai {
  id: string;
  nama: string;
  /** Label -> bobot. Urutan kunci = urutan chip. */
  bobot: Record<string, number>;
}

export const SKALA_PRESET: SkalaNilai[] = [
  {
    id: 'ab-bc', nama: 'AB/BC (umum PTN)',
    bobot: { A: 4, AB: 3.5, B: 3, BC: 2.5, C: 2, D: 1, E: 0 },
  },
  {
    id: 'plus-minus', nama: 'Plus/minus',
    bobot: {
      A: 4, 'A-': 3.67, 'B+': 3.33, B: 3, 'B-': 2.67,
      'C+': 2.33, C: 2, 'C-': 1.67, D: 1, E: 0,
    },
  },
  {
    id: 'murni', nama: '4.0 murni (A–E)',
    bobot: { A: 4, B: 3, C: 2, D: 1, E: 0 },
  },
];

export interface HasilIpk {
  /** IPS semester ini; null bila belum ada baris valid. */
  ips: number | null;
  totalSks: number;
  totalPoin: number;
  barisValid: number;
  /** Indeks baris tak valid (SKS ≤ 0 atau nilai kosong/tak dikenal). */
  barisBermasalah: number[];
}

export function hitungIps(baris: BarisKuliah[], skala: SkalaNilai): HasilIpk {
  let totalSks = 0;
  let totalPoin = 0;
  let barisValid = 0;
  const barisBermasalah: number[] = [];
  baris.forEach((b, i) => {
    const bobot = skala.bobot[b.nilai.trim().toUpperCase()];
    const sksOk = Number.isFinite(b.sks) && b.sks > 0 && b.sks <= 12;
    if (!sksOk || bobot === undefined) {
      // Baris kosong total (baru ditambah) tidak ditandai bermasalah.
      if (b.nama.trim() || b.nilai.trim() || b.sks > 0) barisBermasalah.push(i);
      return;
    }
    totalSks += b.sks;
    totalPoin += b.sks * bobot;
    barisValid++;
  });
  return {
    ips: totalSks > 0 ? totalPoin / totalSks : null,
    totalSks, totalPoin, barisValid, barisBermasalah,
  };
}

/** IPK gabungan: riwayat (SKS + IPK lama) + semester ini. */
export function ipkGabungan(sksLama: number, ipkLama: number,
  hasil: HasilIpk): number | null {
  const sks = Math.max(0, sksLama) + hasil.totalSks;
  if (sks <= 0) return null;
  const poin = Math.max(0, sksLama) * Math.min(4, Math.max(0, ipkLama))
    + hasil.totalPoin;
  return poin / sks;
}

export type VonisTarget = 'tercapai' | 'realistis' | 'menantang'
  | 'sangat-berat' | 'mustahil';

export interface HasilTarget {
  /** IP rata-rata yang dibutuhkan di sisa SKS. */
  perlu: number;
  vonis: VonisTarget;
  pesan: string;
}

/** Kebutuhan IP rata-rata sisa SKS untuk mencapai target IPK. */
export function kebutuhanTarget(poinSekarang: number, sksSekarang: number,
  sisaSks: number, target: number): HasilTarget | null {
  if (sisaSks <= 0 || sksSekarang < 0) return null;
  const perlu = (target * (sksSekarang + sisaSks) - poinSekarang) / sisaSks;
  if (perlu <= 0) {
    return { perlu, vonis: 'tercapai',
      pesan: 'Target sudah tercapai bahkan sebelum sisa SKS diambil.' };
  }
  if (perlu <= 3.0) {
    return { perlu, vonis: 'realistis',
      pesan: 'Realistis — rata-rata B ke atas di sisa mata kuliah sudah cukup.' };
  }
  if (perlu <= 3.5) {
    return { perlu, vonis: 'menantang',
      pesan: 'Menantang — perlu campuran A dan B yang konsisten, hindari nilai C.' };
  }
  if (perlu <= 4.0) {
    return { perlu, vonis: 'sangat-berat',
      pesan: 'Sangat berat — hampir semua sisa mata kuliah harus A/AB.' };
  }
  return { perlu, vonis: 'mustahil',
    pesan: 'Tidak mungkin secara matematis dengan sisa SKS itu — turunkan target atau tambah SKS (semester pendek/ulang mata kuliah bila kampus mengizinkan).' };
}

const LABEL_NILAI = ['A', 'AB', 'A-', 'B+', 'B', 'BC', 'B-', 'C+', 'C', 'C-', 'D', 'E'];

export interface BarisParse {
  baris: BarisKuliah | null;
  mentah: string;
  alasan: string;
}

/**
 * Parse tempel transkrip: satu mata kuliah per baris, kolom
 * dipisah tab/titik-koma/koma/2+ spasi. Urutan kolom bebas:
 * token nilai (A/AB/B+/…) dan angka SKS (1–6) dikenali di mana
 * pun; sisanya jadi nama. Baris yang gagal dilaporkan beralasan,
 * tidak ditebak diam-diam.
 */
export function parseTranskrip(teks: string): BarisParse[] {
  const out: BarisParse[] = [];
  for (const mentah of teks.split(/\r?\n/)) {
    const bersih = mentah.trim();
    if (!bersih) continue;
    // Lewati baris kepala tabel yang jelas.
    if (/^(no|kode|mata kuliah|nama|sks|nilai|grade|bobot)\b/i.test(bersih)
      && !LABEL_NILAI.some((l) => new RegExp(`(^|[\\s;,\\t])${l.replace('+', '\\+')}($|[\\s;,\\t])`, 'i').test(bersih))) {
      continue;
    }
    const token = bersih.split(/\t|;|,|\s{2,}|\s+/).map((t) => t.trim()).filter(Boolean);
    let nilai = '';
    let sks = 0;
    const namaToken: string[] = [];
    for (const t of token) {
      const atas = t.toUpperCase();
      if (!nilai && LABEL_NILAI.includes(atas)) { nilai = atas; continue; }
      const angka = Number(t.replace(',', '.'));
      if (!sks && /^\d+([.,]\d+)?$/.test(t) && angka >= 1 && angka <= 6
        && Number.isInteger(angka)) { sks = angka; continue; }
      // Kode mata kuliah (mis. IF101, MK-201) bukan nama.
      if (/^[A-Za-z]{1,4}[-]?\d{2,4}$/.test(t) && namaToken.length === 0) continue;
      namaToken.push(t);
    }
    const nama = namaToken.join(' ').replace(/\s+/g, ' ').trim();
    if (!nilai || !sks) {
      out.push({ baris: null, mentah: bersih,
        alasan: !nilai && !sks ? 'nilai dan SKS tidak ditemukan'
          : !nilai ? 'nilai (A/AB/B/…) tidak ditemukan' : 'SKS (1–6) tidak ditemukan' });
      continue;
    }
    out.push({
      baris: { nama: nama || 'Mata kuliah', sks, nilai },
      mentah: bersih, alasan: '',
    });
  }
  return out;
}

const csvSel = (s: string) => /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;

/** CSV hasil: mata kuliah, SKS, nilai, bobot, poin + ringkasan. */
export function csvIpk(baris: BarisKuliah[], skala: SkalaNilai,
  hasil: HasilIpk, ipk: number | null): string {
  const barisCsv = ['Mata Kuliah,SKS,Nilai,Bobot,Poin'];
  for (const b of baris) {
    const bobot = skala.bobot[b.nilai.trim().toUpperCase()];
    if (bobot === undefined || !(b.sks > 0)) continue;
    barisCsv.push([csvSel(b.nama), String(b.sks), b.nilai.toUpperCase(),
      bobot.toFixed(2).replace('.', ','), (b.sks * bobot).toFixed(2).replace('.', ',')]
      .join(','));
  }
  barisCsv.push('');
  barisCsv.push(`Total SKS,${hasil.totalSks}`);
  barisCsv.push(`IPS,${hasil.ips === null ? '-' : hasil.ips.toFixed(2).replace('.', ',')}`);
  if (ipk !== null) barisCsv.push(`IPK gabungan,${ipk.toFixed(2).replace('.', ',')}`);
  barisCsv.push(`Skala,${csvSel(skala.nama)}`);
  return barisCsv.join('\n') + '\n';
}

export const CONTOH_BARIS: BarisKuliah[] = [
  { nama: 'Algoritma & Pemrograman', sks: 3, nilai: 'A' },
  { nama: 'Kalkulus I', sks: 3, nilai: 'AB' },
  { nama: 'Bahasa Indonesia', sks: 2, nilai: 'B' },
  { nama: 'Pancasila', sks: 2, nilai: 'A' },
  { nama: 'Fisika Dasar', sks: 3, nilai: 'BC' },
];
