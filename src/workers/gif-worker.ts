/// <reference lib="webworker" />
// gif-worker — encoder GIF bersama buat-gif (TAM-12)
// dan video-ke-gif (TAM-13). gifenc 1.0.3 MIT dipilih
// dari probe TAM-12 melawan modern-gif 2.1.0: 9x lebih
// cepat, ukuran sedikit lebih kecil, MSE palet setara,
// 9 KB vs 72 KB + dependensi modern-palette. Palet PNN
// per bingkai di worker agar UI tidak membeku; progres
// per bingkai; batal = terminate dari client.
import { GIFEncoder, quantize, applyPalette } from 'gifenc';

interface PesanEncode {
  lebar: number;
  tinggi: number;
  delayMs: number;
  /** RGBA tiap bingkai, ditransfer dari client. */
  bingkai: ArrayBuffer[];
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<PesanEncode>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

scope.onmessage = (event) => {
  const { lebar, tinggi, delayMs, bingkai } = event.data;
  try {
    const encoder = GIFEncoder();
    bingkai.forEach((buf, i) => {
      const rgba = new Uint8ClampedArray(buf);
      const palet = quantize(rgba, 256);
      const indeks = applyPalette(rgba, palet);
      encoder.writeFrame(indeks, lebar, tinggi, {
        palette: palet, delay: delayMs, repeat: 0,
      });
      scope.postMessage({ jenis: 'progres', selesai: i + 1, total: bingkai.length });
    });
    encoder.finish();
    const bytes = encoder.bytes();
    const salinan = bytes.slice();
    scope.postMessage(
      { jenis: 'selesai', buffer: salinan.buffer },
      [salinan.buffer as ArrayBuffer],
    );
  } catch (err) {
    scope.postMessage({
      jenis: 'gagal',
      pesan: err instanceof Error ? err.message : String(err),
    });
  }
};
