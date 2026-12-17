import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fftMagnitudo, spektrogram, warnaDb, statistikAudio, peaksWaveform, formatHz } from '../src/lib/audio-inspector.ts';

const nada = (f, sr, detik, amp = 0.8) => Float32Array.from(
  { length: sr * detik }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / sr));

test('FFT menemukan bin nada 1000 Hz @48k', () => {
  const sr = 48000, n = 2048;
  const mag = fftMagnitudo(nada(1000, sr, n / sr));
  let binMaks = 0;
  mag.forEach((m, i) => { if (m > mag[binMaks]) binMaks = i; });
  assert.ok(Math.abs((binMaks * sr) / n - 1000) < sr / n);
  assert.ok(mag[binMaks] > 0.5);
});
test('spektrogram: nada keras jauh di atas senyap', () => {
  const sr = 44100;
  const s = spektrogram(nada(440, sr, 1), sr, 60, 60);
  assert.equal(s.kolom, 60);
  assert.ok(Math.max(...s.db) > -10);
  const senyap = spektrogram(new Float32Array(sr), sr, 10, 10);
  assert.ok(Math.max(...senyap.db) <= -80);
});
test('warnaDb ujung-ujung dan monoton terang', () => {
  assert.deepEqual(warnaDb(-90), [5, 5, 18]);
  assert.deepEqual(warnaDb(0), [255, 255, 255]);
});
test('statistik: sinus amp 0,5 -> puncak -6 dB, crest ~3 dB', () => {
  const st = statistikAudio([nada(440, 44100, 1, 0.5)], 44100);
  assert.ok(Math.abs(st.puncakDb + 6.02) < 0.1);
  assert.ok(Math.abs(st.crestDb - 3.01) < 0.15);
  assert.ok(st.persenSenyap < 1);
});
test('peaks + formatHz', () => {
  const { maks } = peaksWaveform(nada(100, 1000, 1), 50);
  assert.ok(Math.max(...maks) > 0.75);
  assert.equal(formatHz(440), '440 Hz');
  assert.equal(formatHz(20000), '20 kHz');
});
