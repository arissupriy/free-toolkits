// Parser & penulis TAR streaming implementasi sendiri (konsep §2 #88).
// Tabel format diverifikasi dari dokumentasi archive/tar Go 1.27.4:
// header 512 byte; USTAR (nama ≤256 B via prefix, ukuran ≤8 GiB−1),
// PAX (ekstensi key=value tanpa batas praktis), GNU (longname L/K,
// angka base-256, sparse gaya lama 'S'). Ketiganya DIBACA transparan;
// symlink/hardlink TIDAK pernah diikuti — hanya ditampilkan sebagai fakta.
import { CodedError, FILE_ERROR_CODES, type ArchiveEntryInfo, type ByteSource } from './types.ts';
import { validateEntryPath } from './names.ts';

export type ChunkProducer = () => Promise<Uint8Array | null>;

export function producerFromByteSource(source: ByteSource, chunkSize = 4 * 1024 * 1024): ChunkProducer {
  let off = 0;
  return async () => {
    if (off >= source.size) return null;
    const chunk = await source.slice(off, Math.min(off + chunkSize, source.size));
    off += chunk.length;
    return chunk;
  };
}

class ChunkReader {
  private buf = new Uint8Array(0);
  private start = 0; // indeks byte pertama yang belum dikonsumsi di buf
  private eof = false;
  private produce: ChunkProducer;
  constructor(produce: ChunkProducer) {
    this.produce = produce;
  }

  private async fill(need: number): Promise<void> {
    while (this.buf.length - this.start < need && !this.eof) {
      const chunk = await this.produce();
      if (chunk === null) { this.eof = true; break; }
      if (this.start > 0) { this.buf = this.buf.subarray(this.start); this.start = 0; }
      const merged = new Uint8Array(this.buf.length + chunk.length);
      merged.set(this.buf); merged.set(chunk, this.buf.length);
      this.buf = merged;
    }
  }

  /** Baca tepat n byte; null bila stream berakhir sebelum n byte tersedia. */
  async read(n: number): Promise<Uint8Array | null> {
    await this.fill(n);
    if (this.buf.length - this.start < n) return null;
    const out = this.buf.subarray(this.start, this.start + n);
    this.start += n;
    return new Uint8Array(out);
  }

  /** Alirkan tepat n byte ke cb per potongan ≤4 MiB; false bila stream putus. */
  async stream(n: number, cb: (chunk: Uint8Array) => void | Promise<void>): Promise<boolean> {
    let remaining = n;
    while (remaining > 0) {
      const want = Math.min(remaining, 4 * 1024 * 1024);
      await this.fill(want);
      const avail = this.buf.length - this.start;
      if (avail <= 0) return false;
      const take = Math.min(want, avail);
      await cb(this.buf.subarray(this.start, this.start + take));
      this.start += take;
      remaining -= take;
    }
    return true;
  }

  /** Baca sampai '\n' (inklusif) — untuk peta sparse PAX 1.0 di awal data. */
  async readLine(maxBytes: number): Promise<Uint8Array | null> {
    const parts: number[] = [];
    for (let i = 0; i < maxBytes; i++) {
      const b = await this.read(1);
      if (b === null) return null;
      parts.push(b[0]);
      if (b[0] === 0x0a) break;
    }
    return new Uint8Array(parts);
  }

  async skip(n: number): Promise<boolean> {
    return this.stream(n, () => {});
  }
}

function parseOctal(bytes: Uint8Array, offset: number, length: number): number {
  // Angka TAR: oktal ASCII, atau base-256 (GNU) bila bit tertinggi byte pertama ter-set.
  if (bytes[offset] & 0x80) {
    let v = bytes[offset] & 0x7f;
    for (let i = 1; i < length; i++) v = v * 256 + bytes[offset + i];
    return v;
  }
  let s = '';
  for (let i = 0; i < length; i++) {
    const c = bytes[offset + i];
    if (c === 0 || c === 0x20) { if (s) break; continue; }
    s += String.fromCharCode(c);
  }
  return s ? parseInt(s, 8) : 0;
}

function parseString(bytes: Uint8Array, offset: number, length: number): string {
  let end = offset;
  while (end < offset + length && bytes[end] !== 0) end++;
  return new TextDecoder('utf-8').decode(bytes.subarray(offset, end));
}

function verifyChecksum(header: Uint8Array): boolean {
  const stored = parseOctal(header, 148, 8);
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 0x20 : header[i];
  // Beberapa penulis lama memakai checksum bertanda (signed char).
  let signed = 0;
  for (let i = 0; i < 512; i++) {
    const b = i >= 148 && i < 156 ? 0x20 : header[i];
    signed += b > 127 ? b - 256 : b;
  }
  return sum === stored || signed === stored;
}

interface PaxRecords { [key: string]: string }

function parsePaxRecords(data: Uint8Array): PaxRecords {
  const out: PaxRecords = {};
  let i = 0;
  const text = new TextDecoder('utf-8').decode(data);
  while (i < text.length) {
    const sp = text.indexOf(' ', i);
    if (sp < 0) break;
    const len = parseInt(text.slice(i, sp), 10);
    if (!len || len <= 0) break;
    const record = text.slice(sp + 1, i + len - 1); // tanpa '\n' penutup
    const eq = record.indexOf('=');
    if (eq > 0) out[record.slice(0, eq)] = record.slice(eq + 1);
    i += len;
  }
  return out;
}

interface SparseSegment { offset: number; length: number }

function parseSparseMap(map: string): SparseSegment[] {
  const nums = map.split(',').map((s) => parseInt(s.trim(), 10));
  const segs: SparseSegment[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    if (Number.isFinite(nums[i]) && Number.isFinite(nums[i + 1])) segs.push({ offset: nums[i], length: nums[i + 1] });
  }
  return segs;
}

export interface TarParseOptions {
  maxEntries?: number;
  shouldCancel?: () => boolean;
}

export type TarDataSink = (chunk: Uint8Array) => void | Promise<void>;

/**
 * Parse stream TAR. Untuk tiap entri data, handler mengembalikan sink
 * (untuk mengekstrak) atau null (lewati data). Anggaran byte adalah
 * tanggung jawab pemanggil (sink menghitung byte aktual).
 */
export async function parseTar(
  produce: ChunkProducer,
  handler: (entry: ArchiveEntryInfo) => Promise<TarDataSink | null>,
  opts: TarParseOptions = {},
): Promise<{ entries: number }> {
  const reader = new ChunkReader(produce);
  const maxEntries = opts.maxEntries ?? 5000;
  let count = 0;
  let pendingName: string | undefined;
  let pendingLink: string | undefined;
  let pendingPax: PaxRecords = {};

  const isZeroBlock = (b: Uint8Array) => b.every((x) => x === 0);

  for (;;) {
    if (opts.shouldCancel?.()) throw new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
    const header = await reader.read(512);
    if (header === null) break; // EOF bersih (atau terpotong di batas blok)
    if (isZeroBlock(header)) {
      const next = await reader.read(512);
      if (next === null || isZeroBlock(next)) break;
      throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Blok nol di tengah arsip TAR.');
    }
    if (!verifyChecksum(header)) {
      throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Checksum header TAR tidak cocok — arsip rusak.');
    }
    const typeflag = String.fromCharCode(header[156]);
    const sizeField = parseOctal(header, 124, 12);
    const dataBlocks = Math.ceil(sizeField / 512) * 512;

    if (typeflag === 'L' || typeflag === 'K' || typeflag === 'x' || typeflag === 'g') {
      const data = await reader.read(sizeField);
      if (data === null) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Entri ekstensi TAR terpotong.');
      await reader.skip(dataBlocks - sizeField);
      if (typeflag === 'L') pendingName = new TextDecoder('utf-8').decode(data).replace(/\0.*$/s, '');
      else if (typeflag === 'K') pendingLink = new TextDecoder('utf-8').decode(data).replace(/\0.*$/s, '');
      else if (typeflag === 'x') pendingPax = { ...pendingPax, ...parsePaxRecords(data) };
      continue;
    }

    count += 1;
    if (count > maxEntries) {
      throw new CodedError(FILE_ERROR_CODES.TOO_MANY_ENTRIES, `Arsip berisi lebih dari ${maxEntries.toLocaleString('id-ID')} entri — melewati batas tool.`);
    }

    let name = parseString(header, 0, 100);
    const magic = parseString(header, 257, 6);
    if ((magic === 'ustar' || magic.startsWith('ustar')) && header[345] !== 0) {
      const prefix = parseString(header, 345, 155);
      if (prefix) name = `${prefix}/${name}`;
    }
    let linkName = parseString(header, 157, 100) || undefined;
    if (pendingName !== undefined) { name = pendingName; pendingName = undefined; }
    if (pendingLink !== undefined) { linkName = pendingLink; pendingLink = undefined; }
    if (pendingPax.path !== undefined) name = pendingPax.path;
    if (pendingPax.linkpath !== undefined) linkName = pendingPax.linkpath;

    const mode = parseOctal(header, 100, 8);
    let realSize = pendingPax.size !== undefined ? parseInt(pendingPax.size, 10) : sizeField;
    let storedSize = sizeField;
    let sparseSegs: SparseSegment[] | null = null;

    if (typeflag === 'S') {
      // Sparse gaya lama GNU: peta di header (4 segmen) + blok ekstensi.
      sparseSegs = [];
      const readSegs = (block: Uint8Array, base: number, n: number) => {
        for (let i = 0; i < n; i++) {
          const off = parseOctal(block, base + i * 24, 12);
          const len = parseOctal(block, base + i * 24 + 12, 12);
          if (len > 0) sparseSegs!.push({ offset: off, length: len });
        }
      };
      readSegs(header, 386, 4);
      let extended = header[482] === 0x31; // '1'
      while (extended) {
        const ext = await reader.read(512);
        if (ext === null) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Header ekstensi sparse terpotong.');
        readSegs(ext, 0, 21);
        extended = ext[504] === 0x31;
      }
      realSize = sparseSegs.reduce((m, s) => Math.max(m, s.offset + s.length), 0);
    } else if (pendingPax['GNU.sparse.map'] !== undefined) {
      sparseSegs = parseSparseMap(pendingPax['GNU.sparse.map']);
      if (pendingPax['GNU.sparse.size'] !== undefined) realSize = parseInt(pendingPax['GNU.sparse.size'], 10);
      if (pendingPax['GNU.sparse.realsize'] !== undefined) realSize = parseInt(pendingPax['GNU.sparse.realsize'], 10);
    }
    const paxSparse10 = sparseSegs === null
      && pendingPax['GNU.sparse.size'] !== undefined
      && pendingPax['GNU.sparse.major'] === '1';
    if (paxSparse10) {
      // Sparse PAX 1.0: peta teks "off,len,...\n" berada di AWAL data entri;
      // byte sisanya adalah data segmen tergabung. Baca petanya sekarang.
      realSize = parseInt(pendingPax['GNU.sparse.size'], 10);
      const mapLine = await reader.readLine(8192);
      if (mapLine === null) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Peta sparse PAX 1.0 terpotong.');
      sparseSegs = parseSparseMap(new TextDecoder('utf-8').decode(mapLine).trim());
      storedSize -= mapLine.length;
    }
    const isSparse = sparseSegs !== null || pendingPax['GNU.sparse.size'] !== undefined;
    pendingPax = {};

    const kind: ArchiveEntryInfo['kind'] =
      typeflag === '5' ? 'dir'
      : typeflag === '2' ? 'symlink'
      : typeflag === '1' ? 'hardlink'
      : typeflag === '0' || typeflag === '\0' || typeflag === '7' || typeflag === 'S' ? 'file'
      : 'other';
    const verdict = kind === 'file' || kind === 'dir' ? validateEntryPath(name) : { ok: true as const };
    const entry: ArchiveEntryInfo = {
      name,
      isDirectory: kind === 'dir',
      compressedSize: storedSize,
      uncompressedSize: realSize,
      method: 0,
      kind,
      encrypted: false,
      utf8Name: true,
      rejectedReason: verdict.ok ? undefined : verdict.reason,
      sparse: isSparse || undefined,
      linkName,
      mode,
    };

    const sink = await handler(entry);
    if (typeflag === 'S' || sparseSegs) {
      // Materialisasi sparse: nol untuk celah, data untuk segmen.
      if (sparseSegs && sparseSegs.length === 0 && storedSize > 0 && realSize === storedSize) {
        // Bukan sparse nyata (penanda PAX 1.0 tak terurai) — perlakukan sebagai file biasa.
        if (sink) { if (!await reader.stream(storedSize, sink)) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Data entri TAR terpotong.'); }
        else await reader.skip(storedSize);
      } else if (sparseSegs) {
        let cursor = 0;
        let storedLeft = storedSize;
        const zeroChunk = new Uint8Array(1024 * 1024);
        for (const seg of sparseSegs) {
          if (seg.offset > cursor && sink) {
            let gap = seg.offset - cursor;
            while (gap > 0) { const n = Math.min(gap, zeroChunk.length); await sink(zeroChunk.subarray(0, n)); gap -= n; }
          }
          cursor = Math.max(cursor, seg.offset);
          const take = Math.min(seg.length, storedLeft);
          if (sink) { if (!await reader.stream(take, sink)) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Data sparse TAR terpotong.'); }
          else await reader.skip(take);
          storedLeft -= take;
          cursor += seg.length;
        }
        if (storedLeft > 0) await reader.skip(storedLeft);
      }
      // Padding dihitung dari sizeField header (termasuk byte peta PAX 1.0).
      await reader.skip(dataBlocks - sizeField);
    } else {
      if (sink) {
        if (!await reader.stream(storedSize, sink)) throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, 'Data entri TAR terpotong.');
      } else {
        await reader.skip(storedSize);
      }
      await reader.skip(dataBlocks - storedSize);
    }
  }
  return { entries: count };
}

// ---------------- Penulis TAR ----------------

export interface TarWriteEntry {
  name: string;
  size: number;
  mode?: number;
  mtime?: Date;
  type?: 'file' | 'dir';
  linkName?: string;
  /** Alirkan isi file per potongan (dipanggil berurutan sampai size byte). */
  writeData: (sink: (chunk: Uint8Array) => void | Promise<void>) => Promise<void>;
}

export type TarWriteFormat = 'auto' | 'ustar' | 'pax';

function formatOctal(value: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  const s = value.toString(8).padStart(length - 1, '0');
  for (let i = 0; i < length - 1; i++) out[i] = s.charCodeAt(i) ?? 0x30;
  out[length - 1] = 0;
  return out;
}

function putString(header: Uint8Array, offset: number, length: number, value: string): void {
  const bytes = new TextEncoder().encode(value);
  header.set(bytes.subarray(0, length), offset);
}

function writeChecksum(header: Uint8Array): void {
  for (let i = 148; i < 156; i++) header[i] = 0x20;
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += header[i];
  const s = sum.toString(8).padStart(6, '0');
  for (let i = 0; i < 6; i++) header[148 + i] = s.charCodeAt(i);
  header[154] = 0;
  header[155] = 0x20;
}

function paxRecord(key: string, value: string): string {
  // "<len> <key>=<value>\n" — len mencakup digitnya sendiri (iterasi titik tetap).
  const body = ` ${key}=${value}\n`;
  let len = body.length + String(body.length).length;
  while (len !== body.length + String(len).length) len = body.length + String(len).length;
  return `${len}${body}`;
}

const USTAR_MAX_SIZE = 0o77777777777; // 8 GiB − 1

function ustarSplit(name: string): { name: string; prefix: string } | null {
  const bytes = new TextEncoder().encode(name);
  if (bytes.length <= 100) return { name, prefix: '' };
  // Cari '/' yang membuat prefix ≤155 byte dan name ≤100 byte (per byte UTF-8).
  for (let i = name.length - 1; i > 0; i--) {
    if (name[i] !== '/') continue;
    const prefix = name.slice(0, i);
    const rest = name.slice(i + 1);
    if (new TextEncoder().encode(prefix).length <= 155 && new TextEncoder().encode(rest).length <= 100 && rest) {
      return { name: rest, prefix };
    }
  }
  return null;
}

function buildHeader(opts: {
  name: string; prefix?: string; size: number; mode: number; mtime: number;
  typeflag: string; linkName?: string;
}): Uint8Array {
  const h = new Uint8Array(512);
  putString(h, 0, 100, opts.name);
  h.set(formatOctal(opts.mode, 8), 100);
  h.set(formatOctal(0, 8), 108);
  h.set(formatOctal(0, 8), 116);
  h.set(formatOctal(opts.size, 12), 124);
  h.set(formatOctal(opts.mtime, 12), 136);
  h[156] = opts.typeflag.charCodeAt(0);
  if (opts.linkName) putString(h, 157, 100, opts.linkName);
  putString(h, 257, 6, 'ustar');
  h[263] = 0x30; h[264] = 0x30; // versi '00' (sesudah NUL magic 'ustar\0')
  h[257 + 5] = 0;
  if (opts.prefix) putString(h, 345, 155, opts.prefix);
  writeChecksum(h);
  return h;
}

/** Tulis arsip TAR secara streaming ke sink. */
export async function writeTar(
  entries: TarWriteEntry[],
  opts: { format?: TarWriteFormat; shouldCancel?: () => boolean } = {},
  sink: (chunk: Uint8Array) => void | Promise<void>,
): Promise<void> {
  const format = opts.format ?? 'auto';
  for (const entry of entries) {
    if (opts.shouldCancel?.()) throw new CodedError(FILE_ERROR_CODES.CANCELLED, 'Operasi dibatalkan.');
    const mode = entry.mode ?? (entry.type === 'dir' ? 0o755 : 0o644);
    const mtime = Math.floor((entry.mtime?.getTime() ?? Date.now()) / 1000);
    const typeflag = entry.type === 'dir' ? '5' : '0';
    const split = ustarSplit(entry.name);
    const needsPax = !split || entry.size > USTAR_MAX_SIZE || (entry.linkName !== undefined && new TextEncoder().encode(entry.linkName).length > 100);
    const usePax = format === 'pax' || (format === 'auto' && needsPax);
    if (format === 'ustar' && needsPax) {
      throw new CodedError(FILE_ERROR_CODES.UNSUPPORTED_FORMAT, `Entri "${entry.name}" tidak muat dalam format USTAR (nama/ukuran melebihi batas) — pakai Otomatis atau PAX.`);
    }
    if (usePax) {
      let records = '';
      if (!split || format === 'pax') records += paxRecord('path', entry.name);
      if (entry.size > USTAR_MAX_SIZE) records += paxRecord('size', String(entry.size));
      if (entry.linkName && new TextEncoder().encode(entry.linkName).length > 100) records += paxRecord('linkpath', entry.linkName);
      const recBytes = new TextEncoder().encode(records);
      const paxHeader = buildHeader({
        name: './PaxHeaders/' + (split?.name ?? 'file'),
        size: recBytes.length, mode: 0o644, mtime, typeflag: 'x',
      });
      await sink(paxHeader);
      await sink(recBytes);
      const pad = (512 - (recBytes.length % 512)) % 512;
      if (pad) await sink(new Uint8Array(pad));
      const header = buildHeader({
        name: split?.name ?? entry.name.slice(0, 100),
        prefix: split?.prefix,
        size: entry.size > USTAR_MAX_SIZE ? 0 : entry.size,
        mode, mtime, typeflag, linkName: entry.linkName,
      });
      await sink(header);
    } else {
      const header = buildHeader({
        name: split!.name, prefix: split!.prefix, size: entry.size,
        mode, mtime, typeflag, linkName: entry.linkName,
      });
      await sink(header);
    }
    let written = 0;
    await entry.writeData(async (chunk) => {
      written += chunk.length;
      await sink(chunk);
    });
    if (written !== entry.size) {
      throw new CodedError(FILE_ERROR_CODES.CORRUPT_STREAM, `Ukuran data "${entry.name}" tidak cocok (${written} dari ${entry.size} byte).`);
    }
    const pad = (512 - (entry.size % 512)) % 512;
    if (pad) await sink(new Uint8Array(pad));
  }
  await sink(new Uint8Array(1024)); // dua blok nol penutup
}
