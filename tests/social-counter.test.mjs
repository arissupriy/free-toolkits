import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hitungGrafem, bobotX, statusSemua, segmenSms, statistikSosial, PLATFORM } from '../src/lib/social-counter.ts';

test('grafem: emoji keluarga = 1, bendera = 1', () => {
  assert.equal(hitungGrafem('halo'), 4);
  assert.equal(hitungGrafem('👨‍👩‍👧‍👦'), 1);
  assert.equal(hitungGrafem('🇮🇩'), 1);
});
test('bobot X: URL 23, emoji 2', () => {
  assert.equal(bobotX('cek https://arc.ai.id/tools/yang-panjang-sekali ya'), 4 + 23 + 3);
  assert.equal(bobotX('🔥🔥'), 4);
  assert.equal(bobotX('halo'), 4);
});
test('status platform aman/mepet/lewat', () => {
  const s = statusSemua('a'.repeat(300));
  assert.equal(s.find((p) => p.id === 'x').status, 'lewat');
  assert.equal(s.find((p) => p.id === 'threads').status, 'aman');
  assert.equal(s.length, PLATFORM.length);
});
test('SMS GSM vs Unicode', () => {
  assert.deepEqual(segmenSms('a'.repeat(160)), { segmen: 1, unicode: false, perSegmen: 160 });
  assert.equal(segmenSms('a'.repeat(161)).segmen, 2);
  assert.equal(segmenSms('halo 🔥').unicode, true);
  assert.equal(segmenSms('').segmen, 0);
});
test('statistik sosial', () => {
  const st = statistikSosial('Halo @aris #promo #diskon 🔥\nbaris dua');
  assert.equal(st.hashtag, 2); assert.equal(st.mention, 1); assert.equal(st.baris, 2);
});
