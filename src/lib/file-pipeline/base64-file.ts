// Inti #95 Any File to Base64 / Data URI Converter: encode/decode
// Base64 SECARA CHUNKED (Jebakan 19 — `String.fromCharCode(...bytes)`
// menyebarkan seluruh array sebagai argumen fungsi: stack overflow jauh
// di bawah 1 MB). Encode membaca ByteSource per kelipatan 3 byte agar
// padding `=` hanya muncul di potongan terakhir; decode memvalidasi per
// posisi dan melaporkan posisi karakter ilegal pertama.
import type { ByteSource } from './types.ts';

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_VALUE = new Map<string, number>([...B64_CHARS].map((c, i) => [c, i]));

/** Ukuran hasil Base64 untuk n byte: 4·ceil(n/3). */
export function estimateBase64Size(n: number): number {
  return n === 0 ? 0 : 4 * Math.ceil(n / 3);
}

/** Encode satu potongan byte (panjang kelipatan 3, kecuali potongan terakhir) ke Base64. */
export function encodeChunk(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64_CHARS[(n >> 18) & 63];
    out += B64_CHARS[(n >> 12) & 63];
    out += i + 1 < bytes.length ? B64_CHARS[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? B64_CHARS[n & 63] : '=';
  }
  return out;
}

/** Bungkus teks pada kolom 76 (wrap MIME) dengan CRLF. */
export function wrap76(text: string): string {
  const lines: string[] = [];
  for (let i = 0; i < text.length; i += 76) lines.push(text.slice(i, i + 76));
  return lines.join('\r\n');
}

export interface EncodeProgress {
  bytesDone: number;
  totalBytes: number;
}

/**
 * Encode seluruh ByteSource secara chunked. `chunkBytes` dibulatkan ke
 * kelipatan 3. Hasil dikembalikan sebagai satu string — batas tampil
 * string ditangani UI (±25 MB); untuk file yang hasilnya diunduh
 * sebagai .b64, panggil per bagian lewat encodeChunk langsung.
 */
export async function encodeBase64Chunked(
  source: ByteSource,
  opts: { chunkBytes?: number; signal?: AbortSignal; onProgress?: (p: EncodeProgress) => void } = {},
): Promise<string> {
  const chunkBytes = Math.max(3, Math.floor((opts.chunkBytes ?? 48 * 1024) / 3) * 3);
  const parts: string[] = [];
  let done = 0;
  while (done < source.size) {
    if (opts.signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError');
    const slice = await source.slice(done, Math.min(source.size, done + chunkBytes));
    parts.push(encodeChunk(slice));
    done += slice.length;
    opts.onProgress?.({ bytesDone: done, totalBytes: source.size });
  }
  return parts.join('');
}

export interface Base64Validation {
  ok: boolean;
  /** Teks Base64 bersih (whitespace dibuang). */
  cleaned: string;
  /** Posisi (indeks pada string ASLI yang diberikan) karakter ilegal pertama. */
  errorPosition?: number;
  errorChar?: string;
  errorReason?: string;
}

/**
 * Validasi teks Base64 per posisi. Whitespace (spasi/tab/CRLF) diabaikan
 * seperti decoder yang toleran, tetapi posisi error dilaporkan pada
 * indeks string asli agar pengguna dapat menemukannya.
 */
export function validateBase64(input: string): Base64Validation {
  let cleaned = '';
  let padSeen = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') continue;
    if (ch === '=') {
      padSeen++;
      if (padSeen > 2) {
        return { ok: false, cleaned, errorPosition: i, errorChar: ch, errorReason: 'padding "=" muncul lebih dari dua kali' };
      }
      cleaned += ch;
      continue;
    }
    if (padSeen > 0) {
      return { ok: false, cleaned, errorPosition: i, errorChar: ch, errorReason: 'data muncul setelah padding "="' };
    }
    if (!B64_VALUE.has(ch)) {
      return { ok: false, cleaned, errorPosition: i, errorChar: ch, errorReason: 'karakter di luar alfabet Base64 (A–Z a–z 0–9 + /)' };
    }
    cleaned += ch;
  }
  if (cleaned.length % 4 === 1) {
    return { ok: false, cleaned, errorPosition: input.length, errorReason: 'panjang Base64 tidak valid (sisa 1 karakter pada kelompok terakhir)' };
  }
  return { ok: true, cleaned };
}

/** Decode Base64 bersih (sudah divalidasi) menjadi byte, per potongan grup 4 karakter. */
export function decodeBase64(cleaned: string): Uint8Array {
  const groups = Math.ceil(cleaned.length / 4);
  const out = new Uint8Array(groups * 3);
  let o = 0;
  for (let g = 0; g < groups; g++) {
    const c = cleaned.slice(g * 4, g * 4 + 4);
    const v = (i: number) => (c[i] === '=' || c[i] === undefined ? 0 : (B64_VALUE.get(c[i]) ?? 0));
    const n = (v(0) << 18) | (v(1) << 12) | (v(2) << 6) | v(3);
    out[o++] = (n >> 16) & 0xff;
    if (c[2] !== '=' && c[2] !== undefined) out[o++] = (n >> 8) & 0xff;
    if (c[3] !== '=' && c[3] !== undefined) out[o++] = n & 0xff;
  }
  return out.subarray(0, o);
}

export interface ParsedDataUri {
  mime: string;
  params: string;
  isBase64: boolean;
  /** Payload mentah setelah koma pertama. */
  payload: string;
}

/** Urai Data URI `data:[<mime>][;params][;base64],<payload>`; null bila bukan Data URI. */
export function parseDataUri(text: string): ParsedDataUri | null {
  const trimmed = text.trimStart();
  if (!/^data:/i.test(trimmed)) return null;
  const comma = trimmed.indexOf(',');
  if (comma < 0) return null;
  const header = trimmed.slice(5, comma);
  const parts = header.split(';');
  const mime = parts[0] || 'text/plain';
  const isBase64 = parts.some((p) => p.toLowerCase() === 'base64');
  const params = parts.slice(1).filter((p) => p.toLowerCase() !== 'base64').join(';');
  return { mime, params, isBase64, payload: trimmed.slice(comma + 1) };
}

/** Ekstensi file yang disarankan untuk sebuah MIME (peta kecil; fallback 'bin'). */
const MIME_EXT: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
  'image/svg+xml': 'svg', 'image/bmp': 'bmp', 'image/x-icon': 'ico', 'image/avif': 'avif',
  'application/pdf': 'pdf', 'application/json': 'json', 'application/zip': 'zip',
  'application/gzip': 'gz', 'application/x-tar': 'tar', 'application/wasm': 'wasm',
  'text/plain': 'txt', 'text/html': 'html', 'text/css': 'css', 'text/csv': 'csv',
  'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'video/mp4': 'mp4', 'video/webm': 'webm',
  'font/ttf': 'ttf', 'font/otf': 'otf', 'font/woff': 'woff', 'font/woff2': 'woff2',
};

export function extensionForMime(mime: string): string {
  return MIME_EXT[mime.toLowerCase()] ?? 'bin';
}

/** Bangun Data URI dari MIME + teks Base64. */
export function buildDataUri(mime: string, base64: string): string {
  return `data:${mime};base64,${base64}`;
}
