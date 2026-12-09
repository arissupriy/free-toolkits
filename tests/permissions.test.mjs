// Tes Kategori 8 NET-3: kalkulator izin chmod
// src/lib/devops-pipeline/permissions.ts untuk #117.
// Aturan yang dikunci di sini:
// - Oktal <-> simbolik dua arah, termasuk s/S dan t/T (huruf kapital
//   = bit khusus aktif, execute pasangannya MATI).
// - umask adalah AND NOT, bukan pengurangan (0666 & ~022 = 0644).
// - Parser simbolik hanya menerima subset grammar yang didaftarkan;
//   di luar subset ditolak BERPESAN (Jebakan 18).
// - Perintah simbolik yang dihasilkan modul terbukti ekuivalen:
//   menerapkannya ke mode 0 mengembalikan mode asal.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bitsFromMode,
  modeFromBits,
  toOctal4,
  toOctal3,
  toSymbolic,
  toLsString,
  parseOctal,
  parseSymbolicString,
  applySymbolic,
  applyUmask,
  toSymbolicCommand,
  toOctalCommand,
  ChmodParseError,
} from '../src/lib/devops-pipeline/index.ts';

describe('oktal <-> bit <-> simbolik', () => {
  it('755 <-> rwxr-xr-x', () => {
    assert.equal(toSymbolic(0o755), 'rwxr-xr-x');
    assert.equal(toOctal3(0o755), '755');
    assert.equal(toOctal4(0o755), '0755');
    assert.equal(parseSymbolicString('rwxr-xr-x').mode, 0o755);
  });
  it('4755 setuid: rwsr-xr-x dan oktal 4 digit', () => {
    assert.equal(toSymbolic(0o4755), 'rwsr-xr-x');
    assert.equal(toOctal4(0o4755), '4755');
    assert.equal(parseOctal('4755'), 0o4755);
    assert.equal(parseSymbolicString('rwsr-xr-x').mode, 0o4755);
  });
  it('S kapital: setuid aktif tetapi execute owner mati (4644 -> rwSr--r--)', () => {
    assert.equal(toSymbolic(0o4644), 'rwSr--r--');
    assert.equal(parseSymbolicString('rwSr--r--').mode, 0o4644);
  });
  it('1777 sticky pada direktori: rwxrwxrwt; 1755 -> t kecil, 1770 -> T kapital', () => {
    assert.equal(toSymbolic(0o1777), 'rwxrwxrwt');
    assert.equal(toLsString(0o1777, 'd'), 'drwxrwxrwt');
    assert.equal(toSymbolic(0o1755), 'rwxr-xr-t');
    assert.equal(toSymbolic(0o1770), 'rwxrwx--T');
    assert.equal(parseSymbolicString('drwxrwxrwt').mode, 0o1777);
    assert.equal(parseSymbolicString('drwxrwxrwt').type, 'd');
  });
  it('000 -> --------- dan round-trip bit eksak untuk sampel mode', () => {
    assert.equal(toSymbolic(0), '---------');
    for (const m of [0, 0o1, 0o644, 0o755, 0o777, 0o4755, 0o2755, 0o1777, 0o7777, 0o600, 0o400]) {
      assert.equal(modeFromBits(bitsFromMode(m)), m, `round-trip ${m.toString(8)}`);
      assert.equal(parseSymbolicString(toSymbolic(m)).mode, m, `simbolik round-trip ${m.toString(8)}`);
    }
  });
});

describe('parseOctal — penolakan jujur', () => {
  it('digit 8/9 ditolak berpesan', () => {
    assert.throws(() => parseOctal('888'), ChmodParseError);
    assert.throws(() => parseOctal('759'), ChmodParseError);
  });
  it('panjang salah dan non-oktal ditolak berpesan', () => {
    assert.throws(() => parseOctal('75'), ChmodParseError);
    assert.throws(() => parseOctal('10755'), ChmodParseError);
    assert.throws(() => parseOctal('abc'), ChmodParseError);
    assert.throws(() => parseOctal(''), ChmodParseError);
  });
  it('parseSymbolicString menolak karakter di luar posisinya', () => {
    assert.throws(() => parseSymbolicString('rwxr-xr-y'), ChmodParseError);
    assert.throws(() => parseSymbolicString('rwxr-x'), ChmodParseError);
    assert.throws(() => parseSymbolicString('xwxr-xr-x'), ChmodParseError);
  });
});

describe('applySymbolic — subset grammar terdaftar', () => {
  it('u+x, go-w, a= bekerja per bentuk', () => {
    assert.equal(applySymbolic(0o644, 'u+x'), 0o744);
    assert.equal(applySymbolic(0o777, 'go-w'), 0o755);
    assert.equal(applySymbolic(0o777, 'a='), 0);
    assert.equal(applySymbolic(0o000, 'a=rwx'), 0o777);
    assert.equal(applySymbolic(0o777, 'u=rw,g=r,o='), 0o640);
  });
  it('salin kelas g=u menyalin triplet rwx', () => {
    assert.equal(applySymbolic(0o740, 'g=u'), 0o770);
    assert.equal(applySymbolic(0o754, 'o=g'), 0o755);
  });
  it('s dan t mengatur bit khusus', () => {
    assert.equal(applySymbolic(0o755, 'u+s'), 0o4755);
    assert.equal(applySymbolic(0o755, 'g+s'), 0o2755);
    assert.equal(applySymbolic(0o755, '+t'), 0o1755);
    assert.equal(applySymbolic(0o4755, 'u-s'), 0o755);
  });
  it('X bersyarat: berkas tanpa execute tidak berubah; direktori berubah', () => {
    assert.equal(applySymbolic(0o644, 'a+X', '-'), 0o644);
    assert.equal(applySymbolic(0o644, 'a+X', 'd'), 0o755);
    assert.equal(applySymbolic(0o744, 'a+X', '-'), 0o755); // owner x menyala -> X berlaku
  });
  it('di luar subset ditolak berpesan, tidak ditebak', () => {
    assert.throws(() => applySymbolic(0o644, 'u+q'), ChmodParseError);
    assert.throws(() => applySymbolic(0o644, '755'), ChmodParseError);
    assert.throws(() => applySymbolic(0o644, 'u+rwx,'), ChmodParseError);
    assert.throws(() => applySymbolic(0o644, ''), ChmodParseError);
    assert.throws(() => applySymbolic(0o644, 'g+u'), ChmodParseError); // salin kelas hanya dengan =
  });
});

describe('umask — AND NOT, bukan pengurangan', () => {
  it('kanonis: berkas 0666 & ~022 = 0644; direktori 0777 & ~022 = 0755', () => {
    assert.equal(applyUmask(0o666, 0o022), 0o644);
    assert.equal(applyUmask(0o777, 0o022), 0o755);
  });
  it('umask 077 -> berkas 0600, direktori 0700; umask 002 -> 0664/0775', () => {
    assert.equal(applyUmask(0o666, 0o077), 0o600);
    assert.equal(applyUmask(0o777, 0o077), 0o700);
    assert.equal(applyUmask(0o666, 0o002), 0o664);
    assert.equal(applyUmask(0o777, 0o002), 0o775);
  });
});

describe('perintah yang dihasilkan terbukti ekuivalen', () => {
  it('toSymbolicCommand diterapkan ke 0 mengembalikan mode asal', () => {
    for (const m of [0o755, 0o644, 0o4755, 0o2755, 0o1777, 0o600, 0o777, 0o751]) {
      const cmd = toSymbolicCommand(m);
      assert.ok(cmd.startsWith('chmod '));
      assert.equal(applySymbolic(0, cmd.slice('chmod '.length), '-'), m, cmd);
    }
  });
  it('toOctalCommand: 4 digit hanya bila ada bit khusus', () => {
    assert.equal(toOctalCommand(0o755), 'chmod 755');
    assert.equal(toOctalCommand(0o4755), 'chmod 4755');
    assert.equal(toSymbolicCommand(0o755), 'chmod u=rwx,g=rx,o=rx');
  });
});
