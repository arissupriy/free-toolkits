import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { decodeToken, verifyToken, checkClaims, segmentToken } from '../src/lib/dev-pipeline/jwt-client.ts';

const SECRET = 'rahasia-uji-1234567890';
let hsToken = '';
let noneToken = '';

before(async () => {
  const jose = await import('jose');
  hsToken = await new jose.SignJWT({ sub: '123', name: 'Ara', role: 'admin' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime('2h')
    .sign(new TextEncoder().encode(SECRET));
  // Token alg:none buatan tangan (header.payload tanpa signature).
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  noneToken = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: '123' })}.`;
});

describe('jwt-client (#50)', () => {
  it('segmentToken memecah 3 bagian', () => {
    const seg = segmentToken(hsToken);
    assert.equal(seg.parts.length, 3);
    assert.ok(seg.parts[0].length > 0 && seg.parts[2].length > 0);
    assert.equal(seg.headerB64, hsToken.split('.')[0]);
  });

  it('segmentToken menolak token tanpa 3 bagian', () => {
    assert.throws(() => segmentToken('abc.def'), /3 bagian/i);
    assert.throws(() => segmentToken(''), /kosong/i);
  });

  it('decodeToken membaca header + payload tanpa kunci', () => {
    const d = decodeToken(hsToken);
    assert.equal(d.header.alg, 'HS256');
    assert.equal(d.payload.sub, '123');
    assert.equal(d.payload.name, 'Ara');
    assert.ok(typeof d.payload.exp === 'number');
  });

  it('decodeToken menolak token rusak', () => {
    assert.throws(() => decodeToken('bukan.token'), /tidak valid/i);
  });

  it('verifyToken HS256 lolos dengan secret benar', async () => {
    const r = await verifyToken(hsToken, { kind: 'hmac', secret: SECRET });
    assert.equal(r.valid, true);
    assert.equal(r.payload?.sub, '123');
  });

  it('verifyToken HS256 gagal dengan secret salah', async () => {
    const r = await verifyToken(hsToken, { kind: 'hmac', secret: 'salah' });
    assert.equal(r.valid, false);
    assert.match(r.error ?? '', /tanda tangan|signature/i);
  });

  it('verifyToken menolak alg none secara eksplisit (pesan "ditolak" milik kita, bukan jose)', async () => {
    const r = await verifyToken(noneToken, { kind: 'hmac', secret: SECRET });
    assert.equal(r.valid, false);
    assert.match(r.error ?? '', /none/i);
    assert.match(r.error ?? '', /ditolak/i);
  });

  it('verifyToken menolak kunci HMAC kosong', async () => {
    const r = await verifyToken(hsToken, { kind: 'hmac', secret: '   ' });
    assert.equal(r.valid, false);
  });

  it('checkClaims menandai exp kedaluwarsa dan nbf belum berlaku', () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = checkClaims({ exp: now - 3600, iat: now - 7200 });
    assert.equal(expired.exp?.status, 'expired');
    const future = checkClaims({ nbf: now + 3600, iat: now });
    assert.equal(future.nbf?.status, 'not-yet-valid');
    const ok = checkClaims({ exp: now + 3600, nbf: now - 10, iat: now - 60 });
    assert.equal(ok.exp?.status, 'valid');
    assert.equal(ok.nbf?.status, 'valid');
  });

  it('checkClaims tanpa klaim waktu mengembalikan objek kosong', () => {
    assert.deepEqual(checkClaims({ sub: '1' }), {});
  });
});
