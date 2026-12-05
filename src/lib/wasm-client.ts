// Wrapper Promise untuk komunikasi UI <-> Web Worker.
// Worker dan file .wasm baru dibuat/diunduh saat runTool() dipanggil (strict lazy loading).

export interface WasmResult {
  ok: boolean;
  data?: Uint8Array;
  mimeType?: string;
  error?: string;
}

type Compiler = 'tinygo' | 'go';

interface WorkerResponse {
  id: number;
  ok: boolean;
  data?: ArrayBuffer;
  mimeType?: string;
  error?: string;
}

let seq = 0;

export function runTool(
  wasmName: string,
  compiler: Compiler,
  input: Uint8Array,
  options: Record<string, unknown> = {},
): Promise<WasmResult> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/wasm-worker.ts', import.meta.url));
    const id = ++seq;
    const buffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
    const cleanup = () => worker.terminate();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.id !== id) return;
      cleanup();
      if (!msg.ok) return resolve({ ok: false, error: msg.error ?? 'unknown worker error' });
      resolve({ ok: true, data: msg.data ? new Uint8Array(msg.data) : new Uint8Array(), mimeType: msg.mimeType });
    };
    worker.onerror = (event) => { cleanup(); reject(new Error(event.message || 'worker error')); };
    // Transferable Object: kepemilikan buffer berpindah ke worker tanpa copy.
    worker.postMessage({ id, wasmName, compiler, input: buffer, optionsJson: JSON.stringify(options) }, [buffer]);
  });
}
