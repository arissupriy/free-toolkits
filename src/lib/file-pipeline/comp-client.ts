// Client comp-core-worker: satu worker persisten, antrean FIFO, progres
// per potongan, Batal = cancel kooperatif (id job) + terminate/respawn
// sebagai fallback keras (preseden pdf-core & archive-worker).
// Tidak pernah me-log nama/isi file.
import { CodedError, FILE_ERROR_CODES } from './types';

export interface CompRunOptions {
  format: string;
  mode: 'compress' | 'decompress';
  level?: number;
  maxOutputBytes?: number;
}

export interface CompCallbacks {
  onProgress?: (processed: number, total: number) => void;
  onChunk?: (chunk: Uint8Array) => void | Promise<void>;
}

export interface CompRunResult {
  inBytes: number;
  outBytes: number;
}

interface PendingJob {
  resolve: (v: CompRunResult) => void;
  reject: (e: Error) => void;
  callbacks: CompCallbacks;
}

export class CompClient {
  private worker: Worker | null = null;
  private seq = 0;
  private activeId: number | null = null;
  private pending = new Map<number, PendingJob>();
  private queue: Array<() => void> = [];
  private busy = false;

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    // Worker KLASIK (bukan module): comp-core-worker memakai importScripts
    // untuk glue wasm_exec_go.js — module worker menolak importScripts
    // (pola pdf-worker.ts; JANGAN samakan dengan archive-worker/fflate).
    const worker = new Worker(new URL('../../workers/comp-core-worker.ts', import.meta.url));
    this.worker = worker;
    worker.onmessage = (event: MessageEvent<Record<string, unknown>>) => {
      const msg = event.data;
      const job = this.pending.get(msg.id as number);
      if (!job) return;
      switch (msg.type) {
        case 'progress':
          job.callbacks.onProgress?.(msg.processed as number, msg.total as number);
          break;
        case 'chunk':
          void job.callbacks.onChunk?.(new Uint8Array(msg.data as ArrayBuffer));
          break;
        case 'done':
          this.pending.delete(msg.id as number);
          if (this.activeId === (msg.id as number)) this.activeId = null;
          job.resolve(msg.result as CompRunResult);
          this.next();
          break;
        case 'error':
          this.pending.delete(msg.id as number);
          if (this.activeId === (msg.id as number)) this.activeId = null;
          job.reject(new CodedError((msg.code as string) as never, msg.message as string));
          this.next();
          break;
      }
    };
    worker.onerror = (event) => {
      const err = new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, event.message || 'Comp-core worker error');
      for (const [, job] of this.pending) job.reject(err);
      this.pending.clear();
      this.busy = false;
      this.queue.length = 0;
      this.activeId = null;
    };
    return worker;
  }

  private next(): void {
    const run = this.queue.shift();
    if (run) { run(); } else { this.busy = false; }
  }

  run(blob: Blob, opts: CompRunOptions, callbacks: CompCallbacks): Promise<CompRunResult> {
    return new Promise<CompRunResult>((resolve, reject) => {
      const start = () => {
        this.busy = true;
        const id = ++this.seq;
        this.activeId = id;
        this.pending.set(id, { resolve, reject, callbacks });
        this.getWorker().postMessage({ id, op: 'run', payload: { blob, ...opts } });
      };
      if (this.busy) this.queue.push(start);
      else start();
    });
  }

  /** Batalkan job aktif: pesan kooperatif dulu; worker macet di-terminate. */
  cancel(): void {
    if (this.activeId != null) {
      this.worker?.postMessage({ type: 'cancel', id: this.activeId });
    }
    setTimeout(() => {
      if (this.pending.size) {
        this.worker?.terminate();
        this.worker = null;
        const err = new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
        for (const [, job] of this.pending) job.reject(err);
        this.pending.clear();
        this.busy = false;
        this.queue.length = 0;
        this.activeId = null;
      }
    }, 1500);
  }
}
