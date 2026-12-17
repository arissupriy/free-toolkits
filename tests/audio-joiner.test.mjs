// Tes Audio Joiner & Silence Remover: gabung, crossfade, senyap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joinClips, detectSilence, removeSilence, reverseChannels, setChannelCount, resampleLinear } from '../src/lib/audio-joiner.ts';

const sr = 1000; // 1 frame = 1 ms, mudah difixture
const nada = (ms, amp = 0.5, channels = 1) => ({
  channels: Array.from({ length: channels }, () => new Float32Array(ms).fill(amp)),
  sampleRate: sr,
});
const senyap = (ms) => new Float32Array(ms);

test('gabung dengan jeda: panjang + posisi klip persis', () => {
  const r = joinClips([nada(100), nada(50)], { gapSec: 0.02 });
  assert.equal(r.channels[0].length, 170);
  assert.deepEqual(r.clipStartsSec, [0, 0.12]);
  assert.equal(r.channels[0][105], 0); // jeda
  assert.equal(r.channels[0][120], 0.5);
});

test('crossfade equal-power memendekkan total sebesar overlap', () => {
  const r = joinClips([nada(100, 1), nada(100, 0)], { crossfadeSec: 0.02 });
  assert.equal(r.channels[0].length, 180);
  // Tengah overlap: cos/sin 45° ≈ 0,707 dari klip pertama.
  assert.ok(Math.abs(r.channels[0][90] - Math.SQRT1_2) < 0.08, String(r.channels[0][90]));
});

test('mono+stereo jadi stereo; target mono merata-rata', () => {
  const stereo = { channels: [new Float32Array(10).fill(1), new Float32Array(10).fill(0)], sampleRate: sr };
  const r = joinClips([nada(10), stereo]);
  assert.equal(r.channels.length, 2);
  assert.deepEqual([...setChannelCount(stereo.channels, 1)[0].slice(0, 2)], [0.5, 0.5]);
});

test('resample linear antar sample rate', () => {
  const out = resampleLinear(new Float32Array([0, 1]), 1000, 2000);
  assert.equal(out.length, 4);
  assert.ok(out[1] > 0 && out[1] < 1);
  const r = joinClips([nada(100), { channels: [new Float32Array(50).fill(0.5)], sampleRate: 500 }]);
  assert.equal(r.channels[0].length, 200); // klip kedua 100 ms pada 1000 Hz
});

test('reverse + batas klip', () => {
  assert.deepEqual([...reverseChannels([new Float32Array([1, 2, 3])])[0]], [3, 2, 1]);
  assert.throws(() => joinClips([]), /minimal satu/);
  assert.throws(() => joinClips(Array.from({ length: 21 }, () => nada(1))), /Maksimal 20/);
});

test('deteksi senyap: jeda panjang dibuang, jeda pendek dipertahankan', () => {
  const ch = new Float32Array(3000);
  ch.set(new Float32Array(500).fill(0.5), 0);       // 0–0,5 dtk bunyi
  // 0,5–2,0 senyap panjang
  ch.set(new Float32Array(500).fill(0.5), 2000);    // 2,0–2,5 bunyi
  // 2,5–2,7 senyap pendek 0,2 dtk (< min 0,6)
  ch.set(new Float32Array(300).fill(0.5), 2700);
  const seg = detectSilence([ch], sr, { thresholdDb: -45, minSilenceSec: 0.6, paddingSec: 0.05 });
  assert.equal(seg.removed.length, 1);
  assert.ok(Math.abs(seg.removed[0].startSec - 0.55) < 0.02, JSON.stringify(seg.removed));
  assert.ok(Math.abs(seg.removed[0].endSec - 1.95) < 0.02);
  assert.ok(seg.keptSec > 1.5 && seg.keptSec < 1.7);
});

test('removeSilence menyambung segmen keep', () => {
  const ch = new Float32Array(2000);
  ch.set(new Float32Array(500).fill(0.5), 0);
  ch.set(new Float32Array(500).fill(0.25), 1500);
  const r = removeSilence([ch], sr, { minSilenceSec: 0.5, paddingSec: 0 });
  assert.equal(r.channels[0].length, 1000);
  assert.equal(r.channels[0][499], 0.5);
  assert.equal(r.channels[0][500], 0.25);
});

test('semua senyap: keep kosong, hasil kosong (bukan crash)', () => {
  const r = removeSilence([senyap(2000)], sr, { minSilenceSec: 0.5 });
  assert.equal(r.channels[0].length, 0);
  assert.equal(r.segments.keep.length, 0);
});
