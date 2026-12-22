// Client CSP Evaluator (#152, Tier 3): worker JS ringan + csp_evaluator.
// Worker hanya dibuat saat tool dibuka (0 KB di halaman lain).
import type { SecAuditReport, SecJobResponse } from './types';

interface Pending {
  resolve: (r: SecJobResponse) => void;
  started: number;
  locale?: 'id' | 'en';
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/csp-worker.ts', import.meta.url));
  worker.onmessage = (event: MessageEvent<{
    id: number; ok: boolean; data?: ArrayBuffer; error?: string; elapsedMs?: number;
  }>) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return;
    pending.delete(msg.id);
    const elapsed = msg.elapsedMs ?? Date.now() - p.started;
    if (!msg.ok) {
      p.resolve({ jobId: `csp-${msg.id}`, ok: false, code: 'VALIDATION_FAILED', message: msg.error ?? 'CSP error' });
      return;
    }
    try {
      const report = JSON.parse(new TextDecoder().decode(msg.data ?? new ArrayBuffer(0))) as SecAuditReport;
      report.elapsedMs = elapsed;
      p.resolve({ jobId: `csp-${msg.id}`, ok: true, report, elapsedMs: elapsed });
    } catch {
      p.resolve({ jobId: `csp-${msg.id}`, ok: false, code: 'INTERNAL_ERROR', message: p.locale === 'en' ? 'The worker response is not a valid report JSON.' : 'Respons worker bukan JSON laporan yang valid.' });
    }
  };
  worker.onerror = (event) => {
    const err: SecJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
    for (const [, p] of pending) p.resolve(err);
    pending.clear();
  };
  return worker;
}

export function runCspJob(csp: string, options: { strict?: boolean; locale?: 'id' | 'en' } = {}): Promise<SecJobResponse> {
  if (!csp.trim()) {
    return Promise.resolve({ jobId: '', ok: false, code: 'VALIDATION_FAILED', message: options.locale === 'en' ? 'Paste a Content-Security-Policy first.' : 'Tempel Content-Security-Policy terlebih dahulu.' });
  }
  const id = ++seq;
  const started = Date.now();
  return new Promise((resolve) => {
    pending.set(id, { resolve, started, locale: options.locale });
    getWorker().postMessage({ id, csp, strict: options.strict ?? false, locale: options.locale ?? 'id' });
  });
}

export function createCspRunner() {
  let current = 0;
  return {
    run(csp: string, options: { strict?: boolean; locale?: 'id' | 'en' } = {}): Promise<SecJobResponse | null> {
      const my = ++current;
      return runCspJob(csp, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}
