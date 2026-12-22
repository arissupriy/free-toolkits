// excel-ke-json (TAM-5, spec §5.3.1): logika murni pemetaan
// sheet XLSX -> objek JSON/CSV dan arah balik JSON/CSV ->
// tabel untuk XLSX. Engine read-excel-file 9.3.27 +
// write-excel-file 4.1.13 (MIT, lazy, excel-engine.ts).
// Batas jujur: .xls biner lama tidak didukung; sel formula
// dibaca nilai tersimpan terakhir oleh Excel (engine tidak
// menghitung ulang formula); styling tidak dipertahankan ke
// JSON/CSV; tanggal/angka Indonesia tidak ditebak diam-diam —
// konversi tipe per kolom adalah pilihan eksplisit pengguna.
// CSV hasil dilindungi dari formula injection (sel teks yang
// diawali = + - @ diberi awalan apostrof) pola proyek.
// Nol penyimpanan, nol jaringan, nol console di modul ini.

export type SelExcel = string | number | boolean | Date | null;
export type TipeKolom = 'teks' | 'angka' | 'tanggal' | 'boolean';

export interface PemetaanKolom {
  /** Nama header asli di sheet. */
  header: string;
  /** Kunci JSON hasil (dapat diganti pengguna). */
  kunci: string;
  tipe: TipeKolom;
  aktif: boolean;
}

/** Cap berkas XLSX: 20 MB (probe TAM-5, parse di worker engine). */
export const CAP_EXCEL_BYTES = 20 * 1024 * 1024;
/** Cap total baris data semua sheet yang diproses. */
export const CAP_EXCEL_BARIS = 100_000;
/** Cap kolom per sheet. */
export const CAP_EXCEL_KOLOM = 200;
/** Baris grid yang dirender (sisanya tetap ikut hasil unduh). */
export const PRATINJAU_BARIS = 200;

export type FormatExcel = 'xlsx' | 'xls-lama' | 'bukan-excel';

/** Deteksi dari isi berkas, bukan ekstensi. */
export function deteksiFormatExcel(bytes: Uint8Array): FormatExcel {
  // XLSX = arsip ZIP (PK\x03\x04).
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b
    && bytes[2] === 0x03 && bytes[3] === 0x04) return 'xlsx';
  // .xls lama = OLE2 Compound File (D0 CF 11 E0 A1 B1 1A E1).
  const ole = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (bytes.length >= 8 && ole.every((b, i) => bytes[i] === b)) {
    return 'xls-lama';
  }
  return 'bukan-excel';
}

function teksSel(sel: SelExcel): string {
  if (sel === null || sel === undefined) return '';
  if (sel instanceof Date) return sel.toISOString().slice(0, 10);
  return String(sel);
}

/** Tebak tipe awal kolom dari nilai data (bukan header). */
export function tebakTipeKolom(nilai: SelExcel[]): TipeKolom {
  const isi = nilai.filter((v) => v !== null && v !== '');
  if (!isi.length) return 'teks';
  if (isi.every((v) => v instanceof Date)) return 'tanggal';
  if (isi.every((v) => typeof v === 'boolean')) return 'boolean';
  if (isi.every((v) => typeof v === 'number')) return 'angka';
  return 'teks';
}

/**
 * Bangun pemetaan kolom dari baris pertama (header).
 * Header kosong -> kolom_N; header ganda -> akhiran _2, _3
 * agar kunci JSON tidak saling menimpa diam-diam.
 */
export function pemetaanDariSheet(data: SelExcel[][], locale: 'id' | 'en' = 'id'): PemetaanKolom[] {
  if (!data.length) return [];
  const lebar = Math.min(
    Math.max(...data.map((r) => r.length)), CAP_EXCEL_KOLOM);
  const dipakai = new Map<string, number>();
  const hasil: PemetaanKolom[] = [];
  for (let c = 0; c < lebar; c++) {
    const mentah = teksSel(data[0][c] ?? null).trim();
    let kunci = mentah || `${locale === 'en' ? 'column' : 'kolom'}_${c + 1}`;
    const n = (dipakai.get(kunci) ?? 0) + 1;
    dipakai.set(kunci, n);
    if (n > 1) kunci = `${kunci}_${n}`;
    hasil.push({
      header: mentah || (locale === 'en' ? `(column ${c + 1} without header)` : `(kolom ${c + 1} tanpa header)`),
      kunci,
      tipe: tebakTipeKolom(data.slice(1).map((r) => r[c] ?? null)),
      aktif: true,
    });
  }
  return hasil;
}

/**
 * Parse angka format Indonesia ("1.250.000", "3,5",
 * "Rp1.250.000") maupun format polos ("1250000.5").
 * Mengembalikan null bila bukan angka — tidak menebak.
 */
export function parseAngkaIndonesia(teks: string): number | null {
  let t = teks.trim().replace(/^rp\s*/i, '').replace(/\s/g, '');
  if (!t) return null;
  const negatif = t.startsWith('-') || /^\(.*\)$/.test(t);
  t = t.replace(/^-/, '').replace(/^\((.*)\)$/, '$1');
  if (!/^[\d.,]+$/.test(t)) return null;
  let hasil: number;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) {
    // Ribuan titik, desimal koma: 1.250.000,50
    hasil = Number(t.replace(/\./g, '').replace(',', '.'));
  } else if (/^\d+,\d+$/.test(t)) {
    hasil = Number(t.replace(',', '.'));
  } else if (/^\d+(\.\d+)?$/.test(t)) {
    hasil = Number(t);
  } else {
    return null;
  }
  if (!Number.isFinite(hasil)) return null;
  return negatif ? -hasil : hasil;
}

/** Parse tanggal dd/mm/yyyy atau yyyy-mm-dd -> ISO yyyy-mm-dd. */
export function parseTanggal(teks: string): string | null {
  const t = teks.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const [, d, b, y] = m;
    const dd = Number(d); const bb = Number(b);
    if (dd < 1 || dd > 31 || bb < 1 || bb > 12) return null;
    return `${y}-${String(bb).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }
  return null;
}

/** Konversi satu sel sesuai tipe pilihan pengguna. */
export function konversiSel(sel: SelExcel, tipe: TipeKolom):
  string | number | boolean | null {
  if (sel === null || sel === undefined || sel === '') return null;
  if (tipe === 'angka') {
    if (typeof sel === 'number') return sel;
    if (typeof sel === 'string') {
      const n = parseAngkaIndonesia(sel);
      return n ?? sel; // gagal parse: teks asli, tidak ditebak
    }
    return teksSel(sel);
  }
  if (tipe === 'tanggal') {
    if (sel instanceof Date) return sel.toISOString().slice(0, 10);
    if (typeof sel === 'string') return parseTanggal(sel) ?? sel;
    return teksSel(sel);
  }
  if (tipe === 'boolean') {
    if (typeof sel === 'boolean') return sel;
    if (typeof sel === 'string') {
      const t = sel.trim().toLowerCase();
      if (['true', 'ya', '1', 'yes'].includes(t)) return true;
      if (['false', 'tidak', '0', 'no'].includes(t)) return false;
    }
    if (typeof sel === 'number') return sel !== 0;
    return teksSel(sel);
  }
  // teks
  if (sel instanceof Date) return sel.toISOString().slice(0, 10);
  return String(sel);
}

/** Sheet + pemetaan -> array objek JSON (baris kosong total dilewati). */
export function sheetKeObjek(
  data: SelExcel[][], pemetaan: PemetaanKolom[],
): Record<string, string | number | boolean | null>[] {
  const kolom = pemetaan
    .map((p, i) => ({ ...p, indeks: i }))
    .filter((p) => p.aktif && p.kunci.trim());
  const hasil: Record<string, string | number | boolean | null>[] = [];
  for (const baris of data.slice(1)) {
    if (baris.every((v) => v === null || v === '' || v === undefined)) {
      continue;
    }
    const objek: Record<string, string | number | boolean | null> = {};
    for (const k of kolom) {
      objek[k.kunci.trim()] = konversiSel(baris[k.indeks] ?? null, k.tipe);
    }
    hasil.push(objek);
  }
  return hasil;
}

/** Lindungi sel CSV dari formula injection di spreadsheet. */
export function amanFormulaCsv(teks: string): string {
  return /^[=+\-@\t\r]/.test(teks) ? `'${teks}` : teks;
}

function kutipCsv(teks: string): string {
  return /[",\n\r;]/.test(teks)
    ? `"${teks.replace(/"/g, '""')}"` : teks;
}

/** Objek -> CSV (pemisah koma, CRLF, anti formula-injection). */
export function objekKeCsv(
  objek: Record<string, string | number | boolean | null>[],
  kunci: string[],
): string {
  const baris = [kunci.map((k) => kutipCsv(amanFormulaCsv(k))).join(',')];
  for (const o of objek) {
    baris.push(kunci.map((k) => {
      const v = o[k];
      if (v === null || v === undefined) return '';
      if (typeof v === 'string') return kutipCsv(amanFormulaCsv(v));
      return kutipCsv(String(v));
    }).join(','));
  }
  return baris.join('\r\n') + '\r\n';
}

/** Parse CSV RFC4180 sederhana; pemisah , atau ; terdeteksi. */
export function parseCsv(teks: string): string[][] {
  const t = teks.replace(/^\uFEFF/, '');
  const barisPertama = t.split(/\r?\n/, 1)[0] ?? '';
  const pemisah = (barisPertama.match(/;/g)?.length ?? 0)
    > (barisPertama.match(/,/g)?.length ?? 0) ? ';' : ',';
  const hasil: string[][] = [];
  let baris: string[] = [];
  let sel = '';
  let dalamKutip = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dalamKutip) {
      if (c === '"' && t[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') dalamKutip = false;
      else sel += c;
    } else if (c === '"') {
      dalamKutip = true;
    } else if (c === pemisah) {
      baris.push(sel); sel = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      baris.push(sel); sel = '';
      hasil.push(baris); baris = [];
    } else {
      sel += c;
    }
  }
  if (sel !== '' || baris.length) { baris.push(sel); hasil.push(baris); }
  return hasil.filter((r) => r.some((v) => v.trim() !== ''));
}

export interface TabelBalik {
  header: string[];
  baris: SelExcel[][];
}

/**
 * Arah balik: teks JSON (array objek) atau CSV -> tabel.
 * Nilai bersarang (objek/array) di-JSON-stringify dan
 * dinyatakan lewat kolom apa adanya, bukan diratakan diam-diam.
 */
export function parseBalikKeTabel(teks: string, locale: 'id' | 'en' = 'id'): TabelBalik {
  const en = locale === 'en';
  const t = teks.trim();
  if (!t) throw new Error(en ? 'Paste JSON (an array of objects) or CSV first.' : 'Tempel JSON (array objek) atau CSV dulu.');
  if (t.startsWith('[') || t.startsWith('{')) {
    let data: unknown;
    try {
      data = JSON.parse(t);
    } catch (e) {
      throw new Error(`${en ? 'Invalid JSON' : 'JSON tidak valid'}: ${e instanceof Error ? e.message : e}`);
    }
    const arr = Array.isArray(data) ? data
      : (data as { data?: unknown }).data;
    if (!Array.isArray(arr) || !arr.length
      || arr.some((x) => typeof x !== 'object' || x === null
        || Array.isArray(x))) {
      throw new Error(en
        ? 'JSON must be an array of objects, e.g. [{"name":"Coffee","price":12500}].'
        : 'JSON harus berupa array objek, mis. [{"nama":"Kopi","harga":12500}].');
    }
    if (arr.length > CAP_EXCEL_BARIS) {
      throw new Error(en
        ? `Too many rows (${arr.length.toLocaleString('en-US')}) — limit ${CAP_EXCEL_BARIS.toLocaleString('en-US')} rows.`
        : `Terlalu banyak baris (${arr.length.toLocaleString('id-ID')}) — batas ${CAP_EXCEL_BARIS.toLocaleString('id-ID')} baris.`);
    }
    const header: string[] = [];
    for (const o of arr as Record<string, unknown>[]) {
      for (const k of Object.keys(o)) {
        if (!header.includes(k)) header.push(k);
      }
    }
    if (header.length > CAP_EXCEL_KOLOM) {
      throw new Error(en
        ? `Too many columns (${header.length}) — limit ${CAP_EXCEL_KOLOM} columns.`
        : `Terlalu banyak kolom (${header.length}) — batas ${CAP_EXCEL_KOLOM} kolom.`);
    }
    const baris = (arr as Record<string, unknown>[]).map((o) =>
      header.map((k) => {
        const v = o[k];
        if (v === null || v === undefined) return null;
        if (typeof v === 'number' || typeof v === 'boolean'
          || typeof v === 'string') return v;
        return JSON.stringify(v);
      }));
    return { header, baris };
  }
  const csv = parseCsv(t);
  if (csv.length < 2) {
    throw new Error(en
      ? 'CSV needs a header row + at least one data row, or paste a JSON array of objects.'
      : 'CSV butuh baris header + minimal satu baris data, atau tempel JSON array objek.');
  }
  if (csv.length - 1 > CAP_EXCEL_BARIS) {
    throw new Error(en
      ? `Too many rows (${(csv.length - 1).toLocaleString('en-US')}) — limit ${CAP_EXCEL_BARIS.toLocaleString('en-US')} rows.`
      : `Terlalu banyak baris (${(csv.length - 1).toLocaleString('id-ID')}) — batas ${CAP_EXCEL_BARIS.toLocaleString('id-ID')} baris.`);
  }
  return { header: csv[0], baris: csv.slice(1) };
}

/** Contoh sheet Indonesia untuk keadaan kosong (2 sheet). */
export const CONTOH_SHEET: { sheet: string; data: SelExcel[][] }[] = [
  {
    sheet: 'Penjualan',
    data: [
      ['tanggal', 'produk', 'jumlah', 'harga_satuan', 'lunas'],
      [new Date(Date.UTC(2026, 11, 1)), 'Kopi Arabika 1kg', 12, 185000, true],
      [new Date(Date.UTC(2026, 11, 2)), 'Teh Melati 500g', 30, 42000, true],
      [new Date(Date.UTC(2026, 11, 3)), 'Gula Aren 1kg', 8, 38000, false],
      [new Date(Date.UTC(2026, 11, 4)), 'Kakao Bubuk 250g', 15, 67000, true],
    ],
  },
  {
    sheet: 'Stok',
    data: [
      ['produk', 'stok', 'gudang'],
      ['Kopi Arabika 1kg', 140, 'Jakarta'],
      ['Teh Melati 500g', 320, 'Bandung'],
    ],
  },
];

export const CONTOH_JSON_BALIK = JSON.stringify([
  { nama: 'Kopi Arabika 1kg', harga: 185000, stok: 140 },
  { nama: 'Teh Melati 500g', harga: 42000, stok: 320 },
], null, 2);

/** Nama berkas hasil dari nama sumber + akhiran. */
export function namaHasilExcel(
  namaSumber: string, sheet: string, ekstensi: string,
): string {
  const dasar = (namaSumber || 'excel')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\w-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'excel';
  const s = sheet.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '');
  return `${dasar}${s ? '-' + s : ''}.${ekstensi}`;
}
