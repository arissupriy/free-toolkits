// Kontrak bersama Kategori 6 (Arsip, File, Biner & CSV) — delta 06-12/06-14.
// Kode error TER-PIN lintas tool arsip: UI dan worker memakai string yang
// sama persis agar pesan ke pengguna konsisten dan dapat diuji.
export const FILE_ERROR_CODES = {
  OUTPUT_BUDGET_EXCEEDED: 'OUTPUT_BUDGET_EXCEEDED',
  UNSUPPORTED_FORMAT: 'UNSUPPORTED_FORMAT',
  CORRUPT_STREAM: 'CORRUPT_STREAM',
  ENTRY_REJECTED: 'ENTRY_REJECTED',
  ENCRYPTED_ENTRY: 'ENCRYPTED_ENTRY',
  TOO_MANY_ENTRIES: 'TOO_MANY_ENTRIES',
  CANCELLED: 'CANCELLED',
  INVALID_ARCHIVE: 'INVALID_ARCHIVE',
} as const;

export type FileErrorCode = (typeof FILE_ERROR_CODES)[keyof typeof FILE_ERROR_CODES];

/** Error berkode: pesan manusiawi + kode ter-pin untuk diuji & ditampilkan. */
export class CodedError extends Error {
  code: FileErrorCode;
  constructor(code: FileErrorCode, message: string) {
    super(message);
    this.name = 'CodedError';
    this.code = code;
  }
}

/** Sumber byte yang dapat diiris malas (Blob/File di browser; di Node: Blob). */
export interface ByteSource {
  size: number;
  slice(start: number, end: number): Promise<Uint8Array>;
}

export function blobByteSource(blob: Blob): ByteSource {
  return {
    size: blob.size,
    slice: (start, end) => blob.slice(start, end).arrayBuffer().then((b) => new Uint8Array(b)),
  };
}

export function bytesByteSource(bytes: Uint8Array): ByteSource {
  return {
    size: bytes.length,
    slice: (start, end) => Promise.resolve(bytes.subarray(start, end)),
  };
}

/** Satu entri arsip sebagaimana ditampilkan di daftar isi (ZIP & TAR bersama). */
export interface ArchiveEntryInfo {
  /** Nama entri terdekode (teks) — SELALU dirender sebagai teks, tak pernah HTML. */
  name: string;
  isDirectory: boolean;
  /** Ukuran terkompresi menurut header (data tak tepercaya — hanya tampilan). */
  compressedSize: number;
  /** Ukuran terdekompresi menurut header (data tak tepercaya — hanya tampilan). */
  uncompressedSize: number;
  /** Metode kompresi ZIP (0=Store, 8=Deflate) atau tipe entri TAR. */
  method: number;
  /** Jenis entri TAR: 'file' | 'dir' | 'symlink' | 'hardlink' | 'other'; ZIP: 'file' | 'dir'. */
  kind: 'file' | 'dir' | 'symlink' | 'hardlink' | 'other';
  /** Entri ZIP berflag enkripsi (bit 0 GPBF) — tidak didukung di v1 (delta 06-07). */
  encrypted: boolean;
  /** Nama file memakai flag EFS/UTF-8 (ZIP). false = encoding warisan, perlu pilihan pengguna. */
  utf8Name: boolean;
  /** Alasan penolakan ekstraksi (zip-slip dsb.); undefined = boleh diekstrak. */
  rejectedReason?: string;
  /** Entri sparse (TAR GNU/PAX) — dimaterialisasi penuh saat dibaca. */
  sparse?: boolean;
  /** Target symlink/hardlink (TAR) — ditampilkan sebagai fakta, TIDAK pernah diikuti. */
  linkName?: string;
  /** Mode izin Unix (TAR) untuk ditampilkan sebagai informasi. */
  mode?: number;
}

/** Opsi yang dapat ditimpa untuk pengujian (anggaran kecil) & penyetelan ambang lunak. */
export interface BudgetOverrides {
  maxEntries?: number;
  maxEntryBytes?: number;
  maxTotalBytes?: number;
}
