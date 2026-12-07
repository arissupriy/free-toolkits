// Inti ZIP (fflate 0.8.4, API dibaca dari lib/index.d.ts paket terpasang):
// pembuatan streaming (Zip + ZipDeflate/ZipPassThrough — ZIP64 tulis
// otomatis sejak 0.8.4) dan pembongkaran streaming (Unzip + UnzipInflate)
// dengan anggaran byte AKTUAL per chunk (bukan header) dan pembatalan
// kooperatif antar chunk. Berjalan di archive-worker dan diuji di Node.
import { Unzip, UnzipInflate, Zip, ZipDeflate, ZipPassThrough, type UnzipFile } from 'fflate';
import { ByteBudget } from './budget.ts';
import { CodedError, FILE_ERROR_CODES, type ByteSource } from './types.ts';
import { decodeZipName, type ZipListingEntry } from './zip-listing.ts';

const CHUNK = 4 * 1024 * 1024;

export interface ZipCreateInput {
  name: string;
  source: ByteSource;
  mtime?: Date;
}

export interface ZipCreateOptions {
  /** 0 = Store (tanpa kompresi); 1..9 = level DEFLATE. */
  level: number;
  onChunk: (chunk: Uint8Array) => void | Promise<void>;
  onProgress?: (fileIndex: number, bytesIn: number, totalIn: number) => void;
  shouldCancel?: () => boolean;
}

function checkCancel(shouldCancel?: () => boolean): void {
  if (shouldCancel?.()) {
    throw new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
  }
}

/** Buat arsip ZIP secara streaming; chunk hasil dikirim ke onChunk berurutan. */
export async function createZip(files: ZipCreateInput[], opts: ZipCreateOptions): Promise<{ bytesOut: number }> {
  let bytesOut = 0;
  let streamError: Error | null = null;
  const pending: Array<Promise<void>> = [];
  const zip = new Zip((err, data, final) => {
    if (err) { streamError = err; return; }
    if (data && data.length) {
      bytesOut += data.length;
      pending.push(Promise.resolve(opts.onChunk(data)));
    }
    void final;
  });
  let totalIn = 0;
  for (let fi = 0; fi < files.length; fi++) {
    checkCancel(opts.shouldCancel);
    const file = files[fi];
    const stream = opts.level === 0
      ? new ZipPassThrough(file.name)
      : new ZipDeflate(file.name, { level: opts.level as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 });
    if (file.mtime) stream.mtime = file.mtime;
    zip.add(stream);
    if (file.source.size === 0) {
      stream.push(new Uint8Array(0), true);
    } else {
      for (let off = 0; off < file.source.size; off += CHUNK) {
        checkCancel(opts.shouldCancel);
        const chunk = await file.source.slice(off, Math.min(off + CHUNK, file.source.size));
        totalIn += chunk.length;
        stream.push(chunk, off + CHUNK >= file.source.size);
        opts.onProgress?.(fi, totalIn, 0);
        if (streamError) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Gagal membuat ZIP: ${streamError.message}`);
      }
    }
  }
  zip.end();
  await Promise.all(pending);
  if (streamError) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Gagal membuat ZIP: ${streamError.message}`);
  return { bytesOut };
}

export interface ZipExtractOptions {
  budget: ByteBudget;
  legacyEncoding?: string;
  onEntryStart?: (entry: ZipListingEntry, index: number) => void;
  onChunk?: (entry: ZipListingEntry, index: number, chunk: Uint8Array) => void | Promise<void>;
  onEntryDone?: (entry: ZipListingEntry, index: number, bytes: number) => void;
  onProgress?: (totalBytes: number) => void;
  shouldCancel?: () => boolean;
}

export interface ZipExtractResult {
  extracted: Array<{ index: number; name: string; bytes: number }>;
  skipped: Array<{ index: number; name: string; code: string; reason: string }>;
  totalBytes: number;
}

/**
 * Bongkar entri terpilih (indeks listing) secara streaming. Entri
 * terenkripsi / tertolak traversal TIDAK pernah dimulai (start() tidak
 * dipanggil) — datanya dilewati. Anggaran dihitung dari byte aktual yang
 * keluar dari inflater per chunk.
 */
export async function extractZip(
  source: ByteSource,
  listing: ZipListingEntry[],
  selected: ReadonlySet<number>,
  opts: ZipExtractOptions,
): Promise<ZipExtractResult> {
  const budget = opts.budget;
  const result: ZipExtractResult = { extracted: [], skipped: [], totalBytes: 0 };
  // Antrian indeks listing per nama (nama bisa ganda di arsip liar).
  const byName = new Map<string, number[]>();
  listing.forEach((entry, i) => {
    const q = byName.get(entry.name) ?? [];
    q.push(i);
    byName.set(entry.name, q);
  });

  let fatal: Error | null = null;
  const entryErrors = new Map<number, CodedError>();

  const unzip = new Unzip((file: UnzipFile) => {
    const queue = byName.get(file.name);
    const index = queue && queue.length ? queue.shift()! : -1;
    if (index < 0) return; // entri tak dikenal dari header lokal — lewati
    const entry = listing[index];
    if (!selected.has(index) || entry.isDirectory) return;
    if (entry.encrypted) {
      result.skipped.push({ index, name: entry.name, code: FILE_ERROR_CODES.ENCRYPTED_ENTRY, reason: 'Entri terenkripsi — tidak didukung di v1' });
      return;
    }
    if (entry.rejectedReason) {
      result.skipped.push({ index, name: entry.name, code: FILE_ERROR_CODES.ENTRY_REJECTED, reason: entry.rejectedReason });
      return;
    }
    try {
      budget.beginEntry();
    } catch (e) {
      fatal = e as Error;
      return;
    }
    let entryBytes = 0;
    opts.onEntryStart?.(entry, index);
    file.ondata = (err, chunk, final) => {
      if (fatal) return;
      // Cancel kooperatif juga dicek per chunk keluaran: untuk arsip kecil
      // yang termuat dalam satu irisan umpan, loop umpan tidak pernah
      // berkesempatan mengamati pembatalan di tengah entri besar.
      if (opts.shouldCancel?.()) {
        fatal = new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
        try { file.terminate(); } catch { /* abaikan */ }
        return;
      }
      if (err) {
        const msg = err.message || 'stream rusak';
        entryErrors.set(index, new CodedError(
          msg.includes('unknown compression')
            ? FILE_ERROR_CODES.UNSUPPORTED_FORMAT
            : FILE_ERROR_CODES.CORRUPT_STREAM,
          `Entri "${entry.name}": ${msg}`,
        ));
        return;
      }
      if (chunk && chunk.length) {
        try {
          budget.add(chunk.length); // byte AKTUAL — bukan header
        } catch (e) {
          fatal = e as Error;
          try { file.terminate(); } catch { /* abaikan */ }
          return;
        }
        entryBytes += chunk.length;
        result.totalBytes += chunk.length;
        opts.onProgress?.(result.totalBytes);
        const r = opts.onChunk?.(entry, index, chunk);
        if (r instanceof Promise) r.catch((e: Error) => { fatal = e; });
      }
      if (final) {
        if (!entryErrors.has(index)) {
          result.extracted.push({ index, name: entry.name, bytes: entryBytes });
          opts.onEntryDone?.(entry, index, entryBytes);
        }
      }
    };
    file.start();
  });
  unzip.register(UnzipInflate);
  unzip.filenameDecoder = (bytes: Uint8Array) => decodeZipName(bytes, false, opts.legacyEncoding ?? 'windows-1252');

  for (let off = 0; off < source.size; off += CHUNK) {
    checkCancel(opts.shouldCancel);
    if (fatal) break;
    const chunk = await source.slice(off, Math.min(off + CHUNK, source.size));
    budget.addCompressed(chunk.length);
    try {
      unzip.push(chunk, off + CHUNK >= source.size);
    } catch (e) {
      if (!fatal) fatal = e as Error;
      break;
    }
    if (fatal) break;
  }
  if (fatal) throw fatal;
  const firstEntryError = [...entryErrors.values()][0];
  if (firstEntryError && result.extracted.length === 0 && result.skipped.length === 0) throw firstEntryError;
  for (const [index, err] of entryErrors) {
    result.skipped.push({ index, name: listing[index].name, code: err.code, reason: err.message });
  }
  return result;
}

/**
 * Ekstrak entri terpilih lalu kemas ulang menjadi SATU ZIP (Store) yang
 * di-streaming ke onChunk — jalur "Ekstrak semua" tanpa memuat hasil utuh.
 */
export async function extractZipToZip(
  source: ByteSource,
  listing: ZipListingEntry[],
  selected: ReadonlySet<number>,
  opts: ZipExtractOptions & { onChunk: (chunk: Uint8Array) => void | Promise<void> },
): Promise<ZipExtractResult> {
  let zipError: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) { zipError = err; return; }
    if (data && data.length) void opts.onChunk(data);
  });
  let current: ZipPassThrough | null = null;
  const res = await extractZip(source, listing, selected, {
    ...opts,
    onEntryStart: (entry, index) => {
      current = new ZipPassThrough(entry.name);
      zip.add(current);
      opts.onEntryStart?.(entry, index);
    },
    onChunk: (_entry, _index, chunk) => {
      current?.push(chunk, false);
    },
    onEntryDone: (entry, index, bytes) => {
      current?.push(new Uint8Array(0), true);
      current = null;
      opts.onEntryDone?.(entry, index, bytes);
    },
  });
  zip.end();
  if (zipError) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Gagal mengemas ulang ZIP: ${zipError.message}`);
  return res;
}
