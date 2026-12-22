// pdf-ke-excel + edit-pdf (TAM-11, spec §5.2.4/§5.2.1):
// logika murni bersama — deteksi kisi tabel heuristik
// dari item teks pdf.js (garis tabel bila ada, jarak
// kolom bila tidak), pengetikan sel angka Indonesia,
// CSV anti formula-injection, model elemen overlay
// editor, dan transformasi koordinat fraksi tampilan
// <-> ruang pengguna PDF untuk semua rotasi halaman.
//
// KEJUJURAN: deteksi tabel adalah TEBAKAN heuristik —
// keyakinan + catatan selalu menyertai hasil dan grid
// dapat disunting sebelum ekspor. Editor menambah
// lapisan overlay (teks/coretan/bentuk/gambar/tanda
// tangan) dan mengisi AcroForm; teks lama TIDAK diubah
// atau dihapus (itu wilayah redaksi-pdf).
import type { ItemPdf } from './office.ts';
import { amanFormulaCsv, parseAngkaIndonesia } from './excel.ts';
import { jepitKotak, saringWinAnsi, type KotakArea } from './pdf-tam9.ts';

export type { KotakArea };

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
export const CAP_TABEL_BYTES = 50 * 1024 * 1024;
export const CAP_TABEL_HALAMAN = 200;
export const CAP_TABEL_SEL = 100_000;
export const CAP_EDIT_BYTES = 50 * 1024 * 1024;
export const CAP_EDIT_HALAMAN = 200;
export const CAP_ELEMEN_EDIT = 500;
export const CAP_GAMBAR_EDIT_BYTES = 10 * 1024 * 1024;

// ---- Deteksi tabel (pdf-ke-excel) ----

/** Segmen garis tipis halaman tampil (pt, asal kiri-atas). */
export interface GarisPdf {
  x: number; y: number; lebar: number; tinggi: number;
}

export interface TabelTerdeteksi {
  /** Kotak tabel (pt halaman tampil). */
  kotak: { x: number; y: number; lebar: number; tinggi: number };
  /** Batas kolom (pt): kolom i di antara batas[i]..batas[i+1]. */
  batasKolom: number[];
  /** Isi sel teks apa adanya (dapat disunting pengguna). */
  baris: string[][];
  /** Keyakinan heuristik 0..100 — bukan jaminan. */
  keyakinan: number;
  labelKeyakinan: 'Tinggi' | 'Sedang' | 'Rendah';
  bergaris: boolean;
  selGabungan: number;
  catatan: string[];
}

interface Segmen { teks: string; x: number; kanan: number; y: number; tinggi: number }
interface BarisTeks { segmen: Segmen[]; y: number; tinggi: number; x: number; kanan: number }

function barisDariItem(items: ItemPdf[], sensitivitas: number): BarisTeks[] {
  const bersih = items.filter((it) => it.teks.trim());
  const mentah: Array<{ segmen: ItemPdf[]; y: number }> = [];
  for (const it of [...bersih].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const cocok = mentah.find((b) =>
      Math.abs(b.y - it.y) <= Math.max(2, it.tinggi * 0.55));
    if (cocok) cocok.segmen.push(it);
    else mentah.push({ segmen: [it], y: it.y });
  }
  // Sensitivitas tinggi = celah kecil sudah memisah kolom;
  // rendah = hanya celah lebar yang memisah (sel berfrasa
  // panjang tidak terpotong, kolom rapat bisa menyatu).
  const ambangCelah = Math.min(46, Math.max(10, 46 - sensitivitas * 0.36));
  const hasil: BarisTeks[] = [];
  for (const b of mentah) {
    const urut = [...b.segmen].sort((a, c) => a.x - c.x);
    const segmen: Segmen[] = [];
    for (const it of urut) {
      const akhir = segmen[segmen.length - 1];
      const celah = akhir ? it.x - akhir.kanan : 0;
      if (akhir && celah < ambangCelah) {
        akhir.teks += (celah > it.tinggi * 0.18 ? ' ' : '') + it.teks;
        akhir.kanan = it.x + it.lebar;
        akhir.tinggi = Math.max(akhir.tinggi, it.tinggi);
      } else {
        segmen.push({
          teks: it.teks.trim(), x: it.x, kanan: it.x + it.lebar,
          y: it.y, tinggi: it.tinggi,
        });
      }
    }
    hasil.push({
      segmen, y: b.y,
      tinggi: Math.max(...segmen.map((s) => s.tinggi)),
      x: Math.min(...segmen.map((s) => s.x)),
      kanan: Math.max(...segmen.map((s) => s.kanan)),
    });
  }
  return hasil.sort((a, b) => a.y - b.y);
}

/** Batas kolom dari selokan vertikal kosong antar segmen. */
function batasDariSelokan(
  grup: BarisTeks[], sensitivitas: number,
): number[] | null {
  const multi = grup.filter((b) => b.segmen.length >= 2);
  if (multi.length < 2) return null;
  const minX = Math.min(...multi.map((b) => b.x));
  const maksX = Math.max(...multi.map((b) => b.kanan));
  const bin = 2;
  const jumlahBin = Math.max(1, Math.ceil((maksX - minX) / bin));
  const cakupan = new Array<number>(jumlahBin).fill(0);
  for (const b of multi) {
    const terisi = new Set<number>();
    for (const s of b.segmen) {
      const dari = Math.max(0, Math.floor((s.x - minX) / bin));
      const sampai = Math.min(jumlahBin - 1, Math.floor((s.kanan - minX) / bin));
      for (let i = dari; i <= sampai; i++) terisi.add(i);
    }
    for (const i of terisi) cakupan[i]++;
  }
  // Selokan: bin yang hampir tidak pernah tertutup teks.
  const ambang = Math.floor(multi.length * 0.25);
  const lebarSelokanMin = Math.min(26, Math.max(9, 26 - sensitivitas * 0.17));
  const interval: Array<{ dari: number; sampai: number }> = [];
  let mulai: number | null = null;
  let selokan = 0;
  for (let i = 0; i < jumlahBin; i++) {
    if (cakupan[i] > ambang) {
      if (mulai === null) mulai = i;
      selokan = 0;
    } else if (mulai !== null) {
      selokan++;
      if (selokan * bin >= lebarSelokanMin) {
        interval.push({ dari: mulai, sampai: i - selokan });
        mulai = null;
        selokan = 0;
      }
    }
  }
  if (mulai !== null) interval.push({ dari: mulai, sampai: jumlahBin - 1 });
  // Interval sangat sempit (nomor halaman/sisa) digabung
  // ke tetangga terdekat, bukan jadi kolom sendiri.
  const bersih = interval.filter(
    (iv) => (iv.sampai - iv.dari + 1) * bin >= 16);
  const dipakai = bersih.length >= 2 ? bersih : interval;
  if (dipakai.length < 2 || dipakai.length > 30) return null;
  const batas = [minX - 2];
  for (let i = 1; i < dipakai.length; i++) {
    const kiri = minX + (dipakai[i - 1].sampai + 1) * bin;
    const kanan = minX + dipakai[i].dari * bin;
    batas.push((kiri + kanan) / 2);
  }
  batas.push(maksX + 2);
  return batas;
}

/** Batas kolom dari garis vertikal tabel bergaris. */
function batasDariGaris(
  grup: BarisTeks[], garis: GarisPdf[],
): { batas: number[]; garisH: number } | null {
  const atas = Math.min(...grup.map((b) => b.y)) - 8;
  const bawah = Math.max(...grup.map((b) => b.y + b.tinggi)) + 8;
  const tinggiGrup = bawah - atas;
  // Garis tepi tabel sering di luar jangkauan teks sel
  // terakhir (kolom angka rata kiri) — beri kelonggaran.
  const minX = Math.min(...grup.map((b) => b.x)) - 30;
  const maksX = Math.max(...grup.map((b) => b.kanan)) + 64;
  const vertikal = garis
    .filter((g) => g.lebar <= 2.5 && g.tinggi >= tinggiGrup * 0.55
      && g.x >= minX && g.x <= maksX
      && g.y < bawah && g.y + g.tinggi > atas)
    .map((g) => g.x)
    .sort((a, b) => a - b);
  const unik: number[] = [];
  for (const x of vertikal) {
    if (!unik.length || x - unik[unik.length - 1] > 8) unik.push(x);
  }
  const garisH = garis.filter((g) => g.tinggi <= 2.5
    && g.lebar >= (maksX - minX) * 0.5
    && g.y >= atas - 4 && g.y <= bawah + 4).length;
  if (unik.length < 3 || unik.length > 31) return null;
  return { batas: unik, garisH };
}

function tabelDariGrup(
  grup: BarisTeks[], sensitivitas: number, garis: GarisPdf[],
): TabelTerdeteksi | null {
  const multi = grup.filter((b) => b.segmen.length >= 2);
  if (multi.length < 2) return null;
  const dariGaris = batasDariGaris(grup, garis);
  const batas = dariGaris?.batas ?? batasDariSelokan(grup, sensitivitas);
  if (!batas || batas.length < 3) return null;
  const kolom = batas.length - 1;
  let selGabungan = 0;
  let sejajar = 0;
  let totalSegmen = 0;
  const baris: string[][] = grup.map((b) => {
    const sel = new Array<string>(kolom).fill('');
    for (const s of b.segmen) {
      const tumpang: number[] = [];
      for (let c = 0; c < kolom; c++) {
        const t = Math.min(s.kanan, batas[c + 1]) - Math.max(s.x, batas[c]);
        if (t > 4) tumpang.push(c);
      }
      if (!tumpang.length) {
        // Di luar batas (mis. menjorok): kolom terdekat.
        let terbaik = 0;
        let jarak = Infinity;
        for (let c = 0; c < kolom; c++) {
          const tengah = (batas[c] + batas[c + 1]) / 2;
          const d = Math.abs((s.x + s.kanan) / 2 - tengah);
          if (d < jarak) { jarak = d; terbaik = c; }
        }
        tumpang.push(terbaik);
      }
      if (tumpang.length > 1) selGabungan++;
      totalSegmen++;
      const c0 = tumpang[0];
      if (Math.abs(s.x - batas[c0]) <= 14
        || Math.abs(s.kanan - batas[c0 + 1]) <= 14
        || s.x - batas[c0] <= (batas[c0 + 1] - batas[c0]) * 0.25) sejajar++;
      sel[c0] = sel[c0] ? `${sel[c0]} ${s.teks}` : s.teks;
    }
    return sel;
  });
  // Buang kolom yang seluruhnya kosong di tepi/antara.
  const kolomTerisi = Array.from({ length: kolom }, (_, c) => c)
    .filter((c) => baris.some((r) => r[c].trim()));
  if (kolomTerisi.length < 2) return null;
  const barisBersih = baris.map((r) => kolomTerisi.map((c) => r[c]));
  const batasBersih = [
    ...kolomTerisi.map((c) => batas[c]),
    batas[kolomTerisi[kolomTerisi.length - 1] + 1],
  ];
  const rataPanjang = multi
    .flatMap((b) => b.segmen.map((s) => s.teks.length))
    .reduce((a, n) => a + n, 0) / Math.max(1, totalSegmen);
  let keyakinan = 42
    + Math.min(18, multi.length * 3)
    + (totalSegmen ? (sejajar / totalSegmen) * 16 : 0)
    + (dariGaris ? 14 + Math.min(6, dariGaris.garisH * 2) : 0)
    - Math.min(12, selGabungan * 4);
  const catatan: string[] = [];
  if (dariGaris) catatan.push('Garis tabel terdeteksi — batas kolom mengikuti garis.');
  else catatan.push('Tanpa garis: batas kolom ditebak dari jarak antar teks.');
  if (selGabungan) {
    catatan.push(`${selGabungan} sel tampak gabungan (teks melintasi batas kolom) — isinya diletakkan di kolom pertama, periksa grid.`);
  }
  const adaAngka = barisBersih.flat()
    .some((sel) => typeof nilaiSelExcel(sel) === 'number');
  if (kolomTerisi.length === 2 && rataPanjang > 34 && !adaAngka) {
    keyakinan = Math.min(keyakinan, 38);
    catatan.push('Dua kolom teks panjang — bisa jadi tata letak dua kolom, bukan tabel.');
  }
  keyakinan = Math.round(Math.min(97, Math.max(5, keyakinan)));
  const x = Math.min(...grup.map((b) => b.x), batasBersih[0]);
  const kanan = Math.max(...grup.map((b) => b.kanan),
    batasBersih[batasBersih.length - 1]);
  const y = Math.min(...grup.map((b) => b.y));
  const bawah = Math.max(...grup.map((b) => b.y + b.tinggi));
  return {
    kotak: { x, y, lebar: kanan - x, tinggi: bawah - y },
    batasKolom: batasBersih,
    baris: barisBersih,
    keyakinan,
    labelKeyakinan: keyakinan >= 75 ? 'Tinggi'
      : keyakinan >= 50 ? 'Sedang' : 'Rendah',
    bergaris: !!dariGaris,
    selGabungan,
    catatan,
  };
}

/**
 * Deteksi semua kandidat tabel satu halaman.
 * `sensitivitas` 0..100 (bawaan 55): makin tinggi,
 * makin mudah celah kecil memisahkan kolom.
 */
export function deteksiTabel(
  items: ItemPdf[], sensitivitas = 55, garis: GarisPdf[] = [],
): TabelTerdeteksi[] {
  const sens = Math.min(100, Math.max(0, sensitivitas));
  const baris = barisDariItem(items, sens);
  if (!baris.length) return [];
  const ukuran = [...baris.map((b) => b.tinggi)]
    .sort((a, b) => a - b)[Math.floor(baris.length / 2)] || 11;
  const jarakMaks = Math.max(40, ukuran * 4);
  const hasil: TabelTerdeteksi[] = [];
  let i = 0;
  while (i < baris.length) {
    if (baris[i].segmen.length < 2) { i++; continue; }
    const grup: BarisTeks[] = [baris[i]];
    let j = i + 1;
    while (j < baris.length) {
      const n = baris[j];
      const sebelum = grup[grup.length - 1];
      if (n.y - sebelum.y > jarakMaks) break;
      if (n.segmen.length >= 2) { grup.push(n); j++; continue; }
      // Baris satu segmen lebar di tengah (sel gabungan)
      // hanya dijembatani bila sesudahnya multi lagi.
      const lebarGrup = Math.max(...grup.map((b) => b.kanan))
        - Math.min(...grup.map((b) => b.x));
      const berikut = baris[j + 1];
      if (n.kanan - n.x > lebarGrup * 0.4 && berikut
        && berikut.segmen.length >= 2
        && berikut.y - n.y <= jarakMaks) {
        grup.push(n);
        j++;
        continue;
      }
      break;
    }
    const tabel = tabelDariGrup(grup, sens, garis);
    if (tabel) hasil.push(tabel);
    i = Math.max(j, i + 1);
  }
  return hasil;
}

/**
 * Segmen garis tipis dari operator list pdf.js
 * (constructPath + tumpukan CTM save/restore/transform).
 * `konversi` memetakan titik ruang pengguna ke pt
 * tampilan (viewport.convertToViewportPoint). Hanya
 * segmen tipis memanjang yang diambil — batas sel
 * tabel, bukan ornamen.
 */
export function garisDariOperatorList(
  fnArray: number[], argsArray: unknown[][],
  ops: { save: number; restore: number; transform: number; constructPath: number },
  konversi: (x: number, y: number) => [number, number],
): GarisPdf[] {
  type Mat = [number, number, number, number, number, number];
  // m ∘ n: terapkan n dulu, lalu m.
  const kali = (m: Mat, n: Mat): Mat => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
  let ctm: Mat = [1, 0, 0, 1, 0, 0];
  const tumpukan: Mat[] = [];
  const hasil: GarisPdf[] = [];
  for (let i = 0; i < fnArray.length && hasil.length < 2000; i++) {
    const fn = fnArray[i];
    const args = argsArray[i] ?? [];
    if (fn === ops.save) tumpukan.push([...ctm]);
    else if (fn === ops.restore) ctm = tumpukan.pop() ?? ctm;
    else if (fn === ops.transform) {
      const t = args as number[];
      if (t.length >= 6) ctm = kali(ctm, t.slice(0, 6) as Mat);
    } else if (fn === ops.constructPath) {
      const mm = args[2] as ArrayLike<number> | undefined;
      if (!mm || mm.length < 4) continue;
      const [x0, y0, x1, y1] = [mm[0], mm[1], mm[2], mm[3]];
      const sudut = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]
        .map(([x, y]) => konversi(
          ctm[0] * x + ctm[2] * y + ctm[4],
          ctm[1] * x + ctm[3] * y + ctm[5]));
      const xs = sudut.map((s) => s[0]);
      const ys = sudut.map((s) => s[1]);
      const g: GarisPdf = {
        x: Math.min(...xs), y: Math.min(...ys),
        lebar: Math.max(...xs) - Math.min(...xs),
        tinggi: Math.max(...ys) - Math.min(...ys),
      };
      if (Math.min(g.lebar, g.tinggi) <= 2.5
        && Math.max(g.lebar, g.tinggi) >= 28) hasil.push(g);
    }
  }
  return hasil;
}

// ---- Pengetikan sel & ekspor ----

/**
 * Teks sel -> nilai Excel. Angka Indonesia ("1.250.000",
 * "3,5", "Rp 185.000", "(2.500)") menjadi angka sungguhan;
 * kode berawalan nol ("00123"), tanggal, persen, dan teks
 * berawalan formula tetap teks apa adanya — tidak ditebak
 * jadi tanggal/angka lain.
 */
export function nilaiSelExcel(teks: string): string | number | null {
  const t = teks.trim();
  if (!t) return null;
  const bersih = t.replace(/,-$/, '');
  if (/^0\d/.test(bersih.replace(/^rp\s*/i, ''))) return t;
  if (!/^\(?-?\s*(rp\s*)?[\d.,]+\)?$/i.test(bersih)) return t;
  const n = parseAngkaIndonesia(bersih);
  return n === null ? t : n;
}

/** CSV satu tabel: pemisah ; desimal koma (Excel Indonesia). */
export function tabelKeCsv(baris: string[][]): string {
  const kutip = (s: string) => /[";\n\r]/.test(s)
    ? `"${s.replace(/"/g, '""')}"` : s;
  const lines = baris.map((r) => r.map((sel) => {
    const v = nilaiSelExcel(sel);
    if (v === null) return '';
    if (typeof v === 'number') return String(v).replace('.', ',');
    return kutip(amanFormulaCsv(v));
  }).join(';'));
  return lines.join('\r\n') + '\r\n';
}

/** Nama sheet aman <=31 karakter, unik diberi akhiran. */
export function namaSheetTabel(
  halaman: number, indeks: number, dipakai: Set<string>,
): string {
  let nama = `Hal ${halaman} Tabel ${indeks}`.slice(0, 31);
  let n = 2;
  while (dipakai.has(nama.toLowerCase())) {
    nama = `Hal ${halaman} Tabel ${indeks} (${n++})`.slice(0, 31);
  }
  dipakai.add(nama.toLowerCase());
  return nama;
}

// ---- Model elemen overlay (edit-pdf) ----

export type FontEdit = 'helvetica' | 'helvetica-bold' | 'times' | 'courier';
export type JenisBentuk = 'kotak' | 'lingkaran' | 'garis';

export type ElemenEdit =
  | {
      id: number; jenis: 'teks'; halaman: number; kotak: KotakArea;
      teks: string; ukuranPt: number; warna: string; font: FontEdit;
    }
  | {
      id: number; jenis: 'coret'; halaman: number; kotak: KotakArea;
      titik: Array<{ x: number; y: number }>;
      warna: string; tebalPt: number;
    }
  | {
      id: number; jenis: 'bentuk'; halaman: number; kotak: KotakArea;
      bentuk: JenisBentuk; warna: string; tebalPt: number; isi: boolean;
      /** Tutup opak untuk ganti-teks visual: menutup tampilan teks
       *  lama, TIDAK menghapusnya dari berkas (tetap bisa diekstrak). */
      tutup?: boolean;
    }
  | {
      id: number; jenis: 'gambar'; halaman: number; kotak: KotakArea;
      sumber: 'gambar' | 'tanda-tangan';
    };

export type NilaiFormulir = Record<string, string | boolean>;

export interface FieldFormulir {
  nama: string;
  jenis: 'teks' | 'centang' | 'radio' | 'pilihan' | 'lain';
  nilai: string | boolean;
  opsi: string[];
  widget: Array<{ halaman: number; kotak: KotakArea }>;
}

const LABEL_JENIS: Record<ElemenEdit['jenis'], string> = {
  teks: 'Teks', coret: 'Coretan', bentuk: 'Bentuk', gambar: 'Gambar',
};
const LABEL_JENIS_EN: Record<ElemenEdit['jenis'], string> = {
  teks: 'Text', coret: 'Stroke', bentuk: 'Shape', gambar: 'Image',
};

/** Label daftar perubahan satu elemen. */
export function labelElemen(e: ElemenEdit, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const hal = en ? 'page' : 'hal.';
  if (e.jenis === 'teks') {
    const t = e.teks.replace(/\s+/g, ' ').trim().slice(0, 42);
    return `${en ? 'Text' : 'Teks'} ${hal} ${e.halaman}: “${t || (en ? '(empty)' : '(kosong)')}”`;
  }
  if (e.jenis === 'gambar') {
    const nama = e.sumber === 'tanda-tangan'
      ? (en ? 'Signature' : 'Tanda tangan') : (en ? 'Image' : 'Gambar');
    return `${nama} ${hal} ${e.halaman}`;
  }
  if (e.jenis === 'bentuk' && e.tutup) {
    return en
      ? `Old-text cover page ${e.halaman} (old text stays embedded)`
      : `Penutup teks lama hal. ${e.halaman} (teks lama tetap tertanam)`;
  }
  if (e.jenis === 'bentuk') {
    const nama = (en
      ? { kotak: 'Rectangle', lingkaran: 'Circle', garis: 'Line' }
      : { kotak: 'Kotak', lingkaran: 'Lingkaran', garis: 'Garis' })[e.bentuk];
    return `${nama} ${hal} ${e.halaman}`;
  }
  return `${(en ? LABEL_JENIS_EN : LABEL_JENIS)[e.jenis]} ${hal} ${e.halaman}`;
}

/** Karakter yang tidak bisa ditulis font standar (WinAnsi). */
export function karakterTakDidukung(teks: string): string[] {
  const bersih = saringWinAnsi(teks);
  const hilang = new Set<string>();
  for (const ch of teks) {
    if (ch !== '\n' && !bersih.includes(ch)) hilang.add(ch);
  }
  return [...hilang];
}

/** Warna hex #rrggbb -> komponen 0..1 (cadangan hitam). */
export function warnaRgb(hex: string): { r: number; g: number; b: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { r: 0.07, g: 0.09, b: 0.15 };
  const n = parseInt(m[1], 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

// ---- Transformasi rotasi halaman ----
// Ruang tampilan: pt asal kiri-atas sesudah rotasi
// (yang dilihat pengguna di kanvas pdf.js). Ruang
// pengguna: koordinat PDF asal kiri-bawah crop box.
// Rumus di bawah diverifikasi unit test melawan
// transform viewport pdf.js untuk 0/90/180/270.

export interface CropBox { x: number; y: number; lebar: number; tinggi: number }

export function normalisasiRotasi(rotasi: number): 0 | 90 | 180 | 270 {
  const r = ((Math.round(rotasi) % 360) + 360) % 360;
  return (r === 90 || r === 180 || r === 270 ? r : 0) as 0 | 90 | 180 | 270;
}

export function dimensiTampil(
  crop: CropBox, rotasi: number,
): { lebar: number; tinggi: number } {
  const r = normalisasiRotasi(rotasi);
  return r === 90 || r === 270
    ? { lebar: crop.tinggi, tinggi: crop.lebar }
    : { lebar: crop.lebar, tinggi: crop.tinggi };
}

/** Titik tampilan (pt) -> titik ruang pengguna PDF. */
export function titikUserDariTampil(
  dx: number, dy: number, crop: CropBox, rotasi: number,
): { x: number; y: number } {
  switch (normalisasiRotasi(rotasi)) {
    case 90: return { x: crop.x + dy, y: crop.y + dx };
    case 180: return { x: crop.x + crop.lebar - dx, y: crop.y + dy };
    case 270: return { x: crop.x + crop.lebar - dy, y: crop.y + crop.tinggi - dx };
    default: return { x: crop.x + dx, y: crop.y + crop.tinggi - dy };
  }
}

/** Titik ruang pengguna PDF -> titik tampilan (pt). */
export function titikTampilDariUser(
  ux: number, uy: number, crop: CropBox, rotasi: number,
): { x: number; y: number } {
  const x = ux - crop.x;
  const y = uy - crop.y;
  switch (normalisasiRotasi(rotasi)) {
    case 90: return { x: y, y: x };
    case 180: return { x: crop.lebar - x, y };
    case 270: return { x: crop.tinggi - y, y: crop.lebar - x };
    default: return { x, y: crop.tinggi - y };
  }
}

/** Rect widget AcroForm (ruang pengguna) -> kotak fraksi tampilan. */
export function kotakFraksiDariRectUser(
  rect: { x: number; y: number; width: number; height: number },
  crop: CropBox, rotasi: number,
): KotakArea {
  const sudut = [
    titikTampilDariUser(rect.x, rect.y, crop, rotasi),
    titikTampilDariUser(rect.x + rect.width, rect.y, crop, rotasi),
    titikTampilDariUser(rect.x, rect.y + rect.height, crop, rotasi),
    titikTampilDariUser(rect.x + rect.width, rect.y + rect.height, crop, rotasi),
  ];
  const dim = dimensiTampil(crop, rotasi);
  const xs = sudut.map((s) => s.x / dim.lebar);
  const ys = sudut.map((s) => s.y / dim.tinggi);
  return jepitKotak({
    kiri: Math.min(...xs), atas: Math.min(...ys),
    lebar: Math.max(...xs) - Math.min(...xs),
    tinggi: Math.max(...ys) - Math.min(...ys),
  });
}

/** Kotak fraksi elemen -> rect tampilan pt. */
export function rectTampilDariFraksi(
  kotak: KotakArea, crop: CropBox, rotasi: number,
): { x: number; y: number; lebar: number; tinggi: number } {
  const dim = dimensiTampil(crop, rotasi);
  return {
    x: kotak.kiri * dim.lebar, y: kotak.atas * dim.tinggi,
    lebar: kotak.lebar * dim.lebar, tinggi: kotak.tinggi * dim.tinggi,
  };
}
