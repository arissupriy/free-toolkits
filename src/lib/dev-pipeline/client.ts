// Client dev-lite: satu worker persisten + stale-job discard + debounce
// adaptif (konsep §5C) + batas ukuran input. Error terstruktur dari Go
// (CodedError sebagai string JSON) di-parse kembali di sini.
import type { DevDiagnostic, DevJobResponse, DevLiteAction } from './types';
import { localizeEngineResponse } from './engine-i18n.ts';

export const MAX_INPUT_BYTES = 25 * 1024 * 1024; // batas keras per input teks
export const WARN_INPUT_BYTES = 10 * 1024 * 1024; // peringatan UI
const TRANSFERABLE_BYTES = 512 * 1024; // kirim sebagai Transferable di atas ini

interface Pending {
  resolve: (r: DevJobResponse) => void;
  started: number;
  locale?: unknown;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/dev-lite-worker.ts', import.meta.url));
  worker.onmessage = (event: MessageEvent<{
    id: number; ok: boolean; data?: ArrayBuffer; metaJson?: string; error?: string; elapsedMs?: number;
  }>) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return; // respons usang: job sudah digantikan
    pending.delete(msg.id);
    const elapsed = msg.elapsedMs ?? Date.now() - p.started;
    if (!msg.ok) {
      p.resolve(localizeEngineResponse(parseError(msg.error ?? 'tool error'), p.locale));
      return;
    }
    const output = new TextDecoder().decode(msg.data ?? new ArrayBuffer(0));
    let meta: Record<string, unknown> | undefined;
    let diagnostics: DevDiagnostic[] | undefined;
    if (msg.metaJson) {
      try {
        const m = JSON.parse(msg.metaJson) as Record<string, unknown>;
        const { diagnostics: d, ...rest } = m;
        if (Array.isArray(d)) diagnostics = d as DevDiagnostic[];
        meta = rest;
      } catch { /* meta opsional */ }
    }
    p.resolve(localizeEngineResponse({ jobId: `dev-${msg.id}`, ok: true, output, elapsedMs: elapsed, meta, diagnostics }, p.locale));
  };
  worker.onerror = (event) => {
    const err: DevJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
    for (const [, p] of pending) p.resolve(err);
    pending.clear();
  };
  return worker;
}

// parseError: string error dari Go — bila JSON CodedError, pakai kodenya.
const KNOWN_CODES = ['SYNTAX_ERROR', 'VALIDATION_FAILED', 'INPUT_TOO_LARGE', 'TIMEOUT_REDOS', 'UNSUPPORTED_REMOTE_REF', 'INTERNAL_ERROR'] as const;
type ErrorCode = (typeof KNOWN_CODES)[number];

function parseError(raw: string): DevJobResponse {
  if (raw.startsWith('{')) {
    try {
      const e = JSON.parse(raw) as { code?: string; message?: string; diagnostics?: DevDiagnostic[] };
      if (e.code && (KNOWN_CODES as readonly string[]).includes(e.code)) {
        return { jobId: '', ok: false, code: e.code as ErrorCode, message: e.message ?? raw, diagnostics: e.diagnostics };
      }
    } catch { /* bukan JSON */ }
  }
  return { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: raw };
}

export function runDevJob(
  action: DevLiteAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<DevJobResponse> {
  const bytes = new TextEncoder().encode(input);
  if (bytes.length > MAX_INPUT_BYTES) {
    return Promise.resolve({
      jobId: '',
      ok: false,
      code: 'INPUT_TOO_LARGE',
      message: options.locale === 'en'
        ? `Input ${(bytes.length / 1024 / 1024).toFixed(1)} MB exceeds the 25 MB limit.`
        : `Input ${(bytes.length / 1024 / 1024).toFixed(1)} MB melebihi batas 25 MB.`,
    });
  }
  const id = ++seq;
  const started = Date.now();
  return new Promise((resolve) => {
    pending.set(id, { resolve, started, locale: options.locale });
    const w = getWorker();
    const transfer = bytes.length > TRANSFERABLE_BYTES;
    // TextEncoder.encode menghasilkan buffer yang tepat sepanjang view.
    w.postMessage(
      { id, action, input: bytes.buffer, optionsJson: JSON.stringify(options) },
      transfer ? [bytes.buffer] : undefined,
    );
  });
}

// createDevRunner: tiap run() baru membatalkan hasil run() sebelumnya —
// output tidak pernah berkedip mundur. Mengembalikan null bila usang.
export function createDevRunner() {
  let current = 0;
  return {
    run(action: DevLiteAction, input: string, options: Record<string, unknown> = {}): Promise<DevJobResponse | null> {
      const my = ++current;
      return runDevJob(action, input, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}

// debounceMsFor: debounce adaptif (konsep §5C). null = jangan auto-run,
// tampilkan tombol "Jalankan Proses" eksplisit.
export function debounceMsFor(byteLength: number): number | null {
  if (byteLength < 100 * 1024) return 80;
  if (byteLength <= 2 * 1024 * 1024) return 250;
  return null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

export function formatMs(ms: number, locale?: 'id' | 'en'): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} ${locale === 'en' ? 's' : 'dtk'}`;
}
