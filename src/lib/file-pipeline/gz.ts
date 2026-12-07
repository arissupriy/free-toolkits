// Lapisan .gz untuk #88 memakai fflate (Gzip/Gunzip streaming) — salah
// satu dari dua jalur yang diizinkan konsep §2 #88 (Compression Streams
// atau fflate); fflate dipilih karena satu jalur kode yang sama dapat
// diuji di Node dan berjalan di Worker.
// CATATAN API (dari lib/index.d.ts): kelas sinkron fflate memakai
// FlateStreamHandler (data, final) TANPA parameter error — error
// dilempar dari push(). (Berbeda dengan kelas Zip yang async-style.)
import { Gunzip, Gzip } from 'fflate';
import { CodedError, FILE_ERROR_CODES, type ByteSource } from './types.ts';
import type { ChunkProducer } from './tar.ts';

export interface StreamTransform {
  push(chunk: Uint8Array): Uint8Array[];
  end(): Uint8Array[];
}

function corrupt(e: unknown, prefix: string): CodedError {
  return new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `${prefix}: ${e instanceof Error ? e.message : String(e)}`);
}

/** Encoder gzip streaming di atas kelas Gzip fflate. */
export function createGzipEncoder(level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 6): StreamTransform {
  const out: Uint8Array[] = [];
  const gz = new Gzip({ level }, (data, final) => {
    if (data && data.length) out.push(data);
    void final;
  });
  const drain = (): Uint8Array[] => out.splice(0, out.length);
  return {
    push(chunk) {
      try { gz.push(chunk, false); } catch (e) { throw corrupt(e, 'Gagal mengompresi gzip'); }
      return drain();
    },
    end() {
      try { gz.push(new Uint8Array(0), true); } catch (e) { throw corrupt(e, 'Gagal mengompresi gzip'); }
      return drain();
    },
  };
}

/** Producer chunk TAR mentah dari sumber .tar.gz (gunzip streaming). */
export function gunzipProducer(source: ByteSource, chunkSize = 4 * 1024 * 1024): ChunkProducer {
  let off = 0;
  let ended = false;
  const queue: Uint8Array[] = [];
  const gu = new Gunzip((data, final) => {
    if (data && data.length) queue.push(data);
    if (final) ended = true;
  });
  return async () => {
    while (!queue.length) {
      if (ended) return null;
      if (off >= source.size) {
        throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Stream gzip terpotong.');
      }
      const chunk = await source.slice(off, Math.min(off + chunkSize, source.size));
      off += chunk.length;
      try {
        gu.push(chunk, off >= source.size);
      } catch (e) {
        throw corrupt(e, 'Gagal mendekompresi gzip');
      }
    }
    return queue.shift()!;
  };
}
