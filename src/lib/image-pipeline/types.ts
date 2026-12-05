// Kontrak protokol Worker untuk semua tool gambar (Konsep 01, bagian 4).
export interface ImageJobRequest {
  jobId: string;
  tool: string;
  engine: 'js' | 'tinygo' | 'go';
  payload: ArrayBuffer[];
  options: Record<string, unknown>;
}

export interface ImageOutput {
  filename: string;
  mimeType: string;
  buffer: ArrayBuffer;
  meta?: Record<string, unknown>;
}

export type ImageJobResponse =
  | { jobId: string; type: 'PROGRESS'; percent: number; stage: string }
  | { jobId: string; type: 'DONE'; outputs: ImageOutput[] }
  | { jobId: string; type: 'ERROR'; code: string; message: string };

/** Framing banyak payload menjadi satu buffer: rangkaian [uint32 LE panjang][bytes]. */
export function framePayloads(parts: Uint8Array[]): Uint8Array {
  if (parts.length === 1) {
    const head = new Uint8Array(4);
    new DataView(head.buffer).setUint32(0, parts[0].length, true);
    const out = new Uint8Array(4 + parts[0].length);
    out.set(head); out.set(parts[0], 4);
    return out;
  }
  let total = 0;
  for (const p of parts) total += 4 + p.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let off = 0;
  for (const p of parts) {
    view.setUint32(off, p.length, true); off += 4;
    out.set(p, off); off += p.length;
  }
  return out;
}
