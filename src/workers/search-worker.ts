/// <reference lib="webworker" />
// Search Worker: memuat search.wasm (TinyGo) dan menjawab kueri pencarian
// katalog. Nama file ber-hash diselesaikan DI SINI dari wasm-manifest.json —
// halaman tidak pernah mereferensikan .wasm (guardrail first paint beranda).
// Glue yang dipakai selalu TinyGo; tidak dicampur dengan glue Go standar.
import manifest from '../generated/wasm-manifest.json';

interface Manifest { [name: string]: string }
const wasmFile = (manifest as Manifest)['search'];

type InMsg =
  | { type: 'init' }
  | { type: 'query'; id: number; query: string; limit: number };

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  wasmRun?: (input: Uint8Array, optionsJson: string) => { ok: boolean; data?: Uint8Array; error?: string };
  importScripts: (...urls: string[]) => void;
  onmessage: ((event: MessageEvent<InMsg>) => void) | null;
  postMessage: (message: unknown) => void;
};

let initPromise: Promise<void> | null = null;

function init(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!wasmFile) throw new Error('search tidak ada di wasm-manifest');
    scope.importScripts('/wasm/wasm_exec_tinygo.js');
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
    for (let i = 0; i < 200 && typeof scope.wasmRun !== 'function'; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (typeof scope.wasmRun !== 'function') throw new Error('wasmRun tidak terdaftar oleh search.wasm');
  })();
  return initPromise;
}

scope.onmessage = async (event) => {
  const msg = event.data;
  if (msg.type === 'init') {
    try {
      await init();
      scope.postMessage({ type: 'ready' });
    } catch (err) {
      scope.postMessage({ type: 'init-error', error: err instanceof Error ? err.message : String(err) });
    }
    return;
  }
  if (msg.type === 'query') {
    try {
      await init();
      const res = scope.wasmRun!(new TextEncoder().encode(msg.query), JSON.stringify({ limit: msg.limit }));
      if (!res.ok) throw new Error(res.error ?? 'search error');
      const json = new TextDecoder().decode(res.data ?? new Uint8Array());
      scope.postMessage({ type: 'result', id: msg.id, ok: true, json });
    } catch (err) {
      scope.postMessage({ type: 'result', id: msg.id, ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
};
