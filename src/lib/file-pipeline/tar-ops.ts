// Orkestrasi TAR untuk worker & UI: daftar isi, ekstrak terpilih dengan
// anggaran byte aktual, dan buat (.tar / .tar.gz). Symlink/hardlink TIDAK
// pernah diekstrak (hanya ditampilkan di daftar isi).
import { ByteBudget } from './budget.ts';
import { createGzipEncoder, gunzipProducer } from './gz.ts';
import { parseTar, producerFromByteSource, writeTar, type TarWriteEntry, type TarWriteFormat } from './tar.ts';
import { CodedError, FILE_ERROR_CODES, type ArchiveEntryInfo, type ByteSource } from './types.ts';

export interface TarExtractOptions {
  budget: ByteBudget;
  onEntryStart?: (entry: ArchiveEntryInfo, index: number) => void;
  onChunk?: (entry: ArchiveEntryInfo, index: number, chunk: Uint8Array) => void | Promise<void>;
  onEntryDone?: (entry: ArchiveEntryInfo, index: number, bytes: number) => void;
  onProgress?: (totalBytes: number) => void;
  shouldCancel?: () => boolean;
}

export interface TarExtractResult {
  extracted: Array<{ index: number; name: string; bytes: number }>;
  skipped: Array<{ index: number; name: string; code: string; reason: string }>;
  totalBytes: number;
}

/** Daftar isi TAR dari producer (dipakai untuk .tar maupun .tar.gz). */
export async function listTar(
  source: ByteSource,
  opts: { gzipped: boolean; maxEntries?: number },
): Promise<ArchiveEntryInfo[]> {
  const produce = opts.gzipped ? gunzipProducer(source) : producerFromByteSource(source);
  const entries: ArchiveEntryInfo[] = [];
  await parseTar(produce, async (entry) => {
    entries.push(entry);
    return null; // lewati data
  }, { maxEntries: opts.maxEntries });
  return entries;
}

/** Ekstrak entri file terpilih; anggaran dihitung dari byte materialisasi aktual. */
export async function extractTar(
  source: ByteSource,
  listing: ArchiveEntryInfo[],
  selected: ReadonlySet<number>,
  opts: TarExtractOptions & { gzipped: boolean },
): Promise<TarExtractResult> {
  const budget = opts.budget;
  const result: TarExtractResult = { extracted: [], skipped: [], totalBytes: 0 };
  const produce = opts.gzipped ? gunzipProducer(source) : producerFromByteSource(source);
  let index = -1;
  await parseTar(produce, async (entry) => {
    index += 1;
    const i = index;
    if (!selected.has(i) || entry.isDirectory) return null;
    if (entry.kind === 'symlink' || entry.kind === 'hardlink') {
      result.skipped.push({ index: i, name: entry.name, code: FILE_ERROR_CODES.ENTRY_REJECTED, reason: 'Symlink/hardlink tidak pernah diwujudkan saat ekstraksi' });
      return null;
    }
    if (entry.kind !== 'file') {
      result.skipped.push({ index: i, name: entry.name, code: FILE_ERROR_CODES.UNSUPPORTED_FORMAT, reason: `Tipe entri TAR "${entry.kind}" tidak diekstrak` });
      return null;
    }
    if (entry.rejectedReason) {
      result.skipped.push({ index: i, name: entry.name, code: FILE_ERROR_CODES.ENTRY_REJECTED, reason: entry.rejectedReason });
      return null;
    }
    budget.beginEntry();
    let entryBytes = 0;
    opts.onEntryStart?.(entry, i);
    return async (chunk: Uint8Array) => {
      budget.add(chunk.length); // byte AKTUAL hasil materialisasi
      entryBytes += chunk.length;
      result.totalBytes += chunk.length;
      opts.onProgress?.(result.totalBytes);
      await opts.onChunk?.(entry, i, chunk);
      if (entryBytes >= entry.uncompressedSize) {
        // selesai tepat di akhir data entri (stream berhenti memanggil)
        result.extracted.push({ index: i, name: entry.name, bytes: entryBytes });
        opts.onEntryDone?.(entry, i, entryBytes);
      }
    };
  }, { shouldCancel: opts.shouldCancel });
  // Entri berukuran 0 tidak memicu callback data — daftarkan di sini.
  for (const i of selected) {
    const e = listing[i];
    if (e && e.kind === 'file' && !e.rejectedReason && e.uncompressedSize === 0
      && !result.extracted.some((x) => x.index === i) && !result.skipped.some((x) => x.index === i)) {
      result.extracted.push({ index: i, name: e.name, bytes: 0 });
    }
  }
  return result;
}

export interface TarCreateInput {
  name: string;
  source: ByteSource;
  mtime?: Date;
}

/** Buat .tar (atau .tar.gz bila gzipped) secara streaming ke onChunk. */
export async function createTar(
  files: TarCreateInput[],
  opts: {
    format?: TarWriteFormat;
    gzipped: boolean;
    level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    onChunk: (chunk: Uint8Array) => void | Promise<void>;
    onProgress?: (bytesIn: number) => void;
    shouldCancel?: () => boolean;
  },
): Promise<{ bytesOut: number }> {
  let bytesOut = 0;
  const encoder = opts.gzipped ? createGzipEncoder(opts.level ?? 6) : null;
  const emit = async (chunk: Uint8Array) => {
    if (encoder) {
      for (const out of encoder.push(chunk)) { bytesOut += out.length; await opts.onChunk(out); }
    } else {
      bytesOut += chunk.length;
      await opts.onChunk(chunk);
    }
  };
  let totalIn = 0;
  const entries: TarWriteEntry[] = files.map((f) => ({
    name: f.name,
    size: f.source.size,
    mtime: f.mtime,
    type: 'file',
    writeData: async (sink) => {
      const CH = 4 * 1024 * 1024;
      for (let off = 0; off < f.source.size; off += CH) {
        if (opts.shouldCancel?.()) throw new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
        const chunk = await f.source.slice(off, Math.min(off + CH, f.source.size));
        totalIn += chunk.length;
        opts.onProgress?.(totalIn);
        await sink(chunk);
      }
    },
  }));
  await writeTar(entries, { format: opts.format, shouldCancel: opts.shouldCancel }, emit);
  if (encoder) {
    for (const out of encoder.end()) { bytesOut += out.length; await opts.onChunk(out); }
  }
  return { bytesOut };
}
