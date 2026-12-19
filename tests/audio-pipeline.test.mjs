// Tes MED-1: fondasi audio-pipeline (caps/wav/levels/noise/tone/
// format/segment). Fixture LUFS = empat jangkar delta 11-14:
// diam → −Infinity; sinus 1 kHz stereo −23 dBFS → −23,0 ± 0,15 LUFS;
// mono → −26,0 ± 0,15; dua segmen keras/pelan → gating relatif
// membuang segmen pelan (hasil ±0,2 LU dari segmen keras saja).
// Koefisien K-weighting diturunkan dari parameter desain terpublikasi
// (de Man) dan self-check ini membuktikan turunannya cocok dengan
// konstanta BS.1770 48 kHz terpublikasi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_MAX_FILE_BYTES, AUDIO_MAX_DECODE_SECONDS, TONE_MAX_RENDER_SECONDS,
  estimatePcmBytes, checkDecodeCaps,
  encodeWav,
  peakDbfs, rmsDbfs, integratedLufs, kWeightingCoeffs,
  mulberry32, makeWhiteNoise, makePinkNoise, makeBrownNoise, spectralSlopeDbPerOctave,
  freqToNote, noteToFreq, sliderPosToFreq, freqToSliderPos,
  formatClock, formatHms, parseClock,
  copySegment, applyFades,
} from '../src/lib/audio-pipeline/index.ts';

const FS = 48000;
const approx = (a, b, tol) => Math.abs(a - b) <= tol;

function sine(seconds, amp, freq = 1000, fs = FS) {
  const n = Math.round(seconds * fs);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / fs);
  return out;
}

describe('caps.ts — satu-satunya sumber angka cap (delta 11-13)', () => {
  it('konstanta kebijakan: 100 MB, 1200 dtk, render 600 dtk', () => {
    assert.equal(AUDIO_MAX_FILE_BYTES, 100 * 1024 * 1024);
    assert.equal(AUDIO_MAX_DECODE_SECONDS, 1200);
    assert.equal(TONE_MAX_RENDER_SECONDS, 600);
  });
  it('estimatePcmBytes: float32 stereo 48 kHz = 384.000 B/dtk (F13)', () => {
    assert.equal(estimatePcmBytes(48000, 2, 1), 384000);
    assert.equal(estimatePcmBytes(48000, 2, 60), 23040000);
    assert.equal(estimatePcmBytes(44100, 1, 10), 1764000);
  });
  it('checkDecodeCaps: di bawah cap ok; di atas cap ditolak beralasan memori', () => {
    assert.deepEqual(checkDecodeCaps(1024), { ok: true });
    assert.deepEqual(checkDecodeCaps(AUDIO_MAX_FILE_BYTES), { ok: true });
    const over = checkDecodeCaps(AUDIO_MAX_FILE_BYTES + 1);
    assert.equal(over.ok, false);
    assert.match(over.reason, /PCM|memori/);
  });
});

describe('wav.ts — encoder RIFF tulisan tangan (F22)', () => {
  const frames = 4800;
  const left = sine(0.1, 0.5);
  const right = sine(0.1, 0.25);
  const buf = encodeWav({ channels: [left, right], sampleRate: FS });
  const view = new DataView(buf);
  const ascii = (off, len) => String.fromCharCode(...new Uint8Array(buf, off, len));

  it('header RIFF byte-exact: magic, ukuran, fmt PCM16 stereo 48 kHz', () => {
    assert.equal(ascii(0, 4), 'RIFF');
    assert.equal(ascii(8, 4), 'WAVE');
    assert.equal(ascii(12, 4), 'fmt ');
    assert.equal(view.getUint32(16, true), 16);
    assert.equal(view.getUint16(20, true), 1); // PCM
    assert.equal(view.getUint16(22, true), 2); // stereo
    assert.equal(view.getUint32(24, true), FS);
    assert.equal(view.getUint32(28, true), FS * 2 * 2); // byte rate
    assert.equal(view.getUint16(32, true), 4); // block align
    assert.equal(view.getUint16(34, true), 16); // bits
    assert.equal(ascii(36, 4), 'data');
    assert.equal(view.getUint32(4, true), 36 + frames * 2 * 2);
    assert.equal(view.getUint32(40, true), frames * 2 * 2);
  });
  it('jumlah byte PCM = frame × channel × 2; durasi cocok', () => {
    assert.equal(buf.byteLength, 44 + frames * 2 * 2);
    const dataBytes = view.getUint32(40, true);
    assert.equal(dataBytes / (2 * 2) / FS, 0.1);
  });
  it('interleave L,R bergantian + jepit [-1,1]', () => {
    const two = encodeWav({ channels: [new Float32Array([1.5, -1.5]), new Float32Array([0.5, -0.5])], sampleRate: 8000 });
    const v = new DataView(two);
    assert.equal(v.getInt16(44, true), 32767); // 1.5 dijepit ke +1
    assert.equal(v.getInt16(46, true), Math.round(0.5 * 32767));
    assert.equal(v.getInt16(48, true), -32768); // -1.5 dijepit ke -1
    assert.equal(v.getInt16(50, true), Math.round(-0.5 * 32768));
  });
});

describe('levels.ts — peak/RMS pasti', () => {
  it('peak sinus amplitudo A = 20·log10(A)', () => {
    const a = 0.5;
    assert.ok(approx(peakDbfs([sine(1, a)]), 20 * Math.log10(a), 0.01));
    assert.equal(peakDbfs([new Float32Array(100)]), -Infinity);
  });
  it('RMS sinus = peak − 3,01 dB', () => {
    const a = 0.5;
    const peak = 20 * Math.log10(a);
    assert.ok(approx(rmsDbfs([sine(1, a)]), peak - 3.0103, 0.01));
    assert.equal(rmsDbfs([new Float32Array(100)]), -Infinity);
  });
});

describe('levels.ts — koefisien K-weighting: self-check vs konstanta terpublikasi 48 kHz', () => {
  it('turunan de Man pada 48000 Hz cocok dengan konstanta BS.1770 terpublikasi', () => {
    const { shelf, highPass } = kWeightingCoeffs(48000);
    const pubShelfB = [1.53512485958697, -2.69169618940638, 1.19839281085285];
    const pubShelfA = [1, -1.69065929318241, 0.73248077421585];
    const pubHpB = [1, -2, 1];
    const pubHpA = [1, -1.99004745483398, 0.99007225036621];
    for (let i = 0; i < 3; i++) {
      assert.ok(approx(shelf.b[i], pubShelfB[i], 1e-9), `shelf.b[${i}] ${shelf.b[i]} vs ${pubShelfB[i]}`);
      assert.ok(approx(shelf.a[i], pubShelfA[i], 1e-9), `shelf.a[${i}] ${shelf.a[i]} vs ${pubShelfA[i]}`);
      assert.ok(approx(highPass.b[i], pubHpB[i], 1e-12), `hp.b[${i}]`);
      assert.ok(approx(highPass.a[i], pubHpA[i], 1e-9), `hp.a[${i}] ${highPass.a[i]} vs ${pubHpA[i]}`);
    }
  });
});

describe('levels.ts — LUFS fixture delta 11-14 (EMPAT jangkar)', () => {
  const amp23 = Math.pow(10, -23 / 20);
  it('jangkar 1: diam digital → −Infinity', () => {
    const silence = [new Float32Array(FS * 2), new Float32Array(FS * 2)];
    assert.equal(integratedLufs(silence, FS), -Infinity);
  });
  it('jangkar 2: sinus 1 kHz stereo puncak −23 dBFS → −23,0 ± 0,15 LUFS', () => {
    const s = sine(5, amp23);
    const v = integratedLufs([s, s], FS);
    assert.ok(approx(v, -23.0, 0.15), `terukur ${v}`);
  });
  it('jangkar 3: mono sinyal yang sama → −26,0 ± 0,15 LUFS', () => {
    const v = integratedLufs([sine(5, amp23)], FS);
    assert.ok(approx(v, -26.0, 0.15), `terukur ${v}`);
  });
  it('jangkar 4: dua segmen 6 dtk @−23 + 6 dtk @−53 → gating relatif membuang segmen pelan (±0,2 LU dari segmen keras)', () => {
    const loud = sine(6, amp23);
    const quiet = sine(6, Math.pow(10, -53 / 20));
    const joined = new Float32Array(loud.length + quiet.length);
    joined.set(loud, 0);
    joined.set(quiet, loud.length);
    const loudAlone = integratedLufs([loud, loud], FS);
    const twoSeg = integratedLufs([joined, joined], FS);
    assert.ok(approx(twoSeg, loudAlone, 0.2), `dua segmen ${twoSeg} vs keras saja ${loudAlone}`);
  });
});

describe('noise.ts — kemiringan spektral dari RNG seed tetap (100 Hz–8 kHz)', () => {
  const N = 1 << 17;
  it('white ≈ 0 ± 1 dB/oktav', () => {
    const slope = spectralSlopeDbPerOctave(makeWhiteNoise(N, mulberry32(42)), FS, 100, 8000);
    assert.ok(approx(slope, 0, 1), `slope white ${slope}`);
  });
  it('pink ≈ −3 ± 0,75 dB/oktav', () => {
    const slope = spectralSlopeDbPerOctave(makePinkNoise(N, mulberry32(42)), FS, 100, 8000);
    assert.ok(approx(slope, -3, 0.75), `slope pink ${slope}`);
  });
  it('brown ≈ −6 ± 0,75 dB/oktav', () => {
    const slope = spectralSlopeDbPerOctave(makeBrownNoise(N, mulberry32(42)), FS, 100, 8000);
    assert.ok(approx(slope, -6, 0.75), `slope brown ${slope}`);
  });
  it('RNG seed sama → keluaran identik (deterministik)', () => {
    const a = makeWhiteNoise(100, mulberry32(7));
    const b = makeWhiteNoise(100, mulberry32(7));
    assert.deepEqual([...a], [...b]);
  });
});

describe('tone.ts — slider log & nama nada', () => {
  it('posisi tengah slider = akar(20×20000) ≈ 632,46 Hz ±1%', () => {
    const mid = sliderPosToFreq(0.5);
    assert.ok(approx(mid, Math.sqrt(20 * 20000), Math.sqrt(20 * 20000) * 0.01), `tengah ${mid}`);
    assert.ok(approx(sliderPosToFreq(0), 20, 1e-9));
    assert.ok(approx(sliderPosToFreq(1), 20000, 1e-6));
  });
  it('dua arah konsisten: freqToSliderPos ∘ sliderPosToFreq = identitas', () => {
    for (const p of [0, 0.13, 0.5, 0.87, 1]) assert.ok(approx(freqToSliderPos(sliderPosToFreq(p)), p, 1e-9));
  });
  it('freqToNote(440) = A4 +0 cent; 261,63 ≈ C4', () => {
    const a4 = freqToNote(440);
    assert.equal(a4.name, 'A4');
    assert.equal(a4.cents, 0);
    assert.equal(freqToNote(261.63).name, 'C4');
  });
  it('noteToFreq membalikkan freqToNote pada A4 & C4', () => {
    assert.ok(approx(noteToFreq('A4'), 440, 1e-9));
    assert.ok(approx(noteToFreq('C4'), 261.6256, 0.001));
  });
});

describe('segment.ts — salin bit-exact + fade monoton', () => {
  it('copySegment == sumber pada rentang (bit-exact)', () => {
    const src = [sine(1, 0.7), sine(1, 0.3)];
    const seg = copySegment(src, 100, 500);
    assert.equal(seg[0].length, 400);
    for (let i = 0; i < 400; i++) {
      assert.equal(seg[0][i], src[0][100 + i]);
      assert.equal(seg[1][i], src[1][100 + i]);
    }
    // salinan independen: mengubah hasil tidak mengubah sumber
    seg[0][0] = 99;
    assert.notEqual(src[0][100], 99);
  });
  it('fade-in monoton naik, fade-out monoton turun (pada sinyal konstan)', () => {
    const flat = [new Float32Array(1000).fill(0.5)];
    const [out] = applyFades(flat, 200, 200);
    for (let i = 1; i < 200; i++) assert.ok(out[i] >= out[i - 1], `fade-in @${i}`);
    for (let i = 801; i < 1000; i++) assert.ok(out[i] <= out[i - 1], `fade-out @${i}`);
    assert.equal(out[500], 0.5); // tengah tak tersentuh
    assert.equal(flat[0][0], 0.5); // input tidak diubah (salinan)
  });
});

describe('format.ts — format/parse dua arah', () => {
  it('formatClock(83.5) = "01:23.500" dan parseClock membalikkannya', () => {
    assert.equal(formatClock(83.5), '01:23.500');
    assert.equal(parseClock('01:23.500'), 83.5);
    assert.equal(formatClock(0), '00:00.000');
    assert.equal(parseClock(formatClock(3723.25)), 3723.25);
  });
  it('formatHms → "hh:mm:ss.mmm" dan parseClock menerimanya', () => {
    assert.equal(formatHms(3723.25), '01:02:03.250');
    assert.equal(parseClock('01:02:03.250'), 3723.25);
    assert.equal(parseClock('83.5'), 83.5);
    assert.equal(parseClock('bukan waktu'), null);
    assert.equal(parseClock('01:99.000'), null);
  });
});

import { resampleChannels } from '../src/lib/audio-pipeline/wav.ts';
it('Wave F: WAV 8/24-bit + resample', () => {
  const ch = [new Float32Array([0, 0.5, -0.5, 1])];
  const w8 = encodeWav({ channels: ch, sampleRate: 8000, bitDepth: 8 });
  assert.equal(w8.byteLength, 44 + 4);
  assert.equal(new DataView(w8).getUint16(34, true), 8);
  const w24 = encodeWav({ channels: ch, sampleRate: 48000, bitDepth: 24 });
  assert.equal(w24.byteLength, 44 + 12);
  assert.equal(new DataView(w24).getUint32(24, true), 48000);
  const turun = resampleChannels([new Float32Array(4800)], 48000, 16000);
  assert.equal(turun[0].length, 1600);
});
