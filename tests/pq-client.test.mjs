// Tes #61 Post-Quantum (Tier-3 JS, @noble/post-quantum 0.7.1).
// Gerbang kebenaran BUKAN uji konsistensi-diri: vektor resmi NIST ACVP
// (FIPS 203/204) di tests/fixtures/pq-acvp.json — diekstrak 2026-12-07
// dari repo usnistgov/ACVP-Server (gen-val/json-files
// internalProjection.json). Semua 18 kasus harus cocok byte-per-byte:
// keyGen ML-KEM-768/1024 + ML-DSA-44/65/87, encaps/decaps ML-KEM,
// sigGen deterministik ML-DSA (extraEntropy:false = rnd 0^32 FIPS 204),
// sigVer lulus + gagal. Di atasnya: round-trip pq-client + tamper.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ml_kem768, ml_kem1024 } from '@noble/post-quantum/ml-kem.js';
import { ml_dsa44, ml_dsa65, ml_dsa87 } from '@noble/post-quantum/ml-dsa.js';
import {
  pqKeygen, pqEncaps, pqDecaps, pqSign, pqVerify, pqSizes,
} from '../src/lib/crypto-pipeline/pq-client.ts';

const fx = JSON.parse(readFileSync(new URL('./fixtures/pq-acvp.json', import.meta.url), 'utf8'));
const H = (s) => Uint8Array.from(Buffer.from(s, 'hex'));
const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

const KEMS = { 'ML-KEM-768': ml_kem768, 'ML-KEM-1024': ml_kem1024 };
const DSAS = { 'ML-DSA-44': ml_dsa44, 'ML-DSA-65': ml_dsa65, 'ML-DSA-87': ml_dsa87 };

describe('vektor resmi ACVP FIPS 203 — ML-KEM', () => {
  for (const v of fx.kemKeyGen) {
    it(`keyGen ${v.parameterSet} tcId ${v.tcId}: seed d‖z → ek/dk persis`, () => {
      const { secretKey, publicKey } = KEMS[v.parameterSet].keygen(H(v.seed));
      assert.ok(eq(publicKey, H(v.ek)), 'ek tidak cocok');
      assert.ok(eq(secretKey, H(v.dk)), 'dk tidak cocok');
    });
  }
  for (const v of fx.kemEncap) {
    it(`encaps ${v.parameterSet} tcId ${v.tcId}: ek + m → c/k persis`, () => {
      const { cipherText, sharedSecret } = KEMS[v.parameterSet].encapsulate(H(v.ek), H(v.m));
      assert.ok(eq(cipherText, H(v.c)), 'ciphertext tidak cocok');
      assert.ok(eq(sharedSecret, H(v.k)), 'shared secret tidak cocok');
    });
  }
  for (const v of fx.kemDecap) {
    it(`decaps ${v.parameterSet} tcId ${v.tcId}: dk + c → k persis`, () => {
      const ss = KEMS[v.parameterSet].decapsulate(H(v.c), H(v.dk));
      assert.ok(eq(ss, H(v.k)), 'shared secret tidak cocok');
    });
  }
});

describe('vektor resmi ACVP FIPS 204 — ML-DSA', () => {
  for (const v of fx.dsaKeyGen) {
    it(`keyGen ${v.parameterSet} tcId ${v.tcId}: seed ξ → pk/sk persis`, () => {
      const { secretKey, publicKey } = DSAS[v.parameterSet].keygen(H(v.seed));
      assert.ok(eq(publicKey, H(v.pk)), 'pk tidak cocok');
      assert.ok(eq(secretKey, H(v.sk)), 'sk tidak cocok');
    });
  }
  for (const v of fx.dsaSigGen) {
    it(`sigGen deterministik ${v.parameterSet} tcId ${v.tcId} (konteks ${v.context.length / 2} byte)`, () => {
      const sig = DSAS[v.parameterSet].sign(H(v.message), H(v.sk), {
        extraEntropy: false,
        context: H(v.context),
      });
      assert.ok(eq(sig, H(v.signature)), 'tanda tangan tidak cocok');
    });
  }
  for (const v of fx.dsaSigVer) {
    it(`sigVer ${v.parameterSet} tcId ${v.tcId} → ${v.testPassed}`, () => {
      const res = DSAS[v.parameterSet].verify(H(v.signature), H(v.message), H(v.pk), {
        context: H(v.context),
      });
      assert.equal(res, v.testPassed);
    });
  }
});

describe('pq-client (#61) — round-trip & tamper', () => {
  it('ukuran dari pustaka cocok dengan tabel FIPS 203/204', async () => {
    const kem768 = await pqSizes('mlkem768');
    assert.deepEqual(
      [kem768.seedBytes, kem768.publicKeyBytes, kem768.cipherTextBytes],
      [64, 1184, 1088],
    );
    const kem1024 = await pqSizes('mlkem1024');
    assert.deepEqual(
      [kem1024.seedBytes, kem1024.publicKeyBytes, kem1024.cipherTextBytes],
      [64, 1568, 1568],
    );
    const dsa44 = await pqSizes('mldsa44');
    assert.deepEqual(
      [dsa44.seedBytes, dsa44.publicKeyBytes, dsa44.signatureBytes],
      [32, 1312, 2420],
    );
    const dsa87 = await pqSizes('mldsa87');
    assert.deepEqual(
      [dsa87.seedBytes, dsa87.publicKeyBytes, dsa87.signatureBytes],
      [32, 2592, 4627],
    );
  });

  for (const scheme of ['mlkem768', 'mlkem1024']) {
    it(`${scheme}: encaps → decaps shared secret sama; kunci salah ≠`, async () => {
      const kp = await pqKeygen(scheme);
      const { cipherText, sharedSecret } = await pqEncaps(scheme, kp.publicKey);
      const recovered = await pqDecaps(scheme, cipherText, kp.secretKey);
      assert.ok(eq(recovered, sharedSecret));
      // Implicit rejection: kunci privat lain TIDAK melempar, tetapi
      // menghasilkan shared secret berbeda (FIPS 203 §7.3).
      const other = await pqKeygen(scheme);
      const wrong = await pqDecaps(scheme, cipherText, other.secretKey);
      assert.ok(!eq(wrong, sharedSecret));
    });
  }

  for (const scheme of ['mldsa44', 'mldsa65', 'mldsa87']) {
    it(`${scheme}: sign → verify valid; pesan diubah / konteks lain → TIDAK valid`, async () => {
      const kp = await pqKeygen(scheme);
      const msg = new TextEncoder().encode('Pesan uji pq-client.');
      const ctx = new TextEncoder().encode('demo-cry3');
      const sig = await pqSign(scheme, msg, kp.secretKey, ctx);
      assert.equal(await pqVerify(scheme, sig, msg, kp.publicKey, ctx), true);
      const tampered = Uint8Array.from(msg);
      tampered[0] ^= 0x01;
      assert.equal(await pqVerify(scheme, sig, tampered, kp.publicKey, ctx), false);
      assert.equal(
        await pqVerify(scheme, sig, msg, kp.publicKey, new TextEncoder().encode('konteks-lain')),
        false,
      );
      assert.equal(await pqVerify(scheme, sig, msg, kp.publicKey, new Uint8Array(0)), false);
    });
  }

  it('konteks 256 byte ditolak pustaka (batas FIPS 204 = 255)', async () => {
    const kp = await pqKeygen('mldsa44');
    await assert.rejects(
      pqSign('mldsa44', new TextEncoder().encode('x'), kp.secretKey, new Uint8Array(256)),
    );
  });

  it('ML-KEM-512 tidak ditawarkan pq-client', async () => {
    await assert.rejects(pqSizes('mlkem512'));
  });
});
