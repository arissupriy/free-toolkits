// Kontrak protokol PDF (spec kategori 2 §5A, disesuaikan ke pola repo).
export type PdfToolAction =
  | 'merge'
  | 'split'
  | 'optimize'
  | 'rotate-reorder'
  | 'delete-pages'
  | 'images-to-pdf'
  | 'watermark'
  | 'page-numbers'
  | 'encrypt'
  | 'decrypt'
  | 'metadata-read'
  | 'metadata-write'
  | 'extract-images';

export type PdfErrorCode =
  | 'INVALID_PDF'
  | 'PASSWORD_REQUIRED'
  | 'WRONG_PASSWORD'
  | 'PAGE_RANGE_INVALID'
  | 'ALL_PAGES_DELETED'
  | 'NOT_ENCRYPTED'
  | 'CANCELLED'
  | 'INTERNAL_ERROR';

export interface PdfFileInput {
  name: string;
  mimeType: string;
  buffer: ArrayBuffer;
}

export interface PdfOutput {
  filename: string;
  mimeType: string;
  buffer: ArrayBuffer;
  meta?: Record<string, unknown>;
}

export interface PdfJobRequest {
  jobId: string;
  action: PdfToolAction;
  files: PdfFileInput[];
  options: Record<string, unknown>;
  password?: string;
}

export type PdfJobResponse =
  | { jobId: string; type: 'PROGRESS'; percent: number; stage: string }
  | { jobId: string; type: 'DONE'; outputs: PdfOutput[]; meta?: Record<string, unknown> }
  | { jobId: string; type: 'ERROR'; code: PdfErrorCode; message: string };

/** Error berkode dari pipeline PDF — UI bereaksi pada .code (spec §5B.2). */
export class PdfJobError extends Error {
  code: PdfErrorCode;
  constructor(code: PdfErrorCode, message: string) {
    super(message);
    this.name = 'PdfJobError';
    this.code = code;
  }
}

/** Framing banyak payload menjadi satu buffer: rangkaian [uint32 LE panjang][bytes]. */
export function framePayloads(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += 4 + p.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let off = 0;
  for (const p of parts) {
    view.setUint32(off, p.length, true); off += 4;
    out.set(p, off); off += p.length;
  }
  return out;
}

/** Kebalikan framePayloads. Buffer tak berbingkai dikembalikan sebagai satu bagian. */
export function splitFramed(buffer: ArrayBuffer): Uint8Array[] {
  const bytes = new Uint8Array(buffer);
  const parts: Uint8Array[] = [];
  const view = new DataView(buffer);
  let off = 0;
  while (off + 4 <= bytes.length) {
    const n = view.getUint32(off, true);
    if (n < 0 || off + 4 + n > bytes.length) return [bytes];
    parts.push(bytes.slice(off + 4, off + 4 + n));
    off += 4 + n;
  }
  if (off !== bytes.length || parts.length === 0) return [bytes];
  return parts;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

/**
 * Validasi magic bytes PDF (spec §4B.1): header %PDF- boleh didahului junk
 * bytes, jadi pindai 1024 byte pertama.
 */
export function isPdfBytes(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length - PDF_MAGIC.length, 1024);
  for (let i = 0; i <= limit; i++) {
    if (PDF_MAGIC.every((b, j) => bytes[i + j] === b)) return true;
  }
  return false;
}

export async function isPdfFile(file: File | Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 1024 + PDF_MAGIC.length).arrayBuffer());
  return isPdfBytes(head);
}

/** Ambang peringatan ukuran UI (spec §4B.1): peringatan di atas 50 MB. */
export const LARGE_FILE_BYTES = 50 * 1024 * 1024;

export function totalSizeWarning(files: Array<{ size: number }>): string | null {
  const total = files.reduce((a, f) => a + f.size, 0);
  if (total <= LARGE_FILE_BYTES) return null;
  return `Total ukuran ${(total / 1024 / 1024).toFixed(0)} MB melebihi 50 MB — pemrosesan bisa lambat atau kehabisan memori di perangkat terbatas.`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}
