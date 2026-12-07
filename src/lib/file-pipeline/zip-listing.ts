// Parser central directory ZIP sendiri (bukan fflate): daftar isi butuh
// metadata yang TIDAK diekspos API unzip fflate — flag enkripsi (bit 0
// GPBF), flag EFS/UTF-8 (bit 11), dan byte nama mentah untuk dekode ulang
// dengan encoding pilihan pengguna. Ukuran dari sini HANYA untuk tampilan;
// anggaran ekstraksi selalu menghitung byte aktual (budget.ts).
import { CodedError, FILE_ERROR_CODES, type ArchiveEntryInfo, type ByteSource } from './types.ts';
import { ARCHIVE_LIMITS } from './budget.ts';
import { validateEntryPath } from './names.ts';

export interface ZipListingEntry extends ArchiveEntryInfo {
  /** Byte nama mentah dari central directory (untuk dekode ulang per encoding). */
  nameBytes: Uint8Array;
  /** Flag general purpose mentah (bit 0 = terenkripsi, bit 11 = EFS/UTF-8). */
  flags: number;
  crc: number;
  localHeaderOffset: number;
}

const EOCD_SIG = 0x06054b50;
const EOCD64_SIG = 0x06064b50;
const EOCD64_LOCATOR_SIG = 0x07064b50;
const CENTRAL_SIG = 0x02014b50;
const MAX_COMMENT = 65535;

function u16(b: Uint8Array, o: number): number {
  return b[o] | (b[o + 1] << 8);
}
function u32(b: Uint8Array, o: number): number {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}
function u64(b: Uint8Array, o: number): number {
  return u32(b, o) + u32(b, o + 4) * 4294967296;
}

/** Dekode nama entri: UTF-8 bila flag EFS ter-set; selain itu encoding pilihan. */
export function decodeZipName(nameBytes: Uint8Array, utf8: boolean, legacyEncoding: string): string {
  const enc = utf8 ? 'utf-8' : legacyEncoding;
  try {
    return new TextDecoder(enc).decode(nameBytes);
  } catch {
    return new TextDecoder('windows-1252').decode(nameBytes);
  }
}

function parseZip64Extra(extra: Uint8Array, need: { uncomp: boolean; comp: boolean; offset: boolean }): { uncomp?: number; comp?: number; offset?: number } {
  const out: { uncomp?: number; comp?: number; offset?: number } = {};
  let o = 0;
  while (o + 4 <= extra.length) {
    const id = u16(extra, o);
    const len = u16(extra, o + 2);
    if (id === 0x0001) {
      let p = o + 4;
      if (need.uncomp) { out.uncomp = u64(extra, p); p += 8; }
      if (need.comp) { out.comp = u64(extra, p); p += 8; }
      if (need.offset) { out.offset = u64(extra, p); p += 8; }
      break;
    }
    o += 4 + len;
  }
  return out;
}

/**
 * Baca daftar isi ZIP dari central directory. `legacyEncoding` dipakai
 * untuk nama tanpa flag EFS (default windows-1252 — UI menawarkan pilihan
 * ulang; tidak ada tebakan diam-diam karena flag utf8Name=false terekspos).
 */
export async function listZipEntries(
  source: ByteSource,
  opts: { legacyEncoding?: string; maxEntries?: number } = {},
): Promise<ZipListingEntry[]> {
  const legacyEncoding = opts.legacyEncoding ?? 'windows-1252';
  const maxEntries = opts.maxEntries ?? ARCHIVE_LIMITS.MAX_ENTRIES;
  if (source.size < 22) {
    throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, 'File terlalu kecil untuk menjadi arsip ZIP.');
  }
  const tailSize = Math.min(source.size, 22 + MAX_COMMENT + 20 + 56);
  const tail = await source.slice(source.size - tailSize, source.size);
  let eocdAt = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (u32(tail, i) === EOCD_SIG) { eocdAt = i; break; }
  }
  if (eocdAt < 0) {
    throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, 'Tidak ditemukan akhir central directory — file ini bukan ZIP yang valid (atau ZIP multi-disk).');
  }
  let total = u16(tail, eocdAt + 10);
  let cdSize = u32(tail, eocdAt + 12);
  let cdOffset = u32(tail, eocdAt + 16);

  // ZIP64: EOCD locator tepat sebelum EOCD klasik.
  if (total === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    const locAt = eocdAt - 20;
    if (locAt < 0 || u32(tail, locAt) !== EOCD64_LOCATOR_SIG) {
      throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, 'ZIP64 locator tidak ditemukan — arsip rusak.');
    }
    const z64Offset = u64(tail, locAt + 8);
    const z64 = await source.slice(z64Offset, z64Offset + 56);
    if (z64.length < 56 || u32(z64, 0) !== EOCD64_SIG) {
      throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, 'Record ZIP64 EOCD tidak valid.');
    }
    total = u64(z64, 32);
    cdSize = u64(z64, 40);
    cdOffset = u64(z64, 48);
  }
  if (total > maxEntries) {
    throw new CodedError(
      FILE_ERROR_CODES.TOO_MANY_ENTRIES,
      `Arsip berisi ${total.toLocaleString('id-ID')} entri — melewati batas tool ${maxEntries.toLocaleString('id-ID')} entri per arsip.`,
    );
  }
  if (cdOffset + cdSize > source.size) {
    throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, 'Central directory melewati ukuran file — arsip rusak.');
  }
  const cd = await source.slice(cdOffset, cdOffset + cdSize);
  const entries: ZipListingEntry[] = [];
  let p = 0;
  for (let i = 0; i < total; i++) {
    if (p + 46 > cd.length || u32(cd, p) !== CENTRAL_SIG) {
      throw new CodedError(FILE_ERROR_CODES.INVALID_ARCHIVE, `Central directory rusak pada entri ke-${i + 1}.`);
    }
    const flags = u16(cd, p + 8);
    const method = u16(cd, p + 10);
    const crc = u32(cd, p + 16);
    let comp = u32(cd, p + 20);
    let uncomp = u32(cd, p + 24);
    const nameLen = u16(cd, p + 28);
    const extraLen = u16(cd, p + 30);
    const commentLen = u16(cd, p + 32);
    let localOffset = u32(cd, p + 42);
    const nameBytes = cd.subarray(p + 46, p + 46 + nameLen);
    const extra = cd.subarray(p + 46 + nameLen, p + 46 + nameLen + extraLen);
    if (comp === 0xffffffff || uncomp === 0xffffffff || localOffset === 0xffffffff) {
      const z = parseZip64Extra(extra, {
        uncomp: uncomp === 0xffffffff,
        comp: comp === 0xffffffff,
        offset: localOffset === 0xffffffff,
      });
      if (z.uncomp !== undefined) uncomp = z.uncomp;
      if (z.comp !== undefined) comp = z.comp;
      if (z.offset !== undefined) localOffset = z.offset;
    }
    const utf8 = (flags & 0x800) !== 0;
    const name = decodeZipName(nameBytes, utf8, legacyEncoding);
    const isDirectory = name.endsWith('/');
    const verdict = validateEntryPath(name);
    entries.push({
      name,
      nameBytes: new Uint8Array(nameBytes),
      flags,
      crc,
      localHeaderOffset: localOffset,
      isDirectory,
      compressedSize: comp,
      uncompressedSize: uncomp,
      method,
      kind: isDirectory ? 'dir' : 'file',
      encrypted: (flags & 0x1) !== 0,
      utf8Name: utf8,
      rejectedReason: verdict.ok ? undefined : verdict.reason,
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}
