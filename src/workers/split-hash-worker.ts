// Worker hash #90 File Splitter & Joiner: SHA-256 inkremental per part
// dan keseluruhan, membaca File per potongan 4 MiB. WebCrypto tidak bisa
// streaming (digest satu kali), jadi memakai implementasi FIPS 180-4 di
// lib/file-pipeline/sha256.ts — diverifikasi byte-exact terhadap
// WebCrypto di tes Node. Batal = komponen men-terminate worker.
import { Sha256 } from '../lib/file-pipeline/sha256.ts';

export interface SplitHashRequest {
  type: 'hash-parts';
  file: Blob;
  partSize: number;
  chunkBytes?: number;
}

/** Hash rangkaian file (mode gabung): hash per file + hash gabungan berurutan. */
export interface HashSequenceRequest {
  type: 'hash-sequence';
  files: Blob[];
  chunkBytes?: number;
}

export type SplitHashResponse =
  | { type: 'progress'; bytesDone: number; total: number }
  | { type: 'done'; partHashes: string[]; wholeHash: string }
  | { type: 'done-sequence'; fileHashes: string[]; wholeHash: string }
  | { type: 'error'; message: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<SplitHashRequest | HashSequenceRequest>) => void) | null;
  postMessage: (m: SplitHashResponse) => void;
};

ctx.onmessage = (e) => {
  void (async () => {
    const req = e.data;
    if (req.type === 'hash-sequence') {
      try {
        const chunkBytes = req.chunkBytes ?? 4 * 1024 * 1024;
        const total = req.files.reduce((a, f) => a + f.size, 0);
        const whole = new Sha256();
        const fileHashes: string[] = [];
        let doneBytes = 0;
        for (const file of req.files) {
          const per = new Sha256();
          let pos = 0;
          while (pos < file.size) {
            const end = Math.min(file.size, pos + chunkBytes);
            const buf = new Uint8Array(await file.slice(pos, end).arrayBuffer());
            per.update(buf);
            whole.update(buf);
            pos = end;
            doneBytes += buf.length;
            ctx.postMessage({ type: 'progress', bytesDone: doneBytes, total });
          }
          fileHashes.push(per.digestHex());
        }
        ctx.postMessage({ type: 'done-sequence', fileHashes, wholeHash: whole.digestHex() });
      } catch (err) {
        ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
      }
      return;
    }
    if (req.type !== 'hash-parts') return;
    try {
      const chunkBytes = req.chunkBytes ?? 4 * 1024 * 1024;
      const whole = new Sha256();
      const partHashes: string[] = [];
      let part = new Sha256();
      let partRemaining = req.partSize;
      let pos = 0;
      while (pos < req.file.size) {
        const end = Math.min(req.file.size, pos + chunkBytes);
        const buf = new Uint8Array(await req.file.slice(pos, end).arrayBuffer());
        whole.update(buf);
        let off = 0;
        while (off < buf.length) {
          const take = Math.min(partRemaining, buf.length - off);
          part.update(buf.subarray(off, off + take));
          partRemaining -= take;
          off += take;
          if (partRemaining === 0) {
            partHashes.push(part.digestHex());
            part = new Sha256();
            partRemaining = req.partSize;
          }
        }
        pos = end;
        ctx.postMessage({ type: 'progress', bytesDone: pos, total: req.file.size });
      }
      if (req.file.size === 0 || partRemaining < req.partSize) {
        partHashes.push(part.digestHex());
      }
      ctx.postMessage({ type: 'done', partHashes, wholeHash: whole.digestHex() });
    } catch (err) {
      ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  })();
};
