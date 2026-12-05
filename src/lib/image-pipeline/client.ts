// Klien image-pipeline: WorkerPool bounded + ABORT + PROGRESS.
// Satu Worker per job (abort = terminate worker ybs, pool tidak ikut mati).
// Modul .wasm hanya dibuat/diunduh saat job pertama yang membutuhkannya jalan.
import manifest from '../../generated/wasm-manifest.json';
import type { ImageOutput } from './types';
import { framePayloads } from './types';

interface Manifest { [name: string]: string }
const wasmManifest = manifest as Manifest;

export interface RunImageJobArgs {
  tool: string;
  engine: 'js' | 'tinygo' | 'go';
  /** Nama modul domain untuk engine wasm: 'img-lite' | 'img-pro'. */
  module?: string;
  payloads: Uint8Array[];
  options?: Record<string, unknown>;
  signal?: AbortSignal;
  onProgress?: (percent: number, stage: string) => void;
}

function poolLimit(): number {
  const cores = navigator.hardwareConcurrency || 2;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory;
  if (mem !== undefined && mem <= 4) return Math.min(2, Math.max(1, cores - 1));
  return Math.min(4, Math.max(1, cores - 1));
}

let active = 0;
const waiters: Array<() => void> = [];
async function acquire(signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new DOMException('aborted', 'AbortError');
  if (active < poolLimit()) { active++; return; }
  await new Promise<void>((resolve, reject) => {
    const go = () => { signal?.removeEventListener('abort', no); resolve(); };
    const no = () => {
      const i = waiters.indexOf(go); if (i >= 0) waiters.splice(i, 1);
      reject(new DOMException('aborted', 'AbortError'));
    };
    waiters.push(go);
    signal?.addEventListener('abort', no, { once: true });
  });
  active++;
}
function release(): void {
  active--;
  const next = waiters.shift();
  if (next) next();
}

let seq = 0;

export function runImageJob(args: RunImageJobArgs): Promise<ImageOutput[]> {
  return (async () => {
    await acquire(args.signal);
    const jobId = `job-${++seq}`;
    const worker = new Worker(new URL('../../workers/image-worker.ts', import.meta.url));
    try {
      return await new Promise<ImageOutput[]>((resolve, reject) => {
        const onAbort = () => { worker.terminate(); reject(new DOMException('aborted', 'AbortError')); };
        args.signal?.addEventListener('abort', onAbort, { once: true });
        worker.onmessage = (event: MessageEvent) => {
          const msg = event.data;
          if (msg.jobId !== jobId) return;
          if (msg.type === 'PROGRESS') { args.onProgress?.(msg.percent, msg.stage); return; }
          args.signal?.removeEventListener('abort', onAbort);
          if (msg.type === 'DONE') resolve(msg.outputs);
          else reject(new Error(`${msg.code ?? 'ERROR'}: ${msg.message ?? 'worker error'}`));
        };
        worker.onerror = (e) => { args.signal?.removeEventListener('abort', onAbort); reject(new Error(e.message || 'worker error')); };
        const framed = framePayloads(args.payloads);
        const wasmFile = args.module ? wasmManifest[args.module] : undefined;
        if (args.engine !== 'js' && !wasmFile) {
          reject(new Error(`modul wasm ${args.module} tidak ada di manifest; jalankan npm run build:wasm`));
          return;
        }
        const buffer = framed.buffer.slice(framed.byteOffset, framed.byteOffset + framed.byteLength) as ArrayBuffer;
        worker.postMessage(
          { jobId, tool: args.tool, engine: args.engine, wasmFile, payload: [buffer], options: args.options ?? {} },
          [buffer],
        );
      });
    } finally {
      worker.terminate();
      release();
    }
  })();
}

/** Baca file sebagai Uint8Array. */
export async function fileBytes(file: File | Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Simpan output sebagai unduhan. Ingat panggil URL.revokeObjectURL setelah dipakai. */
export function outputUrl(output: ImageOutput): string {
  return URL.createObjectURL(new Blob([output.buffer], { type: output.mimeType }));
}
