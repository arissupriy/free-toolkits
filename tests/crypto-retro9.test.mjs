// RETRO-9: pengurai envelope ftk1 / PHC / anatomi ID / randomart / diff.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnvelope, parsePhc, anatomyId, randomart, fingerprintBytes, diffSummary, validityTimeline, expansion } from '../src/lib/crypto-pipeline/retro9-model.ts';

const b64url = (bytes) => Buffer.from(bytes).toString('base64url');

describe('parseEnvelope (urai saja, R-05)', () => {
  it('segmen salt16/iv12/ct/tag16 + plainBytes', () => {
    const raw = new Uint8Array(16 + 12 + 5 + 16).map((_, i) => i);
    const env = 'ftk1.' + b64url(raw);
    const p = parseEnvelope(env);
    assert.equal(p.totalBytes, 49); assert.equal(p.plainBytes, 5);
    assert.deepEqual(p.segments.map((s) => [s.id, s.bytes]),
      [['header', 0], ['salt', 16], ['iv', 12], ['ct', 5], ['tag', 16]]);
    assert.equal(p.segments[1].hexPreview, '0001020304050607…');
  });
  it('tolak non-ftk1 / terlalu pendek / rusak', () => {
    assert.equal(parseEnvelope('halo'), null);
    assert.equal(parseEnvelope('ftk1.' + b64url(new Uint8Array(10))), null);
    assert.equal(parseEnvelope('ftk1.!!!'), null);
  });
});

describe('parsePhc', () => {
  it('argon2id OWASP terurai', () => {
    const p = parsePhc('$argon2id$v=19$m=19456,t=2,p=1$c29tZXNhbHQ$RdescudvJCsgt3ub+b+dWRWJTmaaJObG');
    assert.equal(p.algo, 'argon2id');
    assert.equal(p.segments.find((s) => s.id === 'mem').value, 'm=19456'); assert.match(p.segments.find((s) => s.id === 'mem').label, /19\.0 MiB/);
    assert.equal(p.segments.at(-1).label, 'Hash');
  });
  it('bcrypt cost/salt/hash', () => {
    const p = parsePhc('$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');
    assert.equal(p.algo, 'bcrypt');
    assert.equal(p.segments.find((s) => s.id === 'salt').value.length, 22);
    assert.equal(p.segments.find((s) => s.id === 'hash').value.length, 31);
  });
  it('tolak acak', () => assert.equal(parsePhc('bukan-hash'), null));
});

describe('anatomyId', () => {
  it('uuid v4 versi/varian', () => {
    const a = anatomyId('uuid4', '550e8400-e29b-41d4-a716-446655440000');
    assert.match(a.segments[1].label, /Versi 4/); assert.match(a.note, /122 bit/);
  });
  it('uuid v7 timestamp', () => {
    const a = anatomyId('uuid7', '018f2c3a-4b5c-7def-8abc-0123456789ab');
    assert.match(a.note, /UUID v7 · timestamp 20/);
  });
  it('ulid timestamp+acak', () => {
    const a = anatomyId('ulid', '01ARZ3NDEKTSV4RRFFQ69G5FAV');
    assert.equal(a.segments[0].value, '01ARZ3NDEK');
    assert.match(a.note, /2016-07-30/);
  });
  it('nanoid + invalid', () => {
    assert.match(anatomyId('nanoid', 'V1StGXR8_Z5jdHi6B-myT').note, /21 karakter/);
    assert.equal(anatomyId('ulid', 'pendek'), null);
    assert.equal(anatomyId('uuid4', 'bukan'), null);
  });
});

describe('randomart + diff + linimasa', () => {
  it('randomart 9x17 dengan S/E', () => {
    const rows = randomart(new Uint8Array(32).map((_, i) => i * 7));
    assert.equal(rows.length, 9); assert.ok(rows.every((r) => r.length === 17));
    assert.ok(rows.join('').includes('S') && rows.join('').includes('E'));
  });
  it('fingerprintBytes SHA256:', () => {
    assert.equal(fingerprintBytes('SHA256:' + Buffer.from(new Uint8Array(32)).toString('base64')).length, 32);
    assert.equal(fingerprintBytes('MD5:aa'), null);
  });
  it('diffSummary hex cocok/beda', () => {
    assert.equal(diffSummary('AB12', 'ab12', 'qxI=').match, true);
    const d = diffSummary('ab99', 'ab12', 'qxI=');
    assert.equal(d.differing, 2); assert.equal(d.firstDiff, 2);
  });
  it('validityTimeline berlaku/kedaluwarsa', () => {
    const t = validityTimeline('2026-01-01T00:00:00Z', '2027-01-01T00:00:00Z', Date.parse('2026-07-02T00:00:00Z'));
    assert.equal(t.state, 'berlaku'); assert.ok(t.pct > 49 && t.pct < 51); assert.equal(t.daysLeft, 183);
    assert.equal(validityTimeline('2020-01-01', '2021-01-01', Date.parse('2026-01-01')).state, 'kedaluwarsa');
    assert.equal(validityTimeline('x', 'y', 0), null);
  });
  it('expansion base64 4/3', () => assert.ok(Math.abs(expansion(3, 4) - 1.333) < 0.001));
});
