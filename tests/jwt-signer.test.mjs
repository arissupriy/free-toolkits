// Tes JWT Signer (Wave C1). Jalankan: node --test tests/jwt-signer.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import {
  validasiAlg, parseObjekJson, terapkanKlaimWaktu, bangunHeader,
  tandaTanganiJwt, nilaiSecret, PRESET_KLAIM,
} from '../src/lib/jwt-signer.ts';
import { jwtVerify, importSPKI } from 'jose';

test('alg none ditolak segala kapitalisasi', () => {
  for (const a of ['none', 'None', 'NONE', ' none ']) {
    assert.throws(() => validasiAlg(a), /ditolak/);
  }
  assert.throws(() => validasiAlg('HS999'), /tidak didukung/);
  assert.equal(validasiAlg('HS256'), 'HS256');
});

test('parseObjekJson menolak array/skalar/rusak', () => {
  assert.deepEqual(parseObjekJson('{"a":1}', 'Payload'), { a: 1 });
  assert.throws(() => parseObjekJson('[1]', 'Payload'), /objek JSON/);
  assert.throws(() => parseObjekJson('{rusak', 'Header'), /Header bukan JSON valid/);
});

test('klaim waktu: iat/exp/nbf dari preset', () => {
  const p = terapkanKlaimWaktu({ sub: 'u1', exp: 1 }, PRESET_KLAIM[1], 1000, true);
  assert.deepEqual(p, { sub: 'u1', iat: 1000, nbf: 1000, exp: 4600 });
  const tanpa = terapkanKlaimWaktu({ sub: 'u1', exp: 1, nbf: 2 }, PRESET_KLAIM[4], 1000);
  assert.deepEqual(tanpa, { sub: 'u1', iat: 1000 });
});

test('header: alg dari UI menang, typ default JWT', () => {
  assert.deepEqual(bangunHeader({ alg: 'none', kid: 'k1' }, 'HS256'),
    { kid: 'k1', alg: 'HS256', typ: 'JWT' });
});

test('HS256 round-trip terverifikasi jose; secret salah gagal', async () => {
  const secret = 'rahasia-uji-yang-cukup-panjang-1234567890';
  const { token, segmen } = await tandaTanganiJwt({
    alg: 'HS256', header: {}, payload: { sub: 'pengguna-1', peran: 'admin' }, secretOrPem: secret,
  });
  assert.equal(segmen.length, 3);
  const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
  assert.equal(payload.sub, 'pengguna-1');
  await assert.rejects(jwtVerify(token, new TextEncoder().encode('salah')));
});

test('HS384/HS512 menandatangani', async () => {
  for (const alg of ['HS384', 'HS512']) {
    const { token } = await tandaTanganiJwt({
      alg, header: {}, payload: { a: 1 }, secretOrPem: 'x'.repeat(64),
    });
    const { payload } = await jwtVerify(token, new TextEncoder().encode('x'.repeat(64)));
    assert.equal(payload.a, 1);
  }
});

test('RS256 + ES256 dari PEM PKCS8 round-trip', async () => {
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const rsaPriv = rsa.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const rsaPub = rsa.publicKey.export({ type: 'spki', format: 'pem' });
  const { token } = await tandaTanganiJwt({
    alg: 'RS256', header: { kid: 'rsa-1' }, payload: { sub: 'rsa' }, secretOrPem: rsaPriv,
  });
  const v = await jwtVerify(token, await importSPKI(rsaPub, 'RS256'));
  assert.equal(v.payload.sub, 'rsa');
  assert.equal(v.protectedHeader.kid, 'rsa-1');

  const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const ecPriv = ec.privateKey.export({ type: 'pkcs8', format: 'pem' });
  const ecPub = ec.publicKey.export({ type: 'spki', format: 'pem' });
  const t2 = await tandaTanganiJwt({
    alg: 'ES256', header: {}, payload: { sub: 'ec' }, secretOrPem: ecPriv,
  });
  const v2 = await jwtVerify(t2.token, await importSPKI(ecPub, 'ES256'));
  assert.equal(v2.payload.sub, 'ec');
});

test('kunci kosong / PEM rusak memberi pesan ramah', async () => {
  await assert.rejects(
    tandaTanganiJwt({ alg: 'HS256', header: {}, payload: {}, secretOrPem: '  ' }),
    /Secret kosong/);
  await assert.rejects(
    tandaTanganiJwt({ alg: 'RS256', header: {}, payload: {}, secretOrPem: 'bukan pem' }),
    /PKCS8/);
});

test('nilaiSecret memperingatkan secret pendek', () => {
  assert.match(nilaiSecret('pendek', 'HS256'), /32 byte/);
  assert.equal(nilaiSecret('x'.repeat(32), 'HS256'), null);
  assert.equal(nilaiSecret('x', 'RS256'), null);
});
