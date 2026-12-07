// Helper stream-ke-unduhan berjenjang (delta 06-11/06-13): hasil besar
// tidak ditumpuk sebagai satu Blob raksasa di RAM bila jalur stream ada.
// Tangga: (1) File System Access createWritable — streaming ke disk
// (Chromium); (2) OPFS sebagai staging lalu unduh; (3) Blob bertahap.
// Ambang Blob 100 MB adalah BATAS PRODUK tool (delta 06-11), bukan klaim
// batas browser.
import { sanitizeDownloadName } from './names.ts';

export const BLOB_FALLBACK_LIMIT = 100 * 1024 * 1024; // 100 MB (delta 06-11)

export type DownloadTier = 'fsa' | 'opfs' | 'blob';

interface SaveFilePickerWindow {
  showSaveFilePicker?: (opts?: { suggestedName?: string }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Uint8Array) => Promise<void>;
      close: () => Promise<void>;
      abort: () => Promise<void>;
    }>;
  }>;
}

export interface DownloadSink {
  tier: DownloadTier;
  write(chunk: Uint8Array): Promise<void>;
  /** Selesaikan: untuk OPFS/Blob ini memicu unduhan peramban. */
  close(): Promise<void>;
  abort(): Promise<void>;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Unduh satu Blob jadi (untuk hasil kecil / per entri). */
export function downloadBlob(blob: Blob, filename: string): void {
  triggerDownload(blob, sanitizeDownloadName(filename));
}

async function opfsAvailable(): Promise<boolean> {
  try {
    if (!navigator.storage?.getDirectory) return false;
    await navigator.storage.getDirectory();
    return true;
  } catch {
    return false;
  }
}

/**
 * Buat sink unduhan untuk stream hasil. `expectedSize` (bila diketahui)
 * menentukan tangga: di atas ambang Blob, FSA/OPFS diutamakan; di bawahnya
 * Blob langsung (paling sederhana dan tanpa izin tambahan).
 */
export async function createDownloadSink(rawFilename: string, opts: { expectedSize?: number } = {}): Promise<DownloadSink> {
  const filename = sanitizeDownloadName(rawFilename);
  const large = (opts.expectedSize ?? 0) > BLOB_FALLBACK_LIMIT;
  const w = window as unknown as SaveFilePickerWindow;

  if (large && typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({ suggestedName: filename });
      const writable = await handle.createWritable();
      return {
        tier: 'fsa',
        write: (chunk) => writable.write(chunk),
        close: () => writable.close(),
        abort: () => writable.abort().catch(() => {}),
      };
    } catch {
      // Pengguna membatalkan picker / API gagal — jatuh ke tangga berikut.
    }
  }

  if (large && (await opfsAvailable())) {
    const root = await navigator.storage.getDirectory();
    const tmpName = `free-toolkits-dl-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    const fh = await root.getFileHandle(tmpName, { create: true });
    const writable = await fh.createWritable();
    return {
      tier: 'opfs',
      write: (chunk) => writable.write(chunk),
      close: async () => {
        await writable.close();
        const file = await fh.getFile();
        triggerDownload(file, filename);
        await root.removeEntry(tmpName).catch(() => {});
      },
      abort: async () => {
        await writable.abort().catch(() => {});
        await root.removeEntry(tmpName).catch(() => {});
      },
    };
  }

  const parts: BlobPart[] = [];
  return {
    tier: 'blob',
    write: async (chunk) => { parts.push(chunk as BlobPart); },
    close: async () => { triggerDownload(new Blob(parts), filename); },
    abort: async () => { parts.length = 0; },
  };
}

/** Konsumsi async iterable chunk ke sink unduhan yang sesuai. */
export async function streamToDownload(
  filename: string,
  chunks: AsyncIterable<Uint8Array>,
  opts: { expectedSize?: number } = {},
): Promise<DownloadTier> {
  const sink = await createDownloadSink(filename, opts);
  try {
    for await (const chunk of chunks) await sink.write(chunk);
    await sink.close();
  } catch (e) {
    await sink.abort();
    throw e;
  }
  return sink.tier;
}
