// ocr-pdf + redaksi-pdf (TAM-9, spec §5.2.6/§5.2.2):
// logika murni bersama — cap berlabel, kotak area fraksi
// tampilan, cari kemunculan teks pada item lapisan teks,
// hitung kemunculan untuk panel verifikasi, pemetaan
// kotak kata OCR (piksel render) ke koordinat PDF.
// Engine tulis pdf-lib di pdf-tam9-engine.ts (dinamis);
// render pdf.js + tesseract pipeline TAM-8 di komponen.

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
// Redaksi: muat/pratinjau maks 50 MB / 500 halaman (kelas
// tool PDF lain); halaman teredaksi diraster per halaman
// pada DPI pilihan. OCR-PDF: render+OCR per halaman itu
// lambat (detik per halaman) — cap 50 halaman dinyatakan
// sebelum mulai; dokumen lebih panjang diarahkan pisah.
export const CAP_PDF_BYTES = 50 * 1024 * 1024;
export const CAP_REDAKSI_HALAMAN = 500;
export const CAP_OCR_PDF_HALAMAN = 50;
export const DPI_REDAKSI = [150, 200, 300] as const;
export const DPI_OCR_PDF = 200;
/** Lebar render OCR dijepit agar halaman raksasa tidak meledakkan memori. */
export const CAP_OCR_RENDER_LEBAR = 2400;

// ---- Kotak fraksi tampilan (0..1, asal kiri-atas) ----
export interface KotakArea {
  kiri: number; atas: number; lebar: number; tinggi: number;
}
export interface AreaRedaksi {
  id: number;
  /** Nomor halaman 1-based. */
  halaman: number;
  kotak: KotakArea;
  sumber: 'manual' | 'cari';
  /** Teks yang dicari (sumber 'cari'), untuk verifikasi. */
  label?: string;
}

/** Jepit kotak ke dalam halaman; ukuran minimum agar tidak nol. */
export function jepitKotak(k: KotakArea): KotakArea {
  const lebar = Math.min(1, Math.max(0.004, k.lebar));
  const tinggi = Math.min(1, Math.max(0.004, k.tinggi));
  return {
    kiri: Math.min(Math.max(0, k.kiri), 1 - lebar),
    atas: Math.min(Math.max(0, k.atas), 1 - tinggi),
    lebar, tinggi,
  };
}

/** Kotak dari dua titik sudut seretan (fraksi, urutan bebas). */
export function kotakDariSeret(
  x0: number, y0: number, x1: number, y1: number,
): KotakArea {
  return jepitKotak({
    kiri: Math.min(x0, x1), atas: Math.min(y0, y1),
    lebar: Math.abs(x1 - x0), tinggi: Math.abs(y1 - y0),
  });
}

// ---- Cari kemunculan pada item lapisan teks ----
// Item teks pdf.js (teksHalaman page-canvas): teks + jarak
// tepi kiri/atas/kanan/bawah fraksi tampilan.
export interface ItemTeksFraksi {
  teks: string; kiri: number; atas: number; kanan: number; bawah: number;
}

const TANPA_PEMISAH = /[\s.\-]/g;

/**
 * Semua kemunculan `query` pada item teks satu halaman,
 * sebagai kotak fraksi. Cocok tak peka huruf; sub-kotak
 * sebanding posisi karakter di dalam item. Bila tidak ada
 * cocok persis, coba cocok "rapat": pemisah spasi/titik/
 * strip diabaikan di kedua sisi (NIK "3201 0101" ketemu
 * pada item "32010101" dan sebaliknya) — dipetakan balik
 * ke indeks karakter asli agar kotak tetap tepat.
 */
export function cariKemunculan(
  items: ItemTeksFraksi[], query: string,
): KotakArea[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hasil: KotakArea[] = [];
  for (const item of items) {
    const teks = item.teks;
    if (!teks) continue;
    const lebarItem = Math.max(0.001, 1 - item.kiri - item.kanan);
    const tinggiItem = Math.max(0.001, 1 - item.atas - item.bawah);
    const kotakUntuk = (awal: number, akhir: number): KotakArea => {
      const bantalanX = lebarItem * 0.012;
      const bantalanY = tinggiItem * 0.18;
      return jepitKotak({
        kiri: item.kiri + (awal / teks.length) * lebarItem - bantalanX,
        atas: item.atas - bantalanY,
        lebar: ((akhir - awal) / teks.length) * lebarItem + bantalanX * 2,
        tinggi: tinggiItem + bantalanY * 2,
      });
    };
    const rendah = teks.toLowerCase();
    let dari = 0;
    let ketemu = false;
    for (;;) {
      const idx = rendah.indexOf(q, dari);
      if (idx < 0) break;
      ketemu = true;
      hasil.push(kotakUntuk(idx, idx + q.length));
      dari = idx + Math.max(1, q.length);
    }
    if (ketemu) continue;
    // Cocok rapat: buang pemisah, petakan indeks balik.
    const qRapat = q.replace(TANPA_PEMISAH, '');
    if (qRapat.length < 3) continue;
    const peta: number[] = [];
    let rapat = '';
    for (let i = 0; i < teks.length; i++) {
      if (!/[\s.\-]/.test(teks[i])) { peta.push(i); rapat += rendah[i]; }
    }
    let dariRapat = 0;
    for (;;) {
      const idx = rapat.indexOf(qRapat, dariRapat);
      if (idx < 0) break;
      const awal = peta[idx];
      const akhir = peta[idx + qRapat.length - 1] + 1;
      hasil.push(kotakUntuk(awal, akhir));
      dariRapat = idx + Math.max(1, qRapat.length);
    }
  }
  return hasil;
}

/**
 * Hitung kemunculan query dalam teks hasil ekstraksi
 * (panel verifikasi: sebelum vs sesudah). Tak peka huruf;
 * pemisah spasi/titik/strip diabaikan di kedua sisi agar
 * nomor berformat tidak lolos dari hitungan.
 */
export function hitungKemunculan(teks: string, query: string): number {
  const q = query.trim().toLowerCase().replace(TANPA_PEMISAH, '');
  if (!q) return 0;
  const t = teks.toLowerCase().replace(TANPA_PEMISAH, '');
  let jumlah = 0; let dari = 0;
  for (;;) {
    const idx = t.indexOf(q, dari);
    if (idx < 0) return jumlah;
    jumlah++; dari = idx + Math.max(1, q.length);
  }
}

// ---- Kata OCR -> koordinat PDF ----
export interface KataPdf {
  teks: string;
  /** Titik asal baseline (pt, asal kiri-bawah halaman tampil). */
  x: number; y: number;
  /** Ukuran font pt mengikuti tinggi kotak kata. */
  ukuran: number;
}

/**
 * Petakan kotak kata OCR (piksel pada render berskala
 * `skala` px/pt) ke koordinat PDF halaman tampil setinggi
 * `tinggiPt`. Baseline diletakkan sedikit di atas dasar
 * kotak (descender) agar sorotan seleksi menempel kata.
 */
export function kataKePdf(
  kata: { teks: string; bbox: { x0: number; y0: number; x1: number; y1: number } },
  skala: number, tinggiPt: number,
): KataPdf {
  const ukuran = Math.max(4, (kata.bbox.y1 - kata.bbox.y0) / skala);
  return {
    teks: kata.teks,
    x: kata.bbox.x0 / skala,
    y: tinggiPt - kata.bbox.y1 / skala + ukuran * 0.16,
    ukuran,
  };
}

/**
 * Saring teks ke WinAnsi (font standar pdf-lib): karakter
 * di luar rentang dibuang, bukan menggagalkan seluruh
 * lapisan. Tanda baca umum Indonesia (—, “, ”, ‘, ’, •, …)
 * ada di WinAnsi dan dipertahankan.
 */
const WINANSI_TAMBAHAN = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6,
  0x2030, 0x0160, 0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c,
  0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a,
  0x0153, 0x017e, 0x0178,
]);
export function saringWinAnsi(teks: string): string {
  let out = '';
  for (const ch of teks) {
    const kode = ch.codePointAt(0) ?? 0;
    if ((kode >= 0x20 && kode <= 0x7e) || (kode >= 0xa0 && kode <= 0xff)
      || WINANSI_TAMBAHAN.has(kode)) out += ch;
  }
  return out.trim();
}

/** Perkiraan kasar waktu OCR (label jujur: perkiraan, bukan janji). */
export function estimasiOcr(halaman: number): string {
  const detik = halaman * 6;
  if (detik < 60) return `±${detik} detik`;
  return `±${Math.max(1, Math.round(detik / 60))} menit`;
}
