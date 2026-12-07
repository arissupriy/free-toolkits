// Tabel tanda tangan magic bytes #94 File Type Detector — kurasi milik
// tool: TEPAT 40 format (delta 06-09). Pola offset+mask+magic dalam data
// kecil; TIDAK memakai http.DetectContentType (Jebakan 15: hanya 512 byte
// / 31 tipe WHATWG dan semua kontainer ZIP terbaca sama).
//
// Setiap format diuji dengan vektor byte di tests/binary-tools.test.mjs —
// menambah format tanpa vektor akan menggagalkan hitungan 40 di tes.
// Kontainer ZIP (DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF) dibedakan dari nama
// entri central directory, bukan dari magic tambahan (lihat
// zipContainerSubtype).

export interface MagicSegment {
  offset: number;
  /** Byte yang harus cocok persis pada offset ini. */
  bytes?: number[];
  /** Alternatif ASCII: salah satu string harus cocok pada offset ini. */
  anyOfAscii?: string[];
}

export interface MagicTest {
  segments: MagicSegment[];
  /** String ASCII yang harus muncul dalam `within` byte pertama (mis. DocType EBML). */
  containsAscii?: { text: string; within: number };
}

export interface MagicFormat {
  id: string;
  name: string;
  mime: string;
  extensions: string[];
  /** Penjelasan satu kalimat (Bahasa Indonesia) untuk kartu hasil. */
  description: string;
  tests: MagicTest[];
}

const A = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const seg = (offset: number, bytes: number[]): MagicSegment => ({ offset, bytes });
const segA = (offset: number, s: string): MagicSegment => ({ offset, bytes: A(s) });
const segAny = (offset: number, options: string[]): MagicSegment => ({ offset, anyOfAscii: options });
const t = (...segments: MagicSegment[]): MagicTest => ({ segments });
const ftyp = (brands: string[]): MagicTest => t(segA(4, 'ftyp'), segAny(8, brands));

export const MAGIC_FORMATS: MagicFormat[] = [
  { id: 'png', name: 'PNG Image', mime: 'image/png', extensions: ['png'], description: 'Gambar raster lossless dengan kanal alfa, format web paling umum untuk grafis dan tangkapan layar.', tests: [t(seg(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))] },
  { id: 'jpeg', name: 'JPEG Image', mime: 'image/jpeg', extensions: ['jpg', 'jpeg', 'jpe'], description: 'Foto lossy dari kamera dan web; hampir semua foto digital memakai format ini.', tests: [t(seg(0, [0xff, 0xd8, 0xff]))] },
  { id: 'gif', name: 'GIF Image', mime: 'image/gif', extensions: ['gif'], description: 'Gambar 256 warna yang dapat beranimasi; format lama yang juga sering menjadi wadah polyglot.', tests: [t(segA(0, 'GIF87a')), t(segA(0, 'GIF89a'))] },
  { id: 'webp', name: 'WebP Image', mime: 'image/webp', extensions: ['webp'], description: 'Gambar web modern dari Google di dalam kontainer RIFF, penerus JPEG/PNG yang lebih kecil.', tests: [t(segA(0, 'RIFF'), segA(8, 'WEBP'))] },
  { id: 'bmp', name: 'BMP Image', mime: 'image/bmp', extensions: ['bmp', 'dib'], description: 'Bitmap Windows tanpa kompresi; besar tetapi sederhana dan masih dipakai aplikasi lama.', tests: [t(segA(0, 'BM'))] },
  { id: 'ico', name: 'Windows Icon', mime: 'image/x-icon', extensions: ['ico'], description: 'Ikon Windows berisi satu atau beberapa gambar kecil berbagai ukuran.', tests: [t(seg(0, [0x00, 0x00, 0x01, 0x00]))] },
  { id: 'tiff', name: 'TIFF Image', mime: 'image/tiff', extensions: ['tif', 'tiff'], description: 'Gambar berkualitas arsip untuk pemindaian dan fotografi profesional, little-endian maupun big-endian.', tests: [t(seg(0, [0x49, 0x49, 0x2a, 0x00])), t(seg(0, [0x4d, 0x4d, 0x00, 0x2a]))] },
  { id: 'avif', name: 'AVIF Image', mime: 'image/avif', extensions: ['avif'], description: 'Gambar berbasis codec AV1 di dalam kontainer ISO BMFF; kompresi foto modern yang efisien.', tests: [ftyp(['avif', 'avis'])] },
  { id: 'heic', name: 'HEIC/HEIF Image', mime: 'image/heic', extensions: ['heic', 'heif', 'hif'], description: 'Foto efisiensi tinggi (umum dari iPhone) di dalam kontainer ISO BMFF.', tests: [ftyp(['heic', 'heix', 'hevc', 'mif1', 'msf1', 'heim', 'heis'])] },
  { id: 'mp4', name: 'MP4 Video', mime: 'video/mp4', extensions: ['mp4', 'm4v'], description: 'Kontainer video ISO BMFF paling universal untuk web dan perangkat bergerak.', tests: [ftyp(['isom', 'iso2', 'iso3', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'dash', 'cmfc'])] },
  { id: 'mov', name: 'QuickTime Movie', mime: 'video/quicktime', extensions: ['mov', 'qt'], description: 'Kontainer video Apple QuickTime, leluhur format MP4.', tests: [ftyp(['qt  '])] },
  { id: 'm4a', name: 'M4A Audio', mime: 'audio/mp4', extensions: ['m4a', 'm4b', 'm4p'], description: 'Audio AAC di dalam kontainer MP4, umum dari ekosistem Apple.', tests: [ftyp(['M4A ', 'M4B ', 'M4P '])] },
  { id: 'webm', name: 'WebM Video', mime: 'video/webm', extensions: ['webm'], description: 'Video web terbuka berbasis kontainer EBML/Matroska dengan DocType webm.', tests: [{ segments: [seg(0, [0x1a, 0x45, 0xdf, 0xa3])], containsAscii: { text: 'webm', within: 128 } }] },
  { id: 'mkv', name: 'Matroska Video', mime: 'video/x-matroska', extensions: ['mkv'], description: 'Kontainer multimedia EBML serbaguna dengan DocType matroska.', tests: [{ segments: [seg(0, [0x1a, 0x45, 0xdf, 0xa3])], containsAscii: { text: 'matroska', within: 128 } }] },
  { id: 'mp3', name: 'MP3 Audio', mime: 'audio/mpeg', extensions: ['mp3'], description: 'Audio MPEG Layer III — dikenali dari tag ID3 atau sinkronisasi frame FF FB/F3/F2.', tests: [t(segA(0, 'ID3')), t(seg(0, [0xff, 0xfb])), t(seg(0, [0xff, 0xf3])), t(seg(0, [0xff, 0xf2]))] },
  { id: 'wav', name: 'WAV Audio', mime: 'audio/wav', extensions: ['wav', 'wave'], description: 'Audio PCM tanpa kompresi di dalam kontainer RIFF.', tests: [t(segA(0, 'RIFF'), segA(8, 'WAVE'))] },
  { id: 'flac', name: 'FLAC Audio', mime: 'audio/flac', extensions: ['flac'], description: 'Audio lossless terbuka; mengompresi tanpa membuang kualitas suara.', tests: [t(segA(0, 'fLaC'))] },
  { id: 'ogg', name: 'Ogg Media', mime: 'application/ogg', extensions: ['ogg', 'oga', 'ogv', 'ogx', 'opus'], description: 'Kontainer multimedia terbuka Ogg (Vorbis/Opus/Theora) dengan halaman OggS.', tests: [t(segA(0, 'OggS'))] },
  { id: 'midi', name: 'MIDI Sequence', mime: 'audio/midi', extensions: ['mid', 'midi'], description: 'Data pertunjukan musik (bukan rekaman suara): urutan nada untuk synthesizer.', tests: [t(segA(0, 'MThd'))] },
  { id: 'avi', name: 'AVI Video', mime: 'video/x-msvideo', extensions: ['avi'], description: 'Kontainer video Windows klasik di dalam RIFF.', tests: [t(segA(0, 'RIFF'), segA(8, 'AVI '))] },
  { id: 'zip', name: 'ZIP Archive', mime: 'application/zip', extensions: ['zip'], description: 'Arsip ZIP — juga wadah bagi DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF yang dibedakan dari isi central directory-nya.', tests: [t(seg(0, [0x50, 0x4b, 0x03, 0x04])), t(seg(0, [0x50, 0x4b, 0x05, 0x06])), t(seg(0, [0x50, 0x4b, 0x07, 0x08]))] },
  { id: 'rar', name: 'RAR Archive', mime: 'application/vnd.rar', extensions: ['rar'], description: 'Arsip proprietari WinRAR (versi 4 maupun 5).', tests: [t(seg(0, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00])), t(seg(0, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]))] },
  { id: '7z', name: '7-Zip Archive', mime: 'application/x-7z-compressed', extensions: ['7z'], description: 'Arsip 7-Zip dengan rasio kompresi tinggi.', tests: [t(seg(0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]))] },
  { id: 'gzip', name: 'GZIP', mime: 'application/gzip', extensions: ['gz', 'gzip'], description: 'Stream terkompresi gzip (RFC 1952) untuk satu file.', tests: [t(seg(0, [0x1f, 0x8b]))] },
  { id: 'bzip2', name: 'BZIP2', mime: 'application/x-bzip2', extensions: ['bz2', 'bz'], description: 'Stream terkompresi bzip2 dengan header BZh diikuti digit level 1–9.', tests: [t(segA(0, 'BZh'))] },
  { id: 'xz', name: 'XZ', mime: 'application/x-xz', extensions: ['xz'], description: 'Stream terkompresi XZ (LZMA2) umum di distribusi Linux.', tests: [t(seg(0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00]))] },
  { id: 'zstd', name: 'Zstandard', mime: 'application/zstd', extensions: ['zst'], description: 'Stream terkompresi Zstandard (RFC 8878) dari Meta — cepat dan rasio baik.', tests: [t(seg(0, [0x28, 0xb5, 0x2f, 0xfd]))] },
  { id: 'tar', name: 'TAR Archive', mime: 'application/x-tar', extensions: ['tar'], description: 'Arsip pita Unix tanpa kompresi; tanda tangan "ustar" berada di offset 257.', tests: [t(segA(257, 'ustar'))] },
  { id: 'pdf', name: 'PDF Document', mime: 'application/pdf', extensions: ['pdf'], description: 'Dokumen Portable Document Format dari Adobe.', tests: [t(segA(0, '%PDF-'))] },
  { id: 'psd', name: 'Photoshop Document', mime: 'image/vnd.adobe.photoshop', extensions: ['psd'], description: 'File kerja Adobe Photoshop berlapis (8BPS).', tests: [t(segA(0, '8BPS'))] },
  { id: 'aiff', name: 'AIFF Audio', mime: 'audio/aiff', extensions: ['aiff', 'aif'], description: 'Audio tanpa kompresi klasik Apple di dalam kontainer FORM.', tests: [t(segA(0, 'FORM'), segA(8, 'AIFF'))] },
  { id: 'elf', name: 'ELF Executable', mime: 'application/x-elf', extensions: ['elf', 'so', 'o', 'bin'], description: 'Executable/bibliotek Linux & Unix (Executable and Linkable Format).', tests: [t(seg(0, [0x7f, 0x45, 0x4c, 0x46]))] },
  { id: 'exe', name: 'Windows Executable', mime: 'application/vnd.microsoft.portable-executable', extensions: ['exe', 'dll', 'sys', 'scr'], description: 'Program Windows (PE) yang diawali header DOS "MZ".', tests: [t(segA(0, 'MZ'))] },
  { id: 'macho', name: 'Mach-O Binary', mime: 'application/x-mach-binary', extensions: ['dylib', 'app'], description: 'Executable macOS/iOS. Catatan: magic fat-binary CA FE BA BE juga dipakai file .class Java — keduanya berbagi tanda tangan ini.', tests: [t(seg(0, [0xfe, 0xed, 0xfa, 0xce])), t(seg(0, [0xfe, 0xed, 0xfa, 0xcf])), t(seg(0, [0xce, 0xfa, 0xed, 0xfe])), t(seg(0, [0xcf, 0xfa, 0xed, 0xfe])), t(seg(0, [0xca, 0xfe, 0xba, 0xbe]))] },
  { id: 'wasm', name: 'WebAssembly', mime: 'application/wasm', extensions: ['wasm'], description: 'Modul WebAssembly biner yang berjalan di browser dan runtime lain.', tests: [t(seg(0, [0x00, 0x61, 0x73, 0x6d]))] },
  { id: 'sqlite', name: 'SQLite Database', mime: 'application/vnd.sqlite3', extensions: ['sqlite', 'sqlite3', 'db'], description: 'Basis data SQLite satu-file yang dipakai banyak aplikasi.', tests: [t(segA(0, 'SQLite format 3\u0000'))] },
  { id: 'ttf', name: 'TrueType Font', mime: 'font/ttf', extensions: ['ttf'], description: 'Font TrueType klasik untuk teks di semua platform.', tests: [t(seg(0, [0x00, 0x01, 0x00, 0x00]))] },
  { id: 'otf', name: 'OpenType Font', mime: 'font/otf', extensions: ['otf'], description: 'Font OpenType dengan outline CFF (OTTO).', tests: [t(segA(0, 'OTTO'))] },
  { id: 'woff', name: 'WOFF Font', mime: 'font/woff', extensions: ['woff'], description: 'Font web terkompresi generasi pertama (Web Open Font Format).', tests: [t(segA(0, 'wOFF'))] },
  { id: 'woff2', name: 'WOFF2 Font', mime: 'font/woff2', extensions: ['woff2'], description: 'Font web terkompresi modern dengan Brotli (WOFF2).', tests: [t(segA(0, 'wOF2'))] },
];

function segmentMatches(head: Uint8Array, segment: MagicSegment): boolean {
  if (segment.bytes) {
    if (head.length < segment.offset + segment.bytes.length) return false;
    for (let i = 0; i < segment.bytes.length; i++) {
      if (head[segment.offset + i] !== segment.bytes[i]) return false;
    }
    return true;
  }
  if (segment.anyOfAscii) {
    return segment.anyOfAscii.some((s) => {
      if (head.length < segment.offset + s.length) return false;
      for (let i = 0; i < s.length; i++) {
        if (head[segment.offset + i] !== s.charCodeAt(i)) return false;
      }
      return true;
    });
  }
  return false;
}

function testMatches(head: Uint8Array, test: MagicTest): boolean {
  if (!test.segments.every((s) => segmentMatches(head, s))) return false;
  if (test.containsAscii) {
    const region = head.subarray(0, Math.min(head.length, test.containsAscii.within));
    const needle = test.containsAscii.text;
    let found = false;
    outer: for (let i = 0; i + needle.length <= region.length; i++) {
      for (let j = 0; j < needle.length; j++) {
        if (region[i + j] !== needle.charCodeAt(j)) continue outer;
      }
      found = true;
      break;
    }
    if (!found) return false;
  }
  return true;
}

/** Byte yang cocok untuk test pertama sebuah format (untuk ditampilkan sebagai hex). */
export function matchedMagicHex(head: Uint8Array, format: MagicFormat): string | null {
  for (const test of format.tests) {
    if (testMatches(head, test)) {
      const parts: string[] = [];
      for (const s of test.segments) {
        const bytes = s.bytes ?? (s.anyOfAscii ? [...s.anyOfAscii.find((opt) => segmentMatches(head, { offset: s.offset, anyOfAscii: [opt] })) ?? ''].map((c) => c.charCodeAt(0)) : []);
        const hex = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
        parts.push(s.offset > 0 ? `@${s.offset}: ${hex}` : hex);
      }
      return parts.join('  ');
    }
  }
  return null;
}

export interface ZipContainerSubtype {
  id: string;
  name: string;
  mime: string;
  extensions: string[];
}

/**
 * Bedakan kontainer ZIP dari nama entri central directory (+ isi entri
 * `mimetype` bila pemanggil menyediakannya — EPUB/ODF menaruh MIME-nya
 * di sana). Mengembalikan null untuk ZIP biasa.
 */
export function zipContainerSubtype(entryNames: string[], mimetypeContent?: string): ZipContainerSubtype | null {
  const has = (pred: (n: string) => boolean) => entryNames.some(pred);
  if (has((n) => n.startsWith('word/'))) return { id: 'docx', name: 'Word Document (DOCX)', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', extensions: ['docx'] };
  if (has((n) => n.startsWith('xl/'))) return { id: 'xlsx', name: 'Excel Workbook (XLSX)', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extensions: ['xlsx'] };
  if (has((n) => n.startsWith('ppt/'))) return { id: 'pptx', name: 'PowerPoint Presentation (PPTX)', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', extensions: ['pptx'] };
  if (has((n) => n === 'AndroidManifest.xml')) return { id: 'apk', name: 'Android Package (APK)', mime: 'application/vnd.android.package-archive', extensions: ['apk'] };
  if (mimetypeContent) {
    const mt = mimetypeContent.trim();
    if (mt === 'application/epub+zip') return { id: 'epub', name: 'EPUB eBook', mime: 'application/epub+zip', extensions: ['epub'] };
    if (mt.startsWith('application/vnd.oasis.opendocument.text')) return { id: 'odt', name: 'OpenDocument Text (ODT)', mime: 'application/vnd.oasis.opendocument.text', extensions: ['odt'] };
    if (mt.startsWith('application/vnd.oasis.opendocument.spreadsheet')) return { id: 'ods', name: 'OpenDocument Spreadsheet (ODS)', mime: 'application/vnd.oasis.opendocument.spreadsheet', extensions: ['ods'] };
    if (mt.startsWith('application/vnd.oasis.opendocument.presentation')) return { id: 'odp', name: 'OpenDocument Presentation (ODP)', mime: 'application/vnd.oasis.opendocument.presentation', extensions: ['odp'] };
    if (mt.startsWith('application/vnd.oasis.opendocument')) return { id: 'odf', name: 'OpenDocument (ODF)', mime: mt, extensions: ['odt', 'ods', 'odp', 'odg', 'odf'] };
  }
  if (has((n) => n === 'META-INF/MANIFEST.MF')) return { id: 'jar', name: 'Java Archive (JAR)', mime: 'application/java-archive', extensions: ['jar', 'war', 'ear'] };
  return null;
}

export type HeuristicKind = 'json' | 'svg' | 'xml' | 'csv' | 'text';

export interface DetectionResult {
  /** Format yang cocok dari magic bytes di offset awal; null bila tidak ada. */
  format: MagicFormat | null;
  /** Hex byte yang cocok (untuk ditampilkan). */
  matchedHex: string | null;
  /** Subtipe kontainer ZIP bila terbedakan. */
  container: ZipContainerSubtype | null;
  /** Format LAIN yang tanda tangannya ditemukan menempel setelah offset 0 — dugaan polyglot. */
  polyglotSuspects: string[];
  /** Tebakan heuristik untuk format teks tanpa magic — WAJIB dilabeli tebakan di UI. */
  heuristic: HeuristicKind | null;
  /** Dasar kesimpulan: 'magic' | 'container' | 'heuristic' | 'none'. */
  basis: 'magic' | 'container' | 'heuristic' | 'none';
}

const POLYGLOT_PROBES: Array<{ id: string; name: string; bytes: number[] }> = [
  { id: 'zip', name: 'ZIP', bytes: [0x50, 0x4b, 0x03, 0x04] },
  { id: 'zip-eocd', name: 'ZIP (end of central directory)', bytes: [0x50, 0x4b, 0x05, 0x06] },
  { id: 'pdf', name: 'PDF', bytes: A('%PDF-') },
  { id: 'rar', name: 'RAR', bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07] },
  { id: '7z', name: '7-Zip', bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { id: 'gzip', name: 'GZIP', bytes: [0x1f, 0x8b] },
];

function findBytes(haystack: Uint8Array, needle: number[], from: number): number {
  outer: for (let i = from; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function heuristicOf(head: Uint8Array): HeuristicKind | null {
  // Format teks tidak punya magic: hanya ditebak dari isi, dan UI wajib
  // melabelinya sebagai tebakan (Jebakan 16).
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(head.subarray(0, Math.min(head.length, 1024)));
  } catch {
    return null;
  }
  const trimmed = text.replace(/^\uFEFF/, '').trimStart();
  if (!trimmed) return null;
  // Rasio karakter tercetak harus tinggi agar layak disebut teks.
  let printable = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c >= 0x20 && c < 0x7f) || c === 0x09 || c === 0x0a || c === 0x0d || c >= 0xa0) printable++;
  }
  if (printable / text.length < 0.95) return null;
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) return 'json';
  if (/<svg[\s>]/i.test(trimmed.slice(0, 512))) return 'svg';
  if (trimmed.startsWith('<?xml') || trimmed.startsWith('<')) return 'xml';
  const lines = trimmed.split(/\r?\n/).filter((l) => l.length > 0).slice(0, 5);
  if (lines.length >= 2) {
    for (const delim of [',', ';', '\t']) {
      const counts = lines.map((l) => l.split(delim).length - 1);
      if (counts[0] >= 1 && counts.every((c) => c === counts[0])) return 'csv';
    }
  }
  return 'text';
}

/**
 * Deteksi format dari byte awalan (+ ekor untuk perburuan EOCD polyglot,
 * + nama entri ZIP untuk subtipe kontainer). `head` idealnya 4 KiB
 * pertama; `tail` beberapa KiB terakhir (boleh kosong).
 */
export function detectFormat(
  head: Uint8Array,
  tail: Uint8Array,
  opts: { zipEntryNames?: string[]; zipMimetypeContent?: string } = {},
): DetectionResult {
  let format: MagicFormat | null = null;
  for (const f of MAGIC_FORMATS) {
    if (f.tests.some((test) => testMatches(head, test))) { format = f; break; }
  }

  let container: ZipContainerSubtype | null = null;
  if (format?.id === 'zip' && opts.zipEntryNames) {
    container = zipContainerSubtype(opts.zipEntryNames, opts.zipMimetypeContent);
  }

  const suspects: string[] = [];
  for (const probe of POLYGLOT_PROBES) {
    const probeFormatId = probe.id === 'zip-eocd' ? 'zip' : probe.id;
    if (format && probeFormatId === format.id) continue;
    const inHead = findBytes(head, probe.bytes, 1);
    const inTail = tail.length ? findBytes(tail, probe.bytes, 0) : -1;
    if (inHead > 0 || inTail >= 0) {
      if (!suspects.includes(probe.name)) suspects.push(probe.name);
    }
  }

  const heuristic = format ? null : heuristicOf(head);
  return {
    format,
    matchedHex: format ? matchedMagicHex(head, format) : null,
    container,
    polyglotSuspects: suspects,
    heuristic,
    basis: container ? 'container' : format ? 'magic' : heuristic ? 'heuristic' : 'none',
  };
}

/** Ekstensi (lowercase, tanpa titik) dari nama file; '' bila tidak ada. */
export function extensionOf(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

export type ExtensionStatus = 'cocok' | 'tidak-cocok' | 'tidak-dikenal';

/**
 * Bandingkan klaim ekstensi nama file dengan putusan magic bytes.
 * 'tidak-dikenal' = tidak cukup bukti untuk menilai (ekstensi kosong,
 * atau format tidak terdeteksi dari magic).
 */
export function extensionVerdict(result: DetectionResult, filename: string): { extension: string; status: ExtensionStatus } {
  const extension = extensionOf(filename);
  if (!extension || !result.format) return { extension, status: 'tidak-dikenal' };
  const expected = result.container ? result.container.extensions : result.format.extensions;
  return { extension, status: expected.includes(extension) ? 'cocok' : 'tidak-cocok' };
}
