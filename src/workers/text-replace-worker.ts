// Worker engine JavaScript + Literal tool #74 — pola regex JS bisa
// ReDoS (backtracking katastrofik), jadi TIDAK PERNAH dijalankan di
// main thread. Mengikuti pola regex-worker.ts (#47): client memberi
// watchdog; bila terlampaui, worker di-terminate (satu-satunya cara
// menghentikan loop regex yang sedang berjalan) lalu dibuat ulang.
import { jsRegexReplace, literalReplace, type ReplaceOutcome } from '../lib/text-pipeline/find-replace';

interface ReplaceRequest {
  id: number;
  engine: 'javascript' | 'literal';
  input: string;
  pattern: string;
  replacement: string;
  flags: string;
  wholeWord: boolean;
  caseSensitive: boolean;
}

interface ReplaceResponse {
  id: number;
  ok: boolean;
  outcome?: ReplaceOutcome;
  error?: string;
  elapsedMs: number;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ReplaceRequest>) => void) | null;
  postMessage: (msg: ReplaceResponse) => void;
};

scope.onmessage = (e: MessageEvent<ReplaceRequest>) => {
  const req = e.data;
  const started = performance.now();
  try {
    const outcome =
      req.engine === 'javascript'
        ? jsRegexReplace(req.input, {
            pattern: req.pattern,
            replacement: req.replacement,
            flags: req.flags,
            wholeWord: req.wholeWord,
          })
        : literalReplace(req.input, {
            needle: req.pattern,
            replacement: req.replacement,
            caseSensitive: req.caseSensitive,
            wholeWord: req.wholeWord,
          });
    scope.postMessage({ id: req.id, ok: true, outcome, elapsedMs: performance.now() - started });
  } catch (err) {
    scope.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: performance.now() - started,
    });
  }
};
