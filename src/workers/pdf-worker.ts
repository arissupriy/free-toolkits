/// <reference lib="webworker" />
// Dedicated PDF Worker (spec §4B.2): SATU worker untuk pdf-core.wasm
// (Go standar — glue wasm_exec_go.js, jangan dicampur glue TinyGo).
// Antrean FIFO dijaga sisi klien (client.ts menjalankan satu job pada satu
// waktu); worker ini memproses pesan berurutan apa adanya.
// Nama file ber-hash diselesaikan dari wasm-manifest.json di sini — halaman
// tidak pernah mereferensikan .wasm secara langsung.
import manifest from '../generated/wasm-manifest.json';
import { framePayloads, splitFramed, type PdfErrorCode, type PdfJobRequest, type PdfJobResponse } from '../lib/pdf-pipeline/types';

interface Manifest { [name: string]: string }
const wasmFile = (manifest as Manifest)['pdf-core'];

type InMsg = PdfJobRequest | { type: 'cancel'; jobId: string };

interface PdfCoreResult {
  ok: boolean;
  data?: Uint8Array;
  mimeType?: string;
  metaJson?: string;
  code?: string;
  error?: string;
}

const scope = self as unknown as {
  Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> };
  __pdfCoreExec?: (jobId: string, action: string, input: Uint8Array, optionsJson: string) => PdfCoreResult;
  __pdfCoreCancel?: (jobId: string) => void;
  importScripts: (...urls: string[]) => void;
  onmessage: ((event: MessageEvent<InMsg>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

let initPromise: Promise<void> | null = null;

function init(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!wasmFile) throw new Error('pdf-core tidak ada di wasm-manifest; jalankan npm run build:wasm');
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
    for (let i = 0; i < 300 && typeof scope.__pdfCoreExec !== 'function'; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (typeof scope.__pdfCoreExec !== 'function') throw new Error('__pdfCoreExec tidak terdaftar oleh pdf-core.wasm');
  })();
  return initPromise;
}

scope.onmessage = async (event) => {
  const msg = event.data as InMsg;
  if ((msg as { type?: string }).type === 'cancel') {
    try { scope.__pdfCoreCancel?.((msg as { jobId: string }).jobId); } catch { /* best-effort */ }
    return;
  }
  const req = msg as PdfJobRequest;
  const post = (m: PdfJobResponse, transfer?: Transferable[]) => scope.postMessage(m, transfer);
  try {
    post({ jobId: req.jobId, type: 'PROGRESS', percent: 5, stage: 'Memuat modul PDF…' });
    await init();
    post({ jobId: req.jobId, type: 'PROGRESS', percent: 40, stage: 'Memproses PDF…' });
    const framed = framePayloads(req.files.map((f) => new Uint8Array(f.buffer)));
    const optionsJson = JSON.stringify({
      names: req.files.map((f) => f.name),
      password: req.password ?? '',
      options: req.options ?? {},
    });
    const res = scope.__pdfCoreExec!(req.jobId, req.action, framed, optionsJson);
    if (!res.ok) {
      post({
        jobId: req.jobId, type: 'ERROR',
        code: (res.code ?? 'INTERNAL_ERROR') as PdfErrorCode,
        message: res.error ?? 'kesalahan pdf-core',
      });
      return;
    }
    const meta = res.metaJson ? (JSON.parse(res.metaJson) as Record<string, unknown>) : {};
    const descs = (meta.outputs as Array<{ filename: string; mimeType: string }> | undefined) ?? [];
    const raw = res.data ?? new Uint8Array();
    const framedBuf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
    const parts = splitFramed(framedBuf);
    const outputs = parts.map((p, i) => {
      const buffer = p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) as ArrayBuffer;
      return {
        filename: descs[i]?.filename ?? `output-${i + 1}.pdf`,
        mimeType: descs[i]?.mimeType ?? 'application/pdf',
        buffer,
      };
    });
    post({ jobId: req.jobId, type: 'DONE', outputs, meta }, outputs.map((o) => o.buffer));
  } catch (err) {
    post({
      jobId: req.jobId, type: 'ERROR', code: 'INTERNAL_ERROR',
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
