import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGithubUrl, tabelAscii, konversiIpv4, GIT_REFERENCE } from '../src/lib/dev-reference.ts';

test('parser URL GitHub: repo/issue/blob/ssh/raw/bukan-github', () => {
  const r = parseGithubUrl('https://github.com/arissupriy/free-toolkits');
  assert.equal(r.jenis, 'Repositori');
  assert.equal(r.cloneSsh, 'git@github.com:arissupriy/free-toolkits.git');
  assert.equal(parseGithubUrl('https://github.com/a/b/issues/42').jenis, 'Issue');
  const blob = parseGithubUrl('https://github.com/a/b/blob/main/src/x.ts#L10');
  assert.equal(blob.jenis, 'File');
  assert.ok(blob.detail.some(([k, v]) => k === 'Path' && v === 'src/x.ts'));
  assert.equal(parseGithubUrl('git@github.com:a/b.git').repo, 'b');
  assert.equal(parseGithubUrl('https://raw.githubusercontent.com/a/b/main/x.txt').jenis, 'File mentah (raw)');
  assert.equal(parseGithubUrl('https://example.com/a/b').valid, false);
  assert.equal(parseGithubUrl('github.com/a').jenis, 'Profil pengguna/organisasi');
});

test('tabel ASCII 128 baris benar di titik kunci', () => {
  const t = tabelAscii();
  assert.equal(t.length, 128);
  assert.equal(t[65].karakter, 'A');
  assert.equal(t[65].hex, '0x41');
  assert.equal(t[10].nama, 'LF');
  assert.equal(t[127].nama, 'DEL');
});

test('konverter IPv4 bolak-balik + klasifikasi', () => {
  const a = konversiIpv4('192.168.1.1');
  assert.equal(a.integer, 3232235777);
  assert.equal(a.hex, '0xC0A80101');
  assert.equal(a.privat, true);
  assert.equal(konversiIpv4('3232235777').dotted, '192.168.1.1');
  assert.equal(konversiIpv4('0xC0A80101').dotted, '192.168.1.1');
  assert.equal(konversiIpv4('127.0.0.1').keterangan, 'Loopback (localhost)');
  assert.equal(konversiIpv4('999.1.1.1'), null);
  assert.equal(konversiIpv4('4294967296'), null);
});

test('referensi git punya pasangan undo untuk perintah berisiko', () => {
  assert.ok(GIT_REFERENCE.length >= 20);
  assert.ok(GIT_REFERENCE.some((g) => g.perintah.includes('--force-with-lease') && g.batal));
  assert.ok(GIT_REFERENCE.some((g) => g.perintah === 'git reflog'));
});
