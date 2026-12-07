// Tes perilaku Node untuk comp-core.wasm (Go standar, Kategori 6 ARC-2) —
// modul fallback #87 dibuktikan pada Wasm yang BENAR-BENAR dibangun:
// round-trip sesi streaming (feed 7 byte) untuk gzip/zlib/deflate/brotli/
// zstd, interop DUA ARAH vs Node zlib (implementasi referensi), stream
// rusak -> CORRUPT_STREAM, bom dekompresi -> OUTPUT_BUDGET_EXCEEDED dari
// byte aktual, magic bytes keluaran, dan perutean format file-pipeline
// (Jebakan 1: "zstd" tidak pernah dicoba ke Compression Streams).
// Jalankan: node tests/comp-core-wasm.test.mjs  (setelah npm run build)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import zlib from 'node:zlib';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(root + 'src/generated/wasm-manifest.json', 'utf8'));

const tmp = `/tmp/glue-compcore-${process.pid}.cjs`;
writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/go/lib/wasm/wasm_exec.js', 'utf8'));
require(tmp);
const Go = globalThis.Go;
if (!Go) throw new Error('glue Go tidak memasang global Go');
const go = new Go();
const bytes = readFileSync(root + 'public/wasm/' + manifest['comp-core']);
const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
void go.run(instance);
for (let i = 0; i < 300 && typeof globalThis.__compCoreExec !== 'function'; i++) await new Promise((r) => setTimeout(r, 10));
if (typeof globalThis.__compCoreExec !== 'function') throw new Error('__compCoreExec tidak terdaftar');
const exec = globalThis.__compCoreExec;

/** Jalankan satu sesi penuh; step kecil menekan interleaving feed/drain. */
function runSession(id, opts, input, step = 7) {
  let r = exec(id, 'begin', new Uint8Array(0), JSON.stringify(opts));
  if (!r.ok) return { ok: false, code: r.code, error: r.error };
  const parts = [];
  for (let off = 0; off < input.length; off += step) {
    r = exec(id, 'feed', input.subarray(off, Math.min(off + step, input.length)), '');
    if (!r.ok) return { ok: false, code: r.code, error: r.error };
    if (r.data?.length) parts.push(new Uint8Array(r.data));
  }
  r = exec(id, 'finish', new Uint8Array(0), '');
  if (!r.ok) return { ok: false, code: r.code, error: r.error };
  if (r.data?.length) parts.push(new Uint8Array(r.data));
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return { ok: true, data: out, meta: JSON.parse(r.metaJson) };
}

const text = new TextEncoder().encode('Halo free-toolkits! Kompresi Kategori 6 ARC-2 — gzip brotli zstd. '.repeat(60));
const random = new Uint8Array(64 * 1024);
{
  let s = 1234567;
  for (let i = 0; i < random.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; random[i] = (s >> 8) & 0xff; }
}
const FORMATS = ['gzip', 'zlib', 'deflate', 'brotli', 'zstd'];

describe('comp-core round-trip sesi streaming', () => {
  for (const format of FORMATS) {
    it(`${format}: teks berulang`, () => {
      const c = runSession('rt-c', { format, mode: 'compress' }, text);
      assert.ok(c.ok, c.error);
      const d = runSession('rt-d', { format, mode: 'decompress' }, c.data);
      assert.ok(d.ok, d.error);
      assert.deepEqual(Buffer.from(d.data), Buffer.from(text));
    });
    it(`${format}: kosong dan 1 byte`, () => {
      const c0 = runSession('e-c', { format, mode: 'compress' }, new Uint8Array(0));
      assert.ok(c0.ok, c0.error);
      const d0 = runSession('e-d', { format, mode: 'decompress' }, c0.data);
      assert.ok(d0.ok && d0.data.length === 0, d0.error);
      const c1 = runSession('o-c', { format, mode: 'compress' }, new Uint8Array([0x42]));
      const d1 = runSession('o-d', { format, mode: 'decompress' }, c1.data);
      assert.ok(d1.ok && d1.data.length === 1 && d1.data[0] === 0x42, d1.error);
    });
    it(`${format}: data tak-terkompresi-baik (acak 64 KiB)`, () => {
      const c = runSession('a-c', { format, mode: 'compress' }, random, 4096);
      assert.ok(c.ok, c.error);
      const d = runSession('a-d', { format, mode: 'decompress' }, c.data, 4096);
      assert.ok(d.ok, d.error);
      assert.deepEqual(Buffer.from(d.data), Buffer.from(random));
    });
  }
  it('level ekstrem tetap round-trip (gzip 9, brotli 11, zstd preset 4)', () => {
    for (const [format, level] of [['gzip', 9], ['brotli', 11], ['zstd', 4], ['zstd', 1]]) {
      const c = runSession('lv-c', { format, mode: 'compress', level }, text);
      assert.ok(c.ok, `${format}: ${c.error}`);
      const d = runSession('lv-d', { format, mode: 'decompress' }, c.data);
      assert.ok(d.ok && Buffer.from(d.data).equals(Buffer.from(text)), format);
    }
  });
});

describe('comp-core interop dua arah vs Node zlib', () => {
  const nodeEnc = {
    gzip: (b) => zlib.gzipSync(b),
    zlib: (b) => zlib.deflateSync(b),
    deflate: (b) => zlib.deflateRawSync(b),
    brotli: (b) => zlib.brotliCompressSync(b),
    zstd: (b) => zlib.zstdCompressSync(b),
  };
  const nodeDec = {
    gzip: (b) => zlib.gunzipSync(b),
    zlib: (b) => zlib.inflateSync(b),
    deflate: (b) => zlib.inflateRawSync(b),
    brotli: (b) => zlib.brotliDecompressSync(b),
    zstd: (b) => zlib.zstdDecompressSync(b),
  };
  for (const format of FORMATS) {
    it(`${format}: Wasm kompres -> Node dekompres`, () => {
      const c = runSession('iw-c', { format, mode: 'compress' }, text, 1024);
      assert.ok(c.ok, c.error);
      assert.deepEqual(nodeDec[format](Buffer.from(c.data)), Buffer.from(text));
    });
    it(`${format}: Node kompres -> Wasm dekompres`, () => {
      const ref = nodeEnc[format](Buffer.from(text));
      const d = runSession('iw-d', { format, mode: 'decompress' }, new Uint8Array(ref), 1024);
      assert.ok(d.ok, d.error);
      assert.deepEqual(Buffer.from(d.data), Buffer.from(text));
    });
  }
});

describe('comp-core keamanan & error ter-pin', () => {
  it('magic bytes keluaran benar (gzip, zstd, zlib)', () => {
    const gz = runSession('mg-gz', { format: 'gzip', mode: 'compress' }, text);
    assert.deepEqual([...gz.data.slice(0, 2)], [0x1f, 0x8b]);
    const zs = runSession('mg-zs', { format: 'zstd', mode: 'compress' }, text);
    assert.deepEqual([...zs.data.slice(0, 4)], [0x28, 0xb5, 0x2f, 0xfd]);
    const zl = runSession('mg-zl', { format: 'zlib', mode: 'compress' }, text);
    assert.equal(zl.data[0], 0x78);
  });

  it('stream rusak ditolak CORRUPT_STREAM', () => {
    const garbage = new TextEncoder().encode('ini bukan stream terkompresi sama sekali, hanya teks biasa yang panjang');
    for (const format of ['gzip', 'zlib', 'brotli', 'zstd']) {
      const d = runSession('rk-d', { format, mode: 'decompress' }, garbage);
      assert.equal(d.ok, false, format);
      assert.equal(d.code, 'CORRUPT_STREAM', `${format}: ${d.code} ${d.error}`);
    }
  });

  it('stream terpotong ditolak CORRUPT_STREAM', () => {
    const c = runSession('tp-c', { format: 'gzip', mode: 'compress' }, text);
    const d = runSession('tp-d', { format: 'gzip', mode: 'decompress' }, c.data.subarray(0, c.data.length - 5));
    assert.equal(d.ok, false);
    assert.equal(d.code, 'CORRUPT_STREAM');
  });

  it('bom .gz mini dihentikan OUTPUT_BUDGET_EXCEEDED dari byte aktual', () => {
    const big = new Uint8Array(1024 * 1024); // 1 MiB nol
    const c = runSession('bg-c', { format: 'gzip', mode: 'compress', level: 9 }, big, 65536);
    assert.ok(c.ok && c.data.length < 4096, `fixture ${c.data?.length} B`);
    let r = exec('bg-d', 'begin', new Uint8Array(0), JSON.stringify({ format: 'gzip', mode: 'decompress', maxOutputBytes: 100 * 1024 }));
    assert.ok(r.ok, r.error);
    let code = null;
    for (let off = 0; off < c.data.length && !code; off += 64) {
      r = exec('bg-d', 'feed', c.data.subarray(off, off + 64), '');
      if (!r.ok) code = r.code;
    }
    if (!code) {
      r = exec('bg-d', 'finish', new Uint8Array(0), '');
      if (!r.ok) code = r.code;
    }
    assert.equal(code, 'OUTPUT_BUDGET_EXCEEDED');
  });

  it('format asing ditolak UNSUPPORTED_FORMAT', () => {
    const r = exec('v1', 'begin', new Uint8Array(0), JSON.stringify({ format: 'rar', mode: 'compress' }));
    assert.equal(r.ok, false);
    assert.equal(r.code, 'UNSUPPORTED_FORMAT');
  });
});

describe('perutean format file-pipeline (compress.ts)', async () => {
  const { platformSupports, routeFor, formatFromMagic, formatFromExtension, detectFormat, platformCompress, platformDecompress } =
    await import('../src/lib/file-pipeline/compress.ts');

  it('Jebakan 1: zstd tidak pernah ke Compression Streams', () => {
    assert.equal(platformSupports('zstd'), false);
    assert.equal(routeFor('zstd'), 'wasm');
  });

  it('gzip terdeteksi platform di Node (CompressionStream tersedia)', () => {
    assert.equal(platformSupports('gzip'), true);
    assert.equal(routeFor('gzip'), 'platform');
  });

  it('deteksi magic: gzip, zstd, zlib; brotli/deflate jujur null', () => {
    assert.equal(formatFromMagic(new Uint8Array([0x1f, 0x8b, 0x08])), 'gzip');
    assert.equal(formatFromMagic(new Uint8Array([0x28, 0xb5, 0x2f, 0xfd, 0x60])), 'zstd');
    assert.equal(formatFromMagic(new Uint8Array([0x50, 0x2a, 0x4d, 0x18, 0x00])), 'zstd'); // frame skippable
    assert.equal(formatFromMagic(new Uint8Array([0x78, 0x9c])), 'zlib');
    assert.equal(formatFromMagic(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
    assert.equal(formatFromMagic(new Uint8Array([0x04, 0x22, 0x4d, 0x18])), null); // LZ4 bukan zstd
  });

  it('deteksi ekstensi + ketidakcocokan ditandai', () => {
    assert.equal(formatFromExtension('arsip.tar.gz'), 'gzip');
    assert.equal(formatFromExtension('data.BR'), 'brotli');
    assert.equal(formatFromExtension('data.zst'), 'zstd');
    assert.equal(formatFromExtension('data.txt'), null);
    const mm = detectFormat('salah.gz', new Uint8Array([0x28, 0xb5, 0x2f, 0xfd]));
    assert.equal(mm.mismatch, true);
    assert.equal(mm.effective, 'zstd'); // magic menang
    const ok = detectFormat('benar.br', new Uint8Array([0xaa, 0xbb]));
    assert.equal(ok.effective, 'brotli'); // tanpa magic -> ekstensi
    assert.equal(ok.mismatch, false);
  });

  it('jalur platform: kompres + dekompres gzip round-trip di Node', async () => {
    const blob = new Blob([text]);
    const parts = [];
    const c = await platformCompress(blob, 'gzip', { onChunk: (ch) => parts.push(ch) });
    const comp = Buffer.concat(parts.map((p) => Buffer.from(p)));
    assert.deepEqual([...comp.subarray(0, 2)], [0x1f, 0x8b]);
    assert.equal(c.inBytes, text.length);
    const back = [];
    const d = await platformDecompress(new Blob([comp]), 'gzip', { onChunk: (ch) => back.push(ch) });
    assert.deepEqual(Buffer.concat(back.map((p) => Buffer.from(p))), Buffer.from(text));
    assert.equal(d.outBytes, text.length);
  });

  it('jalur platform: stream rusak -> CORRUPT_STREAM', async () => {
    const blob = new Blob([new TextEncoder().encode('bukan gzip sama sekali')]);
    await assert.rejects(
      platformDecompress(blob, 'gzip', { onChunk: () => {} }),
      (e) => e.code === 'CORRUPT_STREAM',
    );
  });
});
