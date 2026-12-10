// Tes MED-3: helper gain/normalize/klip murni (levels.ts) untuk #144.
// Peak dan LUFS adalah dua besaran berbeda — helper-nya pun terpisah
// (gainForPeakNormalize vs gainForLoudnessNormalize), tidak pernah
// dicampur menjadi satu angka "volume".
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  peakDbfs, rmsDbfs, integratedLufs,
  dbToGain, gainToDb, headroomDb,
  gainForPeakNormalize, gainForLoudnessNormalize,
  countClippedSamples, computePeaks,
} from '../src/lib/audio-pipeline/index.ts';

const FS = 48000;
const approx = (a, b, tol) => Math.abs(a - b) <= tol;

function sine(seconds, amp, freq = 1000, fs = FS) {
  const n = Math.round(seconds * fs);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / fs);
  return out;
}

describe('konversi dB <-> linear', () => {
  it('dbToGain: 0 dB = 1, +6,0206 dB ≈ 2, −20 dB = 0,1', () => {
    assert.equal(dbToGain(0), 1);
    assert.ok(approx(dbToGain(20 * Math.log10(2)), 2, 1e-12));
    assert.ok(approx(dbToGain(-20), 0.1, 1e-12));
  });
  it('gainToDb kebalikan dbToGain (round-trip) + gain 0 = −Infinity', () => {
    for (const db of [-24, -12.5, -1, 0, 5, 11, 18, 24]) {
      assert.ok(approx(gainToDb(dbToGain(db)), db, 1e-9), `round-trip ${db}`);
    }
    assert.equal(gainToDb(0), -Infinity);
    assert.equal(gainToDb(1), 0);
  });
});

describe('headroom + normalize peak', () => {
  it('headroom sinyal peak −6 dBFS = 6 dB', () => {
    const ch = sine(1, dbToGain(-6));
    const peak = peakDbfs([ch, ch]);
    assert.ok(approx(peak, -6, 0.01), `peak ${peak}`);
    assert.ok(approx(headroomDb(peak), 6, 0.01));
    assert.equal(headroomDb(-6), 6);
    assert.equal(headroomDb(0), 0);
  });
  it('normalize peak −6 → target −1: gain +5 dB, peak hasil tepat −1 ± 0,01', () => {
    const ch = sine(1, dbToGain(-6));
    const gainDb = gainForPeakNormalize(peakDbfs([ch, ch]), -1);
    assert.ok(approx(gainDb, 5, 0.01), `gain ${gainDb}`);
    const g = dbToGain(gainDb);
    const scaled = ch.map((v) => v * g);
    assert.ok(approx(peakDbfs([scaled, scaled]), -1, 0.01));
    // RMS ikut bergeser persis sebesar gain (identitas aritmetika).
    assert.ok(approx(rmsDbfs([scaled, scaled]) - rmsDbfs([ch, ch]), gainDb, 0.01));
  });
  it('gainForPeakNormalize aritmetika murni', () => {
    assert.equal(gainForPeakNormalize(-12, -1), 11);
    assert.equal(gainForPeakNormalize(-1, -1), 0);
    assert.equal(gainForPeakNormalize(0, -3), -3);
  });
});

describe('normalize loudness (LUFS, gerbang fixture delta 11-14 lulus di MED-1)', () => {
  it('target −14, kini −23 ⇒ gain +9 dB', () => {
    assert.equal(gainForLoudnessNormalize(-23, -14), 9);
    assert.equal(gainForLoudnessNormalize(-14, -14), 0);
    assert.equal(gainForLoudnessNormalize(-10, -14), -4);
  });
  it('gain loudness menggeser LUFS terukur persis sebesar gain', () => {
    const ch = sine(2, dbToGain(-23));
    const before = integratedLufs([ch, ch], FS);
    assert.ok(approx(before, -23, 0.15), `LUFS awal ${before}`);
    const gainDb = gainForLoudnessNormalize(before, -14);
    const g = dbToGain(gainDb);
    const scaled = ch.map((v) => v * g);
    const after = integratedLufs([scaled, scaled], FS);
    assert.ok(approx(after, -14, 0.15), `LUFS hasil ${after}`);
  });
});

describe('countClippedSamples — hitungan + rentang jenuh', () => {
  it('fixture dua rentang jenuh diketahui: count & ranges benar', () => {
    const n = FS; // 1 detik
    const ch = new Float32Array(n);
    // Rentang A: 0,10–0,20 dtk jenuh di +1 (4800 sampel)
    for (let i = 4800; i < 9600; i++) ch[i] = 1;
    // Rentang B: 0,50–0,55 dtk jenuh di −1,2 (2400 sampel)
    for (let i = 24000; i < 26400; i++) ch[i] = -1.2;
    // Sampel tunggal di bawah ambang tidak terhitung.
    ch[30000] = 0.999;
    const { count, ranges } = countClippedSamples([ch], FS);
    assert.equal(count, 7200);
    assert.equal(ranges.length, 2);
    assert.ok(approx(ranges[0].startSec, 0.1, 1e-9));
    assert.ok(approx(ranges[0].endSec, 0.2, 1e-9));
    assert.ok(approx(ranges[1].startSec, 0.5, 1e-9));
    assert.ok(approx(ranges[1].endSec, 0.55, 1e-9));
  });
  it('1% sampel jenuh → count > 0; stereo: klip di kanal mana pun terhitung sekali per frame', () => {
    const n = 10000;
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    for (let i = 0; i < 100; i++) { l[i] = 1; r[i] = 1; } // 1% frame, kedua kanal
    const { count, ranges } = countClippedSamples([l, r], FS);
    assert.equal(count, 100);
    assert.equal(ranges.length, 1);
  });
  it('ambang kustom = prediksi klip sesudah gain (threshold 1/gain)', () => {
    const ch = sine(1, dbToGain(-12));
    // Gain +18 dB: ambang pada sinyal asli = 10^(−18/20) ≈ 0,126; peak asli 0,251 → klip.
    const { count } = countClippedSamples([ch, ch], FS, 1 / dbToGain(18));
    assert.ok(count > 0);
    // Gain +6 dB: peak hasil −6 dBFS → tidak ada klip.
    assert.equal(countClippedSamples([ch, ch], FS, 1 / dbToGain(6)).count, 0);
  });
  it('diam / kosong → 0 tanpa rentang', () => {
    assert.deepEqual(countClippedSamples([new Float32Array(100)], FS), { count: 0, ranges: [] });
    assert.deepEqual(countClippedSamples([], FS), { count: 0, ranges: [] });
  });
});

describe('computePeaks — kolom min/max untuk waveform statis', () => {
  it('lebar kolom benar; min/max per kolom dari semua kanal', () => {
    const l = new Float32Array([0, 0.5, -0.25, 0.1, 0.9, -0.9, 0, 0]);
    const r = new Float32Array([0, -0.7, 0.2, 0.1, 0.1, 0.1, 0, 0]);
    const { min, max } = computePeaks([l, r], 4);
    assert.equal(min.length, 4);
    assert.equal(max.length, 4);
    assert.ok(approx(max[0], 0.5, 1e-6) && approx(min[0], -0.7, 1e-6));
    assert.ok(approx(max[2], 0.9, 1e-6) && approx(min[2], -0.9, 1e-6));
    assert.equal(max[3], 0);
  });
});
