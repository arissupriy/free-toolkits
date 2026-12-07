// Client archive-worker: satu worker persisten, satu job aktif pada satu
// waktu (antrean FIFO sederhana), progres per chunk, dan Batal =
// pesan cancel kooperatif + terminate/respawn sebagai fallback keras
// (preseden pdf-core). Tidak pernah me-log nama/isi file.
import { CodedError, FILE_ERROR_CODES, type ArchiveEntryInfo } from './types';
import type { ZipListingEntry } from './zip-listing';

export interface ExtractCallbacks {
  onProgress?: (processedBytes: number) => void;
  onEntryStart?: (index: number, name: string) => void;
  onEntryChunk?: (index: number, chunk: Uint8Array) => void | Promise<void>;
  onEntryDone?: (index: number, bytes: number) => void;
}

export interface CreateCallbacks {
  onProgress?: (processed: number, total: number) => void;
  onChunk: (chunk: Uint8Array) => void | Promise<void>;
}

export interface ExtractResult {
  extracted: Array<{ index: number; name: string; bytes: number }>;
  skipped: Array<{ index: number; name: string; code: string; reason: string }>;
  totalBytes: number;
}

interface PendingJob {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
  callbacks: ExtractCallbacks & Partial<CreateCallbacks>;
}

export class ArchiveClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, PendingJob>();
  private queue: Array<() => void> = [];
  private busy = false;

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../../workers/archive-worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    worker.onmessage = (event: MessageEvent<Record<string, unknown>>) => {
      const msg = event.data;
      const job = this.pending.get(msg.id as number);
      if (!job) return;
      switch (msg.type) {
        case 'progress':
          job.callbacks.onProgress?.(msg.processed as number, (msg.total as number) ?? 0);
          break;
        case 'chunk':
          void job.callbacks.onChunk?.(new Uint8Array(msg.data as ArrayBuffer));
          break;
        case 'entry-start':
          job.callbacks.onEntryStart?.(msg.index as number, msg.name as string);
          break;
        case 'entry-chunk':
          void job.callbacks.onEntryChunk?.(msg.index as number, new Uint8Array(msg.data as ArrayBuffer));
          break;
        case 'entry-done':
          job.callbacks.onEntryDone?.(msg.index as number, msg.bytes as number);
          break;
        case 'done':
          this.pending.delete(msg.id as number);
          job.resolve(msg.result);
          this.next();
          break;
        case 'error':
          this.pending.delete(msg.id as number);
          job.reject(new CodedError((msg.code as string) as never, msg.message as string));
          this.next();
          break;
      }
    };
    worker.onerror = (event) => {
      const err = new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, event.message || 'Archive worker error');
      for (const [, job] of this.pending) job.reject(err);
      this.pending.clear();
      this.busy = false;
      this.queue.length = 0;
    };
    return worker;
  }

  private next(): void {
    const run = this.queue.shift();
    if (run) { run(); } else { this.busy = false; }
  }

  private dispatch<T>(op: string, payload: Record<string, unknown>, callbacks: PendingJob['callbacks']): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        this.busy = true;
        const id = ++this.seq;
        this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, callbacks });
        this.getWorker().postMessage({ id, op, payload });
      };
      if (this.busy) this.queue.push(start);
      else start();
    });
  }

  /** Batalkan job aktif: flag kooperatif dulu; worker yang macet di-terminate. */
  cancel(): void {
    this.worker?.postMessage({ type: 'cancel' });
    setTimeout(() => {
      if (this.pending.size) {
        this.worker?.terminate();
        this.worker = null;
        const err = new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
        for (const [, job] of this.pending) job.reject(err);
        this.pending.clear();
        this.busy = false;
        this.queue.length = 0;
      }
    }, 1500);
  }

  listZip(blob: Blob, encoding?: string): Promise<ZipListingEntry[]> {
    return this.dispatch('zip-list', { blob, encoding }, {});
  }

  createZip(files: Array<{ name: string; blob: Blob; mtime?: number }>, level: number, cb: CreateCallbacks): Promise<{ bytesOut: number }> {
    return this.dispatch('zip-create', { files, level }, cb);
  }

  extractZip(blob: Blob, listing: ZipListingEntry[], selected: number[], cb: ExtractCallbacks, encoding?: string): Promise<ExtractResult> {
    return this.dispatch('zip-extract', { blob, listing, selected, encoding }, cb);
  }

  extractZipBundle(blob: Blob, listing: ZipListingEntry[], selected: number[], cb: ExtractCallbacks & CreateCallbacks, encoding?: string): Promise<ExtractResult> {
    return this.dispatch('zip-extract-bundle', { blob, listing, selected, encoding }, cb);
  }

  listTar(blob: Blob, gzipped: boolean): Promise<ArchiveEntryInfo[]> {
    return this.dispatch('tar-list', { blob, gzipped }, {});
  }

  extractTar(blob: Blob, listing: ArchiveEntryInfo[], selected: number[], gzipped: boolean, cb: ExtractCallbacks): Promise<ExtractResult> {
    return this.dispatch('tar-extract', { blob, listing, selected, gzipped }, cb);
  }

  createTar(files: Array<{ name: string; blob: Blob; mtime?: number }>, opts: { format: 'auto' | 'ustar' | 'pax'; gzipped: boolean }, cb: CreateCallbacks): Promise<{ bytesOut: number }> {
    return this.dispatch('tar-create', { files, ...opts }, cb);
  }
}

/** Format byte ramah pengguna (pola yang sama dengan pipeline lain). */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) { v /= 1024; u++; }
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[u]}`;
}
