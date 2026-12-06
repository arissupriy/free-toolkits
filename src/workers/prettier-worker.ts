/// <reference lib="webworker" />
// Format Worker (#45 SQL + #46 Beautify): satu module worker untuk
// sql-formatter dan prettier/standalone. Pustaka dimuat LAZY lewat
// format-engine (dynamic import) — halaman tool lain tidak membayar
// biaya bundle-nya. Tanpa akses jaringan, tanpa DOM.
import { formatSqlText, beautifyText } from '../lib/dev-pipeline/format-engine';
import type { BeautifyLanguage, KeywordCase } from '../lib/dev-pipeline/format-engine';

type Job =
  | { id: number; kind: 'sql'; input: string; dialect: string; keywordCase: KeywordCase }
  | { id: number; kind: 'prettier'; input: string; language: BeautifyLanguage };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Job>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = async (event) => {
  const job = event.data;
  const started = Date.now();
  try {
    const output =
      job.kind === 'sql'
        ? formatSqlText(job.input, job.dialect, job.keywordCase)
        : await beautifyText(job.input, job.language);
    scope.postMessage({ id: job.id, ok: true, output, elapsedMs: Date.now() - started });
  } catch (err) {
    scope.postMessage({ id: job.id, ok: false, error: err instanceof Error ? err.message : String(err), elapsedMs: Date.now() - started });
  }
};
