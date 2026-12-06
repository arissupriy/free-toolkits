/// <reference lib="webworker" />
// Regex Worker (#47 mode ECMAScript): menjalankan RegExp JS di thread
// terpisah agar pola catastrophic backtracking tidak membekukan UI.
// Client (regex-client.ts) menerapkan watchdog 1500 ms: bila worker
// tidak menjawab, worker di-terminate dan dibuat ulang. Tanpa akses
// jaringan, tanpa DOM.
import { execJsRegex } from '../lib/dev-pipeline/regex-engine';

type Job = {
  id: number;
  pattern: string;
  flags: string;
  input: string;
  replace: string;
  replaceMode: boolean;
};

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Job>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = (event) => {
  const job = event.data;
  const started = Date.now();
  try {
    const res = execJsRegex(job.pattern, job.flags, job.input, job.replace, job.replaceMode);
    scope.postMessage({
      id: job.id,
      ok: true,
      matches: res.matches,
      count: res.count,
      replaced: res.replaced,
      elapsedMs: Date.now() - started,
    });
  } catch (err) {
    scope.postMessage({ id: job.id, ok: false, error: err instanceof Error ? err.message : String(err), elapsedMs: Date.now() - started });
  }
};
