// Tes Kategori 9 MAT-6: utilitas acak tak-bias #134 (math-pipeline/random.ts).
//
// Strategi keseragaman TANPA flakiness (keputusan yang dicatat):
// distribusi dibuktikan SECARA STRUKTURAL + ENUMERATIF dengan sumber
// byte stub deterministik — bukan chi-square atas undian WebCrypto
// sungguhan. Alasannya: (1) WebCrypto tidak dapat di-seed, jadi uji
// statistik atas undian nyata selalu punya peluang gagal acak di CI
// (tes flaky lebih buruk daripada tidak ada tes statistik); (2) bukti
// enumeratif lebih kuat: bila stub memutar byte 0..255 berurutan,
// rejection sampling WAJIB menghasilkan hitungan yang persis sama rata
// karena limit membagi ruang secara eksak — dan modulo naif WAJIB
// gagal pada aliran byte yang sama. Itu deterministik dan tidak bisa
// flake. Sisanya: fixture stub membuktikan penolakan benar-benar
// terjadi (byte di zona tolak memicu ambil-ulang).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  fillRandomBytes, rejectionSpace, randomIntBelow, randomInt, randomFloat01,
  randomInts, shuffled, weightShares, weightedIndex, rollDie, flipCoin,
  RANDOM_BYTE_QUOTA,
} from '../src/lib/math-pipeline/index.ts';

/** Stub sumber byte: menyajikan byte dari daftar, berurutan. */
function seqSource(bytes) {
  let i = 0;
  const calls = [];
  const src = (buf) => {
    calls.push(buf.length);
    for (let k = 0; k < buf.length; k++) buf[k] = bytes[i++ % bytes.length];
  };
  src.calls = calls;
  src.consumed = () => i;
  return src;
}

/** Stub yang selalu mengisi pola byte tetap per panggilan. */
function constSource(byte) {
  return (buf) => buf.fill(byte);
}

describe('#134 rejection sampling — penolakan benar-benar terjadi', () => {
  it('n=3: limit = 255; byte 255 (zona tolak) memicu ambil ulang, hasil dari byte berikutnya', () => {
    const { space, limit, bytes } = rejectionSpace(3n);
    assert.equal(space, 256n);
    assert.equal(limit, 255n);
    assert.equal(bytes, 1);
    const src = seqSource([255, 7]);
    // 255 ≥ limit → ditolak; 7 < 255 → 7 % 3 = 1.
    assert.equal(randomIntBelow(3, src), 1);
    assert.equal(src.consumed(), 2, 'tepat dua byte dikonsumsi: satu ditolak, satu diterima');
  });

  it('semua byte zona tolak berurutan ditolak sampai byte sah tiba', () => {
    const src = seqSource([255, 255, 255, 254]);
    assert.equal(randomIntBelow(3, src), 254 % 3);
    assert.equal(src.consumed(), 4);
  });

  it('n membagi ruang habis (n=2, 4, 256): tidak ada zona tolak', () => {
    for (const n of [2n, 4n, 256n]) assert.equal(rejectionSpace(n).limit, rejectionSpace(n).space);
    const src = seqSource([200]);
    assert.equal(randomIntBelow(2, src), 0);
    assert.equal(src.consumed(), 1);
  });

  it('rentang > 2^32 memakai multi-draw byte (k=5 untuk 2^33) dan tetap tak-bias', () => {
    const { bytes, space } = rejectionSpace(2n ** 33n);
    assert.equal(bytes, 5);
    assert.equal(space, 2n ** 40n);
    // Byte tertinggi 0xFF semua → x besar tetapi < limit (limit = 2^40 − (2^40 mod 2^33) = 2^40).
    const src = seqSource([255, 255, 255, 255, 255]);
    const v = randomInt(0, 2 ** 33 - 1, src);
    assert.equal(v, 2 ** 33 - 1);
    assert.equal(src.consumed(), 5);
  });
});

describe('#134 keseragaman struktural — enumerasi deterministik (modulo naif GAGAL di sini)', () => {
  it('n=3 atas aliran byte 0..255 berputar: hitungan PERSIS sama rata; modulo naif tidak rata', () => {
    // Satu putaran penuh 256 byte: rejection menerima 255 byte (85 per
    // residu), modulo naif menerima 256 (86/85/85).
    const cyc = Array.from({ length: 256 }, (_, i) => i);
    const src = seqSource(cyc);
    const counts = [0, 0, 0];
    let drawn = 0;
    // Ambil sampai tepat 2550 hasil diterima (10 putaran zona terima).
    while (drawn < 2550) { counts[randomIntBelow(3, src)]++; drawn++; }
    assert.deepEqual(counts, [850, 850, 850], 'rejection sampling: persis seragam');
    // Modulo naif atas aliran yang sama:
    const naive = [0, 0, 0];
    for (let i = 0; i < 2560; i++) naive[cyc[i % 256] % 3]++;
    assert.notDeepEqual(naive, [850, 850, 850], 'modulo naif terbukti bias pada aliran yang sama');
    assert.ok(naive[0] > naive[1]);
  });

  it('n=6 (dadu) atas 256 byte: rejection rata persis 42/putaran-zona, hasil selalu 1..6', () => {
    // limit untuk n=6: 256 − (256 mod 6) = 252 → 42 per wajah per 252 byte diterima.
    assert.equal(rejectionSpace(6n).limit, 252n);
    const cyc = Array.from({ length: 256 }, (_, i) => i);
    const src = seqSource(cyc);
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 2520; i++) counts[rollDie(6, src) - 1]++;
    assert.deepEqual(counts, [420, 420, 420, 420, 420, 420]);
  });
});

describe('#134 rentang & tepi', () => {
  it('min = max mengembalikan nilai itu tanpa menggambar', () => {
    const src = seqSource([99]);
    assert.equal(randomInt(7, 7, src), 7);
    assert.equal(src.consumed(), 0);
  });

  it('rentang negatif bekerja dan inklusif kedua ujung', () => {
    assert.equal(randomInt(-5, -1, constSource(0)), -5);
    assert.equal(randomInt(-5, -1, constSource(4)), -1);
    const v = randomInt(-10, 10, constSource(20));
    assert.equal(v, 10);
  });

  it('min > max dan rentang raksasa melewati 2^53 ditolak berpesan', () => {
    assert.throws(() => randomInt(5, 4), /min/);
    assert.throws(() => randomInt(0, 2 ** 53), /bilangan bulat aman/);
    assert.throws(() => randomInt(-(2 ** 53 - 1), 2 ** 53 - 1), /2\^53/);
    assert.throws(() => randomIntBelow(0), /1\.\.2\^53/);
  });

  it('randomFloat01: konstruksi 53-bit — byte nol → 0; hasil selalu di [0,1)', () => {
    assert.equal(randomFloat01(constSource(0)), 0);
    const hi = randomFloat01(constSource(255));
    assert.ok(hi >= 0 && hi < 1, `hi=${hi}`);
    // Stub nyata WebCrypto (Node global): 500 undian semua di [0,1).
    for (let i = 0; i < 500; i++) {
      const f = randomFloat01();
      assert.ok(f >= 0 && f < 1);
    }
  });

  it('batch tanpa unik: panjang benar, semua dalam rentang', () => {
    const out = randomInts({ min: 1, max: 6, count: 200 });
    assert.equal(out.length, 200);
    assert.ok(out.every((v) => v >= 1 && v <= 6));
  });

  it('batch unik: tanpa duplikat; terurut bila diminta; Fisher–Yates parsial deterministik atas stub', () => {
    const out = randomInts({ min: 1, max: 49, count: 6, unique: true, sorted: true });
    assert.equal(new Set(out).size, 6);
    assert.deepEqual(out, [...out].sort((a, b) => a - b));
    // Stub nol: j selalu = i → pool tidak berubah → 6 pertama apa adanya.
    assert.deepEqual(randomInts({ min: 10, max: 19, count: 4, unique: true }, constSource(0)), [10, 11, 12, 13]);
  });

  it('mode unik habis: count > ukuran rentang → error eksplisit, bukan loop abadi', () => {
    assert.throws(() => randomInts({ min: 1, max: 3, count: 4, unique: true }), /habis/);
  });

  it('shuffled: permutasi utuh (elemen sama, urutan stub-deterministik)', () => {
    const base = [1, 2, 3, 4, 5];
    const out = shuffled(base, constSource(0));
    assert.deepEqual([...out].sort((a, b) => a - b), base);
    assert.deepEqual(base, [1, 2, 3, 4, 5], 'array asal tidak diubah');
  });

  it('koin: stub 0 → Kepala, stub 1 → Ekor', () => {
    assert.equal(flipCoin(constSource(0)), true);
    assert.equal(flipCoin(constSource(1)), false);
  });
});

describe('#134 undian berbobot — pemenang dari lapisan logika (RNG-first)', () => {
  it('peluang tampil = bobot/total PERSIS sebagai pecahan tereduksi', () => {
    const shares = weightShares([1, 0, 2, 1]);
    assert.deepEqual(shares.map((s) => s.fraction), [[1, 4], [0, 1], [1, 2], [1, 4]]);
    assert.deepEqual(shares.map((s) => s.percent), [25, 0, 50, 25]);
    const thirds = weightShares([1, 1, 1]);
    assert.deepEqual(thirds.map((s) => s.fraction), [[1, 3], [1, 3], [1, 3]]);
  });

  it('enumerasi seluruh ruang undian: bobot 0 TIDAK PERNAH terpilih; proporsi persis di batas', () => {
    // Total 4 ≤ 256 → satu byte per undian, limit 256 (tak ada zona tolak).
    const counts = [0, 0, 0, 0];
    for (let v = 0; v < 256; v++) counts[weightedIndex([1, 0, 2, 1], constSource(v))]++;
    assert.deepEqual(counts, [64, 0, 128, 64]);
  });

  it('batas kumulatif persis: undian terakhir segmen memilih segmen itu, berikutnya segmen lanjut', () => {
    // Bobot [2, 3]: undian 0,1 → indeks 0; 2,3,4 → indeks 1.
    assert.equal(weightedIndex([2, 3], constSource(1)), 0);
    assert.equal(weightedIndex([2, 3], constSource(2)), 1);
    assert.equal(weightedIndex([2, 3], constSource(4)), 1);
  });

  it('bobot tak valid ditolak: negatif, non-integer, total nol', () => {
    assert.throws(() => weightedIndex([-1, 2]), /bobot/);
    assert.throws(() => weightedIndex([1.5, 2]), /bobot/);
    assert.throws(() => weightedIndex([0, 0]), /total/);
    assert.throws(() => weightShares([]), /kosong/);
  });
});

describe('#134 kuota WebCrypto & larangan', () => {
  it('fillRandomBytes(200.000): tidak ada panggilan sumber > 65.536 byte', () => {
    const calls = [];
    const src = (buf) => { calls.push(buf.length); buf.fill(7); };
    const out = fillRandomBytes(200_000, src);
    assert.equal(out.length, 200_000);
    assert.ok(Math.max(...calls) <= RANDOM_BYTE_QUOTA, `panggilan terbesar ${Math.max(...calls)}`);
    assert.deepEqual(calls, [65_536, 65_536, 65_536, 3_392]);
    assert.ok(out.every((b) => b === 7));
  });

  it('sumber bawaan (WebCrypto Node) mengisi byte sungguhan', () => {
    const out = fillRandomBytes(1024);
    assert.equal(out.length, 1024);
    assert.ok(new Set(out).size > 100, 'byte tidak konstan');
  });

  it('grep: Math.random = 0 di modul acak dan komponen tool #134', () => {
    const engine = readFileSync(new URL('../src/lib/math-pipeline/random.ts', import.meta.url), 'utf8');
    const tool = readFileSync(new URL('../src/components/tools/RandomPickerTool.astro', import.meta.url), 'utf8');
    // Buang baris komentar agar larangan yang DIDOKUMENTASIKAN tidak dihitung sebagai pemakaian.
    const codeOnly = (s) => s.split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
    assert.ok(!/Math\.random/.test(codeOnly(engine)), 'engine memakai Math.random');
    assert.ok(!/Math\.random/.test(codeOnly(tool)), 'tool memakai Math.random');
    assert.ok(!/\beval\(|new Function/.test(codeOnly(engine) + codeOnly(tool)));
  });
});
