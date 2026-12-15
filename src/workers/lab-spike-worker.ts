// LAB-0 spike: mesin dunia di Web Worker (pola AGENTS: wasm di Worker).
// sql.js self-host /sqlite/* yang sama dengan sqlite-viewer; CSP tidak
// dilonggarkan. Mengukur boot engine + round-trip router untuk laporan.
import { VirtualWorld, SEED_SQL } from '../lib/lab-spike/engine.ts';
import { runCommand } from '../lib/lab-spike/terminal.ts';

declare const importScripts: (...urls: string[]) => void;
declare const initSqlJs: (opts: unknown) => Promise<any>;

let world: VirtualWorld | null = null;
let bootMs = -1;
let history: string[] = [];

async function boot() {
  const t0 = performance.now();
  importScripts('/sqlite/sql-wasm-browser.js');
  const SQL = await initSqlJs({ locateFile: (f: string) => '/sqlite/' + f });
  const db = new SQL.Database();
  db.exec(SEED_SQL);
  world = new VirtualWorld({ exec: (sql: string) => db.exec(sql) });
  history = [];
  bootMs = Math.round(performance.now() - t0);
  return bootMs;
}

self.onmessage = async (e: MessageEvent) => {
  const { id, type, request, line, detail } = e.data ?? {};
  const t0 = performance.now();
  try {
    if (type === 'boot' || type === 'reset' || !world) {
      const ms = await boot();
      (self as any).postMessage({ id, ok: true, bootMs: ms, assessment: world!.assessment() });
      return;
    }
    if (type === 'request') {
      const response = world.handle(request);
      (self as any).postMessage({ id, ok: true, response, assessment: world.assessment(), roundTripMs: performance.now() - t0 });
    } else if (type === 'command') {
      history.push(line);
      const result = runCommand(world, line, history);
      (self as any).postMessage({ id, ok: true, result, assessment: world.assessment(), roundTripMs: performance.now() - t0 });
    } else if (type === 'xss-callback') {
      world.recordXssCallback(String(detail ?? ''));
      (self as any).postMessage({ id, ok: true, assessment: world.assessment() });
    } else if (type === 'assessment') {
      (self as any).postMessage({ id, ok: true, assessment: world.assessment(), bootMs });
    }
  } catch (err) {
    (self as any).postMessage({ id, ok: false, error: String((err as Error).message ?? err) });
  }
};
