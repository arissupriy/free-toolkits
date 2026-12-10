/// <reference lib="webworker" />
// mediainfo.worker.ts — lapis 3 (dalam) inspektur #148 (MED-8,
// delta 11-19): mediainfo.js 0.3.9 (MediaInfoLib via Emscripten,
// BSD-2-Clause) di module Web Worker khusus, dibuat LAZY oleh
// komponen hanya saat berkas diinspeksi. Wasm di-self-host
// same-origin (/wasm/MediaInfoModule.wasm, disalin
// scripts/prepare-mediainfo.mjs) lewat locateFile — CSP situs
// melarang loader CDN. analyzeData membaca berkas per potongan
// 5 MB lewat readChunkAt; berkas ≤2 GB tidak pernah dimuat utuh.
// Hasil format 'object' (MediaInfoResult) diposting kembali apa
// adanya; error diposting sebagai pesan, tidak pernah throw diam.
import mediaInfoFactory from 'mediainfo.js';
import { readChunkAt } from './mp4probe.ts';

type Job = { file: File };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Job>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = async (event) => {
  const { file } = event.data;
  try {
    const mediainfo = await mediaInfoFactory({
      format: 'object',
      chunkSize: 5 * 1024 * 1024,
      locateFile: (path: string) =>
        path.endsWith('.wasm') ? '/wasm/MediaInfoModule.wasm' : path,
    });
    try {
      const result = await mediainfo.analyzeData(
        () => file.size,
        (chunkSize: number, offset: number) => readChunkAt(file, chunkSize, offset),
      );
      scope.postMessage({ ok: true, result });
    } finally {
      mediainfo.close();
    }
  } catch (err) {
    scope.postMessage({
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
