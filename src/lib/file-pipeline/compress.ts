// Perutean engine #87 (konsep §2 #87 — urutan mengikat):
//   (1) Compression Streams platform bila feature-detect lolos per format;
//   (2) modul Go Wasm comp-core untuk Brotli (bila platform absen), Zstd
//       (SELALU — platform tidak punya Zstd), gzip/deflate/zlib (bila
//       platform absen total).
// Jebakan 1: enum WHATWG Compression hanya {brotli, deflate, deflate-raw,
// gzip}. Nama "br" SALAH dan "zstd" TIDAK ADA — keduanya tidak pernah
// dicoba ke CompressionStream/DecompressionStream di sini.
import { ByteBudget, ARCHIVE_LIMITS } from './budget.ts';
import { CodedError, FILE_ERROR_CODES } from './types.ts';

export type CompFormat = 'gzip' | 'deflate' | 'zlib' | 'brotli' | 'zstd';
export type EngineRoute = 'platform' | 'wasm';

export const COMP_FORMATS: CompFormat[] = ['gzip', 'brotli', 'zstd', 'deflate', 'zlib'];

/** Pemetaan format tool -> nama Compression Streams (WHATWG). zstd: null. */
const PLATFORM_NAME: Record<CompFormat, string | null> = {
  gzip: 'gzip',
  deflate: 'deflate-raw',
  zlib: 'deflate', // 'deflate' pada WHATWG = format zlib (RFC 1950)
  brotli: 'brotli',
  zstd: null, // TIDAK PERNAH dicoba — Jebakan 1
};

const supportCache = new Map<string, boolean>();

/** Feature-detect jujur: konstruktor dilempar untuk format tak dikenal. */
export function platformSupports(format: CompFormat): boolean {
  const name = PLATFORM_NAME[format];
  if (!name) return false;
  const g = globalThis as { CompressionStream?: unknown; DecompressionStream?: unknown };
  if (typeof g.CompressionStream !== 'function' || typeof g.DecompressionStream !== 'function') return false;
  let ok = supportCache.get(name);
  if (ok === undefined) {
    try {
      new CompressionStream(name as never);
      new DecompressionStream(name as never);
      ok = true;
    } catch {
      ok = false;
    }
    supportCache.set(name, ok);
  }
  return ok;
}

/** Jalur yang BENAR-BENAR akan dipakai untuk format ini di browser ini. */
export function routeFor(format: CompFormat): EngineRoute {
  return platformSupports(format) ? 'platform' : 'wasm';
}

export interface StreamCallbacks {
  onProgress?: (inBytes: number, outBytes: number) => void;
  onChunk: (chunk: Uint8Array) => void | Promise<void>;
  /** Dipanggil sekali saat rasio keluaran:masukan aktual melewati 100:1. */
  onRatioWarning?: () => void;
}

/** Anggaran dekompresi #87: maks total keluaran per operasi (delta 06-12). */
export function decompressBudget(): ByteBudget {
  return new ByteBudget({
    maxEntryBytes: ARCHIVE_LIMITS.MAX_TOTAL_BYTES,
    maxTotalBytes: ARCHIVE_LIMITS.MAX_TOTAL_BYTES,
  });
}

async function pump(
  stream: ReadableStream<Uint8Array>,
  opts: {
    getInBytes: () => number;
    /** Total masukan untuk uji rasio (ukuran file terkompresi); 0 = nonaktif. */
    ratioInputTotal: number;
    budget: ByteBudget | null;
    signal?: AbortSignal;
  },
  cb: StreamCallbacks,
): Promise<{ inBytes: number; outBytes: number }> {
  const reader = stream.getReader();
  let outBytes = 0;
  let warned = false;
  try {
    for (;;) {
      if (opts.signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.length) continue;
      if (opts.budget) opts.budget.add(value.length); // byte AKTUAL — melempar OUTPUT_BUDGET_EXCEEDED
      outBytes += value.length;
      if (opts.budget && !warned && opts.ratioInputTotal > 0 && outBytes > ARCHIVE_LIMITS.RATIO_WARN * opts.ratioInputTotal) {
        warned = true;
        cb.onRatioWarning?.();
      }
      await cb.onChunk(value);
      cb.onProgress?.(opts.getInBytes(), outBytes);
    }
  } finally {
    reader.releaseLock();
  }
  return { inBytes: opts.getInBytes(), outBytes };
}

/** Bungkus stream sumber dengan penghitung byte masukan (untuk progres). */
function counted(source: ReadableStream<Uint8Array>, counter: { n: number }): ReadableStream<Uint8Array> {
  return source.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      counter.n += chunk.length;
      controller.enqueue(chunk);
    },
  }));
}

/** Kompresi via Compression Streams (hanya dipanggil bila routeFor = platform). */
export async function platformCompress(blob: Blob, format: CompFormat, cb: StreamCallbacks, signal?: AbortSignal): Promise<{ inBytes: number; outBytes: number }> {
  const name = PLATFORM_NAME[format];
  if (!name || !platformSupports(format)) {
    throw new CodedError(FILE_ERROR_CODES.UNSUPPORTED_FORMAT, `Browser ini tidak menyediakan Compression Streams untuk ${format}.`);
  }
  const counter = { n: 0 };
  const stream = counted(blob.stream() as ReadableStream<Uint8Array>, counter)
    .pipeThrough(new CompressionStream(name as never)) as ReadableStream<Uint8Array>;
  return pump(stream, { getInBytes: () => counter.n, ratioInputTotal: 0, budget: null, signal }, cb);
}

/** Dekompresi via Compression Streams + anggaran byte aktual (delta 06-12). */
export async function platformDecompress(blob: Blob, format: CompFormat, cb: StreamCallbacks, signal?: AbortSignal): Promise<{ inBytes: number; outBytes: number }> {
  const name = PLATFORM_NAME[format];
  if (!name || !platformSupports(format)) {
    throw new CodedError(FILE_ERROR_CODES.UNSUPPORTED_FORMAT, `Browser ini tidak menyediakan Decompression Streams untuk ${format}.`);
  }
  const budget = decompressBudget();
  budget.beginEntry();
  const counter = { n: 0 };
  let stream: ReadableStream<Uint8Array>;
  try {
    stream = counted(blob.stream() as ReadableStream<Uint8Array>, counter)
      .pipeThrough(new DecompressionStream(name as never)) as ReadableStream<Uint8Array>;
  } catch (e) {
    throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Stream ${format} tidak dapat dibuka: ${e instanceof Error ? e.message : String(e)}`);
  }
  try {
    return await pump(stream, { getInBytes: () => counter.n, ratioInputTotal: blob.size, budget, signal }, cb);
  } catch (e) {
    if (e instanceof CodedError) throw e;
    // DecompressionStream melempar TypeError untuk stream rusak/terpotong.
    throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Stream ${format} rusak atau terpotong: ${e instanceof Error ? e.message : String(e)}`);
  }
}

// --- Deteksi format untuk dekompresi (ekstensi + magic bytes) ---

const EXT_TO_FORMAT: Array<[RegExp, CompFormat]> = [
  [/\.(gz|gzip)$/i, 'gzip'],
  [/\.br$/i, 'brotli'],
  [/\.zst$/i, 'zstd'],
  [/\.(zlib)$/i, 'zlib'],
  [/\.zz$/i, 'zlib'],
  [/\.(deflate|def)$/i, 'deflate'],
];

export function formatFromExtension(name: string): CompFormat | null {
  for (const [re, f] of EXT_TO_FORMAT) if (re.test(name)) return f;
  return null;
}

/**
 * Deteksi dari magic bytes. gzip & zstd punya magic; zlib dikenali dari
 * header CMF/FLG (CM=8 + cek modulo 31); Brotli dan DEFLATE mentah TIDAK
 * punya magic — fungsi ini mengembalikan null untuk keduanya secara
 * jujur (UI meminta pilihan manual/ekstensi).
 */
export function formatFromMagic(head: Uint8Array): CompFormat | null {
  if (head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b) return 'gzip';
  if (head.length >= 4 && head[0] === 0x28 && head[1] === 0xb5 && head[2] === 0x2f && head[3] === 0xfd) return 'zstd';
  // Frame skippable zstd: magic little-endian 0x184D2A50..0x184D2A5F.
  if (head.length >= 4 && head[0] >= 0x50 && head[0] <= 0x5f && head[1] === 0x2a && head[2] === 0x4d && head[3] === 0x18) return 'zstd';
  if (head.length >= 2 && (head[0] & 0x0f) === 8 && ((head[0] << 8) + head[1]) % 31 === 0) return 'zlib';
  return null;
}

export interface FormatDetection {
  magic: CompFormat | null;
  extension: CompFormat | null;
  /** Format efektif: magic menang atas ekstensi; null = tidak diketahui. */
  effective: CompFormat | null;
  mismatch: boolean;
}

export function detectFormat(name: string, head: Uint8Array): FormatDetection {
  const magic = formatFromMagic(head);
  const extension = formatFromExtension(name);
  return {
    magic,
    extension,
    effective: magic ?? extension,
    mismatch: magic !== null && extension !== null && magic !== extension,
  };
}

/** Ekstensi keluaran per format. */
export function compExtension(format: CompFormat): string {
  switch (format) {
    case 'gzip': return '.gz';
    case 'brotli': return '.br';
    case 'zstd': return '.zst';
    case 'zlib': return '.zlib';
    case 'deflate': return '.deflate';
  }
}

/** Buang ekstensi kompresi yang dikenal dari nama file (untuk nama hasil dekompresi). */
export function stripCompExtension(name: string): string {
  for (const [re] of EXT_TO_FORMAT) {
    if (re.test(name)) return name.replace(re, '');
  }
  return name;
}
