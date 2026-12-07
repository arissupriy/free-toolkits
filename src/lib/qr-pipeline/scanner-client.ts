// Perutean engine #97 (konsep §2 #97 + Jebakan 8): BarcodeDetector
// platform HANYA bila benar-benar ada DAN getSupportedFormats()
// mengembalikan daftar non-kosong; selain itu zxing-wasm reader di
// scanner-worker (lazy — worker baru dibuat pada dekode pertama).
// Daftar format yang ditampilkan UI berasal dari kemampuan engine
// AKTIF, bukan klaim statis situs.
import type { ScannerHit, ScannerResponse } from './scanner-types.ts';

export type { ScannerHit };

export interface ScannerEngineInfo {
  kind: 'barcode-detector' | 'zxing';
  /** Label jujur untuk indikator engine di UI. */
  label: string;
  /** Format yang didukung engine aktif (nama tampil). */
  formats: string[];
}

// Nama format kanonis zxing-wasm (ReadOutputBarcodeFormat) -> label.
const ZXING_FORMATS: Array<[string, string]> = [
  ['QRCode', 'QR Code'],
  ['Code128', 'Code 128'],
  ['Code39', 'Code 39'],
  ['Code93', 'Code 93'],
  ['EAN13', 'EAN-13'],
  ['EAN8', 'EAN-8'],
  ['UPCA', 'UPC-A'],
  ['UPCE', 'UPC-E'],
  ['ITF', 'ITF'],
  ['Codabar', 'Codabar'],
  ['DataMatrix', 'Data Matrix'],
  ['PDF417', 'PDF417'],
  ['Aztec', 'Aztec'],
];

// Nama format BarcodeDetector (spesifikasi Shape Detection) -> kanonis.
const BD_FORMAT_TO_CANONICAL: Record<string, string> = {
  qr_code: 'QRCode', code_128: 'Code128', code_39: 'Code39', code_93: 'Code93',
  ean_13: 'EAN13', ean_8: 'EAN8', upc_a: 'UPCA', upc_e: 'UPCE', itf: 'ITF',
  codabar: 'Codabar', data_matrix: 'DataMatrix', pdf417: 'PDF417', aztec: 'Aztec',
};
const CANONICAL_LABEL = new Map(ZXING_FORMATS);

interface BarcodeDetectorLike {
  detect(source: unknown): Promise<Array<{ format: string; rawValue: string }>>;
}
interface BarcodeDetectorCtor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

function barcodeDetectorCtor(): BarcodeDetectorCtor | null {
  const w = window as unknown as { BarcodeDetector?: BarcodeDetectorCtor };
  return typeof w.BarcodeDetector === 'function' ? w.BarcodeDetector : null;
}

let enginePromise: Promise<ScannerEngineInfo> | null = null;

/** Deteksi engine aktif SEKALI per halaman (hasil di-cache). */
export function detectScannerEngine(): Promise<ScannerEngineInfo> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const ctor = barcodeDetectorCtor();
      if (ctor) {
        try {
          const supported = await ctor.getSupportedFormats();
          if (supported.length > 0) {
            return {
              kind: 'barcode-detector' as const,
              label: 'BarcodeDetector bawaan browser',
              formats: supported.map((f) => CANONICAL_LABEL.get(BD_FORMAT_TO_CANONICAL[f] ?? f) ?? f),
            };
          }
        } catch { /* jatuh ke zxing */ }
      }
      return {
        kind: 'zxing' as const,
        label: 'Decoder lokal zxing-wasm',
        formats: ZXING_FORMATS.map(([, label]) => label),
      };
    })();
  }
  return enginePromise;
}

// ---------- Worker zxing (lazy singleton) ----------

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (hits: ScannerHit[]) => void; reject: (e: Error) => void }>();

function ensureWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/scanner-worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<ScannerResponse>) => {
    const msg = e.data;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.type === 'results') entry.resolve(msg.results);
    else entry.reject(new Error(msg.message));
  };
  worker.onerror = () => {
    for (const entry of pending.values()) entry.reject(new Error('Worker decoder gagal dimulai.'));
    pending.clear();
  };
  return worker;
}

function decodeWithZxing(image: ImageData): Promise<ScannerHit[]> {
  const w = ensureWorker();
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type: 'decode', image });
  });
}

/** Hentikan worker (dipanggil saat meninggalkan halaman). */
export function disposeScannerWorker(): void {
  worker?.terminate();
  worker = null;
  pending.clear();
}

// ---------- API dekode untuk komponen ----------

/** Gambar bitmap -> ImageData lewat canvas (untuk jalur zxing). */
export function bitmapToImageData(bitmap: ImageBitmap): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D tidak tersedia di browser ini.');
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Dekode satu sumber gambar. source:
 * - Blob/File (mode file): BarcodeDetector menerimanya langsung;
 *   zxing lewat ImageData.
 * - HTMLVideoElement (mode kamera, jalur BarcodeDetector).
 * - ImageData (mode kamera, jalur zxing — sudah digambar komponen).
 */
export async function decodeScanSource(
  source: Blob | HTMLVideoElement | ImageData,
): Promise<ScannerHit[]> {
  const engine = await detectScannerEngine();
  if (engine.kind === 'barcode-detector') {
    const ctor = barcodeDetectorCtor()!;
    const detector = new ctor();
    const found = await detector.detect(source);
    return found.map((f) => ({
      format: BD_FORMAT_TO_CANONICAL[f.format] ?? f.format,
      text: f.rawValue,
    }));
  }
  if (source instanceof ImageData) return decodeWithZxing(source);
  if (source instanceof Blob) {
    const bitmap = await createImageBitmap(source);
    try {
      return await decodeWithZxing(bitmapToImageData(bitmap));
    } finally {
      bitmap.close();
    }
  }
  throw new Error('Sumber kamera memerlukan ImageData untuk engine zxing.');
}
