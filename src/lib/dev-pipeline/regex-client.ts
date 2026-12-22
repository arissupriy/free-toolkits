// Regex client (#47 dual-engine): mode JS via regex-worker.ts dengan
// watchdog 1500 ms (terminate + recreate), mode RE2 via dev-lite.
// Posisi match mode RE2 dikonversi rune -> unit UTF-16 agar cocok
// dengan string JS (textarea/highlighter).
import { runDevJob } from './client';
import type { RegexMatch } from './regex-engine';

export type RegexRunResult =
  | { ok: true; engine: 'js' | 're2'; matches: RegexMatch[]; count: number; replaced?: string; elapsedMs: number }
  | { ok: false; code: 'SYNTAX_ERROR' | 'TIMEOUT_REDOS' | 'INTERNAL_ERROR'; message: string };

export const REDOS_TIMEOUT_MS = 1500;
export const REDOS_MESSAGE = 'Pola regex terdeteksi backtracking berlebihan (timeout 1.5s). Coba sederhanakan pola atau pakai mode RE2.';
export const REDOS_MESSAGE_EN = 'The regex pattern shows excessive backtracking (1.5s timeout). Try simplifying the pattern or use RE2 mode.';

// runeToUtf16Map: peta rune (code point) -> indeks unit UTF-16.
// Go regexp mengembalikan posisi rune; JS string memakai UTF-16.
export function runeToUtf16Map(text: string): number[] {
  const map: number[] = [0];
  let utf16 = 0;
  for (const ch of text) {
    utf16 += ch.length;
    map.push(utf16);
  }
  return map;
}

function convertRuneMatches(text: string, matches: RegexMatch[]): RegexMatch[] {
  const map = runeToUtf16Map(text);
  const cv = (r: number) => (r < 0 ? -1 : (map[r] ?? text.length));
  return matches.map((m) => ({
    start: cv(m.start),
    end: cv(m.end),
    text: m.text,
    groups: m.groups.map((g) => (g === null ? null : { start: cv(g.start), end: cv(g.end), text: g.text })),
  }));
}

// --- Mode JS (ECMAScript) dengan watchdog ---

let jsWorker: Worker | null = null;
let jsSeq = 0;

interface JsPending {
  resolve: (r: RegexRunResult) => void;
  timer: ReturnType<typeof setTimeout>;
}

const jsPending = new Map<number, JsPending>();

function getJsWorker(): Worker {
  if (jsWorker) return jsWorker;
  jsWorker = new Worker(new URL('../../workers/regex-worker.ts', import.meta.url), { type: 'module' });
  jsWorker.onmessage = (event: MessageEvent<{
    id: number; ok: boolean; matches?: RegexMatch[]; count?: number; replaced?: string; error?: string; elapsedMs?: number;
  }>) => {
    const msg = event.data;
    const p = jsPending.get(msg.id);
    if (!p) return;
    clearTimeout(p.timer);
    jsPending.delete(msg.id);
    if (msg.ok) {
      p.resolve({ ok: true, engine: 'js', matches: msg.matches ?? [], count: msg.count ?? 0, replaced: msg.replaced, elapsedMs: msg.elapsedMs ?? 0 });
    } else {
      p.resolve({ ok: false, code: 'SYNTAX_ERROR', message: msg.error ?? 'regex error' });
    }
  };
  jsWorker.onerror = (event) => {
    const err: RegexRunResult = { ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
    for (const [, p] of jsPending) {
      clearTimeout(p.timer);
      p.resolve(err);
    }
    jsPending.clear();
  };
  return jsWorker;
}

export function runJsRegex(
  pattern: string,
  flags: string,
  input: string,
  replace = '',
  replaceMode = false,
  locale: 'id' | 'en' = 'id',
): Promise<RegexRunResult> {
  const id = ++jsSeq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      // Watchdog: pola tidak kembali dalam 1,5 detik → bunuh worker.
      jsPending.delete(id);
      if (jsWorker) {
        jsWorker.terminate();
        jsWorker = null;
      }
      resolve({ ok: false, code: 'TIMEOUT_REDOS', message: locale === 'en' ? REDOS_MESSAGE_EN : REDOS_MESSAGE });
    }, REDOS_TIMEOUT_MS);
    jsPending.set(id, { resolve, timer });
    try {
      getJsWorker().postMessage({ id, pattern, flags, input, replace, replaceMode });
    } catch (e) {
      clearTimeout(timer);
      jsPending.delete(id);
      resolve({ ok: false, code: 'INTERNAL_ERROR', message: e instanceof Error ? e.message : String(e) });
    }
  });
}

// --- Mode RE2 (Go, dev-lite) ---

interface Re2Out {
  matches: RegexMatch[];
  count: number;
}

export async function runRe2Regex(
  pattern: string,
  flags: string,
  input: string,
  replace = '',
  replaceMode = false,
  locale: 'id' | 'en' = 'id',
): Promise<RegexRunResult> {
  const res = await runDevJob('regex-re2', input, { pattern, flags, replace, replaceMode, locale });
  if (!res.ok) {
    return { ok: false, code: res.code === 'SYNTAX_ERROR' ? 'SYNTAX_ERROR' : 'INTERNAL_ERROR', message: res.message };
  }
  if (replaceMode) {
    return {
      ok: true,
      engine: 're2',
      matches: [],
      count: typeof res.meta?.count === 'number' ? res.meta.count : 0,
      replaced: res.output,
      elapsedMs: res.elapsedMs,
    };
  }
  let parsed: Re2Out = { matches: [], count: 0 };
  try {
    parsed = JSON.parse(res.output) as Re2Out;
  } catch {
    return { ok: false, code: 'INTERNAL_ERROR', message: locale === 'en' ? 'The RE2 response is not JSON.' : 'Respons RE2 bukan JSON.' };
  }
  return {
    ok: true,
    engine: 're2',
    matches: convertRuneMatches(input, parsed.matches ?? []),
    count: parsed.count ?? 0,
    elapsedMs: res.elapsedMs,
  };
}
