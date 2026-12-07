/// <reference lib="webworker" />
// Archive Worker (Kategori 6, delta 06-14): fflate async buat/bongkar ZIP
// streaming + parser/penulis TAR sendiri + lapisan .gz. Semua operasi
// panjang melaporkan progres per chunk dan dapat dibatalkan (flag
// kooperatif antar chunk; terminate+respawn adalah fallback keras client).
// File pengguna tidak pernah disimpan/di-log di sini — hanya diproses.
import { ByteBudget } from '../lib/file-pipeline/budget';
import { createTar, extractTar, listTar } from '../lib/file-pipeline/tar-ops';
import { CodedError, blobByteSource, type ArchiveEntryInfo } from '../lib/file-pipeline/types';
import { createZip, extractZip, extractZipToZip } from '../lib/file-pipeline/zip-core';
import { listZipEntries, type ZipListingEntry } from '../lib/file-pipeline/zip-listing';

interface JobMessage {
  id: number;
  op: string;
  payload: Record<string, unknown>;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<JobMessage | { type: 'cancel' }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

let cancelFlag = false;

function post(msg: Record<string, unknown>, transfer?: Transferable[]): void {
  scope.postMessage(msg, transfer);
}

/** Salin chunk ke buffer milik sendiri lalu transfer (chunk sumber bisa berupa view). */
function sendChunk(id: number, type: string, chunk: Uint8Array, index?: number): void {
  const copy = new Uint8Array(chunk);
  const msg: Record<string, unknown> = { id, type, data: copy.buffer as ArrayBuffer };
  if (index !== undefined) msg.index = index;
  post(msg, [copy.buffer as ArrayBuffer]);
}

function errPayload(e: unknown): { code: string; message: string } {
  if (e instanceof CodedError) return { code: e.code, message: e.message };
  return { code: 'CORRUPT_STREAM', message: e instanceof Error ? e.message : 'Kesalahan tak dikenal di worker arsip.' };
}

interface FilePayload { name: string; blob: Blob; mtime?: number }

function toInputs(files: FilePayload[]) {
  return files.map((f) => ({
    name: f.name,
    source: blobByteSource(f.blob),
    mtime: f.mtime ? new Date(f.mtime) : undefined,
  }));
}

async function run(msg: JobMessage): Promise<void> {
  const { id, op, payload } = msg;
  cancelFlag = false;
  const shouldCancel = () => cancelFlag;
  try {
    if (op === 'zip-list') {
      const entries = await listZipEntries(blobByteSource(payload.blob as Blob), {
        legacyEncoding: (payload.encoding as string) || undefined,
      });
      post({ id, type: 'done', result: entries });
      return;
    }
    if (op === 'zip-create') {
      const files = toInputs(payload.files as FilePayload[]);
      const total = files.reduce((a, f) => a + f.source.size, 0);
      let seen = 0;
      const res = await createZip(files, {
        level: (payload.level as number) ?? 6,
        shouldCancel,
        onProgress: (_fi, bytesIn) => { seen = bytesIn; post({ id, type: 'progress', processed: seen, total }); },
        onChunk: (chunk) => sendChunk(id, 'chunk', chunk),
      });
      post({ id, type: 'done', result: res });
      return;
    }
    if (op === 'zip-extract' || op === 'zip-extract-bundle') {
      const listing = payload.listing as ZipListingEntry[];
      const selected = new Set<number>(payload.selected as number[]);
      const budget = new ByteBudget();
      const callbacks = {
        budget,
        legacyEncoding: (payload.encoding as string) || undefined,
        shouldCancel,
        onProgress: (totalBytes: number) => post({ id, type: 'progress', processed: totalBytes }),
        onEntryStart: (entry: ZipListingEntry, index: number) => post({ id, type: 'entry-start', index, name: entry.name }),
        onEntryDone: (_entry: ZipListingEntry, index: number, bytes: number) => post({ id, type: 'entry-done', index, bytes }),
      };
      const res = op === 'zip-extract-bundle'
        ? await extractZipToZip(blobByteSource(payload.blob as Blob), listing, selected, {
            ...callbacks,
            onChunk: (chunk) => sendChunk(id, 'chunk', chunk),
          })
        : await extractZip(blobByteSource(payload.blob as Blob), listing, selected, {
            ...callbacks,
            onChunk: (_entry, index, chunk) => sendChunk(id, 'entry-chunk', chunk, index),
          });
      post({ id, type: 'done', result: res });
      return;
    }
    if (op === 'tar-list') {
      const entries = await listTar(blobByteSource(payload.blob as Blob), { gzipped: Boolean(payload.gzipped) });
      post({ id, type: 'done', result: entries });
      return;
    }
    if (op === 'tar-extract') {
      const listing = payload.listing as ArchiveEntryInfo[];
      const selected = new Set<number>(payload.selected as number[]);
      const res = await extractTar(blobByteSource(payload.blob as Blob), listing, selected, {
        gzipped: Boolean(payload.gzipped),
        budget: new ByteBudget(),
        shouldCancel,
        onProgress: (totalBytes: number) => post({ id, type: 'progress', processed: totalBytes }),
        onEntryStart: (entry, index) => post({ id, type: 'entry-start', index, name: entry.name }),
        onEntryDone: (_entry, index, bytes) => post({ id, type: 'entry-done', index, bytes }),
        onChunk: (_entry, index, chunk) => sendChunk(id, 'entry-chunk', chunk, index),
      });
      post({ id, type: 'done', result: res });
      return;
    }
    if (op === 'tar-create') {
      const files = toInputs(payload.files as FilePayload[]);
      const total = files.reduce((a, f) => a + f.source.size, 0);
      const res = await createTar(files, {
        format: (payload.format as 'auto' | 'ustar' | 'pax') ?? 'auto',
        gzipped: Boolean(payload.gzipped),
        level: 6,
        shouldCancel,
        onProgress: (bytesIn) => post({ id, type: 'progress', processed: bytesIn, total }),
        onChunk: (chunk) => sendChunk(id, 'chunk', chunk),
      });
      post({ id, type: 'done', result: res });
      return;
    }
    post({ id, type: 'error', ...errPayload(new CodedError('UNSUPPORTED_FORMAT', `Operasi worker tidak dikenal: ${op}`)) });
  } catch (e) {
    post({ id, type: 'error', ...errPayload(e) });
  }
}

scope.onmessage = (event) => {
  const data = event.data as JobMessage | { type: 'cancel' };
  if ((data as { type?: string }).type === 'cancel') {
    cancelFlag = true;
    return;
  }
  void run(data as JobMessage);
};
