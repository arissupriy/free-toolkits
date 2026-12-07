// Anggaran byte bersama (delta 06-12, konsep §1.B.4): dihitung dari byte
// AKTUAL yang mengalir saat streaming — field ukuran di header arsip adalah
// data yang dikendalikan penyerang dan TIDAK PERNAH dipercaya di sini.
import { CodedError, FILE_ERROR_CODES, type BudgetOverrides } from './types.ts';

export const ARCHIVE_LIMITS = {
  MAX_ENTRIES: 5000,
  MAX_ENTRY_BYTES: 1024 * 1024 * 1024, // 1 GiB per entri
  MAX_TOTAL_BYTES: 2 * 1024 * 1024 * 1024, // 2 GiB per operasi
  RATIO_WARN: 100, // rasio agregat >100:1 -> peringatan keras (bukan blokir)
} as const;

/**
 * Penghitung anggaran satu operasi bongkar/dekompresi. Pemakaian:
 * beginEntry() di awal entri, add(n) untuk SETIAP chunk byte aktual yang
 * diproduksi; pelanggaran melempar CodedError OUTPUT_BUDGET_EXCEEDED.
 */
export class ByteBudget {
  readonly maxEntries: number;
  readonly maxEntryBytes: number;
  readonly maxTotalBytes: number;
  entryCount = 0;
  entryBytes = 0;
  totalBytes = 0;
  compressedBytes = 0;

  constructor(overrides: BudgetOverrides = {}) {
    this.maxEntries = overrides.maxEntries ?? ARCHIVE_LIMITS.MAX_ENTRIES;
    this.maxEntryBytes = overrides.maxEntryBytes ?? ARCHIVE_LIMITS.MAX_ENTRY_BYTES;
    this.maxTotalBytes = overrides.maxTotalBytes ?? ARCHIVE_LIMITS.MAX_TOTAL_BYTES;
  }

  /** Daftarkan satu entri yang akan diproses; melempar bila melewati batas entri. */
  beginEntry(): void {
    this.entryCount += 1;
    this.entryBytes = 0;
    if (this.entryCount > this.maxEntries) {
      throw new CodedError(
        FILE_ERROR_CODES.TOO_MANY_ENTRIES,
        `Arsip berisi lebih dari ${this.maxEntries.toLocaleString('id-ID')} entri — melewati batas tool.`,
      );
    }
  }

  /** Tambahkan byte terkompresi yang dikonsumsi (untuk rasio agregat). */
  addCompressed(n: number): void {
    this.compressedBytes += n;
  }

  /** Tambahkan byte AKTUAL yang diproduksi; melempar bila anggaran jebol. */
  add(n: number): void {
    this.entryBytes += n;
    this.totalBytes += n;
    if (this.entryBytes > this.maxEntryBytes) {
      throw new CodedError(
        FILE_ERROR_CODES.OUTPUT_BUDGET_EXCEEDED,
        `Satu entri mengembang melewati batas ${(this.maxEntryBytes / (1024 * 1024)).toLocaleString('id-ID')} MB per entri — proses dihentikan demi keamanan (kemungkinan zip bomb).`,
      );
    }
    if (this.totalBytes > this.maxTotalBytes) {
      throw new CodedError(
        FILE_ERROR_CODES.OUTPUT_BUDGET_EXCEEDED,
        `Total hasil mengembang melewati batas ${(this.maxTotalBytes / (1024 * 1024)).toLocaleString('id-ID')} MB per operasi — proses dihentikan demi keamanan (kemungkinan zip bomb).`,
      );
    }
  }

  /** Rasio agregat aktual sejauh ini (untuk peringatan >100:1). */
  get ratio(): number {
    if (this.compressedBytes <= 0) return 0;
    return this.totalBytes / this.compressedBytes;
  }

  get ratioWarning(): boolean {
    return this.compressedBytes > 0 && this.ratio > ARCHIVE_LIMITS.RATIO_WARN;
  }
}
