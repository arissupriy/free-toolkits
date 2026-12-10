// mp4probe.ts — lapis 1 (instan) inspektur #148 (MED-8, delta
// 11-08/11-19): parser box ISO-BMFF tulisan tangan atas potongan
// byte (kepala ≤8 MB, ekor bila moov tidak di kepala). Membaca ftyp
// (major/compatible brand), moov/mvhd (durasi = duration/timescale,
// v0 & v1; fallback mdhd track terpanjang), trak/tkhd (dimensi
// 16.16) dan trak/mdia/hdlr (jenis track vide/soun/text/...).
// Defensif penuh: box terpotong/korup → hasil parsial, TIDAK pernah
// throw. Bukan MP4 (mis. EBML WebM) → { isMp4: false } — codec
// TIDAK pernah diturunkan dari ekstensi berkas (delta 11-19).
// Ini bukan pengganti lapis dalam MediaInfo; fakta codec ada di sana.

export interface Mp4Track {
  /** handler_type hdlr: 'vide' | 'soun' | 'text' | 'hint' | ... ('' bila tak terbaca) */
  handler: string;
  width?: number;
  height?: number;
}

export interface Mp4Probe {
  isMp4: boolean;
  majorBrand?: string;
  compatibleBrands?: string[];
  durationSec?: number;
  tracks: Mp4Track[];
}

/** Cap kebijakan #148 (delta 11-13): ≤2 GB, dibaca per potongan. */
export const INSPECT_MAX_BYTES = 2 * 1024 * 1024 * 1024;

interface BoxHead {
  type: string;
  /** offset isi box (sesudah header 8/16 byte) */
  start: number;
  /** offset akhir box, dijepit ke batas buffer */
  end: number;
  /** ukuran terdeklarasi (bisa melebihi buffer bila terpotong) */
  declared: number;
}

const ascii = (b: Uint8Array, o: number) =>
  String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);

/** Baca header box di offset; null bila tak masuk akal/terpotong. */
function readBox(b: Uint8Array, view: DataView, offset: number, limit: number): BoxHead | null {
  if (offset + 8 > limit) return null;
  const size32 = view.getUint32(offset);
  const type = ascii(b, offset + 4);
  let header = 8;
  let declared: number;
  if (size32 === 1) {
    // largesize 64-bit
    if (offset + 16 > limit) return null;
    const big = view.getBigUint64(offset + 8);
    declared = big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
    header = 16;
  } else if (size32 === 0) {
    declared = limit - offset; // box membentang sampai EOF
  } else {
    declared = size32;
  }
  if (declared < header) return null;
  return { type, start: offset + header, end: Math.min(offset + declared, limit), declared };
}

/** Iterasi box anak dalam [start, end); berhenti diam-diam saat korup. */
function* children(b: Uint8Array, view: DataView, start: number, end: number): Generator<BoxHead> {
  let offset = start;
  while (offset + 8 <= end) {
    const box = readBox(b, view, offset, end);
    if (!box) return;
    yield box;
    if (offset + box.declared <= offset) return;
    offset += box.declared;
  }
}

/** mvhd/mdhd: durasi detik dari timescale+duration (v0/v1), atau undefined. */
function headerDuration(view: DataView, box: BoxHead): number | undefined {
  const version = box.start < box.end ? view.getUint8(box.start) : 0;
  let timescale: number;
  let duration: number;
  if (version === 1) {
    if (box.start + 32 > box.end) return undefined;
    timescale = view.getUint32(box.start + 20);
    const big = view.getBigUint64(box.start + 24);
    duration = big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
  } else {
    if (box.start + 20 > box.end) return undefined;
    timescale = view.getUint32(box.start + 12);
    duration = view.getUint32(box.start + 16);
  }
  if (!timescale || !duration) return undefined;
  return duration / timescale;
}

function parseTrak(b: Uint8Array, view: DataView, trak: BoxHead): { track: Mp4Track; mdhdSec?: number } {
  const track: Mp4Track = { handler: '' };
  let mdhdSec: number | undefined;
  for (const child of children(b, view, trak.start, trak.end)) {
    if (child.type === 'tkhd' && child.end - child.start >= 8) {
      // width/height 16.16 fixed di 8 byte terakhir box (v0 & v1 sama)
      const w = view.getUint32(child.end - 8) / 65536;
      const h = view.getUint32(child.end - 4) / 65536;
      if (w > 0) track.width = Math.floor(w);
      if (h > 0) track.height = Math.floor(h);
    } else if (child.type === 'mdia') {
      for (const sub of children(b, view, child.start, child.end)) {
        if (sub.type === 'hdlr' && sub.start + 12 <= sub.end) {
          track.handler = ascii(b, sub.start + 8);
        } else if (sub.type === 'mdhd') {
          mdhdSec = headerDuration(view, sub);
        }
      }
    }
  }
  return { track, mdhdSec };
}

/** Isi hasil dari box moov; true bila strukturnya masuk akal (mvhd/trak). */
function parseMoov(b: Uint8Array, view: DataView, moov: BoxHead, out: Mp4Probe): boolean {
  let plausible = false;
  let trackFallbackSec: number | undefined;
  for (const child of children(b, view, moov.start, moov.end)) {
    if (child.type === 'mvhd') {
      plausible = true;
      const sec = headerDuration(view, child);
      if (sec !== undefined && out.durationSec === undefined) out.durationSec = sec;
    } else if (child.type === 'trak') {
      plausible = true;
      const { track, mdhdSec } = parseTrak(b, view, child);
      out.tracks.push(track);
      if (mdhdSec !== undefined) {
        trackFallbackSec = Math.max(trackFallbackSec ?? 0, mdhdSec);
      }
    }
  }
  // Durasi tidak hanya dari mvhd (spec #148): fallback track terpanjang.
  if (out.durationSec === undefined && trackFallbackSec !== undefined) {
    out.durationSec = trackFallbackSec;
  }
  return plausible;
}

/**
 * Probe instan atas potongan byte. `isMp4` benar bila ftyp ditemukan
 * atau box moov berstruktur valid ditemukan (MOV lama tanpa ftyp,
 * atau potongan ekor yang mulai di tengah mdat — moov dicari lewat
 * pemindaian tanda 'moov' lalu divalidasi strukturnya, bukan ditebak).
 */
export function probeMp4(input: Uint8Array | ArrayBuffer): Mp4Probe {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  const out: Mp4Probe = { isMp4: false, tracks: [] };
  if (b.length < 8) return out;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);

  let sawMoov = false;
  for (const box of children(b, view, 0, b.length)) {
    if (box.type === 'ftyp' && box.end - box.start >= 8) {
      out.isMp4 = true;
      out.majorBrand = ascii(b, box.start);
      const brands: string[] = [];
      for (let o = box.start + 8; o + 4 <= box.end; o += 4) brands.push(ascii(b, o));
      out.compatibleBrands = brands;
    } else if (box.type === 'moov') {
      sawMoov = parseMoov(b, view, box, out) || sawMoov;
    }
  }
  if (!sawMoov) {
    // moov mungkin di luar jangkauan jalan box (potongan ekor mulai di
    // tengah mdat): pindai tanda 'moov', validasi header + anaknya.
    for (let i = 4; i + 4 <= b.length; i++) {
      if (b[i] !== 0x6d || b[i + 1] !== 0x6f || b[i + 2] !== 0x6f || b[i + 3] !== 0x76) continue;
      const box = readBox(b, view, i - 4, b.length);
      if (box && box.type === 'moov' && parseMoov(b, view, box, out)) {
        sawMoov = true;
        break;
      }
      // Kandidat tak valid tidak menambah fakta apa pun (parseMoov
      // hanya menulis saat menemukan mvhd/trak, yang membuatnya valid).
    }
  }
  if (sawMoov) out.isMp4 = true;
  return out;
}

/**
 * Baca jendela [offset, offset+size) dari Blob sebagai Uint8Array —
 * satu-satunya jalur baca lapis dalam (analyzeData MediaInfo meminta
 * potongan acak); berkas utuh tidak pernah dialokasi.
 */
export async function readChunkAt(blob: Blob, size: number, offset: number): Promise<Uint8Array> {
  const end = Math.min(blob.size, offset + size);
  if (offset >= end) return new Uint8Array(0);
  return new Uint8Array(await blob.slice(offset, end).arrayBuffer());
}

/**
 * Generator potongan berurutan ≤chunkSize: {offset, bytes}. Dipakai
 * untuk pembacaan sekuensial/testabilitas lapisan pembaca; jalur
 * acak MediaInfo memakai readChunkAt di atas fondasi yang sama.
 */
export async function* readInChunks(
  blob: Blob,
  chunkSize: number,
): AsyncGenerator<{ offset: number; bytes: Uint8Array }> {
  const step = Math.max(1, Math.floor(chunkSize));
  for (let offset = 0; offset < blob.size; offset += step) {
    yield { offset, bytes: await readChunkAt(blob, step, offset) };
  }
}
