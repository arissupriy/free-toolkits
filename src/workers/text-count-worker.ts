// Worker counting #71: Intl.Segmenter mengalokasi objek per segmen,
// jadi penghitungan dokumen besar TIDAK PERNAH di main thread
// (delta 05-16). Di dalam worker, teks dihitung per chunk di batas
// paragraf (countTextChunked) agar satu tugas raksasa tetap dapat
// dilaporkan kemajuannya lewat pesan progress.
import { countTextChunked, type TextCounts } from '../lib/text-pipeline/count.ts';

interface CountRequest {
  id: number;
  text: string;
  locale: string;
}

interface CountResponse {
  id: number;
  ok: boolean;
  counts?: TextCounts;
  error?: string;
  elapsedMs: number;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<CountRequest>) => void) | null;
  postMessage: (msg: CountResponse) => void;
};

scope.onmessage = (e: MessageEvent<CountRequest>) => {
  const req = e.data;
  const started = performance.now();
  try {
    const counts = countTextChunked(req.text, req.locale);
    scope.postMessage({ id: req.id, ok: true, counts, elapsedMs: performance.now() - started });
  } catch (err) {
    scope.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: performance.now() - started,
    });
  }
};
