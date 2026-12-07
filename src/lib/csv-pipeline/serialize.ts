// Konfigurasi parse Papa bersama + serialisasi keluaran tersanitasi.
// Dipakai csv-worker.ts DAN tests/csv-tools.test.mjs agar jalur uji
// adalah jalur produksi yang sama.
import Papa from 'papaparse';
import { sanitizeRow } from './sanitize.ts';
import type { CsvEncoding } from './encoding.ts';

export const PARSE_CHUNK_SIZE = 1024 * 1024; // 1 MB teks per chunk

export interface CsvParseOptions {
  /** '' = auto-deteksi Papa (guessDelimiter pada chunk pertama). */
  delimiter: string;
  encoding: CsvEncoding;
  /** Diabaikan — dipertahankan untuk kompatibilitas pemanggil lama. */
  header?: boolean;
}

/** Konfigurasi Papa untuk parse streaming file di Worker.
 *  header:false selalu — baris pertama ditangani model agar header
 *  on/off adalah keputusan tampilan, bukan parse ulang. */
export function buildParseConfig(opts: CsvParseOptions): Papa.PapaConfig {
  return {
    delimiter: opts.delimiter,
    encoding: opts.encoding,
    header: false,
    dynamicTyping: false, // data tampil apa adanya (Jebakan 10)
    skipEmptyLines: true,
    chunkSize: PARSE_CHUNK_SIZE,
  };
}

export interface SerializeOptions {
  delimiter: string;
  /** Sertakan baris header pada chunk ini (hanya chunk pertama). */
  withHeader?: boolean;
  header?: string[];
}

/**
 * Serialisasi satu chunk baris menjadi teks CSV keluaran.
 * SETIAP sel melewati sanitasi formula (sanitize.ts) — termasuk baris
 * header. Papa.unparse dipanggil TANPA escapeFormulae: lapisan
 * sanitasi situs menutup varian yang lolos dari regex Papa (full-
 * width, run whitespace, numerik sah) — lihat sanitize.ts.
 */
export function serializeChunk(rows: string[][], opts: SerializeOptions): string {
  const parts: string[] = [];
  if (opts.withHeader && opts.header) {
    parts.push(Papa.unparse([sanitizeRow(opts.header)], { delimiter: opts.delimiter, header: false, newline: '\r\n' }));
  }
  if (rows.length) {
    parts.push(Papa.unparse(rows.map((r) => sanitizeRow(r)), { delimiter: opts.delimiter, header: false, newline: '\r\n' }));
  }
  return parts.length ? parts.join('\r\n') + '\r\n' : '';
}
