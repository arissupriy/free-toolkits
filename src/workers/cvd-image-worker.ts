// Worker simulasi CVD mode gambar #100 (DSG-2, adendum DSG-2-B plan 07):
// piksel diproses DI SINI per potongan baris memakai color-pipeline/image.ts
// (matriks yang diekstrak dari filter Machado culori; akromatopsia luminansi).
// Gambar pengguna tidak pernah meninggalkan perangkat — worker hanya menerima
// piksel dari halaman tool yang sama. Progres diposting per potongan; Batal
// dari klien = terminate + respawn (pola worker repo).
import { applyVisionToPixels, type VisionSimType } from '../lib/color-pipeline/image.ts';

export interface CvdImageRequest {
  id: number;
  type: 'simulate';
  buffer: ArrayBuffer;
  width: number;
  height: number;
  simType: VisionSimType;
  severity: number;
}

export type CvdImageResponse =
  | { id: number; type: 'progress'; ratio: number }
  | { id: number; type: 'done'; buffer: ArrayBuffer; width: number; height: number }
  | { id: number; type: 'error'; message: string };

const ROWS_PER_CHUNK = 48;

self.onmessage = (e: MessageEvent<CvdImageRequest>) => {
  const msg = e.data;
  if (msg.type !== 'simulate') return;
  try {
    const data = new Uint8ClampedArray(msg.buffer);
    const totalRows = msg.height;
    for (let row = 0; row < totalRows; row += ROWS_PER_CHUNK) {
      const end = Math.min(totalRows, row + ROWS_PER_CHUNK);
      applyVisionToPixels(data, msg.width, row, end, msg.simType, msg.severity);
      const progress: CvdImageResponse = { id: msg.id, type: 'progress', ratio: end / totalRows };
      self.postMessage(progress);
    }
    const done: CvdImageResponse = { id: msg.id, type: 'done', buffer: data.buffer as ArrayBuffer, width: msg.width, height: msg.height };
    self.postMessage(done, { transfer: [done.buffer] });
  } catch (err) {
    const error: CvdImageResponse = { id: msg.id, type: 'error', message: err instanceof Error ? err.message : String(err) };
    self.postMessage(error);
  }
};
