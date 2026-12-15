// heic-ke-jpg + ocr-gambar (TAM-8, spec §5.1.1/§5.1.2):
// logika murni bersama — deteksi brand HEIF dari kotak
// ftyp, baca EXIF ringkas (orientasi/tanggal/kehadiran GPS)
// dari item Exif HEIF, cap berlabel, manifest aset
// tesseract berversi+hash (delta D-13), statistik kata OCR
// + ambang keyakinan rendah. Engine berat (heic-to LGPL,
// tesseract) self-host lazy halaman tool masing-masing;
// berkas pengguna tidak pernah keluar perangkat.

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
// HEIC: decode libheif menahan ImageData penuh di memori
// (lebar×tinggi×4 B); cap berkas 50 MB, batch 50 berkas,
// dimensi hasil ≤100 MP per foto. OCR: gambar ≤25 MB,
// sisi terpanjang diproses ≤4.000 px (diperkecil berlabel
// bila lebih), hasil kata dibatasi tampilan kotak 2.000.
export const CAP_HEIC_BYTES = 50 * 1024 * 1024;
export const CAP_HEIC_BATCH = 50;
export const CAP_HEIC_PIKSEL = 100_000_000;
export const CAP_OCR_BYTES = 25 * 1024 * 1024;
export const CAP_OCR_SISI = 4000;
export const CAP_OCR_KOTAK = 2000;
/** Kata di bawah keyakinan ini ditandai kuning (dapat dikoreksi). */
export const AMBANG_KEYAKINAN_RENDAH = 70;

// ---- Manifest aset engine (delta D-12/D-13) ----
// Ukuran terukur dari tarball npm 2026-12-14; hash SHA-256
// data bahasa dicatat saat vendoring dan diasersi tes
// terhadap node_modules (build tidak mengunduh apa pun).
export const HEIC_TO = {
  versi: '1.6.7', lisensi: 'LGPL-3.0-or-later',
  berkas: '/heic/heic-to-csp-1.6.7.js',
  bytes: 3_224_697, gzipBytes: 790_263,
  libheif: '1.23.7', libde265: '1.0.16',
} as const;
export const TESSERACT = {
  versi: '7.0.0', coreVersi: '7.0.0', lisensi: 'Apache-2.0',
  worker: '/tesseract/worker-7.0.0.min.js', workerBytes: 111_307,
  esm: '/tesseract/tesseract-7.0.0.esm.min.js', esmBytes: 63_220,
  corePath: '/tesseract/core',
  // Varian LSTM yang dikirim; browser memilih satu
  // (relaxed-SIMD → SIMD → tanpa SIMD) saat unduhan pertama.
  core: [
    { nama: 'tesseract-core-relaxedsimd-lstm.wasm.js', bytes: 3_905_767 },
    { nama: 'tesseract-core-simd-lstm.wasm.js', bytes: 3_899_472 },
    { nama: 'tesseract-core-lstm.wasm.js', bytes: 3_896_484 },
  ],
  langPath: '/tesseract/lang',
  bahasa: {
    ind: { label: 'Indonesia', bytes: 1_194_182,
      sha256: 'a8896d2f584a5baae73d658b86b765acc7b15b7ba05e014f62b1a2a23b699a91' },
    eng: { label: 'Inggris', bytes: 2_952_873,
      sha256: '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91' },
  },
} as const;
export type KodeBahasa = keyof typeof TESSERACT.bahasa;

/** Perkiraan unduhan pertama OCR (core terburuk + bahasa terpilih). */
export function unduhanPertamaOcr(bahasa: KodeBahasa[]): number {
  const core = Math.max(...TESSERACT.core.map((c) => c.bytes));
  return TESSERACT.esmBytes + TESSERACT.workerBytes + core
    + bahasa.reduce((s, b) => s + TESSERACT.bahasa[b].bytes, 0);
}

export function formatUkuran(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  const satuan = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < satuan.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString('id-ID', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${satuan[i]}`;
}

// ---- Deteksi HEIC/HEIF dari kotak ftyp ----
// Brand gambar HEIF yang didecode libheif: heic/heix/hevc/
// hevx (HEVC), mif1/mif2/msf1 (generik), heim/heis/hevm/
// hevs (sekuens), avif TIDAK termasuk (itu AV1, browser
// modern mendecode sendiri — arahkan konverter umum).
const BRAND_HEIF = new Set(['heic', 'heix', 'hevc', 'hevx',
  'heim', 'heis', 'hevm', 'hevs', 'mif1', 'mif2', 'msf1', 'miaf']);
export interface VonisHeic { heic: boolean; brand: string; alasan?: string }
export function vonisHeic(bytes: Uint8Array): VonisHeic {
  if (bytes.length < 16) return { heic: false, brand: '', alasan: 'Berkas terlalu kecil untuk foto HEIC.' };
  const teks = (a: number, b: number) =>
    String.fromCharCode(...bytes.subarray(a, b));
  if (teks(4, 8) !== 'ftyp') {
    return { heic: false, brand: '', alasan: 'Bukan berkas HEIC/HEIF (kotak ftyp tidak ditemukan) — mungkin JPG/PNG yang salah nama.' };
  }
  const ukuranKotak = Math.min(
    (bytes[0] << 24 | bytes[1] << 16 | bytes[2] << 8 | bytes[3]) >>> 0,
    bytes.length);
  const brandUtama = teks(8, 12);
  const brands = [brandUtama];
  for (let i = 16; i + 4 <= ukuranKotak; i += 4) brands.push(teks(i, i + 4));
  if (brands.includes('avif') || brands.includes('avis')) {
    return { heic: false, brand: brandUtama, alasan: 'Ini AVIF, bukan HEIC — browser modern bisa membukanya; pakai Image Format Converter.' };
  }
  if (brands.some((b) => BRAND_HEIF.has(b))) return { heic: true, brand: brandUtama };
  return { heic: false, brand: brandUtama, alasan: `Brand HEIF "${brandUtama}" tidak dikenal sebagai foto HEIC/HEIF.` };
}

// ---- EXIF ringkas dari item Exif HEIF ----
// Item Exif HEIF berisi offset 4 B + "Exif\0\0" + TIFF.
// Kita cari penanda itu lalu parse IFD0 seperlunya:
// orientasi (274), tanggal (306/36867), dan KEHADIRAN
// pointer GPS (34853) — koordinat tidak pernah dibaca
// apalagi ditampilkan; bawaan hasil membuang semua EXIF.
export interface ExifRingkas {
  orientasi?: number; tanggal?: string; adaGps: boolean; adaExif: boolean;
}
export function bacaExifRingkas(bytes: Uint8Array): ExifRingkas {
  const hasil: ExifRingkas = { adaGps: false, adaExif: false };
  let tiff = -1;
  for (let i = 0; i + 6 < bytes.length; i++) {
    if (bytes[i] === 0x45 && bytes[i + 1] === 0x78 && bytes[i + 2] === 0x69
      && bytes[i + 3] === 0x66 && bytes[i + 4] === 0 && bytes[i + 5] === 0) {
      const t = i + 6;
      // Penanda juga muncul sebagai nama item di meta;
      // hanya terima yang diikuti header TIFF II/MM.
      if ((bytes[t] === 0x49 && bytes[t + 1] === 0x49)
        || (bytes[t] === 0x4d && bytes[t + 1] === 0x4d)) { tiff = t; break; }
    }
  }
  if (tiff < 0 || tiff + 8 > bytes.length) return hasil;
  const le = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
  const be = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d;
  if (!le && !be) return hasil;
  const u16 = (o: number) => le ? bytes[o] | bytes[o + 1] << 8
    : bytes[o] << 8 | bytes[o + 1];
  const u32 = (o: number) => (le
    ? bytes[o] | bytes[o + 1] << 8 | bytes[o + 2] << 16 | bytes[o + 3] << 24
    : bytes[o] << 24 | bytes[o + 1] << 16 | bytes[o + 2] << 8 | bytes[o + 3]) >>> 0;
  if (u16(tiff + 2) !== 42) return hasil;
  hasil.adaExif = true;
  const bacaIfd = (offset: number, kedalaman: number) => {
    const awal = tiff + offset;
    if (kedalaman > 2 || awal + 2 > bytes.length) return;
    const jumlah = u16(awal);
    for (let k = 0; k < jumlah; k++) {
      const e = awal + 2 + k * 12;
      if (e + 12 > bytes.length) return;
      const tag = u16(e); const tipe = u16(e + 2); const cacah = u32(e + 4);
      if (tag === 274 && cacah >= 1) hasil.orientasi = u16(e + 8);
      if (tag === 34853) hasil.adaGps = true;
      if ((tag === 306 || tag === 36867) && tipe === 2 && cacah > 1) {
        const posisi = cacah <= 4 ? e + 8 : tiff + u32(e + 8);
        if (posisi + cacah <= bytes.length) {
          const s = String.fromCharCode(...bytes.subarray(posisi, posisi + cacah - 1)).trim();
          if (/^\d{4}:\d{2}:\d{2}/.test(s)) hasil.tanggal = s;
        }
      }
      if (tag === 34665) bacaIfd(u32(e + 8), kedalaman + 1); // Exif IFD
    }
  };
  bacaIfd(u32(tiff + 4), 0);
  return hasil;
}

/** Nama berkas hasil dari nama sumber (tanpa path, aman unduh). */
export function namaHasil(namaSumber: string, ekstensi: 'jpg' | 'png'): string {
  const dasar = namaSumber.split(/[\\/]/).pop() ?? 'foto';
  const tanpa = dasar.replace(/\.[^.]*$/, '').trim() || 'foto';
  return `${tanpa.replace(/[\\/:*?"<>|]/g, '-')}.${ekstensi}`;
}

// ---- OCR: kata, statistik, koreksi ----
export interface KataOcr {
  teks: string; keyakinan: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}
export interface StatistikOcr {
  kata: number; keyakinanRata: number; rendah: number; karakter: number;
}
export function statistikOcr(kata: KataOcr[], teks: string): StatistikOcr {
  const valid = kata.filter((k) => k.teks.trim());
  return {
    kata: valid.length,
    keyakinanRata: valid.length
      ? Math.round(valid.reduce((s, k) => s + k.keyakinan, 0) / valid.length) : 0,
    rendah: valid.filter((k) => k.keyakinan < AMBANG_KEYAKINAN_RENDAH).length,
    karakter: teks.length,
  };
}
/** Ratakan blocks tesseract.js menjadi daftar kata berurutan baca. */
export function kataDariBlocks(blocks: unknown): KataOcr[] {
  const hasil: KataOcr[] = [];
  if (!Array.isArray(blocks)) return hasil;
  for (const b of blocks as any[]) {
    for (const p of b?.paragraphs ?? []) {
      for (const l of p?.lines ?? []) {
        for (const w of l?.words ?? []) {
          if (typeof w?.text === 'string' && w.text.trim() && w.bbox) {
            hasil.push({ teks: w.text, keyakinan: Math.round(w.confidence ?? 0),
              bbox: { x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 } });
          }
        }
      }
    }
  }
  return hasil.slice(0, CAP_OCR_KOTAK);
}
/** Contoh teks Indonesia untuk keadaan kosong/uji (bukan dokumen asli). */
export const CONTOH_OCR_BARIS = [
  'SURAT KETERANGAN', 'Nama: Budi Santoso',
  'Alamat: Jalan Merdeka Nomor 10', 'Jakarta, 14 Desember 2026',
  'Terima kasih atas perhatian Anda',
];
