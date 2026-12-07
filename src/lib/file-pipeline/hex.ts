// Inti #89 Hex Viewer & Binary File Inspector: interpretasi byte via
// DataView + dekode Float16 manual + pencarian pola. Semua fungsi murni
// atas Uint8Array — diuji di Node (tests/binary-tools.test.mjs); jendela
// berkas dibaca pemanggil via ByteSource (Blob.slice), tidak di sini.

/**
 * Dekode IEEE 754 half-precision (binary16) dari bit — DataView TIDAK
 * punya getter Float16 native, jadi ini dekode manual dari
 * sign/exponent/mantissa dan DILABELI sebagai dekode manual di UI.
 */
export function decodeFloat16(bits: number): number {
  const sign = (bits >> 15) & 1 ? -1 : 1;
  const exp = (bits >> 10) & 0x1f;
  const frac = bits & 0x3ff;
  if (exp === 0) {
    // Nol & subnormal: nilai = frac × 2^-24
    return sign * frac * 2 ** -24;
  }
  if (exp === 0x1f) {
    return frac === 0 ? sign * Infinity : NaN;
  }
  return sign * (1 + frac / 1024) * 2 ** (exp - 15);
}

export interface Interpretation {
  label: string;
  value: string;
}

function fmtFloat(v: number): string {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return 'Infinity';
  if (v === -Infinity) return '-Infinity';
  if (Object.is(v, -0)) return '-0';
  return String(v);
}

function printableAscii(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '·';
  return out;
}

/**
 * Interpretasikan byte terpilih (dari offset seleksi, maks 8 byte pertama
 * untuk nilai numerik; string memakai seluruh seleksi yang diteruskan,
 * dipotong pemanggil). Mengembalikan baris label→nilai untuk panel
 * inspector; nilai yang tidak muat ditandai '—'.
 */
export function interpretBytes(bytes: Uint8Array): Interpretation[] {
  const rows: Interpretation[] = [];
  if (bytes.length === 0) return rows;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const need = (n: number) => bytes.length >= n;
  rows.push({ label: 'Int8', value: String(dv.getInt8(0)) });
  rows.push({ label: 'Uint8', value: String(dv.getUint8(0)) });
  if (need(2)) {
    rows.push({ label: 'Int16 LE', value: String(dv.getInt16(0, true)) });
    rows.push({ label: 'Int16 BE', value: String(dv.getInt16(0, false)) });
    rows.push({ label: 'Uint16 LE', value: String(dv.getUint16(0, true)) });
    rows.push({ label: 'Uint16 BE', value: String(dv.getUint16(0, false)) });
    rows.push({ label: 'Float16 (dekode manual)', value: fmtFloat(decodeFloat16(dv.getUint16(0, true))) + ' (LE) · ' + fmtFloat(decodeFloat16(dv.getUint16(0, false))) + ' (BE)' });
  }
  if (need(4)) {
    rows.push({ label: 'Int32 LE', value: String(dv.getInt32(0, true)) });
    rows.push({ label: 'Int32 BE', value: String(dv.getInt32(0, false)) });
    rows.push({ label: 'Uint32 LE', value: String(dv.getUint32(0, true)) });
    rows.push({ label: 'Uint32 BE', value: String(dv.getUint32(0, false)) });
    rows.push({ label: 'Float32 LE', value: fmtFloat(dv.getFloat32(0, true)) });
    rows.push({ label: 'Float32 BE', value: fmtFloat(dv.getFloat32(0, false)) });
  }
  if (need(8)) {
    rows.push({ label: 'Int64 LE', value: dv.getBigInt64(0, true).toString() });
    rows.push({ label: 'Int64 BE', value: dv.getBigInt64(0, false).toString() });
    rows.push({ label: 'Uint64 LE', value: dv.getBigUint64(0, true).toString() });
    rows.push({ label: 'Uint64 BE', value: dv.getBigUint64(0, false).toString() });
    rows.push({ label: 'Float64 LE', value: fmtFloat(dv.getFloat64(0, true)) });
    rows.push({ label: 'Float64 BE', value: fmtFloat(dv.getFloat64(0, false)) });
  }
  rows.push({ label: 'ASCII', value: printableAscii(bytes) });
  rows.push({ label: 'UTF-8', value: new TextDecoder('utf-8').decode(bytes) });
  rows.push({ label: 'UTF-16LE', value: new TextDecoder('utf-16le').decode(bytes) });
  rows.push({ label: 'UTF-16BE', value: new TextDecoder('utf-16be').decode(bytes) });
  return rows;
}

/** Pola hex terurai: byte + mask (0xFF = persis, 0x00 = wildcard penuh, nibble parsial didukung). */
export interface HexPattern {
  bytes: Uint8Array;
  mask: Uint8Array;
}

export type HexPatternParse = { ok: true; pattern: HexPattern } | { ok: false; error: string };

/** Urai pola hex "DE AD ?? EF" atau "DEAD??EF"; spasi opsional. */
export function parseHexPattern(input: string): HexPatternParse {
  const compact = input.replace(/\s+/g, '').toUpperCase();
  if (!compact) return { ok: false, error: 'Pola kosong' };
  if (compact.length % 2 !== 0) return { ok: false, error: 'Pola hex harus genap jumlah karakternya (dua per byte, ?? untuk wildcard)' };
  if (!/^[0-9A-F?]+$/.test(compact)) return { ok: false, error: 'Pola hanya boleh berisi digit hex 0–9 A–F dan ? untuk wildcard' };
  const n = compact.length / 2;
  const bytes = new Uint8Array(n);
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const hi = compact[i * 2];
    const lo = compact[i * 2 + 1];
    let b = 0;
    let m = 0;
    if (hi !== '?') { b |= parseInt(hi, 16) << 4; m |= 0xf0; }
    if (lo !== '?') { b |= parseInt(lo, 16); m |= 0x0f; }
    bytes[i] = b;
    mask[i] = m;
  }
  return { ok: true, pattern: { bytes, mask } };
}

/** Enkode teks menjadi byte pola menurut encoding pencarian. */
export function encodeTextPattern(text: string, encoding: 'ascii' | 'utf-16le' | 'utf-16be'): Uint8Array {
  if (encoding === 'ascii') {
    const out = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
    return out;
  }
  const out = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (encoding === 'utf-16le') { out[i * 2] = c & 0xff; out[i * 2 + 1] = c >> 8; }
    else { out[i * 2] = c >> 8; out[i * 2 + 1] = c & 0xff; }
  }
  return out;
}

/** Cari semua kemunculan pola di satu jendela; kembalikan offset absolut. */
export function findInWindow(haystack: Uint8Array, pattern: HexPattern, baseOffset: number): number[] {
  const { bytes, mask } = pattern;
  const hits: number[] = [];
  if (bytes.length === 0 || haystack.length < bytes.length) return hits;
  outer: for (let i = 0; i + bytes.length <= haystack.length; i++) {
    for (let j = 0; j < bytes.length; j++) {
      if ((haystack[i + j] & mask[j]) !== (bytes[j] & mask[j])) continue outer;
    }
    hits.push(baseOffset + i);
  }
  return hits;
}

/** Format offset sebagai hex 8 digit berkelompok (tampilan hex viewer). */
export function formatOffset(n: number): string {
  return n.toString(16).toUpperCase().padStart(8, '0');
}

/** Byte → dua digit hex uppercase. */
export function byteHex(b: number): string {
  return b.toString(16).toUpperCase().padStart(2, '0');
}
