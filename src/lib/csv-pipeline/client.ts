// Client csv-worker: satu worker persisten; Batal = pesan cancel
// kooperatif + terminate/respawn sesudah 1,5 dtk (pola ARC-1).
// Ekspor mengalir lewat tangga unduhan ARC-1 (FSA → OPFS → Blob).
import { createDownloadSink, type DownloadTier } from '../file-pipeline/download.ts';
import type {
  CsvWorkerRequest, CsvWorkerResponse, CsvParsedMeta, CsvSchemaInfo, CsvFileParseOptions,
} from './types.ts';
import type { CsvFilter } from './model.ts';
import type { CsvEncoding } from './encoding.ts';

export interface CsvProgress {
  rowsRead: number;
  chunksDone: number;
  chunksTotal: number;
  label?: string;
}

export interface CsvJobCallbacks {
  onProgress?: (p: CsvProgress) => void;
  onChunk?: (text: string) => void;
}

interface Pending {
  resolve: (v: never) => void;
  reject: (e: Error) => void;
  callbacks: CsvJobCallbacks;
}

const TERMINAL = new Set(['parsed', 'window', 'view', 'stats', 'schema', 'process-done']);

export class CsvCancelledError extends Error {
  constructor() { super('Operasi dibatalkan.'); this.name = 'CsvCancelledError'; }
}

export class CsvClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../../workers/csv-worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;
    worker.onmessage = (event: MessageEvent<CsvWorkerResponse>) => {
      const msg = event.data;
      const job = this.pending.get(msg.id);
      if (!job) return;
      if (msg.type === 'progress') {
        job.callbacks.onProgress?.({ rowsRead: msg.rowsRead, chunksDone: msg.chunksDone, chunksTotal: msg.chunksTotal, label: msg.label });
      } else if (msg.type === 'out-chunk') {
        job.callbacks.onChunk?.(msg.text);
      } else if (msg.type === 'cancelled') {
        this.pending.delete(msg.id);
        job.reject(new CsvCancelledError());
      } else if (msg.type === 'error') {
        this.pending.delete(msg.id);
        job.reject(new Error(msg.message));
      } else if (TERMINAL.has(msg.type)) {
        this.pending.delete(msg.id);
        job.resolve(msg as never);
      }
    };
    worker.onerror = (event) => {
      const err = new Error(event.message || 'CSV worker error');
      for (const [, job] of this.pending) job.reject(err);
      this.pending.clear();
      this.worker = null;
    };
    return worker;
  }

  private send<T>(msg: Omit<CsvWorkerRequest, 'id'>, callbacks: CsvJobCallbacks = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = ++this.seq;
      this.pending.set(id, { resolve: resolve as (v: never) => void, reject, callbacks });
      this.getWorker().postMessage({ ...msg, id });
    });
  }

  /** Batalkan pekerjaan aktif: flag kooperatif dulu, terminate keras
   *  bila worker tidak merespons dalam 1,5 dtk. */
  cancel(): void {
    this.worker?.postMessage({ type: 'cancel', id: 0 });
    setTimeout(() => {
      if (this.pending.size) {
        this.worker?.terminate();
        this.worker = null;
        for (const [, job] of this.pending) job.reject(new CsvCancelledError());
        this.pending.clear();
      }
    }, 1500);
  }

  parse(file: File, opts: CsvFileParseOptions, callbacks: CsvJobCallbacks = {}): Promise<CsvParsedMeta> {
    return this.send<{ meta: CsvParsedMeta }>({ type: 'parse', file, opts }, callbacks).then((r) => r.meta);
  }

  window(start: number, count: number): Promise<{ rows: string[][]; start: number; total: number }> {
    return this.send({ type: 'window', start, count });
  }

  view(search: string, filters: CsvFilter[], sort: { col: number; dir: 1 | -1 } | null): Promise<{ total: number; regexError?: string }> {
    return this.send({ type: 'view', search, filters, sort });
  }

  stats(col: number): Promise<{ empty: number; total: number; top: Array<{ value: string; count: number }> }> {
    return this.send({ type: 'stats', col });
  }

  schema(
    file: File,
    opts: { delimiter: string; encoding: CsvEncoding; hasHeader: boolean; countAll: boolean },
    callbacks: CsvJobCallbacks = {},
  ): Promise<CsvSchemaInfo> {
    return this.send<{ info: CsvSchemaInfo }>({ type: 'schema', file, opts }, callbacks).then((r) => r.info);
  }

  /** Jalankan job penghasil out-chunk langsung ke tangga unduhan.
   *  opts.prefix ditulis sebelum chunk pertama (mis. baris `sep=;`
   *  untuk Excel locale Eropa). */
  async runToDownload(
    msg: Omit<CsvWorkerRequest, 'id'>,
    filename: string,
    callbacks: CsvJobCallbacks = {},
    opts: { prefix?: string } = {},
  ): Promise<{ stats: Record<string, number>; previewRows: string[][]; notes: string[]; tier: DownloadTier }> {
    const sink = await createDownloadSink(filename);
    const encoder = new TextEncoder();
    if (opts.prefix) await sink.write(encoder.encode(opts.prefix));
    try {
      const done = await this.send<{ stats: Record<string, number>; previewRows: string[][]; notes: string[] }>(msg, {
        onProgress: callbacks.onProgress,
        onChunk: (text) => { void sink.write(encoder.encode(text)); },
      });
      await sink.close();
      return { ...done, tier: sink.tier };
    } catch (e) {
      await sink.abort();
      throw e;
    }
  }

  /** Pratinjau proses (tanpa unduhan): kumpulkan previewRows saja. */
  processPreview(
    msg: Omit<CsvWorkerRequest, 'id'>,
    callbacks: CsvJobCallbacks = {},
  ): Promise<{ stats: Record<string, number>; previewRows: string[][]; notes: string[] }> {
    return this.send(msg, callbacks);
  }
}
