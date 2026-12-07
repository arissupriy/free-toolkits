// Worker pencarian #89 Hex Viewer: menerima File (Blob terstruktur-clone),
// pola+mask, dan memindai per jendela Blob.slice dengan overlap
// (panjang pola − 1) agar temuan di batas jendela tidak hilang. Batal =
// komponen men-terminate worker ini (tidak ada pemrosesan di main thread).
import { findInWindow, type HexPattern } from '../lib/file-pipeline/hex.ts';

export interface HexSearchRequest {
  type: 'search';
  file: Blob;
  pattern: HexPattern;
  windowBytes: number;
  maxHits: number;
}

export type HexSearchResponse =
  | { type: 'progress'; scanned: number; total: number; hits: number }
  | { type: 'done'; hits: number[]; truncated: boolean; scanned: number }
  | { type: 'error'; message: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<HexSearchRequest>) => void) | null;
  postMessage: (m: HexSearchResponse) => void;
};

ctx.onmessage = (e) => {
  void (async () => {
    const req = e.data;
    if (req.type !== 'search') return;
    try {
      const { file, pattern } = req;
      const overlap = Math.max(0, pattern.bytes.length - 1);
      const hits: number[] = [];
      let pos = 0;
      while (pos < file.size) {
        const end = Math.min(file.size, pos + req.windowBytes);
        const buf = new Uint8Array(await file.slice(pos, end).arrayBuffer());
        // findInWindow hanya melaporkan temuan yang UTUH di dalam buffer;
        // jendela berikutnya mulai pada end−overlap sehingga temuan yang
        // menyeberangi batas tertangkap di sana — tidak ada duplikat.
        const found = findInWindow(buf, pattern, pos);
        for (const h of found) {
          hits.push(h);
          if (hits.length >= req.maxHits) {
            ctx.postMessage({ type: 'done', hits, truncated: true, scanned: end });
            return;
          }
        }
        ctx.postMessage({ type: 'progress', scanned: end, total: file.size, hits: hits.length });
        if (end >= file.size) break;
        pos = end - overlap;
      }
      ctx.postMessage({ type: 'done', hits, truncated: false, scanned: file.size });
    } catch (err) {
      ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  })();
};
