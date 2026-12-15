// Worker Graphviz (TAM-6): @hpcc-js/wasm-graphviz 1.32.1
// (wrapper Apache-2.0; Graphviz 16.1.2 EPL-2.0 di dalamnya,
// notice public/licenses/graphviz-EPL-2.0.txt). Wasm tertanam
// di chunk worker ini, lazy hanya halaman graphviz.
import { Graphviz } from '@hpcc-js/wasm-graphviz';

let siap: Promise<Graphviz> | null = null;
self.onmessage = async (ev: MessageEvent) => {
  const { id, kode, engine } = ev.data ?? {};
  try {
    siap ??= Graphviz.load();
    const gv = await siap;
    const svg = gv.layout(kode, 'svg', engine);
    (self as any).postMessage({ id, svg });
  } catch (e: any) {
    (self as any).postMessage({ id, error: String(e?.message ?? e) });
  }
};
