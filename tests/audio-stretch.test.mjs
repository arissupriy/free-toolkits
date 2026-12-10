// Tes MED-4: #145 mode terkait (resampleChannels) + mode independen
// (stretchBuffer via soundtouchjs). Fundamental diukur dari hasil
// dengan zero-crossing naik pada paruh tengah sinyal — ekspektasi
// dari fisika (440 × rasio), bukan dari kode implementasi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { stretchBuffer, assertSpeedPitchRange, SPEED_MIN, SPEED_MAX, PITCH_MIN_SEMITONES, PITCH_MAX_SEMITONES } from '../src/lib/audio-pipeline/stretch.ts';
import { resampleChannels, speedToSemitones, semitonesToSpeed } from '../src/lib/audio-pipeline/render.ts';

const FS = 48000;

function sine(seconds, freq = 440, amp = 0.5, fs = FS) {
  const n = Math.round(seconds * fs);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / fs);
  return out;
}

/** Fundamental via zero-crossing naik di paruh tengah (hindari tepi). */
function fundamental(x, fs = FS) {
  const a = Math.floor(x.length / 4);
  const b = Math.floor((x.length * 3) / 4);
  let crossings = 0;
  let first = -1;
  let last = -1;
  for (let i = a + 1; i < b; i++) {
    if (x[i - 1] <= 0 && x[i] > 0) {
      crossings++;
      if (first < 0) first = i;
      last = i;
    }
  }
  assert.ok(crossings > 2, 'sinyal hasil harus punya zero-crossing terukur');
  return (crossings - 1) / ((last - first) / fs);
}

const withinPct = (actual, target, pct) => Math.abs(actual - target) <= (target * pct) / 100;

describe('kebijakan rentang #145 (spec §7.8)', () => {
  it('konstanta: speed 0,25–4×, pitch ±12 semitone', () => {
    assert.equal(SPEED_MIN, 0.25);
    assert.equal(SPEED_MAX, 4);
    assert.equal(PITCH_MIN_SEMITONES, -12);
    assert.equal(PITCH_MAX_SEMITONES, 12);
  });
  it('speed 5× ditolak berpesan kebijakan', () => {
    assert.throws(() => assertSpeedPitchRange(5, 0), /kebijakan tool ini/);
    assert.throws(() => stretchBuffer({ channels: [sine(0.5)], sampleRate: FS }, { tempo: 5 }), /kebijakan tool ini/);
    assert.throws(() => resampleChannels([sine(0.5)], FS, 5), /kebijakan tool ini/);
  });
  it('pitch +13 ditolak berpesan kebijakan; tepi rentang diterima', () => {
    assert.throws(() => assertSpeedPitchRange(1, 13), /kebijakan tool ini/);
    assert.throws(() => assertSpeedPitchRange(1, -13), /kebijakan tool ini/);
    assert.doesNotThrow(() => assertSpeedPitchRange(0.25, -12));
    assert.doesNotThrow(() => assertSpeedPitchRange(4, 12));
  });
  it('fisika resample: 2× = +12 st, 0,5× = −12 st, bolak-balik', () => {
    assert.ok(Math.abs(speedToSemitones(2) - 12) < 1e-9);
    assert.ok(Math.abs(speedToSemitones(0.5) + 12) < 1e-9);
    assert.ok(Math.abs(semitonesToSpeed(12) - 2) < 1e-9);
    assert.ok(Math.abs(semitonesToSpeed(speedToSemitones(1.25)) - 1.25) < 1e-9);
  });
});

describe('mode terkait: resampleChannels (pitch ikut speed)', () => {
  it('2×: fundamental 440 → 880 Hz ±1%, durasi separuh', () => {
    const s = sine(2);
    const out = resampleChannels([s, s], FS, 2);
    assert.equal(out.channels.length, 2);
    assert.ok(Math.abs(out.channels[0].length - s.length / 2) <= 1, `panjang ${out.channels[0].length}`);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 880, 1), `fundamental ${f} Hz, target 880 ±1%`);
  });
  it('0,5×: fundamental 440 → 220 Hz ±1%, durasi dua kali', () => {
    const s = sine(2);
    const out = resampleChannels([s], FS, 0.5);
    assert.equal(out.channels[0].length, s.length * 2);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 220, 1), `fundamental ${f} Hz, target 220 ±1%`);
  });
});

describe('mode independen: stretchBuffer (soundtouchjs)', () => {
  it('pitch +12: fundamental 880 ±2% DAN durasi ±2% dari asli (stereo)', () => {
    const s = sine(2);
    const out = stretchBuffer({ channels: [s, s], sampleRate: FS }, { pitchSemitones: 12 });
    assert.equal(out.channels.length, 2);
    assert.ok(withinPct(out.channels[0].length, s.length, 2), `panjang ${out.channels[0].length} vs ${s.length}`);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 880, 2), `fundamental ${f} Hz, target 880 ±2%`);
  });
  it('tempo 2: durasi 50% ±2% DAN fundamental tetap 440 ±2%', () => {
    const s = sine(2);
    const out = stretchBuffer({ channels: [s, s], sampleRate: FS }, { tempo: 2 });
    assert.ok(withinPct(out.channels[0].length, s.length / 2, 2), `panjang ${out.channels[0].length}`);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 440, 2), `fundamental ${f} Hz, target 440 ±2%`);
  });
  it('gabungan tempo 0,5 + pitch −12: durasi 2×, fundamental 220 ±2%', () => {
    const s = sine(2);
    const out = stretchBuffer({ channels: [s, s], sampleRate: FS }, { tempo: 0.5, pitchSemitones: -12 });
    assert.ok(withinPct(out.channels[0].length, s.length * 2, 2), `panjang ${out.channels[0].length}`);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 220, 2), `fundamental ${f} Hz, target 220 ±2%`);
  });
  it('mono bekerja: pitch +12 mono → 1 kanal, 880 ±2%, durasi tetap', () => {
    const s = sine(2);
    const out = stretchBuffer({ channels: [s], sampleRate: FS }, { pitchSemitones: 12 });
    assert.equal(out.channels.length, 1);
    assert.ok(withinPct(out.channels[0].length, s.length, 2), `panjang ${out.channels[0].length}`);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 880, 2), `fundamental ${f} Hz, target 880 ±2%`);
  });
  it('identitas tempo 1 pitch 0: durasi sama, fundamental 440 ±2%', () => {
    const s = sine(1);
    const out = stretchBuffer({ channels: [s, s], sampleRate: FS }, {});
    assert.equal(out.channels[0].length, s.length);
    const f = fundamental(out.channels[0]);
    assert.ok(withinPct(f, 440, 2), `fundamental ${f} Hz`);
  });
});
