// Protokol pesan csv-worker (ARC-4). Semua pekerjaan parse/filter/
// sortir/dedupe/gabung berjalan di Worker; utas utama hanya memegang
// jendela baris + potongan teks keluaran.
import type { CsvEncoding } from './encoding.ts';
import type { CsvFilter, CsvParseErrorInfo } from './model.ts';
import type { DedupeOptions } from './dedupe.ts';

export interface CsvFileParseOptions {
  /** '' = auto-deteksi. */
  delimiter: string;
  encoding: CsvEncoding;
  hasHeader: boolean;
  budgetChars?: number;
  previewKeepRows?: number;
}

export interface CsvParsedMeta {
  delimiter: string;
  encoding: CsvEncoding;
  columns: string[];
  colCount: number;
  totalRows: number;
  storedRows: number;
  preview: boolean;
  errors: CsvParseErrorInfo[];
  errorCount: number;
  elapsedMs: number;
}

export interface CsvSchemaInfo {
  delimiter: string;
  columns: string[];
  /** Hingga 5 baris contoh pertama (data, tanpa header). */
  sampleRows: string[][];
  totalRows: number;
  elapsedMs: number;
}

export type CsvWorkerRequest =
  | { id: number; type: 'parse'; file: File; opts: CsvFileParseOptions }
  | { id: number; type: 'window'; start: number; count: number }
  | { id: number; type: 'view'; search: string; filters: CsvFilter[]; sort: { col: number; dir: 1 | -1 } | null }
  | { id: number; type: 'stats'; col: number }
  | { id: number; type: 'export-view'; delimiter: string }
  | { id: number; type: 'schema'; file: File; opts: { delimiter: string; encoding: CsvEncoding; hasHeader: boolean; countAll: boolean } }
  | {
      id: number; type: 'process-columns'; file: File;
      opts: {
        delimiter: string; encoding: CsvEncoding; hasHeader: boolean;
        outColumns: number[]; outHeader: string[];
        keyCols: number[]; dedupe: DedupeOptions | null;
        outDelimiter: string; previewOnly: boolean;
      };
    }
  | {
      id: number; type: 'process-merge';
      files: File[];
      perFile: Array<{ delimiter: string; encoding: CsvEncoding }>;
      maps: number[][]; outHeader: string[]; sourceFileCol: boolean;
      outDelimiter: string; previewOnly: boolean;
    }
  | { id: number; type: 'cancel' };

export type CsvWorkerResponse =
  | { id: number; type: 'progress'; rowsRead: number; chunksDone: number; chunksTotal: number; label?: string }
  | { id: number; type: 'parsed'; meta: CsvParsedMeta }
  | { id: number; type: 'window'; rows: string[][]; start: number; total: number }
  | { id: number; type: 'view'; total: number; regexError?: string }
  | { id: number; type: 'stats'; empty: number; total: number; top: Array<{ value: string; count: number }> }
  | { id: number; type: 'out-chunk'; text: string }
  | { id: number; type: 'schema'; info: CsvSchemaInfo }
  | { id: number; type: 'process-done'; stats: Record<string, number>; previewRows: string[][]; notes: string[] }
  | { id: number; type: 'cancelled' }
  | { id: number; type: 'error'; message: string };
