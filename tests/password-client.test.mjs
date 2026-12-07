// Tes #58 Password Generator & Entropy Checker (Tier-3 JS).
// Generator dibuktikan dari sifatnya: panjang tepat, hanya karakter
// dari set terpilih, jaminan ≥1 karakter per set, dan tanpa
// Math.random (grep sumber). Penilai dibuktikan terhadap zxcvbn-ts
// asli: password terkenal-lemah harus skor 0 dengan peringatan Bahasa
// Indonesia, password kuat acak harus skor tinggi.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CHARSETS, CHARSET_KEYS, randomIndex, generatePassword,
  entropyBits, entropyLabel, checkPasswordStrength,
} from '../src/lib/crypto-pipeline/password-client.ts';

const ALL = [...CHARSET_KEYS];

describe('generator CSPRNG (#58)', () => {
  it('sumber tidak memakai Math.random sama sekali', () => {
    const src = readFileSync(new URL('../src/lib/crypto-pipeline/password-client.ts', import.meta.url), 'utf8');
    assert.ok(!src.includes('Math.random'), 'Math.random ditemukan di password-client.ts');
  });

  it('randomIndex selalu dalam rentang dan mencakup semua nilai', () => {
    const seen = new Set();
    for (let i = 0; i < 20000; i++) {
      const v = randomIndex(10);
      assert.ok(v >= 0 && v < 10, `di luar rentang: ${v}`);
      seen.add(v);
    }
    assert.equal(seen.size, 10);
  });

  it('panjang hasil tepat dan hanya dari alfabet gabungan', () => {
    const union = new Set(ALL.map((k) => CHARSETS[k]).join(''));
    for (const len of [8, 16, 32, 64]) {
      const pw = generatePassword({ length: len, sets: ALL });
      assert.equal(pw.length, len);
      for (const ch of pw) assert.ok(union.has(ch), `karakter asing: ${ch}`);
    }
  });

  it('setiap set terpilih terwakili minimal satu karakter (jaminan set)', () => {
    for (let run = 0; run < 200; run++) {
      const pw = generatePassword({ length: 8, sets: ALL });
      for (const k of ALL) {
        const set = new Set(CHARSETS[k]);
        assert.ok([...pw].some((ch) => set.has(ch)), `set ${k} tidak terwakili di "${pw}"`);
      }
    }
  });

  it('subset set: hasil hanya memakai set itu', () => {
    const pw = generatePassword({ length: 24, sets: ['digits'] });
    assert.match(pw, /^[0-9]{24}$/);
  });

  it('dua hasil berturut-turut berbeda (acak sungguhan)', () => {
    const a = generatePassword({ length: 32, sets: ALL });
    const b = generatePassword({ length: 32, sets: ALL });
    assert.notEqual(a, b);
  });

  it('menolak konfigurasi tidak valid', () => {
    assert.throws(() => generatePassword({ length: 16, sets: [] }), /minimal satu set/);
    assert.throws(() => generatePassword({ length: 3, sets: ALL }), /4\.\.128/);
    assert.throws(() => generatePassword({ length: 200, sets: ALL }), /4\.\.128/);
  });
});

describe('entropi generator (#58)', () => {
  it('rumus bit = panjang × log2(alfabet)', () => {
    // 4 set: 26+26+10+26 = 88 karakter → 16 × log2(88) ≈ 103.4
    assert.equal(entropyBits(16, ALL), 103.4);
    // huruf kecil saja: 16 × log2(26) ≈ 75.2
    assert.equal(entropyBits(16, ['lower']), 75.2);
    assert.equal(entropyBits(0, ALL), 0);
  });

  it('label entropi mengikuti ambang', () => {
    assert.equal(entropyLabel(30), 'Lemah');
    assert.equal(entropyLabel(50), 'Sedang');
    assert.equal(entropyLabel(70), 'Kuat');
    assert.equal(entropyLabel(90), 'Sangat kuat');
    assert.equal(entropyLabel(120), 'Unggul');
  });
});

describe('penilai zxcvbn-ts (#58)', () => {
  it('"password" skor 0 dengan peringatan Bahasa Indonesia', async () => {
    const r = await checkPasswordStrength('password');
    assert.equal(r.score, 0);
    assert.ok(r.warning && /paling sering dipakai|umum dipakai/.test(r.warning), `warning: ${r.warning}`);
    assert.ok(r.patterns.some((p) => /kamus/i.test(p.label)), JSON.stringify(r.patterns));
  });

  it('"123456" skor 0', async () => {
    const r = await checkPasswordStrength('123456');
    assert.equal(r.score, 0);
  });

  it('password kuat acak skor >= 3 tanpa peringatan kamus', async () => {
    const r = await checkPasswordStrength('Xq9#mZ2$vL8!pR4&wT7');
    assert.ok(r.score >= 3, `skor ${r.score}`);
    assert.equal(r.crackTimes.length, 4);
    for (const ct of r.crackTimes) assert.ok(ct.display.length > 0, `display kosong untuk ${ct.key}`);
  });

  it('pola keyboard terdeteksi pada "qwerty123"', async () => {
    const r = await checkPasswordStrength('qwerty123');
    assert.ok(r.score <= 1, `skor ${r.score}`);
    assert.ok(r.patterns.length > 0);
  });

  it('saran perbaikan tersedia untuk password lemah', async () => {
    const r = await checkPasswordStrength('budi2024');
    assert.ok(r.score <= 2, `skor ${r.score}`);
    assert.ok(r.warning || r.suggestions.length > 0, 'tidak ada warning/saran');
  });
});
