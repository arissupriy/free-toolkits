// File Inspector agregator satu-drop (Wave F): logika murni deteksi
// magic bytes (tabel bersama file-type-detector), hex dump, statistik
// teks, entropi, dan rute ke tool spesialis. Semua lokal, zero-upload.
// Cap jujur dinyatakan di UI: hash dilewati >256 MB, analisis teks
// 16 MB pertama, hex 512 byte pertama.
import { MAGIC_FORMATS, type MagicFormat } from '../data/magic-signatures.ts';

export const CAP_HASH_BYTES = 256 * 1024 * 1024;
export const CAP_TEKS_BYTES = 16 * 1024 * 1024;
export const CAP_HEX_BYTES = 512;
export const CAP_PDF_BYTES = 100 * 1024 * 1024;

export interface HasilDeteksi {
  format: MagicFormat | null;
  /** Ekstensi berkas cocok dengan format terdeteksi? */
  ekstensiCocok: boolean | null;
}

function cocokSegmen(bytes: Uint8Array, seg: { offset: number; bytes?: number[]; anyOfAscii?: string[] }): boolean {
  if (seg.bytes) {
    return seg.bytes.every((b, i) => bytes[seg.offset + i] === b);
  }
  if (seg.anyOfAscii) {
    return seg.anyOfAscii.some((s) =>
      [...s].every((c, i) => bytes[seg.offset + i] === c.charCodeAt(0)));
  }
  return false;
}

export function deteksiMagic(bytes: Uint8Array, namaBerkas = ''): HasilDeteksi {
  const format = MAGIC_FORMATS.find((f) => f.tests.some((t) => {
    if (!t.segments.every((seg) => cocokSegmen(bytes, seg))) return false;
    if (t.containsAscii) {
      const dalam = new TextDecoder('latin1')
        .decode(bytes.subarray(0, t.containsAscii.within));
      if (!dalam.includes(t.containsAscii.text)) return false;
    }
    return true;
  })) ?? null;
  const ekstensi = namaBerkas.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  return {
    format,
    ekstensiCocok: format && ekstensi
      ? format.extensions.includes(ekstensi)
      : null,
  };
}

/** Hex dump klasik 16 byte/baris: offset, hex, ASCII. */
export function hexDump(bytes: Uint8Array, maks = CAP_HEX_BYTES): string {
  const potong = bytes.subarray(0, maks);
  const baris: string[] = [];
  for (let i = 0; i < potong.length; i += 16) {
    const seg = potong.subarray(i, i + 16);
    const hex = [...seg].map((b) => b.toString(16).padStart(2, '0')).join(' ');
    const ascii = [...seg]
      .map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '·')).join('');
    baris.push(`${i.toString(16).padStart(8, '0')}  ${hex.padEnd(47)}  ${ascii}`);
  }
  return baris.join('\n');
}

/** Entropi Shannon bit/byte 0..8 (sampel yang diberikan). */
export function entropi(bytes: Uint8Array): number {
  if (!bytes.length) return 0;
  const hitung = new Array<number>(256).fill(0);
  for (const b of bytes) hitung[b]++;
  let h = 0;
  for (const n of hitung) {
    if (!n) continue;
    const p = n / bytes.length;
    h -= p * Math.log2(p);
  }
  return Math.round(h * 100) / 100;
}

export interface StatistikTeks {
  karakter: number; kata: number; baris: number;
  /** Proporsi byte non-teks (kontrol selain tab/newline/CR). */
  rasioBiner: number;
  terlihatTeks: boolean;
}

export function statistikTeks(bytes: Uint8Array): StatistikTeks {
  let biner = 0;
  for (const b of bytes) {
    if (b === 0 || (b < 32 && b !== 9 && b !== 10 && b !== 13)) biner++;
  }
  const teks = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  return {
    karakter: teks.length,
    kata: teks.split(/\s+/).filter(Boolean).length,
    baris: teks ? teks.split('\n').length : 0,
    rasioBiner: bytes.length ? biner / bytes.length : 0,
    terlihatTeks: bytes.length > 0 && biner / bytes.length < 0.02,
  };
}

export interface RuteTool { slug: string; label: string }

/** Saran tool spesialis menurut format terdeteksi / sifat berkas. */
export function ruteSpesialis(
  formatId: string | null, terlihatTeks: boolean, namaBerkas = '',
): RuteTool[] {
  const rute: RuteTool[] = [];
  const tambah = (slug: string, label: string) => {
    if (!rute.some((r) => r.slug === slug)) rute.push({ slug, label });
  };
  const ext = namaBerkas.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '';
  if (formatId === 'pdf') {
    tambah('pdf-inspector-pro', 'PDF Inspector Pro');
    tambah('edit-pdf', 'Edit PDF');
    tambah('pdf-extract-text', 'Ekstrak teks PDF');
  } else if (['png', 'jpeg', 'gif', 'webp', 'bmp', 'avif', 'heic', 'tiff', 'ico'].includes(formatId ?? '')) {
    tambah('image-viewer-dimensions', 'Image Viewer & Dimensions');
    tambah('image-compressor', 'Kompres gambar');
    tambah('photo-editor', 'Photo Editor');
    if (formatId === 'gif') tambah('gif-frame-extractor', 'GIF Frame Extractor');
  } else if (['zip', 'tar', 'gzip', '7z', 'rar'].includes(formatId ?? '')) {
    tambah('zip-creator-extractor', 'ZIP Creator & Extractor');
    tambah('folder-archive-analyzer', 'Folder & Archive Analyzer');
  } else if (['mp3', 'wav', 'flac', 'ogg', 'm4a'].includes(formatId ?? '')) {
    tambah('audio-inspector-spectrogram', 'Audio Inspector & Spectrogram');
  } else if (['mp4', 'mov', 'webm', 'mkv'].includes(formatId ?? '')) {
    tambah('video-metadata-inspector', 'Video Metadata Inspector');
  }
  if (ext === 'csv' || ext === 'tsv') tambah('csv-studio', 'CSV Studio');
  if (ext === 'json') tambah('json-studio', 'JSON Studio');
  if (ext === 'md' || ext === 'markdown') tambah('markdown-editor', 'Markdown Editor');
  if (terlihatTeks && !formatId) tambah('text-studio', 'Text Studio');
  tambah('file-type-detector', 'File Type Detector (40 format)');
  tambah('hex-viewer', 'Hex Viewer');
  tambah('file-checksum-verifier', 'File Checksum Verifier');
  return rute;
}

export function formatUkuran(bytes: number, locale: 'id' | 'en' = 'id'): string {
  if (bytes < 1024) return `${bytes} byte`;
  const satuan = ['KB', 'MB', 'GB'];
  let nilai = bytes / 1024;
  let i = 0;
  while (nilai >= 1024 && i < satuan.length - 1) { nilai /= 1024; i++; }
  const teks = nilai.toFixed(nilai >= 100 ? 0 : 2);
  return `${locale === 'en' ? teks : teks.replace('.', ',')} ${satuan[i]}`;
}
