// Tes Semver Calculator (Wave C1) — contoh dari spesifikasi semver.org §11
// dan dokumentasi rentang npm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVersi, bandingkan, naikkan, memenuhi, jelaskanRentang, urutkanVersi } from '../src/lib/semver.ts';

const v = (s) => parseVersi(s);

test('parse: valid, awalan v, prerelease+build; rusak ditolak', () => {
  assert.equal(v('v1.2.3').major, 1);
  assert.deepEqual(v('1.0.0-alpha.1+build.5').prerelease, ['alpha', 1]);
  assert.equal(v('1.2'), null);
  assert.equal(v('01.2.3'), null);
  assert.equal(v('bukan versi'), null);
});

test('presedensi §11: alpha < alpha.1 < alpha.beta < beta < beta.2 < beta.11 < rc.1 < rilis', () => {
  const urut = ['1.0.0-alpha', '1.0.0-alpha.1', '1.0.0-alpha.beta', '1.0.0-beta',
    '1.0.0-beta.2', '1.0.0-beta.11', '1.0.0-rc.1', '1.0.0'];
  for (let i = 0; i < urut.length - 1; i++) {
    assert.equal(bandingkan(v(urut[i]), v(urut[i + 1])), -1, `${urut[i]} < ${urut[i + 1]}`);
  }
  assert.equal(bandingkan(v('1.0.0+build1'), v('1.0.0+build2')), 0); // build diabaikan
});

test('naikkan: major/minor/patch/pre', () => {
  assert.equal(naikkan(v('1.2.3'), 'major'), '2.0.0');
  assert.equal(naikkan(v('1.2.3'), 'minor'), '1.3.0');
  assert.equal(naikkan(v('1.2.3'), 'patch'), '1.2.4');
  assert.equal(naikkan(v('1.2.3-beta.1'), 'patch'), '1.2.3');
  assert.equal(naikkan(v('1.2.3'), 'prerelease'), '1.2.4-alpha.0');
  assert.equal(naikkan(v('1.2.4-alpha.0'), 'prerelease'), '1.2.4-alpha.1');
  assert.equal(naikkan(v('1.2.3'), 'premajor', 'rc'), '2.0.0-rc.0');
});

test('rentang ^ dan ~ termasuk 0.x', () => {
  assert.equal(memenuhi(v('1.9.9'), '^1.2.3'), true);
  assert.equal(memenuhi(v('2.0.0'), '^1.2.3'), false);
  assert.equal(memenuhi(v('1.2.2'), '^1.2.3'), false);
  assert.equal(memenuhi(v('0.2.9'), '^0.2.3'), true);
  assert.equal(memenuhi(v('0.3.0'), '^0.2.3'), false);
  assert.equal(memenuhi(v('0.0.3'), '^0.0.3'), true);
  assert.equal(memenuhi(v('0.0.4'), '^0.0.3'), false);
  assert.equal(memenuhi(v('1.2.9'), '~1.2.3'), true);
  assert.equal(memenuhi(v('1.3.0'), '~1.2.3'), false);
  assert.equal(memenuhi(v('1.9.0'), '~1'), true);
  assert.equal(memenuhi(v('2.0.0'), '~1'), false);
});

test('rentang x, hyphen, ||, pembanding gabungan', () => {
  assert.equal(memenuhi(v('1.2.7'), '1.2.x'), true);
  assert.equal(memenuhi(v('1.3.0'), '1.2.x'), false);
  assert.equal(memenuhi(v('5.0.0'), '*'), true);
  assert.equal(memenuhi(v('1.5.0'), '1.2.3 - 2.3.4'), true);
  assert.equal(memenuhi(v('2.3.9'), '1.2 - 2.3'), true);
  assert.equal(memenuhi(v('2.4.0'), '1.2 - 2.3'), false);
  assert.equal(memenuhi(v('3.0.0'), '^1.0.0 || ^3.0.0'), true);
  assert.equal(memenuhi(v('2.0.0'), '^1.0.0 || ^3.0.0'), false);
  assert.equal(memenuhi(v('1.5.0'), '>=1.0.0 <2.0.0'), true);
  assert.equal(memenuhi(v('1.2.9'), '>1.2'), false); // >1.2 := >=1.3.0
  assert.equal(memenuhi(v('1.3.0'), '>1.2'), true);
});

test('prerelease hanya lolos dengan pembanding prerelease se-tuple (npm)', () => {
  assert.equal(memenuhi(v('1.2.3-beta.1'), '^1.2.0'), false);
  assert.equal(memenuhi(v('1.2.3-beta.2'), '^1.2.3-beta.1'), true);
  assert.equal(memenuhi(v('1.2.4-beta.1'), '^1.2.3-beta.1'), false);
  assert.equal(memenuhi(v('1.2.3'), 'bukan rentang!!'), null);
});

test('penjelasan Bahasa Indonesia + urutkan daftar', () => {
  assert.match(jelaskanRentang('^1.2.3'), /Minimal 1\.2\.3 dan di bawah 2\.0\.0/);
  assert.match(jelaskanRentang('~1.2.3'), /hanya level patch/);
  const r = urutkanVersi(['2.0.0', '1.0.0-rc.1', 'rusak', '1.0.0', '']);
  assert.deepEqual(r.urut, ['1.0.0-rc.1', '1.0.0', '2.0.0']);
  assert.deepEqual(r.rusak, ['rusak']);
});
