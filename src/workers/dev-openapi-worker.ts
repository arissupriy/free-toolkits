/// <reference lib="webworker" />
// Dev-OpenAPI Worker: satu worker persisten untuk modul domain dev-openapi.wasm
// (Go standar). FIFO implisit — pesan diproses berurutan; client yang membuang
// respons usang (stale-job discard). Glue selalu Go standar, tidak dicampur
// dengan glue TinyGo. Nama file ber-hash diselesaikan di sini dari
// wasm-manifest.json agar halaman tidak pernah mereferensikan .wasm.
// Worker ini lazy: hanya diinisialisasi saat tool Tier-2 dibuka.
import manifest from '../generated/wasm-manifest.json';

interface Manifest { [name: string]: string }
const wasmFile = (manifest as Manifest)['dev-openapi'];

type ExecResult = {
  ok: boolean;
  data?: Uint8Array;
  mimeType?: string;
  metaJson?: string;
  error?: string;
};

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  __devOpenApiExec?: (tool: string, input: Uint8Array, optionsJson: string) => ExecResult;
  importScripts: (...urls: string[]) => void;
  onmessage: ((event: MessageEvent<{ id: number; action: string; input: ArrayBuffer; optionsJson: string }>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

let initPromise: Promise<void> | null = null;

function init(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!wasmFile) throw new Error('dev-openapi tidak ada di wasm-manifest');
    scope.importScripts('/wasm/wasm_exec_go.js');
    const go = new scope.Go();
    const url = `/wasm/${wasmFile}`;
    let instance: WebAssembly.Instance;
    try {
      ({ instance } = await WebAssembly.instantiateStreaming(fetch(url), go.importObject));
    } catch {
      const bytes = await (await fetch(url)).arrayBuffer();
      ({ instance } = await WebAssembly.instantiate(bytes, go.importObject));
    }
    void go.run(instance); // program Go hidup selama worker hidup
    for (let i = 0; i < 200 && typeof scope.__devOpenApiExec !== 'function'; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (typeof scope.__devOpenApiExec !== 'function') throw new Error('__devOpenApiExec tidak terdaftar oleh dev-openapi.wasm');
  })();
  return initPromise;
}

scope.onmessage = async (event) => {
  const { id, action, input, optionsJson } = event.data;
  const started = Date.now();
  try {
    await init();
    const res = scope.__devOpenApiExec!(action, new Uint8Array(input), optionsJson);
    if (!res.ok) {
      scope.postMessage({ id, ok: false, error: res.error ?? 'tool error', elapsedMs: Date.now() - started });
      return;
    }
    const data = res.data ?? new Uint8Array();
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    scope.postMessage(
      { id, ok: true, data: buffer, metaJson: res.metaJson ?? '', elapsedMs: Date.now() - started },
      [buffer],
    );
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err), elapsedMs: Date.now() - started });
  }
};
