// Klien pdf-pipeline: lazy singleton worker + antrean FIFO + abort.
// pdf-core.wasm (22 MB mentah) HANYA diunduh saat job PDF pertama berjalan —
// tidak pernah di halaman lain. Satu job pada satu waktu (spec §4B.2):
// job berikutnya menunggu di antrean; abort job yang sedang berjalan =
// terminate + respawn worker (fallback keras spec §4B.4), abort job antre =
// dibatalkan sebelum dikirim.
import {
  PdfJobError,
  type PdfErrorCode,
  type PdfFileInput,
  type PdfJobResponse,
  type PdfOutput,
  type PdfToolAction,
} from './types';

export interface RunPdfArgs {
  action: PdfToolAction;
  files: PdfFileInput[];
  options?: Record<string, unknown>;
  password?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
}

export interface RunPdfResult {
  outputs: PdfOutput[];
  meta?: Record<string, unknown>;
}

interface Pending {
  args: RunPdfArgs;
  resolve: (r: RunPdfResult) => void;
  reject: (e: unknown) => void;
  jobId: string;
  settled: boolean;
  onAbort?: () => void;
}

let worker: Worker | null = null;
let seq = 0;
let running: Pending | null = null;
const queue: Pending[] = [];

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/pdf-worker.ts', import.meta.url));
  worker.onmessage = (event: MessageEvent<PdfJobResponse>) => {
    const msg = event.data;
    if (!running || msg.jobId !== running.jobId) return;
    if (msg.type === 'PROGRESS') {
      running.args.onProgress?.(msg.percent, msg.stage);
      return;
    }
    const done = running;
    running = null;
    if (msg.type === 'DONE') settle(done, () => done.resolve({ outputs: msg.outputs, meta: msg.meta }));
    else settle(done, () => done.reject(new PdfJobError(msg.code, msg.message)));
    pump();
  };
  worker.onerror = (e) => {
    const done = running;
    running = null;
    if (done) settle(done, () => done.reject(new PdfJobError('INTERNAL_ERROR', e.message || 'PDF worker error')));
    pump();
  };
  return worker;
}

function settle(p: Pending, fn: () => void): void {
  if (p.settled) return;
  p.settled = true;
  p.args.signal?.removeEventListener('abort', p.onAbort!);
  fn();
}

function pump(): void {
  if (running || queue.length === 0) return;
  const next = queue.shift()!;
  running = next;
  const w = ensureWorker();
  const buffers = next.args.files.map((f) => f.buffer);
  w.postMessage(
    {
      jobId: next.jobId,
      action: next.args.action,
      files: next.args.files,
      options: next.args.options ?? {},
      password: next.args.password ?? '',
    },
    buffers,
  );
}

function abortPending(p: Pending): void {
  if (p.settled) return;
  if (running === p) {
    // Job sedang berjalan: coba cancel kooperatif dulu, lalu terminate+respawn
    // (fallback keras spec §4B.4) karena eksekusi Go sinkron tidak bisa
    // diinterupsi dari pesan lain.
    try { worker?.postMessage({ type: 'cancel', jobId: p.jobId }); } catch { /* abaikan */ }
    worker?.terminate();
    worker = null;
    running = null;
    settle(p, () => p.reject(new PdfJobError('CANCELLED', 'Operasi dibatalkan.')));
    pump();
  } else {
    const i = queue.indexOf(p);
    if (i >= 0) queue.splice(i, 1);
    settle(p, () => p.reject(new PdfJobError('CANCELLED', 'Operasi dibatalkan.')));
  }
}

export function runPdfJob(args: RunPdfArgs): Promise<RunPdfResult> {
  return new Promise<RunPdfResult>((resolve, reject) => {
    if (args.signal?.aborted) {
      reject(new PdfJobError('CANCELLED', 'Operasi dibatalkan.'));
      return;
    }
    const p: Pending = { args, resolve, reject, jobId: `pdf-${++seq}`, settled: false };
    p.onAbort = () => abortPending(p);
    args.signal?.addEventListener('abort', p.onAbort, { once: true });
    queue.push(p);
    pump();
  });
}

/** Baca file sebagai PdfFileInput (buffer ditransfer ke worker, zero-copy). */
export async function pdfFileInput(file: File | Blob, name?: string): Promise<PdfFileInput> {
  return {
    name: name ?? (file instanceof File ? file.name : 'file.pdf'),
    mimeType: file.type || 'application/octet-stream',
    buffer: await file.arrayBuffer(),
  };
}

export type { PdfErrorCode };
