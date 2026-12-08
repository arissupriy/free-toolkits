// Mesin optimasi #109: SVGO 4.1.0 dijalankan plugin-demi-plugin secara
// kumulatif (parse → satu plugin → stringify → ulangi dari hasil terakhir)
// agar HEMAT BYTE PER PLUGIN terukur persis dan jumlahnya selalu sama
// dengan total hemat (gerbang konsep §3.C). Berjalan di Web Worker
// (src/workers/svg-optimizer-worker.ts) — tidak pernah di main thread.
//
// Pipeline memakai submodul inti SVGO sendiri (parser/stringifier/
// invokePlugins) karena optimize() bawaan menarik seluruh ±65 plugin;
// lihat plugins.ts untuk alasan subset (U5, delta 07-06).

/* eslint-disable @typescript-eslint/no-explicit-any */
import { parseSvg } from '../../../node_modules/svgo/lib/parser.js';
import { stringifySvg } from '../../../node_modules/svgo/lib/stringifier.js';
import { invokePlugins } from '../../../node_modules/svgo/lib/svgo/plugins.js';
import { PLUGIN_DEFS, PLUGIN_MAP } from './plugins.ts';

const encoder = new TextEncoder();
export const byteLen = (s: string): number => encoder.encode(s).length;

export interface PluginSavings {
  name: string;
  before: number;
  after: number;
  saved: number;
}

export interface OptimizeBreakdown {
  output: string;
  inputBytes: number;
  outputBytes: number;
  perPlugin: PluginSavings[];
}

function parseChecked(svg: string): any {
  const ast = parseSvg(svg);
  const rootEl = (ast.children ?? []).find((n: any) => n.type === 'element');
  if (!rootEl || rootEl.name !== 'svg') {
    throw new Error('Dokumen ini bukan SVG: elemen akar <svg> tidak ditemukan.');
  }
  return ast;
}

/**
 * Optimalkan `svg` dengan plugin `enabled` (nama) dalam urutan kanonis
 * PLUGIN_DEFS. Nama tak dikenal ditolak keras. `onProgress` dipanggil
 * (0..1) sesudah tiap plugin — dipakai Worker untuk bilah progres; batal
 * ditangani klien dengan terminate + respawn (pola worker repo).
 */
export function optimizeWithBreakdown(
  svg: string,
  enabled: string[],
  onProgress?: (ratio: number) => void,
): OptimizeBreakdown {
  for (const name of enabled) {
    if (!PLUGIN_MAP[name]) throw new Error(`Plugin tidak dikenal: ${name}`);
  }
  parseChecked(svg); // validasi awal: error parse muncul sebelum kerja panjang
  const enabledSet = new Set(enabled);
  const queue = PLUGIN_DEFS.filter((d) => enabledSet.has(d.name));
  const perPlugin: PluginSavings[] = [];
  let current = svg;
  queue.forEach((def, idx) => {
    const before = byteLen(current);
    const ast = parseSvg(current);
    invokePlugins(ast, {}, [{ name: def.name, params: {}, fn: def.mod.fn }], null, { floatPrecision: 3 });
    current = stringifySvg(ast) as unknown as string;
    const after = byteLen(current);
    perPlugin.push({ name: def.name, before, after, saved: before - after });
    onProgress?.((idx + 1) / queue.length);
  });
  return {
    output: current,
    inputBytes: byteLen(svg),
    outputBytes: byteLen(current),
    perPlugin,
  };
}

/** Ukuran gzip (byte) lewat CompressionStream platform — tanpa pustaka. */
export async function gzipByteLen(text: string): Promise<number> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return buf.byteLength;
}
