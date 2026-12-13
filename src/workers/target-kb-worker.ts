// Worker kompres-target-kb (Sprint KAR-2, spec §2.2): binary-search
// kualitas JPEG ke jendela min-maks KB di luar main thread agar meter
// jendela tetap responsif saat slider digeser. Menerima ImageBitmap
// (transferable), mengembalikan Blob hasil + metadata jendela.
import { encodeToWindow } from '../lib/karier-pipeline/target-kb.ts';

interface Job {
  id: number;
  bitmap: ImageBitmap;
  minBytes: number;
  maxBytes: number;
}

self.onmessage = async (e: MessageEvent<Job>) => {
  const { id, bitmap, minBytes, maxBytes } = e.data;
  try {
    const encode = async (quality: number, scale: number) => {
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const c = new OffscreenCanvas(w, h);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      const blob = await c.convertToBlob({ type: 'image/jpeg', quality });
      return { size: blob.size, payload: blob };
    };
    const r = await encodeToWindow(encode, { minBytes, maxBytes });
    (self as unknown as Worker).postMessage({
      id, ok: true, blob: r.payload, size: r.size, status: r.status,
      quality: r.quality, scale: r.scale, lowQuality: r.lowQuality, attempts: r.attempts,
    });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, ok: false, error: String(err) });
  } finally {
    bitmap.close();
  }
};
