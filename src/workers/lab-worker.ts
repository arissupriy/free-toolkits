// LAB-1: mesin dunia di Web Worker dengan SQLite resmi ter-bundle
// (@sqlite.org/sqlite-wasm 3.55.0-build1, disetujui Aris 2026-12-16),
// in-memory tanpa OPFS — CSP tidak dilonggarkan, tanpa COOP/COEP.
// Lazy: chunk+wasm hanya dimuat halaman misi lab.
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { VirtualWorld, SEED_SQL } from '../lib/lab/world.ts';
import { officialAdapter } from '../lib/lab/sqlite-adapter.ts';
import { runCommand } from '../lib/lab/terminal.ts';

let world: VirtualWorld | null = null;
let bootMs = -1;
let history: string[] = [];

async function boot(cfg) {
  const t0 = performance.now();
  const sqlite3 = await sqlite3InitModule();
  const db = officialAdapter(sqlite3);
  db.exec(SEED_SQL);
  world = new VirtualWorld(db, cfg ?? {});
  history = [];
  bootMs = Math.round(performance.now() - t0);
  return bootMs;
}

self.onmessage = async (e: MessageEvent) => {
  const { id, type, request, line, detail, cfg, jenis, jumlah } = e.data ?? {};
  const t0 = performance.now();
  try {
    if (type === 'boot' || type === 'reset' || !world) {
      const ms = await boot(cfg);
      (self as any).postMessage({ id, ok: true, bootMs: ms, assessment: world!.assessment() });
      return;
    }
    if (type === 'request') {
      const response = world.handle(request);
      (self as any).postMessage({ id, ok: true, response, assessment: world.assessment(), roundTripMs: performance.now() - t0 });
    } else if (type === 'parallel') {
      const responses = world.handleParallel(request, Number(jumlah ?? 5));
      (self as any).postMessage({ id, ok: true, responses, assessment: world.assessment(), roundTripMs: performance.now() - t0 });
    } else if (type === 'command') {
      history.push(line);
      const result = runCommand(world, line, history);
      (self as any).postMessage({ id, ok: true, result, assessment: world.assessment(), roundTripMs: performance.now() - t0 });
    } else if (type === 'xss-callback') {
      if (jenis === 'stored') world.recordXssCallback(String(detail ?? ''));
      else if (jenis === 'dom') world.recordXssDom(String(detail ?? ''));
      else if (jenis === 'konteks') world.recordXssKonteks(String(detail ?? ''));
      else if (jenis === 'bypass') world.recordXssBypass(String(detail ?? ''));
      else if (jenis === 'mxss') world.recordMxss(String(detail ?? ''));
      else world.recordXssReflected(String(detail ?? ''));
      (self as any).postMessage({ id, ok: true, assessment: world.assessment() });
    } else if (type === 'assessment') {
      (self as any).postMessage({ id, ok: true, assessment: world.assessment(), bootMs });
    }
  } catch (err) {
    (self as any).postMessage({ id, ok: false, error: String((err as Error).message ?? err) });
  }
};
