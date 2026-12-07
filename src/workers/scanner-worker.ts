// Worker dekode #97 (ARC-5): zxing-wasm subpath READER saja, lazy,
// self-host. Jebakan 19: locateFile bawaan zxing-wasm menunjuk CDN
// jsDelivr — di sini di-override ke /wasm/zxing_reader.wasm
// same-origin (disalin scripts/prepare-zxing.mjs saat build), jadi
// tidak ada request keluar dan CSP tidak berubah.
// BarcodeDetector TIDAK dipakai di worker (API itu hidup di window);
// perutean engine ada di src/lib/qr-pipeline/scanner-client.ts.
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import type { ScannerRequest, ScannerResponse } from '../lib/qr-pipeline/scanner-types.ts';

prepareZXingModule({
  overrides: {
    locateFile: (path: string) =>
      path.endsWith('.wasm') ? `${self.location.origin}/wasm/zxing_reader.wasm` : path,
  },
});

const post = (msg: ScannerResponse) => self.postMessage(msg);

self.onmessage = async (e: MessageEvent<ScannerRequest>) => {
  const msg = e.data;
  if (msg.type !== 'decode') return;
  try {
    const results = await readBarcodes(msg.image, { tryHarder: true });
    post({
      id: msg.id,
      type: 'results',
      results: results
        .filter((r) => r.isValid)
        .map((r) => ({ format: r.format, text: r.text })),
    });
  } catch (err) {
    post({
      id: msg.id,
      type: 'error',
      message: err instanceof Error ? err.message : 'Decoder gagal membaca gambar.',
    });
  }
};
