// Tes MED-8: media-pipeline/mp4probe.ts — lapis 1 instan #148.
// MP4 sintetis dibangun byte-per-byte di tes (ftyp isom + moov/mvhd
// timescale 1000 duration 90500 → 90,5 dtk; dua trak vide 1920×1080 +
// soun; box largesize dilewati; box terpotong → parsial tanpa throw).
// Berkas WebM (EBML 1A 45 DF A3) → isMp4 false, codec TIDAK pernah
// diturunkan dari ekstensi (gerbang delta 11-19). readInChunks atas
// Blob 12 MB → potongan ≤5 MB, total byte utuh, offset berurutan —
// berkas besar tidak pernah dialokasi utuh (delta 11-13/11-19).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { probeMp4, readInChunks, readChunkAt, INSPECT_MAX_BYTES } from '../src/lib/media-pipeline/mp4probe.ts';

const enc = new TextEncoder();
const u32 = (n) => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const u64 = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n)); return b; };
const cat = (...parts) => {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const box = (type, payload) => cat(u32(8 + payload.length), enc.encode(type), payload);
const largeBox = (type, payload) => cat(u32(1), enc.encode(type), u64(16 + payload.length), payload);
const zeros = (n) => new Uint8Array(n);

function ftyp() {
  return box('ftyp', cat(enc.encode('isom'), u32(512), enc.encode('isomiso2avc1mp41')));
}
function mvhdV0(timescale = 1000, duration = 90500) {
  // version/flags, creation, modification, timescale, duration, rate, volume, reserved...
  return box('mvhd', cat(u32(0), u32(0), u32(0), u32(timescale), u32(duration), zeros(80)));
}
function mvhdV1(timescale = 600, duration = 54300) {
  // version 1: creation u64, modification u64, timescale u32, duration u64
  return box('mvhd', cat(new Uint8Array([1, 0, 0, 0]), u64(0), u64(0), u32(timescale), u64(duration), zeros(80)));
}
function tkhd(width, height, version = 0) {
  // width/height 16.16 fixed di 8 byte terakhir box (v0 maupun v1)
  const head = version === 1
    ? cat(new Uint8Array([1, 0, 0, 7]), u64(0), u64(0), u32(1), u32(0), u64(90500))
    : cat(u32(7), u32(0), u32(0), u32(1), u32(0), u32(90500));
  return box('tkhd', cat(head, zeros(52), u32(width * 65536), u32(height * 65536)));
}
function hdlr(handler) {
  return box('hdlr', cat(u32(0), u32(0), enc.encode(handler), zeros(12), enc.encode('handler\0')));
}
function trak(handler, width, height, version = 0) {
  return box('trak', cat(tkhd(width, height, version), box('mdia', hdlr(handler))));
}
function syntheticMp4() {
  return cat(
    ftyp(),
    largeBox('free', zeros(64)), // largesize 64-bit harus dilewati persis
    box('moov', cat(mvhdV0(), trak('vide', 1920, 1080), trak('soun', 0, 0))),
    cat(u32(0), enc.encode('mdat'), zeros(32)), // size 0 = sampai EOF
  );
}

describe('probeMp4 — MP4 sintetis', () => {
  it('ftyp → majorBrand + compatibleBrands', () => {
    const r = probeMp4(syntheticMp4());
    assert.equal(r.isMp4, true);
    assert.equal(r.majorBrand, 'isom');
    assert.deepEqual(r.compatibleBrands, ['isom', 'iso2', 'avc1', 'mp41']);
  });

  it('mvhd v0 timescale 1000 duration 90500 → 90,5 dtk', () => {
    assert.equal(probeMp4(syntheticMp4()).durationSec, 90.5);
  });

  it('dua trak: vide 1920×1080 + soun tanpa dimensi', () => {
    const r = probeMp4(syntheticMp4());
    assert.equal(r.tracks.length, 2);
    assert.deepEqual(r.tracks[0], { handler: 'vide', width: 1920, height: 1080 });
    assert.equal(r.tracks[1].handler, 'soun');
    assert.equal(r.tracks[1].width, undefined);
    assert.equal(r.tracks[1].height, undefined);
  });

  it('mvhd v1 + tkhd v1 terbaca', () => {
    const bytes = cat(ftyp(), box('moov', cat(mvhdV1(), trak('vide', 1280, 720, 1))));
    const r = probeMp4(bytes);
    assert.equal(r.durationSec, 90.5); // 54300/600
    assert.deepEqual(r.tracks[0], { handler: 'vide', width: 1280, height: 720 });
  });

  it('menerima ArrayBuffer juga', () => {
    const bytes = syntheticMp4();
    assert.equal(probeMp4(bytes.buffer).isMp4, true);
  });

  it('moov di ekor potongan (slice mulai di tengah mdat) tetap ditemukan', () => {
    // Simulasi probe potongan ekor: byte acak mdat lalu moov utuh.
    const tail = cat(zeros(100), box('moov', cat(mvhdV0(), trak('vide', 640, 360))));
    const r = probeMp4(tail);
    assert.equal(r.durationSec, 90.5);
    assert.deepEqual(r.tracks[0], { handler: 'vide', width: 640, height: 360 });
  });
});

describe('probeMp4 — defensif, tidak pernah throw', () => {
  it('WebM EBML (bernama .mp4 sekalipun) → isMp4 false, tanpa klaim codec', () => {
    const webm = cat(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]), zeros(200));
    const r = probeMp4(webm);
    assert.equal(r.isMp4, false);
    assert.deepEqual(r.tracks, []);
    assert.equal(r.majorBrand, undefined);
    assert.equal(r.durationSec, undefined);
  });

  it('teks acak / kosong / sangat pendek → bukan MP4', () => {
    assert.equal(probeMp4(enc.encode('halo dunia, ini bukan video sama sekali')).isMp4, false);
    assert.equal(probeMp4(new Uint8Array(0)).isMp4, false);
    assert.equal(probeMp4(new Uint8Array([0, 0, 0])).isMp4, false);
  });

  it('box terpotong di tengah moov → hasil parsial, tidak throw', () => {
    const full = syntheticMp4();
    const cut = full.slice(0, full.length - 40); // potong ekor moov+mdat
    const r = probeMp4(cut);
    assert.equal(r.isMp4, true);
    assert.equal(r.majorBrand, 'isom');
  });

  it('ukuran box korup (lebih kecil dari header) → berhenti, tidak loop', () => {
    const bytes = cat(ftyp(), u32(4), enc.encode('free'), zeros(16));
    const r = probeMp4(bytes);
    assert.equal(r.isMp4, true);
    assert.equal(r.majorBrand, 'isom');
  });

  it('ftyp saja tanpa moov → isMp4 true, durasi/track kosong (parsial jujur)', () => {
    const r = probeMp4(ftyp());
    assert.equal(r.isMp4, true);
    assert.equal(r.durationSec, undefined);
    assert.deepEqual(r.tracks, []);
  });
});

describe('readInChunks / readChunkAt — pembaca per potongan', () => {
  it('Blob 12 MB → potongan ≤5 MB, total utuh, offset berurutan', async () => {
    const size = 12 * 1024 * 1024;
    const blob = new Blob([new Uint8Array(size)]);
    let total = 0;
    let expectOffset = 0;
    let chunks = 0;
    for await (const { offset, bytes } of readInChunks(blob, 5 * 1024 * 1024)) {
      assert.ok(bytes.length <= 5 * 1024 * 1024, `potongan ${bytes.length} melebihi cap`);
      assert.equal(offset, expectOffset);
      expectOffset += bytes.length;
      total += bytes.length;
      chunks++;
    }
    assert.equal(total, size);
    assert.equal(chunks, 3);
  });

  it('readChunkAt membaca jendela acak tanpa memuat utuh', async () => {
    const data = new Uint8Array([10, 11, 12, 13, 14, 15, 16, 17]);
    const blob = new Blob([data]);
    assert.deepEqual([...await readChunkAt(blob, 3, 2)], [12, 13, 14]);
    assert.deepEqual([...await readChunkAt(blob, 100, 6)], [16, 17]); // dijepit EOF
  });

  it('cap kebijakan #148 = 2 GB (delta 11-13)', () => {
    assert.equal(INSPECT_MAX_BYTES, 2 * 1024 * 1024 * 1024);
  });
});
