// Mesin typing-test (PER-3, spec §2.8): dataset kata kurasi
// tangan src/data/kata-typing.json (324 kata, lisensi bersih,
// delta D-3.1/D-6), tiga mode (kata umum / tanda baca & huruf
// besar / angka) dibangkitkan dari daftar yang sama, sesi ketik
// per kata, dan penilaian jujur yang dinyatakan di halaman:
//   WPM = (karakter benar ÷ 5) ÷ menit; spasi SESUDAH kata yang
//   diketik persis benar ikut dihitung benar, spasi lain tidak.
//   Akurasi = ketikan karakter benar ÷ seluruh ketikan karakter
//   (termasuk yang kemudian dihapus; backspace tidak dinilai).
// Tanpa persentil/konteks populasi karangan (U5): hanya terbaik
// pribadi dari riwayat lokal. Logika murni teruji Node.
import data from '../../data/kata-typing.json' with { type: 'json' };

export const KATA: string[] = data.kata;
export const META_KATA = data.meta;

export type ModeTyping = 'umum' | 'tanda-baca' | 'angka';
export const MODE_TYPING: { id: ModeTyping; label: string }[] = [
  { id: 'umum', label: 'Kata umum' },
  { id: 'tanda-baca', label: 'Tanda baca & huruf besar' },
  { id: 'angka', label: 'Angka' },
];
export const DURASI_TYPING = [15, 30, 60, 120] as const;
export type SumberTyping = 'fisik' | 'sentuh';

/** RNG dapat disuntik agar target deterministik di tes. */
export type Rng = () => number;

function pilihKata(rng: Rng, hindari: string): string {
  // Pengulangan terkendali: kata yang sama tidak muncul dua kali
  // berurutan (spec §2.8).
  let kata = KATA[Math.floor(rng() * KATA.length)] ?? KATA[0];
  for (let i = 0; i < 8 && kata === hindari; i++) {
    kata = KATA[Math.floor(rng() * KATA.length)] ?? KATA[0];
  }
  return kata;
}

const TANDA_AKHIR = ['.', '.', '.', ',', ',', '?', '!'];

/**
 * Bangkitkan `jumlah` kata target untuk mode. Mode tanda baca:
 * huruf besar di awal "kalimat" dan tanda baca akhir/koma dari
 * kata yang sama; mode angka: kelompok digit (termasuk format
 * ribuan titik dan desimal koma ala Indonesia).
 */
export function buatTarget(
  mode: ModeTyping, jumlah: number, rng: Rng = Math.random,
): string[] {
  const hasil: string[] = [];
  let awalKalimat = true;
  for (let i = 0; i < jumlah; i++) {
    if (mode === 'angka') {
      hasil.push(buatAngka(rng, hasil[hasil.length - 1] ?? ''));
      continue;
    }
    let kata = pilihKata(rng, hasil[hasil.length - 1]?.toLowerCase()
      .replace(/[^a-z]/g, '') ?? '');
    if (mode === 'tanda-baca') {
      if (awalKalimat) {
        kata = kata.charAt(0).toUpperCase() + kata.slice(1);
        awalKalimat = false;
      }
      const r = rng();
      if (r < 0.16) {
        const tanda = TANDA_AKHIR[Math.floor(rng() * TANDA_AKHIR.length)];
        kata += tanda;
        if (tanda !== ',') awalKalimat = true;
      } else if (r < 0.2) {
        kata = `"${kata}"`;
      }
    }
    hasil.push(kata);
  }
  return hasil;
}

function buatAngka(rng: Rng, hindari: string): string {
  for (let coba = 0; coba < 8; coba++) {
    const r = rng();
    let s: string;
    if (r < 0.45) {
      s = String(Math.floor(rng() * 1000)); // 0–999
    } else if (r < 0.7) {
      // Ribuan ala Indonesia: 1.250 / 25.000
      const ribu = 1 + Math.floor(rng() * 99);
      const sisa = String(Math.floor(rng() * 1000)).padStart(3, '0');
      s = `${ribu}.${sisa}`;
    } else if (r < 0.88) {
      // Desimal koma: 3,5 / 12,75
      const bulat = Math.floor(rng() * 100);
      const desimal = rng() < 0.5
        ? String(Math.floor(rng() * 10))
        : String(Math.floor(rng() * 100)).padStart(2, '0');
      s = `${bulat},${desimal}`;
    } else {
      s = String(1000 + Math.floor(rng() * 9000)); // tahun/nomor 4 digit
    }
    if (s !== hindari) return s;
  }
  return '42';
}

// ---------- Sesi ketik ----------

export interface SesiTyping {
  target: string[];
  /** Ketikan per kata (sejajar target); kata aktif = indeks aktif. */
  ketik: string[];
  aktif: number;
  /** Seluruh ketikan karakter yang dinilai (backspace tidak). */
  totalKetik: number;
  ketikBenar: number;
  /** Target huruf (kecil) -> jumlah salah ketik di posisi itu. */
  salahHuruf: Record<string, number>;
}

export function buatSesiTyping(target: string[]): SesiTyping {
  return {
    target: [...target],
    ketik: target.map(() => ''),
    aktif: 0,
    totalKetik: 0,
    ketikBenar: 0,
    salahHuruf: {},
  };
}

const MAKS_EKSTRA = 10; // huruf ekstra maks. melewati panjang kata

/**
 * Satu ketikan karakter (termasuk spasi). Spasi menyelesaikan
 * kata aktif dan pindah ke kata berikut; spasi di awal kata
 * kosong diabaikan. Mengembalikan sesi baru (tidak memutasi).
 */
export function ketikKarakter(s: SesiTyping, ch: string): SesiTyping {
  if (s.aktif >= s.target.length || ch.length !== 1) return s;
  const kataTarget = s.target[s.aktif];
  const sekarang = s.ketik[s.aktif];
  if (ch === ' ') {
    if (sekarang.length === 0) return s;
    const persis = sekarang === kataTarget;
    return {
      ...s,
      aktif: s.aktif + 1,
      totalKetik: s.totalKetik + 1,
      ketikBenar: s.ketikBenar + (persis ? 1 : 0),
    };
  }
  if (sekarang.length >= kataTarget.length + MAKS_EKSTRA) return s;
  const pos = sekarang.length;
  const benar = pos < kataTarget.length && ch === kataTarget[pos];
  const ketik = [...s.ketik];
  ketik[s.aktif] = sekarang + ch;
  const salahHuruf = { ...s.salahHuruf };
  if (!benar && pos < kataTarget.length) {
    const huruf = kataTarget[pos].toLowerCase();
    if (/^[a-z]$/.test(huruf)) salahHuruf[huruf] = (salahHuruf[huruf] ?? 0) + 1;
  }
  return {
    ...s,
    ketik,
    totalKetik: s.totalKetik + 1,
    ketikBenar: s.ketikBenar + (benar ? 1 : 0),
    salahHuruf,
  };
}

/** Backspace: hapus huruf; di awal kata kembali ke kata sebelum. */
export function hapusKarakter(s: SesiTyping): SesiTyping {
  const sekarang = s.ketik[s.aktif] ?? '';
  if (sekarang.length > 0) {
    const ketik = [...s.ketik];
    ketik[s.aktif] = sekarang.slice(0, -1);
    return { ...s, ketik };
  }
  if (s.aktif > 0) return { ...s, aktif: s.aktif - 1 };
  return s;
}

export interface SkorTyping {
  /** Karakter benar tampil, termasuk spasi sesudah kata persis. */
  karakterBenar: number;
  /** Karakter salah tampil: posisi salah + ekstra + terlewat. */
  karakterSalah: number;
  kataBenar: number;
  kataSalah: number;
  /** Kata yang sudah diselesaikan dengan spasi. */
  kataSelesai: number;
  akurasi: number; // 0–100, dari ketikan (lihat kepala berkas)
}

export function skorSesi(s: SesiTyping): SkorTyping {
  let karakterBenar = 0;
  let karakterSalah = 0;
  let kataBenar = 0;
  let kataSalah = 0;
  for (let i = 0; i < s.aktif && i < s.target.length; i++) {
    const target = s.target[i];
    const ketik = s.ketik[i];
    for (let j = 0; j < Math.max(target.length, ketik.length); j++) {
      if (j < target.length && j < ketik.length && ketik[j] === target[j]) {
        karakterBenar++;
      } else {
        karakterSalah++;
      }
    }
    if (ketik === target) {
      kataBenar++;
      karakterBenar++; // spasi sesudah kata persis benar
    } else {
      kataSalah++;
    }
  }
  // Kata aktif: huruf benar yang sudah tampil ikut WPM hidup,
  // huruf salah tampil dihitung salah; yang belum diketik tidak.
  if (s.aktif < s.target.length) {
    const target = s.target[s.aktif];
    const ketik = s.ketik[s.aktif];
    for (let j = 0; j < ketik.length; j++) {
      if (j < target.length && ketik[j] === target[j]) karakterBenar++;
      else karakterSalah++;
    }
  }
  return {
    karakterBenar,
    karakterSalah,
    kataBenar,
    kataSalah,
    kataSelesai: Math.min(s.aktif, s.target.length),
    akurasi: s.totalKetik === 0 ? 100 : (s.ketikBenar / s.totalKetik) * 100,
  };
}

/** WPM = (karakter benar ÷ 5) ÷ menit. Detik <= 0 -> 0. */
export function wpmDari(karakterBenar: number, detik: number): number {
  if (detik <= 0 || karakterBenar <= 0) return 0;
  return (karakterBenar / 5) / (detik / 60);
}

/**
 * Konsistensi 0–100 dari sampel WPM per detik: 100 × (1 − CV),
 * CV = simpangan baku ÷ rata-rata. Sampel < 2 atau rata-rata 0
 * -> null (tidak diklaim).
 */
export function konsistensiDari(sampel: number[]): number | null {
  const bersih = sampel.filter((x) => Number.isFinite(x) && x >= 0);
  if (bersih.length < 2) return null;
  const rata = bersih.reduce((a, b) => a + b, 0) / bersih.length;
  if (rata <= 0) return null;
  const varians = bersih.reduce((a, b) => a + (b - rata) ** 2, 0) / bersih.length;
  const cv = Math.sqrt(varians) / rata;
  return Math.max(0, Math.min(100, 100 * (1 - cv)));
}

/** Huruf tersering salah, urut menurun (untuk heatmap mini). */
export function hurufTerseringSalah(
  s: SesiTyping, maks = 5,
): { huruf: string; jumlah: number }[] {
  return Object.entries(s.salahHuruf)
    .map(([huruf, jumlah]) => ({ huruf, jumlah }))
    .sort((a, b) => b.jumlah - a.jumlah || a.huruf.localeCompare(b.huruf))
    .slice(0, maks);
}

export const BARIS_HEATMAP = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** Level heat 0–4 relatif terhadap huruf tersering salah. */
export function levelSalah(jumlah: number, maks: number): number {
  if (jumlah <= 0 || maks <= 0) return 0;
  return Math.min(4, Math.ceil((jumlah / maks) * 4));
}

// ---------- Riwayat: terbaik pribadi & kemajuan ----------
// Entri riwayat fondasi hanya ringkasan+detail teks; formatnya
// dikunci di sini agar dapat diurai kembali per mode/durasi/
// sumber (skor terpisah per mode/durasi, sentuh vs fisik pisah).

export interface HasilTyping {
  wpm: number;
  akurasi: number;
  konsistensi: number | null;
  kataBenar: number;
  kataSalah: number;
  mode: ModeTyping;
  durasi: number;
  sumber: SumberTyping;
}

export function labelMode(mode: ModeTyping): string {
  return MODE_TYPING.find((m) => m.id === mode)?.label ?? mode;
}

export function ringkasanHasil(h: HasilTyping): string {
  return `${Math.round(h.wpm)} WPM · akurasi ${Math.round(h.akurasi)}%`;
}

export function detailHasil(h: HasilTyping): string {
  const sumber = h.sumber === 'sentuh' ? 'keyboard layar' : 'keyboard fisik';
  return `${labelMode(h.mode)} · ${h.durasi} detik · ${sumber}`;
}

export interface EntriTerurai {
  t: number;
  wpm: number;
  akurasi: number;
  mode: ModeTyping;
  durasi: number;
  sumber: SumberTyping;
}

export function uraiEntri(e: { t: number; ringkasan: string; detail?: string }):
  EntriTerurai | null {
  const m = e.ringkasan.match(/^(\d+) WPM · akurasi (\d+)%$/);
  if (!m || !e.detail) return null;
  const mode = MODE_TYPING.find((x) => e.detail!.startsWith(`${x.label} · `));
  const d = e.detail.match(/· (\d+) detik · (keyboard layar|keyboard fisik)$/);
  if (!mode || !d) return null;
  return {
    t: e.t,
    wpm: Number(m[1]),
    akurasi: Number(m[2]),
    mode: mode.id,
    durasi: Number(d[1]),
    sumber: d[2] === 'keyboard layar' ? 'sentuh' : 'fisik',
  };
}

/** Entri sekelas (mode+durasi+sumber sama), terbaru dulu. */
export function entriSekelas(
  list: { t: number; ringkasan: string; detail?: string }[],
  mode: ModeTyping, durasi: number, sumber: SumberTyping,
): EntriTerurai[] {
  return list
    .map(uraiEntri)
    .filter((e): e is EntriTerurai => e !== null
      && e.mode === mode && e.durasi === durasi && e.sumber === sumber);
}

/** Terbaik pribadi sekelas; null bila belum ada sesi sekelas. */
export function terbaikPribadi(
  list: { t: number; ringkasan: string; detail?: string }[],
  mode: ModeTyping, durasi: number, sumber: SumberTyping,
): EntriTerurai | null {
  const sekelas = entriSekelas(list, mode, durasi, sumber);
  if (sekelas.length === 0) return null;
  return sekelas.reduce((a, b) => (b.wpm > a.wpm ? b : a));
}
