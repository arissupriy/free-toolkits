import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intervalDetik, namaTempo, bpmDariTap, DTMF } from '../src/lib/metronome-dtmf.ts';

test('tempo: interval, nama, tap', () => {
  assert.equal(intervalDetik(120), 0.5);
  assert.equal(intervalDetik(120, 2), 0.25);
  assert.equal(namaTempo(60), 'Andante');
  assert.equal(namaTempo(120), 'Allegro');
  assert.equal(bpmDariTap([0, 500, 1000, 1500]), 120);
  assert.equal(bpmDariTap([0]), null);
  assert.equal(bpmDariTap([0, 500, 5000, 5500, 6000]), 120);
});

test('peta DTMF standar Q.23', () => {
  assert.deepEqual(DTMF['1'], [697, 1209]);
  assert.deepEqual(DTMF['5'], [770, 1336]);
  assert.deepEqual(DTMF['#'], [941, 1477]);
  assert.deepEqual(DTMF['D'], [941, 1633]);
  assert.equal(Object.keys(DTMF).length, 16);
});
