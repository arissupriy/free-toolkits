// Client text-lite: satu worker persisten + stale-job discard + batas
// ukuran input (postur teks besar delta 05-16: proses berat HANYA di
// Worker, debounce adaptif 80/250 ms, tombol manual di atas 2 MB, batas
// keras 25 MB). Error terstruktur dari Go (CodedError sebagai string
// JSON) di-parse kembali di sini. TIDAK PERNAH log isi input dan TIDAK
// PERNAH simpan input ke localStorage.
import type { TextJobResponse, TextLiteAction } from './types';
import { TEXT_ERROR_CODES } from './types';
import { formatBytes, formatMs } from '../dev-pipeline/client';

export { formatBytes, formatMs };

export const MAX_INPUT_BYTES = 25 * 1024 * 1024; // batas keras per input
const TRANSFERABLE_BYTES = 512 * 1024; // kirim sebagai Transferable di atas ini

interface Pending {
  resolve: (r: TextJobResponse) => void;
  started: number;
}

class WorkerChannel {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = new Worker(new URL('../../workers/text-lite-worker.ts', import.meta.url));
    this.worker = worker;
    worker.onmessage = (event: MessageEvent<{
      id: number; ok: boolean; data?: ArrayBuffer; metaJson?: string; error?: string; elapsedMs?: number;
    }>) => {
      const msg = event.data;
      const p = this.pending.get(msg.id);
      if (!p) return; // respons usang: job sudah digantikan
      this.pending.delete(msg.id);
      const elapsed = msg.elapsedMs ?? Date.now() - p.started;
      if (!msg.ok) {
        p.resolve(parseError(msg.error ?? 'tool error'));
        return;
      }
      const output = new TextDecoder().decode(msg.data ?? new ArrayBuffer(0));
      try {
        const data = JSON.parse(output) as TextJobResponse['data'];
        p.resolve({ jobId: `text-${msg.id}`, ok: true, data, elapsedMs: elapsed });
      } catch {
        p.resolve({ jobId: `text-${msg.id}`, ok: false, code: 'INTERNAL_ERROR', message: 'Respons worker bukan JSON yang valid.' });
      }
    };
    worker.onerror = (event) => {
      const err: TextJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
      for (const [, p] of this.pending) p.resolve(err);
      this.pending.clear();
    };
    return worker;
  }

  send(action: TextLiteAction, bytes: Uint8Array, options: Record<string, unknown>): Promise<TextJobResponse> {
    if (bytes.length > MAX_INPUT_BYTES) {
      return Promise.resolve({
        jobId: '',
        ok: false,
        code: 'INPUT_TOO_LARGE',
        message: `Input ${formatBytes(bytes.length)} melebihi batas 25 MB.`,
      });
    }
    const id = ++this.seq;
    const started = Date.now();
    return new Promise((resolve) => {
      this.pending.set(id, { resolve, started });
      const w = this.getWorker();
      const transfer = bytes.length > TRANSFERABLE_BYTES;
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      w.postMessage(
        { id, action, input: buf, optionsJson: JSON.stringify(options) },
        transfer ? [buf] : undefined,
      );
    });
  }
}

const channel = new WorkerChannel();

function parseError(raw: string): TextJobResponse {
  if (raw.startsWith('{')) {
    try {
      const e = JSON.parse(raw) as { code?: string; message?: string };
      if (e.code && (TEXT_ERROR_CODES as readonly string[]).includes(e.code)) {
        return { jobId: '', ok: false, code: e.code, message: e.message ?? raw };
      }
    } catch { /* bukan JSON */ }
  }
  return { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: raw };
}

export function runTextJob(
  action: TextLiteAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<TextJobResponse> {
  return channel.send(action, new TextEncoder().encode(input), options);
}

// createTextRunner: tiap run() baru membatalkan hasil run() sebelumnya
// (stale-job discard) — respons yang datang terlambat dibuang.
export function createTextRunner() {
  let current = 0;
  return {
    run(action: TextLiteAction, input: string, options: Record<string, unknown> = {}): Promise<TextJobResponse | null> {
      const my = ++current;
      return runTextJob(action, input, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}

export function debounceMsFor(byteLength: number): number | null {
  if (byteLength < 100 * 1024) return 80;
  if (byteLength <= 2 * 1024 * 1024) return 250;
  return null;
}

// createTextLivePipe: debounce adaptif; input > 2 MB hanya jalan lewat
// tombol manual (delta 05-16).
export function createTextLivePipe(opts: {
  run: (input: string) => Promise<TextJobResponse | null>;
  onResult: (res: TextJobResponse) => void;
  manualButton?: HTMLButtonElement | null;
}): { schedule: (input: string) => void; runNow: (input: string) => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest = '';
  const manual = opts.manualButton ?? null;
  if (manual) manual.hidden = true;

  async function fire(input: string) {
    latest = input;
    const res = await opts.run(input);
    if (res) opts.onResult(res);
  }

  function schedule(input: string) {
    latest = input;
    if (timer) clearTimeout(timer);
    const ms = debounceMsFor(new TextEncoder().encode(input).length);
    if (ms === null) {
      if (manual) manual.hidden = false;
      return;
    }
    if (manual) manual.hidden = true;
    timer = setTimeout(() => void fire(input), ms);
  }

  function runNow(input: string) {
    latest = input;
    if (timer) clearTimeout(timer);
    void fire(input);
  }

  if (manual) manual.addEventListener('click', () => runNow(latest));
  return { schedule, runNow };
}

// --- Unduh lokal (tanpa upload) ---
export function downloadText(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
