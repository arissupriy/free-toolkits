// Worker optimizer SVG #109 (DSG-6): SVGO 4.1.0 subset (U5) berjalan DI
// SINI — lazy, hanya dimuat halaman #109, tidak pernah di main thread
// (delta 07-06/07-13). Satu pesan = satu putaran optimasi penuh dengan
// rincian hemat per plugin; progres diposting per plugin; Batal dari
// klien = terminate + respawn (pola worker repo). SVG pengguna tidak
// pernah meninggalkan perangkat.
import { optimizeWithBreakdown, gzipByteLen } from '../lib/svg-pipeline/optimize.ts';

export interface SvgOptimizeRequest {
  id: number;
  type: 'optimize';
  svg: string;
  enabled: string[];
}

export type SvgOptimizeResponse =
  | { id: number; type: 'progress'; ratio: number }
  | {
      id: number;
      type: 'done';
      output: string;
      inputBytes: number;
      outputBytes: number;
      gzipInput: number;
      gzipOutput: number;
      perPlugin: Array<{ name: string; before: number; after: number; saved: number }>;
    }
  | { id: number; type: 'error'; message: string };

self.onmessage = async (e: MessageEvent<SvgOptimizeRequest>) => {
  const msg = e.data;
  if (msg.type !== 'optimize') return;
  try {
    const result = optimizeWithBreakdown(msg.svg, msg.enabled, (ratio) => {
      const progress: SvgOptimizeResponse = { id: msg.id, type: 'progress', ratio };
      self.postMessage(progress);
    });
    const [gzipInput, gzipOutput] = await Promise.all([
      gzipByteLen(msg.svg),
      gzipByteLen(result.output),
    ]);
    const done: SvgOptimizeResponse = {
      id: msg.id,
      type: 'done',
      output: result.output,
      inputBytes: result.inputBytes,
      outputBytes: result.outputBytes,
      gzipInput,
      gzipOutput,
      perPlugin: result.perPlugin,
    };
    self.postMessage(done);
  } catch (err) {
    const error: SvgOptimizeResponse = {
      id: msg.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(error);
  }
};
