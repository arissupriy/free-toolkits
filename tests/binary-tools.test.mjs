// Tes Node untuk sprint ARC-3 (Kategori 6): #89 hex inspector, #90
// split/join + SHA-256 inkremental, #94 tabel magic 40 format, #95
// Base64 chunked. Jalankan: node --test tests/binary-tools.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

import { Sha256, sha256Hex } from '../src/lib/file-pipeline/sha256.ts';
import {
  decodeFloat16, interpretBytes, parseHexPattern, encodeTextPattern, findInWindow,
} from '../src/lib/file-pipeline/hex.ts';
import {
  MAGIC_FORMATS, detectFormat, zipContainerSubtype, extensionVerdict, extensionOf,
} from '../src/data/magic-signatures.ts';
import {
  partFileName, parsePartFileName, planParts, buildManifest, parseManifest, planJoin, chooseOutputTier,
} from '../src/lib/file-pipeline/split-join.ts';
import {
  estimateBase64Size, encodeChunk, encodeBase64Chunked, validateBase64, decodeBase64,
  parseDataUri, buildDataUri, wrap76, extensionForMime,
} from '../src/lib/file-pipeline/base64-file.ts';
import { blobByteSource } from '../src/lib/file-pipeline/types.ts';
import { BLOB_FALLBACK_LIMIT } from '../src/lib/file-pipeline/download.ts';

const enc = new TextEncoder();
const hexToBytes = (hex) => new Uint8Array(hex.trim().split(/\s+/).map((h) => parseInt(h, 16)));
function seededRandom(n, seed = 42) {
  const out = new Uint8Array(n);
  let s = seed >>> 0;
  for (let i = 0; i < n; i++) { s = (s * 1664525 + 1013904223) >>> 0; out[i] = (s >>> 16) & 0xff; }
  return out;
}
async function webcryptoSha256(bytes) {
  const digest = await webcrypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------- SHA-256 inkremental vs WebCrypto ----------

test('sha256: vektor kosong & "abc" (FIPS 180-4)', () => {
  assert.equal(sha256Hex(new Uint8Array(0)), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex(enc.encode('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('sha256: batas blok 55/56/64/119/120 byte cocok dengan WebCrypto', async () => {
  for (const n of [55, 56, 64, 119, 120]) {
    const data = seededRandom(n, n);
    assert.equal(sha256Hex(data), await webcryptoSha256(data), `panjang ${n}`);
  }
});

test('sha256: update terpotong acak pada 1 MiB cocok dengan WebCrypto', async () => {
  const data = seededRandom(1024 * 1024, 7);
  const h = new Sha256();
  let pos = 0;
  let step = 1;
  while (pos < data.length) {
    const take = Math.min(data.length - pos, step);
    h.update(data.subarray(pos, pos + take));
    pos += take;
    step = (step * 31 + 17) % 100003;
  }
  assert.equal(h.digestHex(), await webcryptoSha256(data));
});

// ---------- #89 Hex inspector ----------

test('hex: Float16 dekode manual — vektor bit yang diketahui', () => {
  assert.equal(decodeFloat16(0x3c00), 1.0);
  assert.equal(decodeFloat16(0x0000), 0);
  assert.equal(decodeFloat16(0x7c00), Infinity);
  assert.equal(decodeFloat16(0xfc00), -Infinity);
  assert.ok(Number.isNaN(decodeFloat16(0x7e00)));
  assert.equal(decodeFloat16(0x0001), 2 ** -24); // subnormal terkecil
  assert.equal(decodeFloat16(0x3555), 0.333251953125);
  assert.equal(decodeFloat16(0xc000), -2);
});

test('hex: interpretasi int/float kedua endianness dari fixture yang diketahui', () => {
  const rows = Object.fromEntries(interpretBytes(hexToBytes('01 00 00 00 00 00 F0 3F')).map((r) => [r.label, r.value]));
  assert.equal(rows['Int32 LE'], '1');
  assert.equal(rows['Int32 BE'], '16777216');
  assert.equal(rows['Uint16 LE'], '1');
  assert.equal(rows['Uint16 BE'], '256');
  const rowsF = Object.fromEntries(interpretBytes(hexToBytes('00 00 00 00 00 00 F0 3F')).map((r) => [r.label, r.value]));
  assert.equal(rowsF['Float64 LE'], '1');
  assert.equal(rowsF['Int64 LE'], '4607182418800017408');
  const rows2 = Object.fromEntries(interpretBytes(hexToBytes('78 56 34 12')).map((r) => [r.label, r.value]));
  assert.equal(rows2['Int32 LE'], '305419896');
  assert.equal(rows2['Int32 BE'], '2018915346');
  assert.equal(rows2['Float32 BE'], String(new DataView(new Uint8Array([0x78, 0x56, 0x34, 0x12]).buffer).getFloat32(0, false)));
  const rows3 = Object.fromEntries(interpretBytes(hexToBytes('FF')).map((r) => [r.label, r.value]));
  assert.equal(rows3['Int8'], '-1');
  assert.equal(rows3['Uint8'], '255');
});

test('hex: parseHexPattern dengan wildcard & penolakan input cacat', () => {
  const ok = parseHexPattern('DE AD ?? EF');
  assert.equal(ok.ok, true);
  assert.deepEqual([...ok.pattern.bytes], [0xde, 0xad, 0x00, 0xef]);
  assert.deepEqual([...ok.pattern.mask], [0xff, 0xff, 0x00, 0xff]);
  const compact = parseHexPattern('deadbeef');
  assert.equal(compact.ok, true);
  assert.equal(compact.pattern.bytes.length, 4);
  const nibble = parseHexPattern('?F');
  assert.deepEqual([...nibble.pattern.mask], [0x0f]);
  assert.equal(parseHexPattern('ABC').ok, false);
  assert.equal(parseHexPattern('ZZ').ok, false);
  assert.equal(parseHexPattern('').ok, false);
});

test('hex: findInWindow menemukan pola termasuk wildcard, offset absolut', () => {
  const hay = hexToBytes('00 11 DE AD BE EF 22 DE AD 00 EF');
  const p = parseHexPattern('DE AD ?? EF').pattern;
  assert.deepEqual(findInWindow(hay, p, 100), [102, 107]);
  const text = encodeTextPattern('AB', 'utf-16le');
  assert.deepEqual([...text], [0x41, 0x00, 0x42, 0x00]);
});

// ---------- #94 Tabel magic: tepat 40 format, satu vektor per format ----------

const MAGIC_VECTORS = {
  png: '89 50 4E 47 0D 0A 1A 0A',
  jpeg: 'FF D8 FF E0',
  gif: '47 49 46 38 39 61',
  webp: '52 49 46 46 24 00 00 00 57 45 42 50',
  bmp: '42 4D',
  ico: '00 00 01 00',
  tiff: '49 49 2A 00',
  avif: '00 00 00 18 66 74 79 70 61 76 69 66',
  heic: '00 00 00 18 66 74 79 70 68 65 69 63',
  mp4: '00 00 00 18 66 74 79 70 69 73 6F 6D',
  mov: '00 00 00 14 66 74 79 70 71 74 20 20',
  m4a: '00 00 00 18 66 74 79 70 4D 34 41 20',
  webm: '1A 45 DF A3 93 42 82 88 77 65 62 6D',
  mkv: '1A 45 DF A3 93 42 82 88 6D 61 74 72 6F 73 6B 61',
  mp3: '49 44 33 03 00',
  wav: '52 49 46 46 24 00 00 00 57 41 56 45',
  flac: '66 4C 61 43',
  ogg: '4F 67 67 53',
  midi: '4D 54 68 64',
  avi: '52 49 46 46 24 00 00 00 41 56 49 20',
  zip: '50 4B 03 04',
  rar: '52 61 72 21 1A 07 01 00',
  '7z': '37 7A BC AF 27 1C',
  gzip: '1F 8B 08 00',
  bzip2: '42 5A 68 39',
  xz: 'FD 37 7A 58 5A 00 00',
  zstd: '28 B5 2F FD',
  tar: null, // ditangani khusus: 'ustar' di offset 257
  pdf: '25 50 44 46 2D',
  psd: '38 42 50 53',
  aiff: '46 4F 52 4D 00 00 00 00 41 49 46 46',
  elf: '7F 45 4C 46',
  exe: '4D 5A',
  macho: 'FE ED FA CE',
  wasm: '00 61 73 6D',
  sqlite: '53 51 4C 69 74 65 20 66 6F 72 6D 61 74 20 33 00',
  ttf: '00 01 00 00',
  otf: '4F 54 54 4F',
  woff: '77 4F 46 46',
  woff2: '77 4F 46 32',
};

test('magic: tabel berisi TEPAT 40 format dan setiap format punya vektor uji', () => {
  assert.equal(MAGIC_FORMATS.length, 40);
  const ids = new Set(MAGIC_FORMATS.map((f) => f.id));
  assert.equal(ids.size, 40);
  for (const f of MAGIC_FORMATS) assert.ok(f.id in MAGIC_VECTORS, `vektor hilang: ${f.id}`);
});

test('magic: setiap vektor terdeteksi sebagai formatnya sendiri', () => {
  for (const f of MAGIC_FORMATS) {
    let head;
    if (f.id === 'tar') {
      head = new Uint8Array(512);
      head.set(enc.encode('ustar'), 257);
    } else {
      head = hexToBytes(MAGIC_VECTORS[f.id]);
    }
    const result = detectFormat(head, new Uint8Array(0));
    assert.equal(result.format?.id, f.id, `vektor ${f.id} terdeteksi sebagai ${result.format?.id}`);
    assert.ok(result.matchedHex, `matchedHex kosong untuk ${f.id}`);
  }
});

test('magic: byte acak → tidak dikenal (tanpa tebakan paksa)', () => {
  const result = detectFormat(seededRandom(512, 99), new Uint8Array(0));
  assert.equal(result.format, null);
  assert.equal(result.basis, 'none');
});

test('magic: ketidakcocokan ekstensi — byte PNG bernama .gif ditandai', () => {
  const head = hexToBytes(MAGIC_VECTORS.png);
  const result = detectFormat(head, new Uint8Array(0));
  assert.equal(extensionVerdict(result, 'foto.gif').status, 'tidak-cocok');
  assert.equal(extensionVerdict(result, 'foto.png').status, 'cocok');
  assert.equal(extensionOf('arsip.TAR.GZ'), 'gz');
});

test('magic: kontainer ZIP dibedakan — DOCX dari nama entri, EPUB dari mimetype', () => {
  const head = hexToBytes(MAGIC_VECTORS.zip);
  const docx = detectFormat(head, new Uint8Array(0), { zipEntryNames: ['[Content_Types].xml', 'word/document.xml'] });
  assert.equal(docx.container?.id, 'docx');
  assert.equal(docx.basis, 'container');
  const epub = detectFormat(head, new Uint8Array(0), { zipEntryNames: ['mimetype', 'META-INF/container.xml'], zipMimetypeContent: 'application/epub+zip' });
  assert.equal(epub.container?.id, 'epub');
  const plain = detectFormat(head, new Uint8Array(0), { zipEntryNames: ['a.txt', 'b.bin'] });
  assert.equal(plain.container, null);
  assert.equal(plain.format?.id, 'zip');
  assert.equal(zipContainerSubtype(['META-INF/MANIFEST.MF', 'Main.class'])?.id, 'jar');
});

test('magic: polyglot GIF+ZIP terlabeli sebagai dugaan polyglot', () => {
  const gif = hexToBytes(MAGIC_VECTORS.gif);
  const eocd = hexToBytes('50 4B 05 06 00 00 00 00');
  const result = detectFormat(gif, eocd);
  assert.equal(result.format?.id, 'gif');
  assert.ok(result.polyglotSuspects.some((s) => s.includes('ZIP')), JSON.stringify(result.polyglotSuspects));
});

test('magic: format teks hanya heuristik dan dilabeli sebagai tebakan', () => {
  const json = detectFormat(enc.encode('{"halo": 1}'), new Uint8Array(0));
  assert.equal(json.format, null);
  assert.equal(json.heuristic, 'json');
  assert.equal(json.basis, 'heuristic');
  const svg = detectFormat(enc.encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), new Uint8Array(0));
  assert.equal(svg.heuristic, 'svg');
  const teks = detectFormat(enc.encode('Halo dunia, ini teks biasa.\nBaris kedua.'), new Uint8Array(0));
  assert.equal(teks.heuristic, 'text');
});

// ---------- #90 Split & Join ----------

test('split: penamaan part kedua gaya + penguraian balik', () => {
  assert.equal(partFileName('film.mp4', 1, 'numeric'), 'film.mp4.001');
  assert.equal(partFileName('film.mp4', 12, 'numeric'), 'film.mp4.012');
  assert.equal(partFileName('film.mp4', 2, 'part'), 'film.mp4.part2');
  assert.deepEqual(parsePartFileName('film.mp4.007'), { base: 'film.mp4', index: 7, style: 'numeric' });
  assert.deepEqual(parsePartFileName('film.mp4.part3'), { base: 'film.mp4', index: 3, style: 'part' });
  assert.equal(parsePartFileName('film.mp4'), null);
  assert.equal(parsePartFileName('catatan.txt'), null);
});

test('split: planParts membagi ukuran dengan benar termasuk sisa', () => {
  const parts = planParts('a.bin', 1000, 300, 'numeric');
  assert.deepEqual(parts.map((p) => p.size), [300, 300, 300, 100]);
  assert.deepEqual(parts.map((p) => p.name), ['a.bin.001', 'a.bin.002', 'a.bin.003', 'a.bin.004']);
  assert.equal(planParts('a.bin', 0, 300, 'numeric').length, 1);
});

test('split/join: round-trip byte-identik kedua gaya penamaan (via rencana + hash)', async () => {
  for (const style of ['numeric', 'part']) {
    const data = seededRandom(100_003, style === 'numeric' ? 5 : 6);
    const plans = planParts('data.bin', data.length, 10_000, style);
    const parts = plans.map((p) => {
      const slice = data.subarray(p.start, p.start + p.size);
      return { name: p.name, bytes: slice, sha256: sha256Hex(slice) };
    });
    const manifest = buildManifest({
      name: 'data.bin', totalSize: data.length, partSize: 10_000, style,
      sha256: sha256Hex(data), parts: parts.map((p) => ({ name: p.name, size: p.bytes.length, sha256: p.sha256 })),
    });
    // Manifest lolos parse & rencana gabung siap.
    const parsed = parseManifest(JSON.stringify(manifest));
    const shuffled = [...parts].reverse().map((p) => ({ name: p.name, size: p.bytes.length }));
    const plan = planJoin(shuffled, parsed);
    assert.equal(plan.ready, true);
    // Verifikasi hash per part + rakit ulang → identik byte per byte.
    const byName = new Map(parts.map((p) => [p.name, p]));
    const joined = new Uint8Array(data.length);
    let off = 0;
    for (const pp of plan.parts) {
      const src = byName.get(pp.name);
      assert.equal(sha256Hex(src.bytes), pp.expectedSha256);
      joined.set(src.bytes, off);
      off += src.bytes.length;
    }
    assert.deepEqual(joined, data);
    assert.equal(sha256Hex(joined), parsed.sha256);
  }
});

test('join: part hilang terdeteksi (manifest & tanpa manifest)', () => {
  const manifest = buildManifest({
    name: 'a.bin', totalSize: 30, partSize: 10, style: 'numeric', sha256: 'a'.repeat(64),
    parts: [1, 2, 3].map((i) => ({ name: `a.bin.00${i}`, size: 10, sha256: 'b'.repeat(64) })),
  });
  const withManifest = planJoin([{ name: 'a.bin.001', size: 10 }, { name: 'a.bin.003', size: 10 }], manifest);
  assert.equal(withManifest.ready, false);
  assert.deepEqual(withManifest.missing, [2]);
  assert.ok(withManifest.problems.join(' ').includes('a.bin.002'));
  const noManifest = planJoin([{ name: 'a.bin.001', size: 10 }, { name: 'a.bin.003', size: 10 }, { name: 'acak.txt', size: 1 }]);
  assert.equal(noManifest.ready, false);
  assert.deepEqual(noManifest.missing, [2]);
  assert.deepEqual(noManifest.unexpected, ['acak.txt']);
  const reversed = planJoin([{ name: 'a.bin.003', size: 10 }, { name: 'a.bin.001', size: 10 }, { name: 'a.bin.002', size: 10 }]);
  assert.equal(reversed.ready, true);
  assert.deepEqual(reversed.parts.map((p) => p.index), [1, 2, 3]);
});

test('join: part rusak/ukuran salah → tidak siap dan dinamai; hash salah tertangkap verifikasi', () => {
  const manifest = buildManifest({
    name: 'a.bin', totalSize: 20, partSize: 10, style: 'numeric', sha256: 'a'.repeat(64),
    parts: [
      { name: 'a.bin.001', size: 10, sha256: sha256Hex(enc.encode('0123456789')) },
      { name: 'a.bin.002', size: 10, sha256: sha256Hex(enc.encode('ABCDEFGHIJ')) },
    ],
  });
  const wrongSize = planJoin([{ name: 'a.bin.001', size: 9 }, { name: 'a.bin.002', size: 10 }], manifest);
  assert.equal(wrongSize.ready, false);
  assert.ok(wrongSize.problems.join(' ').includes('a.bin.001'));
  // Hash part yang rusak tidak cocok dengan manifest (jalur verifikasi UI memakai perbandingan ini).
  const corrupted = enc.encode('012345678X');
  assert.notEqual(sha256Hex(corrupted), manifest.parts[0].sha256);
});

test('join: manifest cacat ditolak dengan pesan jelas', () => {
  assert.throws(() => parseManifest('bukan json'), /bukan JSON/i);
  assert.throws(() => parseManifest('{"app":"lain"}'), /bukan manifest/i);
  assert.throws(() => parseManifest(JSON.stringify({ app: 'free-toolkits-split', version: 9, name: 'x', totalSize: 1, sha256: 'a'.repeat(64), parts: [{ name: 'p', size: 1, sha256: 'b'.repeat(64) }] })), /versi/i);
});

test('join: tangga keluaran — ambang Blob 100 MB dihormati', () => {
  assert.equal(BLOB_FALLBACK_LIMIT, 100 * 1024 * 1024);
  const small = 50 * 1024 * 1024;
  const big = 500 * 1024 * 1024;
  assert.equal(chooseOutputTier({ hasFSA: false, hasOPFS: false }, small), 'blob');
  assert.equal(chooseOutputTier({ hasFSA: true, hasOPFS: true }, big), 'fsa');
  assert.equal(chooseOutputTier({ hasFSA: false, hasOPFS: true }, big), 'opfs');
  assert.equal(chooseOutputTier({ hasFSA: false, hasOPFS: false }, big), 'refused');
});

// ---------- #95 Base64 ----------

test('base64: encode chunked == referensi untuk fixture acak multi-MB', async () => {
  const data = seededRandom(3 * 1024 * 1024 + 12345, 11);
  const source = blobByteSource(new Blob([data]));
  const out = await encodeBase64Chunked(source, { chunkBytes: 1000 }); // sengaja bukan kelipatan rapi
  assert.equal(out, Buffer.from(data).toString('base64'));
  assert.equal(out.length, estimateBase64Size(data.length));
  const out2 = await encodeBase64Chunked(source, { chunkBytes: 48 * 1024 });
  assert.equal(out2, out);
  assert.equal(encodeChunk(enc.encode('Halo')), Buffer.from('Halo').toString('base64'));
});

test('base64: validasi per posisi melaporkan karakter ilegal pertama secara persis', () => {
  const good = validateBase64('SGVsbG8sIFdvcmxkIQ==');
  assert.equal(good.ok, true);
  const bad = validateBase64('SGVsbG8$IFdv');
  assert.equal(bad.ok, false);
  assert.equal(bad.errorChar, '$');
  assert.equal(bad.errorPosition, 7);
  const afterPad = validateBase64('QQ==QQ');
  assert.equal(afterPad.ok, false);
  const withWs = validateBase64('SGVs\nbG8s IFdv\r\ncmxkIQ==');
  assert.equal(withWs.ok, true);
  assert.deepEqual(decodeBase64(withWs.cleaned), new Uint8Array(Buffer.from('Hello, World!')));
});

test('base64: decode == referensi & Data URI round-trip', async () => {
  const data = seededRandom(777_777, 13);
  const b64 = Buffer.from(data).toString('base64');
  assert.deepEqual(decodeBase64(b64), data);
  const uri = buildDataUri('application/octet-stream', b64);
  const parsed = parseDataUri(uri);
  assert.equal(parsed.isBase64, true);
  assert.equal(parsed.mime, 'application/octet-stream');
  assert.deepEqual(decodeBase64(validateBase64(parsed.payload).cleaned), data);
  const wrapped = wrap76(b64);
  assert.ok(wrapped.split('\r\n').every((l) => l.length <= 76));
  assert.equal(validateBase64(wrapped).ok, true);
  assert.equal(parseDataUri('https://contoh.id/x'), null);
  assert.equal(extensionForMime('image/png'), 'png');
  assert.equal(extensionForMime('application/x-aneh'), 'bin');
});
