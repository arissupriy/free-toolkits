// gif-engine.ts — client encoder GIF (worker bersama
// buat-gif TAM-12 + video-ke-gif TAM-13). Bingkai RGBA
// ditransfer ke worker; progres per bingkai; batal
// nyata dengan terminate worker (hasil parsial dibuang).

export interface OpsiEncodeGif {
  lebar: number;
  tinggi: number;
  delayMs: number;
  /** ImageData tiap bingkai, urutan final (ping-pong
   *  sudah diterapkan pemanggil). */
  bingkai: ImageData[];
  onProgress?: (selesai: number, total: number) => void;
  onMulai?: (batal: () => void) => void;
}

export function encodeGif(o: OpsiEncodeGif): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../../workers/gif-worker.ts', import.meta.url),
      { type: 'module' },
    );
    let selesai = false;
    const akhiri = (fn: () => void) => {
      if (selesai) return;
      selesai = true;
      worker.terminate();
      fn();
    };
    o.onMulai?.(() => akhiri(() => reject(new Error('Dibatalkan pengguna.'))));
    worker.onmessage = (event: MessageEvent) => {
      const m = event.data;
      if (m.jenis === 'progres') {
        o.onProgress?.(m.selesai, m.total);
      } else if (m.jenis === 'selesai') {
        akhiri(() => resolve(new Blob([m.buffer], { type: 'image/gif' })));
      } else if (m.jenis === 'gagal') {
        akhiri(() => reject(new Error(`Encode GIF gagal: ${m.pesan}`)));
      }
    };
    worker.onerror = (e) => akhiri(
      () => reject(new Error(`Worker GIF gagal: ${e.message || 'tidak dikenal'}`)),
    );
    const buffers = o.bingkai.map((b) => {
      const salinan = new Uint8ClampedArray(b.data);
      return salinan.buffer as ArrayBuffer;
    });
    worker.postMessage(
      { lebar: o.lebar, tinggi: o.tinggi, delayMs: o.delayMs, bingkai: buffers },
      buffers,
    );
  });
}
