// Client worker counting #71. Counting bersifat linear dan tidak
// bisa ReDoS, jadi tidak ada watchdog terminate seperti #74 — cukup
// stale-job discard: respons yang id-nya bukan yang terbaru dibuang
// pemanggil lewat nomor urut di komponen. Worker persisten lazy.
import type { TextCounts } from './count.ts';

export interface CountResponse {
  ok: boolean;
  counts?: TextCounts;
  error?: string;
  elapsedMs: number;
}

interface PendingJob {
  resolve: (r: CountResponse) => void;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, PendingJob>();

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/text-count-worker.ts', import.meta.url), {
    type: 'module',
  });
  worker.onmessage = (e: MessageEvent) => {
    const data = e.data as { id: number; ok: boolean; counts?: TextCounts; error?: string; elapsedMs: number };
    const job = pending.get(data.id);
    if (!job) return;
    pending.delete(data.id);
    job.resolve({
      ok: data.ok,
      counts: data.counts,
      error: data.error,
      elapsedMs: Math.round(data.elapsedMs),
    });
  };
  worker.onerror = () => {
    for (const [, job] of pending) {
      job.resolve({ ok: false, error: 'Worker penghitung mengalami error.', elapsedMs: 0 });
    }
    pending.clear();
    worker = null;
  };
  return worker;
}

export function runCountJob(text: string, locale: string): Promise<CountResponse> {
  const w = ensureWorker();
  const id = nextId++;
  return new Promise<CountResponse>((resolve) => {
    pending.set(id, { resolve });
    w.postMessage({ id, text, locale });
  });
}
