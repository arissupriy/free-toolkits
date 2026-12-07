// Client Worker engine JavaScript + Literal tool #74 dengan
// watchdog 5 detik (pola regex JS rentan ReDoS — Jebakan 10 konsep
// Kategori 5). Mengikuti pola regex-client.ts (#47) tetapi timeout
// diperpanjang untuk teks massal dan ada tombol batal eksplisit:
// terminate adalah satu-satunya cara menghentikan regex yang
// sedang berputar; worker dibuat ulang secara lazy sesudahnya.
import type { ReplaceOutcome } from './find-replace';

export const REPLACE_TIMEOUT_MS = 5000;

export const REDOS_MESSAGE =
  'Mesin JavaScript tidak selesai dalam 5 detik — pola ini kemungkinan menyebabkan backtracking katastrofik (ReDoS). Sederhanakan polanya, atau pakai mode RE2 yang dijamin linear-time.';

export type ReplaceFailureCode = 'TIMEOUT' | 'WORKER_ERROR' | 'CANCELLED';

export interface ReplaceFailure {
  ok: false;
  code: ReplaceFailureCode;
  message: string;
  elapsedMs: number;
}

export type ReplaceResponse =
  | { ok: true; outcome: ReplaceOutcome; elapsedMs: number }
  | ReplaceFailure;

export interface ReplaceJobRequest {
  engine: 'javascript' | 'literal';
  input: string;
  pattern: string;
  replacement: string;
  flags?: string;
  wholeWord?: boolean;
  caseSensitive?: boolean;
}

interface PendingJob {
  resolve: (r: ReplaceResponse) => void;
  timer: ReturnType<typeof setTimeout>;
  started: number;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, PendingJob>();

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/text-replace-worker.ts', import.meta.url), {
    type: 'module',
  });
  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as { id: number; ok: boolean; outcome?: ReplaceOutcome; error?: string; elapsedMs: number };
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    clearTimeout(job.timer);
    if (data.ok && data.outcome) {
      job.resolve({ ok: true, outcome: data.outcome, elapsedMs: Math.round(data.elapsedMs) });
    } else {
      job.resolve({
        ok: false,
        code: 'WORKER_ERROR',
        message: data.error ?? 'Worker gagal memproses permintaan.',
        elapsedMs: Math.round(data.elapsedMs),
      });
    }
  };
  worker.onerror = () => {
    killWorker('WORKER_ERROR', 'Worker find & replace mengalami error.');
  };
  return worker;
}

function killWorker(code: ReplaceFailureCode, message: string): void {
  if (worker) {
    worker.terminate();
    worker = null;
  }
  for (const [, job] of pending) {
    clearTimeout(job.timer);
    job.resolve({ ok: false, code, message, elapsedMs: Math.round(performance.now() - job.started) });
  }
  pending.clear();
}

// runReplaceJob menjalankan satu pekerjaan; tidak pernah reject —
// kegagalan selalu berupa ReplaceFailure agar UI tinggal merender.
export function runReplaceJob(req: ReplaceJobRequest): Promise<ReplaceResponse> {
  const w = ensureWorker();
  const id = nextId++;
  return new Promise<ReplaceResponse>((resolve) => {
    const started = performance.now();
    const timer = setTimeout(() => {
      killWorker('TIMEOUT', REDOS_MESSAGE);
    }, REPLACE_TIMEOUT_MS);
    pending.set(id, { resolve, timer, started });
    w.postMessage({
      id,
      engine: req.engine,
      input: req.input,
      pattern: req.pattern,
      replacement: req.replacement,
      flags: req.flags ?? '',
      wholeWord: req.wholeWord ?? false,
      caseSensitive: req.caseSensitive ?? true,
    });
  });
}

// cancelReplaceJobs: tombol Batal — hentikan pekerjaan berjalan.
export function cancelReplaceJobs(): void {
  if (pending.size === 0) return;
  killWorker('CANCELLED', 'Dibatalkan oleh pengguna.');
}
