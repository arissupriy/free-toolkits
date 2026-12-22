// Ekstensi mode Wave F (§8.3): fungsi murni bersama untuk mode baru
// di tool existing — tanpa slug baru. Semua diuji Node.

// --- Regex ---
export function regexEscape(teks: string): string {
  return teks.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function regexSplit(
  teks: string, pola: string, flags = '',
): string[] {
  const re = new RegExp(pola, flags.replace(/g/g, ''));
  return teks.split(re);
}

export function regexExtract(
  teks: string, pola: string, flags = 'g',
): string[] {
  const re = new RegExp(pola, flags.includes('g') ? flags : flags + 'g');
  return [...teks.matchAll(re)].map((m) => m[1] ?? m[0]);
}

// --- SQL minifier ---
/** Minify SQL: buang komentar -- dan /* *\/ di luar string, rapatkan
 *  whitespace di luar string literal. String '...' ('' escape) utuh. */
export function sqlMinify(sql: string): string {
  let hasil = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    if (c === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'" && sql[j + 1] === "'") { j += 2; continue; }
        if (sql[j] === "'") { j++; break; }
        j++;
      }
      hasil += sql.slice(i, j);
      i = j;
    } else if (c === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++;
      hasil += ' ';
    } else if (c === '/' && sql[i + 1] === '*') {
      const akhir = sql.indexOf('*/', i + 2);
      i = akhir === -1 ? sql.length : akhir + 2;
      hasil += ' ';
    } else {
      hasil += c;
      i++;
    }
  }
  return hasil
    .replace(/\s+/g, ' ')
    .replace(/\s*([(),;=<>])\s*/g, '$1')
    .replace(/;$/, ';')
    .trim();
}

// --- Teks ---
export function rot13(teks: string): string {
  return teks.replace(/[a-zA-Z]/g, (c) => {
    const dasar = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - dasar + 13) % 26) + dasar);
  });
}

/** Buang tag HTML, script/style beserta isinya, decode entitas umum. */
export function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .split('\n').map((b) => b.replace(/[ \t]+/g, ' ').trim())
    .filter((b, idx, arr) => b !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n').trim();
}

export function tambahNomorBaris(teks: string, mulai = 1): string {
  const baris = teks.split('\n');
  const lebar = String(mulai + baris.length - 1).length;
  return baris
    .map((b, i) => `${String(mulai + i).padStart(lebar)} | ${b}`)
    .join('\n');
}

export function hapusNomorBaris(teks: string): string {
  return teks.split('\n')
    .map((b) => b.replace(/^\s*\d+\s*[|.)\]:-]\s?/, ''))
    .join('\n');
}

// --- Statistik: persentil P10..P99 ---
/** Persentil metode interpolasi linear (tipe 7, sama Excel PERCENTILE.INC). */
export function persentil(nilai: number[], p: number): number {
  const urut = [...nilai].filter(Number.isFinite).sort((a, b) => a - b);
  if (!urut.length) return NaN;
  if (urut.length === 1) return urut[0];
  const peringkat = (Math.min(100, Math.max(0, p)) / 100) * (urut.length - 1);
  const bawah = Math.floor(peringkat);
  const atas = Math.ceil(peringkat);
  if (bawah === atas) return urut[bawah];
  return urut[bawah] + (urut[atas] - urut[bawah]) * (peringkat - bawah);
}

export const PERSENTIL_DAFTAR = [10, 25, 50, 75, 90, 95, 99] as const;

// --- Waktu: relative, durasi, ISO-8601 ---
export function waktuRelatifId(targetMs: number, sekarangMs = Date.now()): string {
  const selisih = targetMs - sekarangMs;
  const abs = Math.abs(selisih);
  const satuan: Array<[number, string]> = [
    [365.25 * 86400e3, 'tahun'], [30.44 * 86400e3, 'bulan'],
    [7 * 86400e3, 'minggu'], [86400e3, 'hari'], [3600e3, 'jam'],
    [60e3, 'menit'], [1e3, 'detik'],
  ];
  for (const [ms, nama] of satuan) {
    if (abs >= ms) {
      const n = Math.round(abs / ms);
      return selisih >= 0 ? `${n} ${nama} lagi` : `${n} ${nama} yang lalu`;
    }
  }
  return 'baru saja';
}

/** Durasi milidetik -> "2 hari 3 jam 4 menit 5 detik" (maks 3 satuan). */
export function formatDurasiId(ms: number, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  let sisa = Math.floor(Math.abs(ms) / 1000);
  const bagian: Array<[number, string, string]> = [
    [86400, 'hari', 'day'], [3600, 'jam', 'hour'], [60, 'menit', 'minute'], [1, 'detik', 'second'],
  ];
  const out: string[] = [];
  for (const [detik, nama, nameEn] of bagian) {
    const n = Math.floor(sisa / detik);
    if (n > 0) { out.push(en ? `${n} ${nameEn}${n === 1 ? '' : 's'}` : `${n} ${nama}`); sisa -= n * detik; }
    if (out.length === 3) break;
  }
  return out.length ? out.join(' ') : (en ? '0 seconds' : '0 detik');
}

/** Durasi ISO-8601 (P1DT2H3M4S) <-> milidetik. */
export function durasiKeIso8601(ms: number): string {
  let sisa = Math.round(Math.abs(ms) / 1000);
  const hari = Math.floor(sisa / 86400); sisa %= 86400;
  const jam = Math.floor(sisa / 3600); sisa %= 3600;
  const menit = Math.floor(sisa / 60);
  const detik = sisa % 60;
  const tanggal = hari ? `${hari}D` : '';
  const waktu = [jam ? `${jam}H` : '', menit ? `${menit}M` : '',
    detik || (!hari && !jam && !menit) ? `${detik}S` : ''].join('');
  return `P${tanggal}${waktu ? `T${waktu}` : ''}`;
}

export function iso8601KeDurasiMs(iso: string): number | null {
  const m = /^P(?:(\d+(?:[.,]\d+)?)W)?(?:(\d+(?:[.,]\d+)?)D)?(?:T(?:(\d+(?:[.,]\d+)?)H)?(?:(\d+(?:[.,]\d+)?)M)?(?:(\d+(?:[.,]\d+)?)S)?)?$/i
    .exec(iso.trim());
  if (!m || m.slice(1).every((x) => x === undefined)) return null;
  const n = (x?: string) => (x ? parseFloat(x.replace(',', '.')) : 0);
  return ((n(m[1]) * 7 + n(m[2])) * 86400 + n(m[3]) * 3600
    + n(m[4]) * 60 + n(m[5])) * 1000;
}

// --- Bisnis ---
export interface TingkatKomisi { batas: number; persen: number }

/** Komisi bertingkat progresif: tiap porsi omzet di tingkatnya. */
export function komisiBertingkat(
  omzet: number, tingkat: TingkatKomisi[],
): { total: number; rincian: Array<{ dari: number; sampai: number; persen: number; komisi: number }> } {
  const urut = [...tingkat].sort((a, b) => a.batas - b.batas);
  const rincian = [];
  let total = 0;
  let bawah = 0;
  for (let i = 0; i < urut.length; i++) {
    const atas = i + 1 < urut.length ? urut[i + 1].batas : Infinity;
    const porsi = Math.max(0, Math.min(omzet, atas) - Math.max(bawah, urut[i].batas));
    const komisi = porsi * urut[i].persen / 100;
    if (porsi > 0) {
      rincian.push({ dari: Math.max(bawah, urut[i].batas),
        sampai: Math.min(omzet, atas), persen: urut[i].persen, komisi });
      total += komisi;
    }
    bawah = atas;
  }
  return { total, rincian };
}

export function gajiJamKeTahunan(
  perJam: number, jamPerMinggu = 40, mingguPerTahun = 52,
): number {
  return perJam * jamPerMinggu * mingguPerTahun;
}

export function gajiTahunanKeJam(
  perTahun: number, jamPerMinggu = 40, mingguPerTahun = 52,
): number {
  const pembagi = jamPerMinggu * mingguPerTahun;
  return pembagi ? perTahun / pembagi : 0;
}

export function conversionRate(konversi: number, kunjungan: number): number {
  return kunjungan > 0 ? (konversi / kunjungan) * 100 : 0;
}

/** Revenue per kunjungan / per pelanggan. */
export function revenuePer(pendapatan: number, pembagi: number): number {
  return pembagi > 0 ? pendapatan / pembagi : 0;
}

// --- Acak warna ---
export function warnaAcak(rng: () => number = Math.random): string {
  const n = Math.floor(rng() * 0x1000000);
  return `#${n.toString(16).padStart(6, '0')}`;
}

export function paletAcak(jumlah: number, rng: () => number = Math.random): string[] {
  return Array.from({ length: Math.max(0, jumlah) }, () => warnaAcak(rng));
}
