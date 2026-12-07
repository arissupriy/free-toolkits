/// <reference lib="webworker" />
// Dedicated comp-core Worker (#87): SATU worker untuk comp-core.wasm
// (Go standar — glue wasm_exec_go.js, JANGAN dicampur glue TinyGo).
// Protokol sesi streaming modul: begin -> feed(chunk 4 MiB)* -> finish;
// progres per potongan; Batal = pesan cancel kooperatif (diperiksa di
// antara potongan) + terminate/respawn keras di sisi klien (preseden
// pdf-core). Nama file ber-hash diselesaikan dari wasm-manifest.json.
import manifest from '../generated/wasm-manifest.json';
import { FILE_ERROR_CODES } from '../lib/file-pipeline/types';

interface Manifest { [name: string]: string }
const wasmFile = (manifest as Manifest)['comp-core'];

export interface CompWorkerRequest {
  id: number;
  op: 'run';
  payload: {
    blob: Blob;
    format: string;
    mode: 'compress' | 'decompress';
    level?: number;
    maxOutputBytes?: number;
  };
}

type InMsg = CompWorkerRequest | { type: 'cancel'; id?: number };

interface CompCoreResult {
  ok: boolean;
  data?: Uint8Array;
  mimeType?: string;
  metaJson?: string;
  code?: string;
  error?: string;
}

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  __compCoreExec?: (jobId: string, action: string, input: Uint8Array, optionsJson: string) => CompCoreResult;
  __compCoreCancel?: (jobId: string) => void;
  importScripts: (...urls: string[]) => void;
  onmessage: ((event: MessageEvent<InMsg>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

const CHUNK = 4 * 1024 * 1024;
const cancelled = new Set<number>();

let initPromise: Promise<void> | null = null;

function init(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!wasmFile) throw new Error('comp-core tidak ada di wasm-manifest; jalankan npm run build:wasm');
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
    for (let i = 0; i < 300 && typeof scope.__compCoreExec !== 'function'; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (typeof scope.__compCoreExec !== 'function') throw new Error('__compCoreExec tidak terdaftar oleh comp-core.wasm');
  })();
  return initPromise;
}

function postError(id: number, code: string, message: string): void {
  scope.postMessage({ id, type: 'error', code, message });
}

function postChunk(id: number, data: Uint8Array): void {
  if (!data.length) return;
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  scope.postMessage({ id, type: 'chunk', data: buffer }, [buffer]);
}

async function runJob(req: CompWorkerRequest): Promise<void> {
  const { id, payload } = req;
  const jobId = `comp-${id}`;
  const exec = () => scope.__compCoreExec!;
  try {
    await init();
    const options: Record<string, unknown> = { format: payload.format, mode: payload.mode };
    if (payload.level !== undefined) options.level = payload.level;
    if (payload.maxOutputBytes !== undefined) options.maxOutputBytes = payload.maxOutputBytes;
    let res = exec()(jobId, 'begin', new Uint8Array(0), JSON.stringify(options));
    if (!res.ok) return postError(id, res.code ?? 'INTERNAL_ERROR', res.error ?? 'comp-core gagal memulai sesi');

    const total = payload.blob.size;
    let processed = 0;
    let meta: { inBytes?: number; outBytes?: number } = {};
    for (let off = 0; off < total; off += CHUNK) {
      if (cancelled.has(id)) {
        cancelled.delete(id);
        try { scope.__compCoreCancel?.(jobId); } catch { /* best-effort */ }
        return postError(id, FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
      }
      const chunk = new Uint8Array(await payload.blob.slice(off, Math.min(off + CHUNK, total)).arrayBuffer());
      res = exec()(jobId, 'feed', chunk, '');
      if (!res.ok) return postError(id, res.code ?? 'INTERNAL_ERROR', res.error ?? 'comp-core gagal memproses');
      if (res.data) postChunk(id, res.data);
      processed += chunk.length;
      scope.postMessage({ id, type: 'progress', processed, total });
    }
    if (cancelled.has(id)) {
      cancelled.delete(id);
      try { scope.__compCoreCancel?.(jobId); } catch { /* best-effort */ }
      return postError(id, FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
    }
    res = exec()(jobId, 'finish', new Uint8Array(0), '');
    if (!res.ok) return postError(id, res.code ?? 'INTERNAL_ERROR', res.error ?? 'comp-core gagal menyelesaikan');
    if (res.data) postChunk(id, res.data);
    if (res.metaJson) meta = JSON.parse(res.metaJson) as { inBytes?: number; outBytes?: number } | undefined ?? {};
    scope.postMessage({
      id, type: 'done',
      result: { inBytes: meta.inBytes ?? total, outBytes: meta.outBytes ?? 0 },
    });
  } catch (err) {
    postError(id, 'INTERNAL_ERROR', err instanceof Error ? err.message : String(err));
  }
}

scope.onmessage = (event) => {
  const msg = event.data as InMsg;
  if ((msg as { type?: string }).type === 'cancel') {
    const cid = (msg as { id?: number }).id;
    if (typeof cid === 'number') cancelled.add(cid);
    return;
  }
  const req = msg as CompWorkerRequest;
  if (req.op === 'run') void runJob(req);
};
