// Client crypto-lite: satu worker persisten + stale-job discard + batas
// ukuran input. Error terstruktur dari Go (CodedError sebagai string JSON)
// di-parse kembali di sini. TIDAK PERNAH log isi input ke console dan
// TIDAK PERNAH simpan input ke localStorage. Rahasia (kunci HMAC) hanya
// hidup di memori halaman dan dibersihkan saat navigasi pergi.
import type { CryptoHeavyAction, CryptoJobResponse, CryptoLiteAction } from './types';
import { CRYPTO_ERROR_CODES } from './types';
import { formatBytes, formatMs } from '../dev-pipeline/client';
import { localizeCryptoResponse } from './engine-i18n';

export { formatBytes, formatMs };

export const MAX_INPUT_BYTES = 25 * 1024 * 1024; // batas keras per input
export const WARN_INPUT_BYTES = 10 * 1024 * 1024; // peringatan UI
const TRANSFERABLE_BYTES = 512 * 1024; // kirim sebagai Transferable di atas ini
const FILE_CHUNK_BYTES = 4 * 1024 * 1024; // chunk streaming #57

interface Pending {
  resolve: (r: CryptoJobResponse) => void;
  started: number;
  locale?: unknown;
}

// WorkerChannel: satu worker persisten per modul domain (lite / heavy)
// dengan antrean implisit FIFO + stale-job discard di lapisan runner.
// Kedua modul memakai kontrak pesan yang sama; yang berbeda hanya
// factory worker-nya.
class WorkerChannel {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();

  constructor(private createWorker: () => Worker) {}

  private getWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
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
        p.resolve(localizeCryptoResponse(parseError(msg.error ?? 'tool error'), p.locale));
        return;
      }
      const output = new TextDecoder().decode(msg.data ?? new ArrayBuffer(0));
      try {
        const data = JSON.parse(output) as CryptoJobResponse['data'];
        p.resolve(localizeCryptoResponse({ jobId: `crypto-${msg.id}`, ok: true, data, elapsedMs: elapsed }, p.locale));
      } catch {
        p.resolve(localizeCryptoResponse({ jobId: `crypto-${msg.id}`, ok: false, code: 'INTERNAL_ERROR', message: 'Respons worker bukan JSON yang valid.' }, p.locale));
      }
    };
    worker.onerror = (event) => {
      const err: CryptoJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
      for (const [, p] of this.pending) p.resolve(err);
      this.pending.clear();
    };
    return worker;
  }

  send(action: string, bytes: Uint8Array, options: Record<string, unknown>): Promise<CryptoJobResponse> {
    if (bytes.length > MAX_INPUT_BYTES) {
      return Promise.resolve(localizeCryptoResponse({
        jobId: '',
        ok: false,
        code: 'INPUT_TOO_LARGE',
        message: `Input ${formatBytes(bytes.length)} melebihi batas 25 MB.`,
      }, options.locale));
    }
    const id = ++this.seq;
    const started = Date.now();
    return new Promise((resolve) => {
      this.pending.set(id, { resolve, started, locale: options.locale });
      const w = this.getWorker();
      const transfer = bytes.length > TRANSFERABLE_BYTES;
      // Salin ke buffer yang tepat sepanjang view agar transfer aman.
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
      w.postMessage(
        { id, action, input: buf, optionsJson: JSON.stringify(options) },
        transfer ? [buf] : undefined,
      );
    });
  }
}

const liteChannel = new WorkerChannel(
  () => new Worker(new URL('../../workers/crypto-lite-worker.ts', import.meta.url)),
);
const heavyChannel = new WorkerChannel(
  () => new Worker(new URL('../../workers/crypto-heavy-worker.ts', import.meta.url)),
);

function parseError(raw: string): CryptoJobResponse {
  if (raw.startsWith('{')) {
    try {
      const e = JSON.parse(raw) as { code?: string; message?: string };
      if (e.code && (CRYPTO_ERROR_CODES as readonly string[]).includes(e.code)) {
        return { jobId: '', ok: false, code: e.code, message: e.message ?? raw };
      }
    } catch { /* bukan JSON */ }
  }
  return { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: raw };
}

export function runCryptoJob(
  action: CryptoLiteAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<CryptoJobResponse> {
  return liteChannel.send(action, new TextEncoder().encode(input), options);
}

export function runCryptoJobBytes(
  action: CryptoLiteAction,
  bytes: Uint8Array,
  options: Record<string, unknown> = {},
): Promise<CryptoJobResponse> {
  return liteChannel.send(action, bytes, options);
}

export function runCryptoHeavyJob(
  action: CryptoHeavyAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<CryptoJobResponse> {
  return heavyChannel.send(action, new TextEncoder().encode(input), options);
}

export function runCryptoHeavyJobBytes(
  action: CryptoHeavyAction,
  bytes: Uint8Array,
  options: Record<string, unknown> = {},
): Promise<CryptoJobResponse> {
  return heavyChannel.send(action, bytes, options);
}

// createCryptoRunner: tiap run() baru membatalkan hasil run() sebelumnya.
function makeRunner<A extends string>(
  send: (action: A, bytes: Uint8Array, options: Record<string, unknown>) => Promise<CryptoJobResponse>,
) {
  let current = 0;
  return {
    run(action: A, input: string, options: Record<string, unknown> = {}): Promise<CryptoJobResponse | null> {
      const my = ++current;
      return send(action, new TextEncoder().encode(input), options).then((res) => (my === current ? res : null));
    },
    runBytes(action: A, bytes: Uint8Array, options: Record<string, unknown> = {}): Promise<CryptoJobResponse | null> {
      const my = ++current;
      return send(action, bytes, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}

export function createCryptoRunner() {
  return makeRunner<CryptoLiteAction>((action, bytes, options) => liteChannel.send(action, bytes, options));
}

export function createCryptoHeavyRunner() {
  return makeRunner<CryptoHeavyAction>((action, bytes, options) => heavyChannel.send(action, bytes, options));
}

export function debounceMsFor(byteLength: number): number | null {
  if (byteLength < 100 * 1024) return 80;
  if (byteLength <= 2 * 1024 * 1024) return 250;
  return null;
}

// createCryptoLivePipe: debounce adaptif, tombol manual untuk input besar.
export function createCryptoLivePipe(opts: {
  run: (input: string) => Promise<CryptoJobResponse | null>;
  onResult: (res: CryptoJobResponse) => void;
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

// --- Streaming checksum #57 ---
// File dibaca per chunk 4 MB dan diumpankan ke sesi hash di Wasm — file
// tidak pernah dimuat utuh ke memori JS. Mengembalikan HashResult.
export async function verifyFileChecksum(
  file: File,
  opts: { expected?: string; algorithm?: string; locale?: 'id' | 'en' },
  onProgress?: (doneBytes: number, totalBytes: number) => void,
): Promise<CryptoJobResponse> {
  if (file.size > MAX_INPUT_BYTES) {
    return localizeCryptoResponse({
      jobId: '',
      ok: false,
      code: 'INPUT_TOO_LARGE',
      message: `File ${formatBytes(file.size)} melebihi batas 25 MB.`,
    }, opts.locale);
  }
  if (file.size === 0) {
    return localizeCryptoResponse({ jobId: '', ok: false, code: 'VALIDATION_FAILED', message: 'File kosong — pilih file yang berisi data.' }, opts.locale);
  }
  const init = await runCryptoJob('hash-stream-init', '', { locale: opts.locale });
  if (!init.ok || !init.data) return init;
  const session = (init.data as { session?: string }).session;
  if (!session) {
    return localizeCryptoResponse({ jobId: '', ok: false, code: 'INTERNAL_ERROR', message: 'Sesi checksum tidak dibuat.' }, opts.locale);
  }
  let done = 0;
  try {
    for (let off = 0; off < file.size; off += FILE_CHUNK_BYTES) {
      const slice = file.slice(off, Math.min(off + FILE_CHUNK_BYTES, file.size));
      const bytes = new Uint8Array(await slice.arrayBuffer());
      const res = await runCryptoJobBytes('hash-stream-update', bytes, { session, locale: opts.locale });
      if (!res.ok) return res;
      done += bytes.length;
      onProgress?.(done, file.size);
    }
    return runCryptoJob('hash-stream-final', '', {
      session,
      expected: opts.expected ?? '',
      algorithm: opts.algorithm ?? '',
      locale: opts.locale,
    });
  } catch (err) {
    return { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: err instanceof Error ? err.message : String(err) };
  }
}

// --- Deteksi otomatis #64 (hanya Base64 / Base64URL / Base32) ---
// TIDAK PERNAH menebak antara Ascii85 dan Z85 (Jebakan 8).
export function detectBaseVariant(text: string): 'base64' | 'base64url' | 'base32' | null {
  const s = text.replace(/[\s]/g, '');
  if (!s) return null;
  if (/[-_]/.test(s)) {
    return /^[A-Za-z0-9\-_]+={0,2}$/.test(s) && s.length % 4 === 0 ? 'base64url' : null;
  }
  if (/^[A-Z2-7]+={0,6}$/.test(s) && s.length % 8 === 0) return 'base32';
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(s) && s.length % 4 === 0) return 'base64';
  return null;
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

export function downloadBytes(filename: string, bytes: Uint8Array, mime = 'application/octet-stream'): void {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
