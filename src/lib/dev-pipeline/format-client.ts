// Client format worker (#45 SQL + #46 Beautify): satu module worker
// persisten (prettier-worker.ts) + stale-job discard, mengikuti pola
// dev-client.ts. Input dibatasi 25 MB seperti tool dev lainnya.
import { MAX_INPUT_BYTES } from './client';
import { translateEngineMessage } from './engine-i18n';
import { runSchemaJob } from './schema-client';
import type { BeautifyLanguage, KeywordCase, MinifyLanguage } from './format-engine';

export type FormatJobResponse =
  | { ok: true; output: string; elapsedMs: number }
  | { ok: false; error: string; elapsedMs: number };

interface Pending {
  resolve: (r: FormatJobResponse) => void;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/prettier-worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; output?: string; error?: string; elapsedMs?: number }>) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return; // respons usang
    pending.delete(msg.id);
    if (msg.ok) p.resolve({ ok: true, output: msg.output ?? '', elapsedMs: msg.elapsedMs ?? 0 });
    else p.resolve({ ok: false, error: msg.error ?? 'format error', elapsedMs: msg.elapsedMs ?? 0 });
  };
  worker.onerror = (event) => {
    const err: FormatJobResponse = { ok: false, error: event.message || 'worker error', elapsedMs: 0 };
    for (const [, p] of pending) p.resolve(err);
    pending.clear();
    // Worker rusak: buang agar job berikutnya membuat worker baru.
    worker.terminate();
    worker = null;
  };
  return worker;
}

function runJob(job: Record<string, unknown>): Promise<FormatJobResponse> {
  const input = job.input as string;
  if (new TextEncoder().encode(input).length > MAX_INPUT_BYTES) {
    return Promise.resolve({ ok: false, error: 'Input melebihi batas 25 MB.', elapsedMs: 0 });
  }
  const id = ++seq;
  return new Promise((resolve) => {
    pending.set(id, { resolve });
    getWorker().postMessage({ id, ...job });
  });
}

export async function formatSql(input: string, dialect: string, keywordCase: KeywordCase, locale?: 'id' | 'en'): Promise<FormatJobResponse> {
  const res = await runJob({ kind: 'sql', input, dialect, keywordCase });
  if (!res.ok && locale === 'en') return { ...res, error: translateEngineMessage(res.error) };
  return res;
}

export async function beautify(code: string, language: BeautifyLanguage, locale?: 'id' | 'en'): Promise<FormatJobResponse> {
  const res = await runJob({ kind: 'prettier', input: code, language });
  if (!res.ok && locale === 'en') return { ...res, error: translateEngineMessage(res.error) };
  return res;
}

// minifyText (DEV-4): minify lewat dev-schema.wasm (tdewolff/minify/v2).
// Mengembalikan FormatJobResponse yang sama dengan beautify agar halaman
// #46 bisa memakai satu runner untuk kedua mode.
export async function minifyText(code: string, language: MinifyLanguage, locale?: 'id' | 'en'): Promise<FormatJobResponse> {
  const started = Date.now();
  const res = await runSchemaJob('code-minify', code, { language, locale });
  if (!res.ok) return { ok: false, error: res.message, elapsedMs: Date.now() - started };
  return { ok: true, output: res.output, elapsedMs: res.elapsedMs };
}

// createFormatRunner: tiap run() baru membatalkan hasil run() sebelumnya.
export function createFormatRunner() {
  let current = 0;
  return {
    run(job: () => Promise<FormatJobResponse>): Promise<FormatJobResponse | null> {
      const my = ++current;
      return job().then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}
