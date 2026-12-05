/// <reference lib="webworker" />
// Generic Web Worker loader. Berjalan di luar main thread.
// Memuat glue script sesuai compiler, lalu instantiate .wasm secara streaming.

interface RunMessage {
  id: number;
  wasmName: string;
  compiler: 'tinygo' | 'go';
  input: ArrayBuffer;
  optionsJson: string;
}

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  wasmRun?: (input: Uint8Array, optionsJson: string) => {
    ok: boolean; data?: Uint8Array; mimeType?: string; error?: string;
  };
  importScripts: (...urls: string[]) => void;
  onmessage: ((event: MessageEvent<RunMessage>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

let ready: Promise<void> | null = null;

function init(wasmName: string, compiler: 'tinygo' | 'go'): Promise<void> {
  if (ready) return ready;
  ready = (async () => {
    scope.importScripts(`/wasm/wasm_exec_${compiler}.js`);
    const go = new scope.Go();
    let instance: WebAssembly.Instance;
    try {
      ({ instance } = await WebAssembly.instantiateStreaming(fetch(`/wasm/${wasmName}.wasm`), go.importObject));
    } catch {
      const bytes = await (await fetch(`/wasm/${wasmName}.wasm`)).arrayBuffer();
      ({ instance } = await WebAssembly.instantiate(bytes, go.importObject));
    }
    void go.run(instance); // tidak di-await: program Go berjalan selama worker hidup
    for (let i = 0; i < 200 && typeof scope.wasmRun !== 'function'; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (typeof scope.wasmRun !== 'function') throw new Error('wasmRun tidak terdaftar oleh modul wasm');
  })();
  return ready;
}

scope.onmessage = async (event) => {
  const { id, wasmName, compiler, input, optionsJson } = event.data;
  try {
    await init(wasmName, compiler);
    const result = scope.wasmRun!(new Uint8Array(input), optionsJson);
    if (!result.ok) {
      scope.postMessage({ id, ok: false, error: result.error ?? 'tool error' });
      return;
    }
    const data = result.data ?? new Uint8Array();
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    scope.postMessage({ id, ok: true, data: buffer, mimeType: result.mimeType }, [buffer]);
  } catch (err) {
    scope.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
