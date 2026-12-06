// Client #158 — @jridgewell/trace-mapping 0.3.31 (Tier-3, lazy).
// Diimpor dinamis agar 0 KB di halaman lain. API dibaca dari
// node_modules/@jridgewell/trace-mapping/types/trace-mapping.d.mts:
//   new TraceMap(mapInput) — menerima string JSON atau objek
//   originalPositionFor(map, {line (1-based), column (0-based)})
//   sourceContentFor(map, source) — string | null
//   eachMapping(map, cb)
export interface MappedFrame {
  index: number;
  raw: string;
  fnName: string;
  genLine: number;
  genColumn: number;
  source: string | null;
  line: number | null;
  column: number | null;
  name: string | null;
  mapped: boolean;
}

export interface SourceEntry {
  source: string;
  hasContent: boolean;
  contentLength: number;
}

export interface TraceMapHandle {
  sources: SourceEntry[];
  file: string | null;
  mapLineCount: number;
}

type TraceMapModule = typeof import('@jridgewell/trace-mapping');

let modPromise: Promise<TraceMapModule> | null = null;

function loadModule(): Promise<TraceMapModule> {
  if (!modPromise) modPromise = import('@jridgewell/trace-mapping');
  return modPromise;
}

// parseStackFrames: ekstrak baris stack trace (Chrome/Firefox/Node).
// Mendukung "at fn (url:line:col)", "at url:line:col", "url:line:col".
export function parseStackFrames(trace: string): Array<{ raw: string; fnName: string; genLine: number; genColumn: number }> {
  const frames: Array<{ raw: string; fnName: string; genLine: number; genColumn: number }> = [];
  for (const line of trace.split('\n')) {
    const raw = line.trim();
    if (!raw) continue;
    // Cari ":line:col" terakhir di baris (menangani URL dengan port).
    const m = raw.match(/:(\d+):(\d+)\)?\s*$/);
    if (!m) continue;
    const genLine = Number(m[1]);
    const genColumn = Number(m[2]);
    if (!Number.isFinite(genLine) || !Number.isFinite(genColumn) || genLine < 1) continue;
    let fnName = '';
    const atMatch = raw.match(/^\s*at\s+(.+?)\s*\(/);
    if (atMatch) fnName = atMatch[1];
    frames.push({ raw, fnName, genLine, genColumn });
  }
  return frames;
}

export async function loadTraceMap(mapText: string): Promise<{ handle: TraceMapHandle; map: unknown }> {
  const mod = await loadModule();
  let parsed: unknown = mapText;
  try {
    parsed = JSON.parse(mapText) as unknown;
  } catch {
    // Bukan JSON objek — TraceMap menerima string juga; biarkan apa adanya.
  }
  const map = new mod.TraceMap(parsed as never);
  const sources: SourceEntry[] = (map.sources ?? []).map((s: string) => {
    const content = mod.sourceContentFor(map, s);
    return { source: s, hasContent: content !== null, contentLength: content?.length ?? 0 };
  });
  return {
    handle: { sources, file: map.file ?? null, mapLineCount: sources.length },
    map,
  };
}

export async function mapFrames(
  map: unknown,
  frames: Array<{ raw: string; fnName: string; genLine: number; genColumn: number }>,
): Promise<MappedFrame[]> {
  const mod = await loadModule();
  const tm = map as Parameters<typeof mod.originalPositionFor>[0];
  return frames.map((f, i) => {
    // originalPositionFor: line 1-based, column 0-based (stack trace
    // memberi kolom 1-based, jadi dikurangi 1).
    const pos = mod.originalPositionFor(tm, { line: f.genLine, column: Math.max(0, f.genColumn - 1) });
    if (pos.source === null || pos.line === null) {
      return { index: i, raw: f.raw, fnName: f.fnName, genLine: f.genLine, genColumn: f.genColumn, source: null, line: null, column: null, name: null, mapped: false };
    }
    return {
      index: i, raw: f.raw, fnName: f.fnName, genLine: f.genLine, genColumn: f.genColumn,
      source: pos.source, line: pos.line, column: pos.column, name: pos.name ?? null, mapped: true,
    };
  });
}

export async function getSourceContent(map: unknown, source: string): Promise<string | null> {
  const mod = await loadModule();
  const tm = map as Parameters<typeof mod.sourceContentFor>[0];
  return mod.sourceContentFor(tm, source);
}
