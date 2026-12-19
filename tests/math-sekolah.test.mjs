import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  faktorisasi, bentukPangkat, selesaiFaktorisasi, selesaiFpbKpk, selesaiPecahan,
  selesaiLinear, selesaiKuadrat, selesaiPersen, selesaiStatistik,
  faktorialBig, selesaiFaktorial, selesaiBarisan, buatSoal,
} from '../src/lib/math-sekolah.ts';

test('faktorisasi prima + pangkat', () => {
  assert.equal(bentukPangkat(faktorisasi(360).pangkat), '2³ × 3² × 5');
  assert.match(selesaiFaktorisasi(97).hasil, /prima/);
  assert.match(selesaiFaktorisasi(84).hasil, /2² × 3 × 7/);
  assert.ok(selesaiFaktorisasi(84).langkah.length >= 3);
});

test('FPB/KPK + cek Euclid', () => {
  const r = selesaiFpbKpk(24, 36);
  assert.match(r.hasil, /FPB\(24, 36\) = 12/);
  assert.match(r.hasil, /KPK\(24, 36\) = 72/);
  assert.match(selesaiFpbKpk(7, 11).langkah[1].isi, /relatif prima/);
});

test('pecahan empat operasi + sederhanakan', () => {
  assert.match(selesaiPecahan(1, 2, '+', 1, 3).hasil, /5\/6/);
  assert.match(selesaiPecahan(3, 4, '-', 1, 4).hasil, /1\/2/);
  assert.match(selesaiPecahan(2, 3, '×', 3, 4).hasil, /1\/2/);
  assert.match(selesaiPecahan(1, 2, '÷', 1, 4).hasil, /2\/1/);
  assert.match(selesaiPecahan(1, 0, '+', 1, 2).hasil, /nol/);
});

test('linear + kuadrat (3 kasus diskriminan)', () => {
  assert.match(selesaiLinear(3, 5, 20).hasil, /x = 5/);
  const k = selesaiKuadrat(1, -5, 6);
  assert.match(k.hasil, /x₁ = 3, x₂ = 2/);
  assert.equal(k.titik.length, 41);
  assert.match(selesaiKuadrat(1, 2, 1).hasil, /kembar/);
  assert.match(selesaiKuadrat(1, 0, 4).hasil, /Tidak ada akar real/);
});

test('persen, statistik, barisan', () => {
  assert.match(selesaiPersen(200000, 25, 'diskon').hasil, /150\.000/);
  const s = selesaiStatistik([8, 7, 9, 7, 10]);
  assert.match(s.hasil, /Rata-rata 8,2/);
  assert.match(s.hasil, /Median 8/);
  assert.match(s.hasil, /Modus 7/);
  assert.match(selesaiBarisan(3, 4, 10, 'aritmetika').hasil, /U10 = 39/);
  assert.match(selesaiBarisan(2, 3, 5, 'geometri').hasil, /U5 = 162/);
});

test('faktorial BigInt persis + permutasi/kombinasi', () => {
  assert.equal(faktorialBig(20), 2432902008176640000n);
  assert.equal(faktorialBig(25), 15511210043330985984000000n);
  const r = selesaiFaktorial(10, 3);
  assert.match(r.hasil, /P\(10,3\) = 720/);
  assert.match(r.hasil, /C\(10,3\) = 120/);
});

test('soal latihan deterministik dengan rng suntikan', () => {
  let i = 0;
  const rng = () => [0.1, 0.5, 0.9, 0.3, 0.7][i++ % 5];
  for (const topik of ['fpb-kpk', 'pecahan', 'linear', 'persen', 'barisan', 'faktorial']) {
    const s = buatSoal(topik, rng);
    assert.ok(s.soal.length > 5 && Number.isFinite(s.jawaban) && s.pembahasan.length > 3, topik);
  }
});
